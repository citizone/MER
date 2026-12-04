import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import {
    computeCompleteness,
    type AttributeDefinition,
    type AttributeSet,
    type MediaReference,
    type ProductProfile,
    type ProfileStatus,
} from "../domain/product-pim";
import type { ProductPimStore } from "./product-pim-store";

export interface ProductPimServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

export interface ProfileInput {
    attributeSetId?: string;
    shortDescription?: string;
    longDescription?: string;
    attributes?: Record<string, unknown>;
    media?: MediaReference[];
}

/**
 * Product information management application service (PIM).
 *
 * One profile exists per catalog product per tenant; writes go through
 * an upsert so merchandisers can enrich incrementally. The profile's
 * completeness is recomputed on every write from the attribute set it
 * references, and attribute values are validated against the set's
 * definitions (unknown keys, wrong primitive types and off-list select
 * values are rejected at the door rather than published later).
 *
 * The review workflow is the publishing gate for product-seo: a
 * profile must be submitted and approved before its content may go
 * public, and approval emits `pim.product-approved`. Editing an
 * approved profile is impossible without reopening it, which returns
 * it to draft and withdraws it from the publishable set.
 */
export class ProductPimService {
    constructor(
        private readonly store: ProductPimStore,
        private readonly deps: ProductPimServiceDeps = {},
    ) {}

    // ── Attribute sets ──────────────────────────────────────────────────

    createAttributeSet(
        tenantId: string,
        input: {
            name: string;
            category?: string;
            attributes: AttributeDefinition[];
        },
        options: CallOptions = {},
    ): AttributeSet {
        const name = assertNonEmptyString(input.name, "name");
        this.assertAttributeDefinitions(input.attributes);
        const duplicate = this.store
            .listAttributeSets(tenantId)
            .find((set) => set.name === name);
        if (duplicate) {
            throw new ApiError(
                "ATTRIBUTE_SET_NAME_TAKEN",
                `An attribute set named ${name} already exists`,
                409,
                { name },
            );
        }
        const now = Date.now();
        const set: AttributeSet = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            name,
            category: input.category,
            attributes: input.attributes,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertAttributeSet(set);
        this.audit(
            tenantId,
            options,
            "product-pim.attribute-set-created",
            set.id,
            { name },
        );
        return set;
    }

    listAttributeSets(
        tenantId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<AttributeSet> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listAttributeSets(tenantId)
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getAttributeSet(tenantId: string, setId: string): AttributeSet {
        const set = this.store.findAttributeSet(tenantId, setId);
        if (!set) {
            throw new ApiError(
                "ATTRIBUTE_SET_NOT_FOUND",
                "Attribute set not found",
                404,
            );
        }
        return set;
    }

    updateAttributeSet(
        tenantId: string,
        setId: string,
        patch: {
            name?: string;
            category?: string;
            attributes?: AttributeDefinition[];
        },
        options: CallOptions = {},
    ): AttributeSet {
        const set = this.getAttributeSet(tenantId, setId);
        if (patch.attributes !== undefined) {
            this.assertAttributeDefinitions(patch.attributes);
        }
        const updated: AttributeSet = {
            ...set,
            name:
                patch.name !== undefined
                    ? assertNonEmptyString(patch.name, "name")
                    : set.name,
            category: patch.category ?? set.category,
            attributes: patch.attributes ?? set.attributes,
            updatedAt: Date.now(),
        };
        this.store.updateAttributeSet(updated);
        this.audit(
            tenantId,
            options,
            "product-pim.attribute-set-updated",
            updated.id,
            {},
        );
        return updated;
    }

    // ── Profiles ────────────────────────────────────────────────────────

    /**
     * Creates the profile for a catalog product, or updates it when it
     * is still editable (draft / rejected). One profile per product.
     */
    upsertProfile(
        tenantId: string,
        productId: string,
        input: ProfileInput,
        options: CallOptions = {},
    ): ProductProfile {
        const normalizedProductId = assertNonEmptyString(
            productId,
            "productId",
        );
        const existing = this.store.findProfileByProduct(
            tenantId,
            normalizedProductId,
        );
        if (existing) {
            return this.updateProfile(tenantId, existing.id, input, options);
        }
        const set = input.attributeSetId
            ? this.getAttributeSet(tenantId, input.attributeSetId)
            : undefined;
        const attributes = input.attributes ?? {};
        if (set) this.assertAttributeValues(set, attributes);
        const now = Date.now();
        const profile: ProductProfile = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            productId: normalizedProductId,
            attributeSetId: set?.id,
            shortDescription: input.shortDescription,
            longDescription: input.longDescription,
            attributes,
            media: input.media ?? [],
            status: "draft",
            completeness: computeCompleteness({
                shortDescription: input.shortDescription,
                longDescription: input.longDescription,
                media: input.media ?? [],
                attributes,
                requiredKeys: this.requiredKeys(set),
            }),
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertProfile(profile);
        this.audit(
            tenantId,
            options,
            "product-pim.profile-created",
            profile.id,
            {
                productId: normalizedProductId,
                completeness: profile.completeness,
            },
        );
        return profile;
    }

    updateProfile(
        tenantId: string,
        profileId: string,
        patch: ProfileInput,
        options: CallOptions = {},
    ): ProductProfile {
        const profile = this.getProfile(tenantId, profileId);
        if (profile.status === "approved" || profile.status === "in-review") {
            throw new ApiError(
                "PROFILE_NOT_EDITABLE",
                `A profile in status ${profile.status} cannot be edited; reopen it first`,
                409,
                { profileId, status: profile.status },
            );
        }
        const set =
            patch.attributeSetId !== undefined
                ? this.getAttributeSet(tenantId, patch.attributeSetId)
                : profile.attributeSetId
                  ? this.store.findAttributeSet(
                        tenantId,
                        profile.attributeSetId,
                    )
                  : undefined;
        const attributes = patch.attributes ?? profile.attributes;
        if (set) this.assertAttributeValues(set, attributes);
        const merged: ProductProfile = {
            ...profile,
            attributeSetId: set?.id ?? profile.attributeSetId,
            shortDescription:
                patch.shortDescription ?? profile.shortDescription,
            longDescription: patch.longDescription ?? profile.longDescription,
            attributes,
            media: patch.media ?? profile.media,
            status: "draft",
            rejectionReason: undefined,
            updatedAt: Date.now(),
        };
        const updated: ProductProfile = {
            ...merged,
            completeness: computeCompleteness({
                shortDescription: merged.shortDescription,
                longDescription: merged.longDescription,
                media: merged.media,
                attributes: merged.attributes,
                requiredKeys: this.requiredKeys(set),
            }),
        };
        this.store.updateProfile(updated);
        this.audit(
            tenantId,
            options,
            "product-pim.profile-updated",
            updated.id,
            { completeness: updated.completeness },
        );
        return updated;
    }

    listProfiles(
        tenantId: string,
        filter: { status?: ProfileStatus } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<ProductProfile> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listProfiles(tenantId)
            .filter(
                (profile) =>
                    filter.status === undefined ||
                    profile.status === filter.status,
            )
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getProfile(tenantId: string, profileId: string): ProductProfile {
        const profile = this.store.findProfile(tenantId, profileId);
        if (!profile) {
            throw new ApiError(
                "PROFILE_NOT_FOUND",
                "Product profile not found",
                404,
            );
        }
        return profile;
    }

    getProfileByProduct(tenantId: string, productId: string): ProductProfile {
        const profile = this.store.findProfileByProduct(tenantId, productId);
        if (!profile) {
            throw new ApiError(
                "PROFILE_NOT_FOUND",
                "No PIM profile exists for this catalog product",
                404,
                { productId },
            );
        }
        return profile;
    }

    submitProfile(
        tenantId: string,
        profileId: string,
        options: CallOptions = {},
    ): ProductProfile {
        const profile = this.getProfile(tenantId, profileId);
        if (profile.status === "in-review") return profile;
        if (profile.status !== "draft" && profile.status !== "rejected") {
            throw new ApiError(
                "PROFILE_NOT_SUBMITTABLE",
                `Profile in status ${profile.status} cannot be submitted`,
                409,
                { profileId, status: profile.status },
            );
        }
        const updated: ProductProfile = {
            ...profile,
            status: "in-review",
            updatedAt: Date.now(),
        };
        this.store.updateProfile(updated);
        this.audit(
            tenantId,
            options,
            "product-pim.profile-submitted",
            updated.id,
            {},
        );
        return updated;
    }

    /**
     * Approves a profile in review — the publish gate for product-seo —
     * and emits `pim.product-approved`. Repeating the approval returns
     * the approved profile without a second event.
     */
    approveProfile(
        tenantId: string,
        profileId: string,
        options: CallOptions = {},
    ): ProductProfile {
        const profile = this.getProfile(tenantId, profileId);
        if (profile.status === "approved") return profile;
        if (profile.status !== "in-review") {
            throw new ApiError(
                "PROFILE_NOT_APPROVABLE",
                `Profile in status ${profile.status} cannot be approved; submit it for review first`,
                409,
                { profileId, status: profile.status },
            );
        }
        const updated: ProductProfile = {
            ...profile,
            status: "approved",
            approvedBy: options.actorId,
            approvedAt: Date.now(),
            rejectionReason: undefined,
            updatedAt: Date.now(),
        };
        this.store.updateProfile(updated);
        const correlationId = options.correlationId ?? createCorrelationId();
        this.audit(
            tenantId,
            options,
            "product-pim.profile-approved",
            updated.id,
            {
                productId: updated.productId,
                completeness: updated.completeness,
            },
        );
        if (options.emitSideEffects !== false) {
            this.deps.outbox?.append({
                eventId: `pim.product-approved:${updated.id}`,
                type: "pim.product-approved",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    profileId: updated.id,
                    productId: updated.productId,
                    completeness: updated.completeness,
                },
            });
        }
        return updated;
    }

    rejectProfile(
        tenantId: string,
        profileId: string,
        input: { reason: string },
        options: CallOptions = {},
    ): ProductProfile {
        const profile = this.getProfile(tenantId, profileId);
        if (profile.status !== "in-review") {
            throw new ApiError(
                "PROFILE_NOT_REJECTABLE",
                `Profile in status ${profile.status} cannot be rejected`,
                409,
                { profileId, status: profile.status },
            );
        }
        const updated: ProductProfile = {
            ...profile,
            status: "rejected",
            rejectionReason: assertNonEmptyString(input.reason, "reason"),
            updatedAt: Date.now(),
        };
        this.store.updateProfile(updated);
        this.audit(
            tenantId,
            options,
            "product-pim.profile-rejected",
            updated.id,
            { reason: updated.rejectionReason },
        );
        return updated;
    }

    /** Returns an approved profile to draft so it can be edited again. */
    reopenProfile(
        tenantId: string,
        profileId: string,
        options: CallOptions = {},
    ): ProductProfile {
        const profile = this.getProfile(tenantId, profileId);
        if (profile.status === "draft") return profile;
        if (profile.status !== "approved") {
            throw new ApiError(
                "PROFILE_NOT_REOPENABLE",
                `Profile in status ${profile.status} cannot be reopened`,
                409,
                { profileId, status: profile.status },
            );
        }
        const updated: ProductProfile = {
            ...profile,
            status: "draft",
            approvedBy: undefined,
            approvedAt: undefined,
            updatedAt: Date.now(),
        };
        this.store.updateProfile(updated);
        this.audit(
            tenantId,
            options,
            "product-pim.profile-reopened",
            updated.id,
            {},
        );
        return updated;
    }

    // ── Internals ───────────────────────────────────────────────────────

    private requiredKeys(set: AttributeSet | undefined): string[] {
        if (!set) return [];
        return set.attributes
            .filter((definition) => definition.required)
            .map((definition) => definition.key);
    }

    private assertAttributeDefinitions(
        definitions: AttributeDefinition[],
    ): void {
        if (!Array.isArray(definitions)) {
            throw new ApiError(
                "INVALID_ATTRIBUTE_SET",
                "attributes must be an array of definitions",
                400,
            );
        }
        const keys = new Set<string>();
        for (const definition of definitions) {
            assertNonEmptyString(definition.key, "attribute key");
            assertNonEmptyString(definition.label, "attribute label");
            if (keys.has(definition.key)) {
                throw new ApiError(
                    "INVALID_ATTRIBUTE_SET",
                    `Duplicate attribute key: ${definition.key}`,
                    400,
                );
            }
            keys.add(definition.key);
            if (
                definition.type === "select" &&
                (!definition.options || definition.options.length === 0)
            ) {
                throw new ApiError(
                    "INVALID_ATTRIBUTE_SET",
                    `Select attribute ${definition.key} needs options`,
                    400,
                );
            }
        }
    }

    private assertAttributeValues(
        set: AttributeSet,
        values: Record<string, unknown>,
    ): void {
        const byKey = new Map(
            set.attributes.map((definition) => [definition.key, definition]),
        );
        for (const [key, value] of Object.entries(values)) {
            const definition = byKey.get(key);
            if (!definition) {
                throw new ApiError(
                    "UNKNOWN_ATTRIBUTE",
                    `Attribute ${key} is not defined in set ${set.name}`,
                    400,
                    { key },
                );
            }
            if (value === undefined || value === null) continue;
            switch (definition.type) {
                case "text":
                    if (typeof value !== "string") {
                        throw new ApiError(
                            "INVALID_ATTRIBUTE_VALUE",
                            `Attribute ${key} must be a string`,
                            400,
                            { key },
                        );
                    }
                    break;
                case "number":
                    if (typeof value !== "number") {
                        throw new ApiError(
                            "INVALID_ATTRIBUTE_VALUE",
                            `Attribute ${key} must be a number`,
                            400,
                            { key },
                        );
                    }
                    break;
                case "boolean":
                    if (typeof value !== "boolean") {
                        throw new ApiError(
                            "INVALID_ATTRIBUTE_VALUE",
                            `Attribute ${key} must be a boolean`,
                            400,
                            { key },
                        );
                    }
                    break;
                case "select":
                    if (
                        typeof value !== "string" ||
                        !(definition.options ?? []).includes(value)
                    ) {
                        throw new ApiError(
                            "INVALID_ATTRIBUTE_VALUE",
                            `Attribute ${key} must be one of: ${(definition.options ?? []).join(", ")}`,
                            400,
                            { key },
                        );
                    }
                    break;
            }
        }
    }

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "product-pim",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
