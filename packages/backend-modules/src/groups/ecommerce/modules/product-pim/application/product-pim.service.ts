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
	PUBLISHABLE_FIELDS,
	computeCompleteness,
	type AttributeDefinition,
	type AttributeSet,
	type ChannelProfile,
	type ChannelPublisher,
	type ChannelRuleSet,
	type ChannelSkuMapping,
	type MediaReference,
	type PriceList,
	type PriceListStatus,
	type PriceResolution,
	type PriceScope,
	type ProductProfile,
	type ProfileStatus,
	type ProfileVersion,
	type PublishBatch,
	type PublishFieldIssue,
	type PublishItem,
	type PublishRun,
	type PublishableField,
} from "../domain/product-pim";
import type { ProductPimStore } from "./product-pim-store";

export interface ProductPimServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** PIM-05: channel adapter seam (mock by default in the module). */
	publisher?: ChannelPublisher;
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
			version: 1,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertProfile(profile);
		this.recordMasterVersion(profile, ["created"], options);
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
			version: profile.version + 1,
			completeness: computeCompleteness({
				shortDescription: merged.shortDescription,
				longDescription: merged.longDescription,
				media: merged.media,
				attributes: merged.attributes,
				requiredKeys: this.requiredKeys(set),
			}),
		};
		this.store.updateProfile(updated);
		this.recordMasterVersion(
			updated,
			this.contentDiff(profile, updated),
			options,
		);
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
			version: profile.version + 1,
			updatedAt: Date.now(),
		};
		this.store.updateProfile(updated);
		this.recordMasterVersion(
			updated,
			[`status: ${profile.status} → in-review`],
			options,
		);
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
			version: profile.version + 1,
			updatedAt: Date.now(),
		};
		this.store.updateProfile(updated);
		this.recordMasterVersion(
			updated,
			[`status: ${profile.status} → approved`],
			options,
		);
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
			version: profile.version + 1,
			updatedAt: Date.now(),
		};
		this.store.updateProfile(updated);
		this.recordMasterVersion(
			updated,
			[`status: ${profile.status} → rejected`],
			options,
		);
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
			version: profile.version + 1,
			updatedAt: Date.now(),
		};
		this.store.updateProfile(updated);
		this.recordMasterVersion(
			updated,
			[`status: ${profile.status} → draft`],
			options,
		);
		this.audit(
			tenantId,
			options,
			"product-pim.profile-reopened",
			updated.id,
			{},
		);
		return updated;
	}

	// ── PIM-03: channel profiles, versions, SKU mappings ────────────

	/**
	 * Creates or updates the channel layer of a profile. Only the
	 * fields sent are overridden; the layer's version increments and
	 * the change joins the profile's version history under the
	 * channel's scope. Attribute overrides are validated against the
	 * master profile's attribute set, exactly like master writes.
	 */
	upsertChannelProfile(
		tenantId: string,
		profileId: string,
		channel: string,
		input: {
			title?: string;
			shortDescription?: string;
			longDescription?: string;
			attributes?: Record<string, unknown>;
			media?: MediaReference[];
		},
		options: CallOptions = {},
	): ChannelProfile {
		const profile = this.getProfile(tenantId, profileId);
		const normalizedChannel = assertNonEmptyString(channel, "channel");
		const set = profile.attributeSetId
			? this.store.findAttributeSet(tenantId, profile.attributeSetId)
			: undefined;
		const existing = this.store.findChannelProfile(
			tenantId,
			profileId,
			normalizedChannel,
		);
		const attributes = {
			...(existing?.attributes ?? {}),
			...(input.attributes ?? {}),
		};
		if (set) this.assertAttributeValues(set, attributes);
		const now = Date.now();
		const layer: ChannelProfile = existing
			? {
					...existing,
					title: input.title ?? existing.title,
					shortDescription:
						input.shortDescription ?? existing.shortDescription,
					longDescription:
						input.longDescription ?? existing.longDescription,
					attributes,
					media: input.media ?? existing.media,
					version: existing.version + 1,
					updatedAt: now,
				}
			: {
					id: randomUUID(),
					tenantId: profile.tenantId,
					profileId: profile.id,
					productId: profile.productId,
					channel: normalizedChannel,
					title: input.title,
					shortDescription: input.shortDescription,
					longDescription: input.longDescription,
					attributes: input.attributes ?? {},
					media: input.media,
					version: 1,
					createdAt: now,
					updatedAt: now,
				};
		if (existing) this.store.updateChannelProfile(layer);
		else this.store.insertChannelProfile(layer);
		const diff: string[] = [];
		if (!existing) diff.push("created");
		if (input.title !== undefined) diff.push("title");
		if (input.shortDescription !== undefined) diff.push("shortDescription");
		if (input.longDescription !== undefined) diff.push("longDescription");
		if (input.attributes !== undefined) diff.push("attributes");
		if (input.media !== undefined) diff.push("media");
		this.store.insertProfileVersion({
			id: randomUUID(),
			tenantId: profile.tenantId,
			profileId: profile.id,
			scope: normalizedChannel,
			version: layer.version,
			authorId: options.actorId,
			diffSummary: diff,
			createdAt: now,
		});
		this.audit(
			tenantId,
			options,
			"product-pim.channel-profile-updated",
			layer.id,
			{
				profileId: profile.id,
				channel: normalizedChannel,
				version: layer.version,
			},
		);
		return layer;
	}

	/**
	 * The effective profile one channel publishes: the channel
	 * layer's overrides over the master profile. Fields the layer
	 * does not set fall back to the master — the merge the publish
	 * validation and the adapter payload both read.
	 */
	getEffectiveChannelProfile(
		tenantId: string,
		profileId: string,
		channel: string,
	): {
		profile: ProductProfile;
		channelProfile?: ChannelProfile;
		effective: {
			title?: string;
			shortDescription?: string;
			longDescription?: string;
			attributes: Record<string, unknown>;
			media: MediaReference[];
		};
	} {
		const profile = this.getProfile(tenantId, profileId);
		const layer = this.store.findChannelProfile(
			tenantId,
			profileId,
			assertNonEmptyString(channel, "channel"),
		);
		return {
			profile,
			channelProfile: layer,
			effective: {
				title: layer?.title,
				shortDescription:
					layer?.shortDescription ?? profile.shortDescription,
				longDescription:
					layer?.longDescription ?? profile.longDescription,
				attributes: {
					...profile.attributes,
					...(layer?.attributes ?? {}),
				},
				media: layer?.media ?? profile.media,
			},
		};
	}

	/** PIM-03: the full version history of a profile, oldest first. */
	listProfileVersions(tenantId: string, profileId: string): ProfileVersion[] {
		this.getProfile(tenantId, profileId);
		return this.store.listProfileVersions(tenantId, profileId);
	}

	/**
	 * PIM-03: sets a product's identity on one channel. The pair
	 * (channel, channelSku) is unique per tenant and (productId,
	 * channel) maps to exactly one record — re-setting a product's
	 * channel SKU updates its mapping instead of creating a second.
	 */
	setChannelSkuMapping(
		tenantId: string,
		input: {
			productId: string;
			channel: string;
			channelSku: string;
			externalSku?: string;
		},
		options: CallOptions = {},
	): ChannelSkuMapping {
		const productId = assertNonEmptyString(input.productId, "productId");
		const channel = assertNonEmptyString(input.channel, "channel");
		const channelSku = assertNonEmptyString(input.channelSku, "channelSku");
		const all = this.store.listSkuMappings(tenantId);
		const clash = all.find(
			(mapping) =>
				mapping.channel === channel &&
				mapping.channelSku === channelSku &&
				mapping.productId !== productId,
		);
		if (clash) {
			throw new ApiError(
				"CHANNEL_SKU_TAKEN",
				`Channel SKU ${channelSku} on ${channel} already belongs to product ${clash.productId}`,
				409,
				{ channel, channelSku, productId: clash.productId },
			);
		}
		const existing = all.find(
			(mapping) =>
				mapping.productId === productId && mapping.channel === channel,
		);
		const now = Date.now();
		const mapping: ChannelSkuMapping = existing
			? {
					...existing,
					channelSku,
					externalSku: input.externalSku ?? existing.externalSku,
					updatedAt: now,
				}
			: {
					id: randomUUID(),
					tenantId: tenantId.trim().toLowerCase(),
					productId,
					channel,
					channelSku,
					externalSku: input.externalSku,
					createdAt: now,
					updatedAt: now,
				};
		if (existing) this.store.updateSkuMapping(mapping);
		else this.store.insertSkuMapping(mapping);
		this.audit(
			tenantId,
			options,
			"product-pim.channel-sku-mapped",
			mapping.id,
			{ productId, channel, channelSku },
		);
		return mapping;
	}

	listChannelSkuMappings(
		tenantId: string,
		filter: { channel?: string; productId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ChannelSkuMapping> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listSkuMappings(tenantId)
			.filter(
				(mapping) =>
					(filter.channel === undefined ||
						mapping.channel === filter.channel) &&
					(filter.productId === undefined ||
						mapping.productId === filter.productId),
			)
			.sort((a, b) => a.createdAt - b.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── PIM-04: price lists ─────────────────────────────────────────

	createPriceList(
		tenantId: string,
		input: {
			name: string;
			scope?: PriceScope;
			priority?: number;
			effectiveFrom?: number;
			effectiveTo?: number;
			entries: {
				sku: string;
				unitPrice: number;
				compareAtPrice?: number;
			}[];
		},
		options: CallOptions = {},
	): PriceList & { status: PriceListStatus } {
		const candidate = this.buildPriceList(tenantId, input);
		this.assertNoPriceConflicts(tenantId, candidate);
		this.store.insertPriceList(candidate);
		this.audit(
			tenantId,
			options,
			"product-pim.price-list-created",
			candidate.id,
			{
				name: candidate.name,
				priority: candidate.priority,
				entries: candidate.entries.length,
			},
		);
		return { ...candidate, status: this.priceListStatus(candidate) };
	}

	updatePriceList(
		tenantId: string,
		listId: string,
		patch: {
			name?: string;
			scope?: PriceScope;
			priority?: number;
			effectiveFrom?: number;
			effectiveTo?: number;
			entries?: {
				sku: string;
				unitPrice: number;
				compareAtPrice?: number;
			}[];
		},
		options: CallOptions = {},
	): PriceList & { status: PriceListStatus } {
		const existing = this.getPriceList(tenantId, listId);
		const candidate = this.buildPriceList(
			tenantId,
			{
				name: patch.name ?? existing.name,
				scope: patch.scope ?? existing.scope,
				priority: patch.priority ?? existing.priority,
				effectiveFrom: patch.effectiveFrom ?? existing.effectiveFrom,
				effectiveTo: patch.effectiveTo ?? existing.effectiveTo,
				entries: patch.entries ?? existing.entries,
			},
			existing,
		);
		this.assertNoPriceConflicts(tenantId, candidate, existing.id);
		this.store.updatePriceList(candidate);
		this.audit(
			tenantId,
			options,
			"product-pim.price-list-updated",
			candidate.id,
			{
				name: candidate.name,
			},
		);
		return { ...candidate, status: this.priceListStatus(candidate) };
	}

	getPriceList(tenantId: string, listId: string): PriceList {
		const list = this.store.findPriceList(tenantId, listId);
		if (!list) {
			throw new ApiError(
				"PRICE_LIST_NOT_FOUND",
				"Price list not found",
				404,
			);
		}
		return list;
	}

	listPriceLists(
		tenantId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PriceList & { status: PriceListStatus }> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPriceLists(tenantId)
			.sort((a, b) => a.createdAt - b.createdAt)
			.map((list) => ({ ...list, status: this.priceListStatus(list) }));
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	deletePriceList(tenantId: string, listId: string): void {
		if (!this.store.deletePriceList(tenantId, listId)) {
			throw new ApiError(
				"PRICE_LIST_NOT_FOUND",
				"Price list not found",
				404,
			);
		}
	}

	/**
	 * PIM-04: the winning price for one SKU in one scope at one
	 * moment. Candidates are the lists whose scope matches (a set
	 * dimension must equal the query's, an unset one is a wildcard),
	 * whose window contains the moment, and which carry the SKU.
	 * The winner is deterministic: highest priority, then most
	 * specific scope, then latest effective start, then latest
	 * creation — and the answer names the list that won, so the
	 * same input always explains the same price.
	 */
	resolvePrice(
		tenantId: string,
		query: {
			sku: string;
			channel?: string;
			branchId?: string;
			segmentId?: string;
			at?: number;
		},
	): PriceResolution {
		const sku = assertNonEmptyString(query.sku, "sku").trim().toUpperCase();
		const at = query.at ?? Date.now();
		const candidates: {
			list: PriceList;
			entry: PriceList["entries"][number];
		}[] = [];
		for (const list of this.store.listPriceLists(tenantId)) {
			if (!this.scopeMatches(list.scope, query)) continue;
			if (list.effectiveFrom !== undefined && at < list.effectiveFrom)
				continue;
			if (list.effectiveTo !== undefined && at >= list.effectiveTo)
				continue;
			const entry = list.entries.find(
				(candidate) => candidate.sku === sku,
			);
			if (entry) candidates.push({ list, entry });
		}
		if (candidates.length === 0) {
			throw new ApiError(
				"PRICE_NOT_FOUND",
				`No price list resolves SKU ${sku} in this scope`,
				404,
				{ sku },
			);
		}
		const specificity = (scope: PriceScope) =>
			(scope.channel !== undefined ? 1 : 0) +
			(scope.branchId !== undefined ? 1 : 0) +
			(scope.segmentId !== undefined ? 1 : 0);
		candidates.sort(
			(a, b) =>
				b.list.priority - a.list.priority ||
				specificity(b.list.scope) - specificity(a.list.scope) ||
				(b.list.effectiveFrom ?? 0) - (a.list.effectiveFrom ?? 0) ||
				b.list.createdAt - a.list.createdAt,
		);
		const winner = candidates[0]!;
		return {
			sku,
			unitPrice: winner.entry.unitPrice,
			compareAtPrice: winner.entry.compareAtPrice,
			priceListId: winner.list.id,
			priceListName: winner.list.name,
			priority: winner.list.priority,
			scope: winner.list.scope,
			resolvedAt: at,
		};
	}

	// ── PIM-05: rule sets + bulk publishing ─────────────────────────

	/** PIM-05.1: creates or replaces the publication gate of one channel. */
	upsertChannelRuleSet(
		tenantId: string,
		channel: string,
		input: {
			requiredFields?: PublishableField[];
			minMedia?: number;
			requiredAttributes?: string[];
		},
		options: CallOptions = {},
	): ChannelRuleSet {
		const normalizedChannel = assertNonEmptyString(channel, "channel");
		const requiredFields = input.requiredFields ?? [
			"title",
			"shortDescription",
			"media",
		];
		for (const field of requiredFields) {
			if (!(PUBLISHABLE_FIELDS as readonly string[]).includes(field)) {
				throw new ApiError(
					"INVALID_RULE_SET",
					`Unknown publishable field: ${field}`,
					400,
					{ field },
				);
			}
		}
		const minMedia = input.minMedia ?? 1;
		if (!Number.isInteger(minMedia) || minMedia < 0) {
			throw new ApiError(
				"INVALID_RULE_SET",
				"minMedia must be a non-negative integer",
				400,
			);
		}
		const existing = this.store.findRuleSet(tenantId, normalizedChannel);
		const now = Date.now();
		const ruleSet: ChannelRuleSet = existing
			? {
					...existing,
					requiredFields: [...new Set(requiredFields)],
					minMedia,
					requiredAttributes: input.requiredAttributes ?? [],
					updatedAt: now,
				}
			: {
					id: randomUUID(),
					tenantId: tenantId.trim().toLowerCase(),
					channel: normalizedChannel,
					requiredFields: [...new Set(requiredFields)],
					minMedia,
					requiredAttributes: input.requiredAttributes ?? [],
					createdAt: now,
					updatedAt: now,
				};
		if (existing) this.store.updateRuleSet(ruleSet);
		else this.store.insertRuleSet(ruleSet);
		this.audit(
			tenantId,
			options,
			"product-pim.channel-rule-set-updated",
			ruleSet.id,
			{
				channel: normalizedChannel,
				requiredFields: ruleSet.requiredFields,
			},
		);
		return ruleSet;
	}

	/** The stored gate of a channel, or the documented default gate. */
	getChannelRuleSet(tenantId: string, channel: string): ChannelRuleSet {
		const normalizedChannel = assertNonEmptyString(channel, "channel");
		return (
			this.store.findRuleSet(tenantId, normalizedChannel) ??
			this.defaultRuleSet(tenantId, normalizedChannel)
		);
	}

	listChannelRuleSets(tenantId: string): ChannelRuleSet[] {
		return this.store.listRuleSets(tenantId);
	}

	/**
	 * PIM-05.2 / T1: validates publish items without persisting
	 * anything — the dry run. Every item comes back with its
	 * field-level errors (SKU × channel × field) and warnings, so
	 * the operator sees exactly what to fix before anything is sent.
	 */
	previewPublish(
		tenantId: string,
		items: { productId: string; sku: string; channel: string }[],
	): {
		items: PublishItem[];
		validCount: number;
		errorCount: number;
	} {
		const validated = items.map((item) =>
			this.buildPublishItem(tenantId, item),
		);
		return {
			items: validated,
			validCount: validated.filter((item) => item.errors.length === 0)
				.length,
			errorCount: validated.reduce(
				(sum, item) => sum + item.errors.length,
				0,
			),
		};
	}

	/**
	 * PIM-05: creates a publish batch. Items may carry channel
	 * profile overrides, upserted first (bulk import), and every
	 * item is validated at creation — the stored preview. Items
	 * with errors start as "failed" (the lỗi the operator must fix),
	 * valid items as "pending".
	 */
	createPublishBatch(
		tenantId: string,
		input: {
			items: {
				productId: string;
				sku: string;
				channel: string;
				channelProfile?: {
					title?: string;
					shortDescription?: string;
					longDescription?: string;
					attributes?: Record<string, unknown>;
					media?: MediaReference[];
				};
			}[];
		},
		options: CallOptions = {},
	): PublishBatch {
		if (!Array.isArray(input.items) || input.items.length === 0) {
			throw new ApiError(
				"EMPTY_PUBLISH_BATCH",
				"A publish batch needs at least one item",
				400,
			);
		}
		const keys = new Set<string>();
		for (const item of input.items) {
			const key = `${item.productId}::${item.channel}`;
			if (keys.has(key)) {
				throw new ApiError(
					"DUPLICATE_PUBLISH_ITEM",
					`Duplicate publish item for product ${item.productId} on channel ${item.channel}`,
					400,
					{ productId: item.productId, channel: item.channel },
				);
			}
			keys.add(key);
		}
		for (const item of input.items) {
			if (!item.channelProfile) continue;
			const profile = this.store.findProfileByProduct(
				tenantId,
				item.productId,
			);
			if (profile) {
				this.upsertChannelProfile(
					tenantId,
					profile.id,
					item.channel,
					item.channelProfile,
					options,
				);
			}
		}
		const now = Date.now();
		const batch: PublishBatch = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			number: `PUB-${String(this.store.nextPublishSequence(tenantId)).padStart(4, "0")}`,
			status: "previewed",
			items: input.items.map((item) =>
				this.buildPublishItem(tenantId, item),
			),
			runs: [],
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertPublishBatch(batch);
		this.audit(
			tenantId,
			options,
			"product-pim.publish-batch-created",
			batch.id,
			{
				number: batch.number,
				items: batch.items.length,
				invalid: batch.items.filter((item) => item.errors.length > 0)
					.length,
			},
		);
		return batch;
	}

	getPublishBatch(tenantId: string, batchId: string): PublishBatch {
		const batch = this.store.findPublishBatch(tenantId, batchId);
		if (!batch) {
			throw new ApiError(
				"PUBLISH_BATCH_NOT_FOUND",
				"Publish batch not found",
				404,
			);
		}
		return batch;
	}

	listPublishBatches(
		tenantId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PublishBatch> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPublishBatches(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * PIM-05.3: publishes a batch — every not-yet-published item is
	 * re-validated against current data and, when valid, sent
	 * through the channel adapter. Invalid items stay behind with
	 * their field errors; a channel failure marks only its own item.
	 * Already-published items are never re-sent.
	 */
	publishBatch(
		tenantId: string,
		batchId: string,
		options: CallOptions = {},
	): { batch: PublishBatch; run: PublishRun } {
		const batch = this.getPublishBatch(tenantId, batchId);
		return this.runPublish(tenantId, batch, "publish", undefined, options);
	}

	/**
	 * PIM-05.3 / T2: re-sends only the failed items of a batch
	 * (optionally narrowed to the given products) after their data
	 * was fixed. Published items keep their run id, external id and
	 * status — the re-send provably touches nothing else.
	 */
	resendPublishBatch(
		tenantId: string,
		batchId: string,
		input: { productIds?: string[] } = {},
		options: CallOptions = {},
	): { batch: PublishBatch; run: PublishRun } {
		const batch = this.getPublishBatch(tenantId, batchId);
		return this.runPublish(
			tenantId,
			batch,
			"resend",
			input.productIds,
			options,
		);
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

	/** PIM-03: appends the master-scope entry of a profile change. */
	private recordMasterVersion(
		profile: ProductProfile,
		diffSummary: string[],
		options: CallOptions,
	): void {
		this.store.insertProfileVersion({
			id: randomUUID(),
			tenantId: profile.tenantId,
			profileId: profile.id,
			scope: "master",
			version: profile.version,
			authorId: options.actorId,
			diffSummary,
			createdAt: Date.now(),
		});
	}

	/** PIM-03: the content fields that changed between two profile states. */
	private contentDiff(
		before: ProductProfile,
		after: ProductProfile,
	): string[] {
		const diff: string[] = [];
		if (before.shortDescription !== after.shortDescription)
			diff.push("shortDescription");
		if (before.longDescription !== after.longDescription)
			diff.push("longDescription");
		if (before.attributeSetId !== after.attributeSetId)
			diff.push("attributeSetId");
		if (
			JSON.stringify(before.attributes) !==
			JSON.stringify(after.attributes)
		)
			diff.push("attributes");
		if (JSON.stringify(before.media) !== JSON.stringify(after.media))
			diff.push("media");
		if (before.status !== after.status)
			diff.push(`status: ${before.status} → ${after.status}`);
		return diff;
	}

	// ── PIM-04 internals ────────────────────────────────────────────

	private buildPriceList(
		tenantId: string,
		input: {
			name: string;
			scope?: PriceScope;
			priority?: number;
			effectiveFrom?: number;
			effectiveTo?: number;
			entries: {
				sku: string;
				unitPrice: number;
				compareAtPrice?: number;
			}[];
		},
		existing?: PriceList,
	): PriceList {
		const name = assertNonEmptyString(input.name, "name");
		const priority = input.priority ?? 0;
		if (!Number.isInteger(priority)) {
			throw new ApiError(
				"INVALID_PRICE_LIST",
				"priority must be an integer",
				400,
			);
		}
		if (
			input.effectiveFrom !== undefined &&
			input.effectiveTo !== undefined &&
			input.effectiveFrom >= input.effectiveTo
		) {
			throw new ApiError(
				"INVALID_PRICE_LIST",
				"effectiveFrom must be before effectiveTo",
				400,
			);
		}
		if (!Array.isArray(input.entries) || input.entries.length === 0) {
			throw new ApiError(
				"INVALID_PRICE_LIST",
				"A price list needs at least one entry",
				400,
			);
		}
		const seen = new Set<string>();
		const entries = input.entries.map((entry) => {
			const sku = assertNonEmptyString(entry.sku, "entries.sku")
				.trim()
				.toUpperCase();
			if (seen.has(sku)) {
				throw new ApiError(
					"INVALID_PRICE_LIST",
					`Duplicate price entry for SKU ${sku}`,
					400,
				);
			}
			seen.add(sku);
			for (const [field, value] of [
				["unitPrice", entry.unitPrice],
				["compareAtPrice", entry.compareAtPrice],
			] as const) {
				if (
					value !== undefined &&
					(typeof value !== "number" ||
						!Number.isInteger(value) ||
						value < 0)
				) {
					throw new ApiError(
						"INVALID_PRICE_LIST",
						`${field} must be a non-negative integer amount (VND)`,
						400,
					);
				}
			}
			return {
				sku,
				unitPrice: entry.unitPrice,
				compareAtPrice: entry.compareAtPrice,
			};
		});
		const now = Date.now();
		return {
			id: existing?.id ?? randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name,
			scope: input.scope ?? {},
			priority,
			effectiveFrom: input.effectiveFrom,
			effectiveTo: input.effectiveTo,
			entries,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		};
	}

	/**
	 * PIM-04: the schedule-conflict gate. A candidate conflicts with
	 * an existing list when scope and priority are identical, the
	 * windows overlap, and they price a shared SKU — the conflict is
	 * reported before anything is saved, naming the other list and
	 * every shared SKU.
	 */
	private assertNoPriceConflicts(
		tenantId: string,
		candidate: PriceList,
		excludeId?: string,
	): void {
		const conflicts: {
			priceListId: string;
			priceListName: string;
			sku: string;
		}[] = [];
		const scopeKey = (scope: PriceScope) =>
			`${scope.channel ?? ""}|${scope.branchId ?? ""}|${scope.segmentId ?? ""}`;
		const overlaps = (a: PriceList, b: PriceList) =>
			(a.effectiveFrom ?? Number.NEGATIVE_INFINITY) <
				(b.effectiveTo ?? Number.POSITIVE_INFINITY) &&
			(b.effectiveFrom ?? Number.NEGATIVE_INFINITY) <
				(a.effectiveTo ?? Number.POSITIVE_INFINITY);
		for (const other of this.store.listPriceLists(tenantId)) {
			if (other.id === excludeId) continue;
			if (other.priority !== candidate.priority) continue;
			if (scopeKey(other.scope) !== scopeKey(candidate.scope)) continue;
			if (!overlaps(other, candidate)) continue;
			const otherSkus = new Set(other.entries.map((entry) => entry.sku));
			for (const entry of candidate.entries) {
				if (otherSkus.has(entry.sku)) {
					conflicts.push({
						priceListId: other.id,
						priceListName: other.name,
						sku: entry.sku,
					});
				}
			}
		}
		if (conflicts.length > 0) {
			throw new ApiError(
				"PRICE_SCHEDULE_CONFLICT",
				"Another price list with the same scope and priority overlaps this schedule",
				409,
				{ conflicts },
			);
		}
	}

	private priceListStatus(list: PriceList, at = Date.now()): PriceListStatus {
		if (list.effectiveFrom !== undefined && at < list.effectiveFrom)
			return "scheduled";
		if (list.effectiveTo !== undefined && at >= list.effectiveTo)
			return "expired";
		return "active";
	}

	private scopeMatches(
		scope: PriceScope,
		query: { channel?: string; branchId?: string; segmentId?: string },
	): boolean {
		if (scope.channel !== undefined && scope.channel !== query.channel)
			return false;
		if (scope.branchId !== undefined && scope.branchId !== query.branchId)
			return false;
		if (
			scope.segmentId !== undefined &&
			scope.segmentId !== query.segmentId
		)
			return false;
		return true;
	}

	// ── PIM-05 internals ────────────────────────────────────────────

	private defaultRuleSet(tenantId: string, channel: string): ChannelRuleSet {
		return {
			id: `default:${channel}`,
			tenantId: tenantId.trim().toLowerCase(),
			channel,
			requiredFields: ["title", "shortDescription", "media"],
			minMedia: 1,
			requiredAttributes: [],
			createdAt: 0,
			updatedAt: 0,
		};
	}

	/** Builds one batch item and runs the preview validation over it. */
	private buildPublishItem(
		tenantId: string,
		item: { productId: string; sku: string; channel: string },
	): PublishItem {
		const validated = this.validatePublishItem(tenantId, item);
		return {
			productId: item.productId,
			sku: item.sku.trim().toUpperCase(),
			channel: item.channel,
			status: validated.errors.length > 0 ? "failed" : "pending",
			errors: validated.errors,
			warnings: validated.warnings,
			attempts: 0,
			profileVersion: validated.profileVersion,
		};
	}

	/**
	 * The PIM-05.2 check of one SKU × channel: the master profile
	 * must exist and be approved (the PIM-03 publication gate), and
	 * every field the channel's rule set requires must be present on
	 * the effective profile. Errors name the exact field to fix;
	 * a low completeness score is a warning, not a block.
	 */
	private validatePublishItem(
		tenantId: string,
		item: { productId: string; sku: string; channel: string },
	): {
		errors: PublishFieldIssue[];
		warnings: PublishFieldIssue[];
		profileVersion?: number;
	} {
		const errors: PublishFieldIssue[] = [];
		const warnings: PublishFieldIssue[] = [];
		const profile = this.store.findProfileByProduct(
			tenantId,
			item.productId,
		);
		if (!profile) {
			errors.push({
				field: "profile",
				code: "PROFILE_NOT_FOUND",
				message: `No PIM profile exists for product ${item.productId}`,
			});
			return { errors, warnings };
		}
		const { channelProfile, effective } = this.getEffectiveChannelProfile(
			tenantId,
			profile.id,
			item.channel,
		);
		if (profile.status !== "approved") {
			errors.push({
				field: "profile",
				code: "PROFILE_NOT_APPROVED",
				message: `Profile is ${profile.status}; only approved profiles may be published`,
			});
		}
		const ruleSet = this.getChannelRuleSet(tenantId, item.channel);
		const missing = (field: string) =>
			errors.push({
				field,
				code: "REQUIRED_FIELD_MISSING",
				message: `Field ${field} is required by channel ${item.channel} and is missing`,
			});
		for (const field of ruleSet.requiredFields) {
			switch (field) {
				case "title":
					if (!effective.title) missing("title");
					break;
				case "shortDescription":
					if (!effective.shortDescription)
						missing("shortDescription");
					break;
				case "longDescription":
					if (!effective.longDescription) missing("longDescription");
					break;
				case "media":
					if (effective.media.length < ruleSet.minMedia)
						missing("media");
					break;
				case "channelSku": {
					const mapping = this.store
						.listSkuMappings(tenantId)
						.find(
							(entry) =>
								entry.productId === item.productId &&
								entry.channel === item.channel,
						);
					if (!mapping) missing("channelSku");
					break;
				}
				case "price": {
					try {
						this.resolvePrice(tenantId, {
							sku: item.sku,
							channel: item.channel,
						});
					} catch {
						missing("price");
					}
					break;
				}
			}
		}
		for (const key of ruleSet.requiredAttributes) {
			const value = effective.attributes[key];
			if (value === undefined || value === null || value === "") {
				errors.push({
					field: `attributes.${key}`,
					code: "REQUIRED_FIELD_MISSING",
					message: `Attribute ${key} is required by channel ${item.channel} and is missing`,
				});
			}
		}
		if (profile.completeness < 100) {
			warnings.push({
				field: "completeness",
				code: "LOW_COMPLETENESS",
				message: `Profile completeness is ${profile.completeness}/100`,
			});
		}
		return {
			errors,
			warnings,
			profileVersion: channelProfile?.version ?? profile.version,
		};
	}

	/** One publish pass (initial or re-send) over a batch. */
	private runPublish(
		tenantId: string,
		batch: PublishBatch,
		kind: "publish" | "resend",
		productIds: string[] | undefined,
		options: CallOptions,
	): { batch: PublishBatch; run: PublishRun } {
		if (!this.deps.publisher) {
			throw new ApiError(
				"CHANNEL_PUBLISHER_UNAVAILABLE",
				"No channel publisher is wired for PIM publishing",
				503,
			);
		}
		const publisher = this.deps.publisher;
		const run: PublishRun = {
			id: randomUUID(),
			kind,
			itemKeys: [],
			publishedCount: 0,
			failedCount: 0,
			skippedCount: 0,
			actorId: options.actorId,
			createdAt: Date.now(),
		};
		for (const item of batch.items) {
			const selected =
				kind === "publish"
					? item.status !== "published"
					: item.status === "failed" &&
						(productIds === undefined ||
							productIds.includes(item.productId));
			if (!selected) {
				run.skippedCount += 1;
				continue;
			}
			run.itemKeys.push(`${item.productId}::${item.channel}`);
			item.attempts += 1;
			item.runId = run.id;
			const validated = this.validatePublishItem(tenantId, item);
			item.errors = validated.errors;
			item.warnings = validated.warnings;
			item.profileVersion = validated.profileVersion;
			if (validated.errors.length > 0) {
				item.status = "failed";
				run.failedCount += 1;
				continue;
			}
			const profile = this.store.findProfileByProduct(
				tenantId,
				item.productId,
			)!;
			const { effective } = this.getEffectiveChannelProfile(
				tenantId,
				profile.id,
				item.channel,
			);
			const mapping = this.store
				.listSkuMappings(tenantId)
				.find(
					(entry) =>
						entry.productId === item.productId &&
						entry.channel === item.channel,
				);
			let unitPrice: number | undefined;
			try {
				unitPrice = this.resolvePrice(tenantId, {
					sku: item.sku,
					channel: item.channel,
				}).unitPrice;
			} catch {
				unitPrice = undefined;
			}
			try {
				const result = publisher.publish({
					tenantId: batch.tenantId,
					channel: item.channel,
					sku: item.sku,
					channelSku: mapping?.channelSku,
					title: effective.title,
					shortDescription: effective.shortDescription,
					longDescription: effective.longDescription,
					attributes: effective.attributes,
					media: effective.media,
					unitPrice,
				});
				item.status = "published";
				item.externalId = result.externalId;
				item.publishedAt = Date.now();
				item.errors = [];
				run.publishedCount += 1;
			} catch (error) {
				item.status = "failed";
				item.errors = [
					{
						field: "channel",
						code: "CHANNEL_PUBLISH_FAILED",
						message:
							error instanceof Error
								? error.message
								: "Channel publish failed",
					},
				];
				run.failedCount += 1;
			}
		}
		batch.runs.push(run);
		batch.status = batch.items.every((item) => item.status === "published")
			? "published"
			: batch.items.some((item) => item.status === "published")
				? "partially-published"
				: "previewed";
		batch.updatedAt = Date.now();
		this.store.updatePublishBatch(batch);
		const correlationId = options.correlationId ?? createCorrelationId();
		this.audit(tenantId, options, "product-pim.publish-run", batch.id, {
			number: batch.number,
			runId: run.id,
			kind,
			publishedCount: run.publishedCount,
			failedCount: run.failedCount,
			skippedCount: run.skippedCount,
		});
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `pim.bulk-publish-completed:${run.id}`,
				type: "pim.bulk-publish-completed",
				tenantId: batch.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					batchId: batch.id,
					batchNumber: batch.number,
					runId: run.id,
					kind,
					publishedCount: run.publishedCount,
					failedCount: run.failedCount,
					skippedCount: run.skippedCount,
				},
			});
		}
		return { batch, run };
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
