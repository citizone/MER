/**
 * Product information management domain model (PIM).
 *
 * The catalog owns the sellable fact of a product (SKU, name, status);
 * PIM owns everything a customer reads about it: the short and long
 * descriptions, the structured attributes of its category's attribute
 * set, and the media references the storefront renders. Keeping the two
 * apart is what lets merchandisers enrich content without touching the
 * transactional master record.
 *
 * Content is governed, not just stored: a profile carries a
 * completeness score (what fraction of the sellable story is filled
 * in), moves draft -> in-review -> approved / rejected, and only an
 * approved profile may be published by product-seo — approval emits
 * `pim.product-approved`, the hand-off event of the pipeline.
 *
 * Note on scope: variant pricing and attribute-driven variants in the
 * catalog master are GAP-01 and belong to the later gap-fix batch; PIM
 * references the catalog product id exactly as the catalog exposes it
 * today.
 */

export type AttributeValueType = "text" | "number" | "boolean" | "select";

export interface AttributeDefinition {
    key: string;
    label: string;
    type: AttributeValueType;
    required: boolean;
    /** Allowed values when type is "select". */
    options?: string[];
}

export interface AttributeSet {
    id: string;
    tenantId: string;
    name: string;
    /** Catalog category this set describes, when scoped. */
    category?: string;
    attributes: AttributeDefinition[];
    createdAt: number;
    updatedAt: number;
}

export type MediaKind = "image" | "video" | "document";

export interface MediaReference {
    kind: MediaKind;
    /** External URL of the asset; PIM stores references, not binaries. */
    url: string;
    alt?: string;
}

export type ProfileStatus = "draft" | "in-review" | "approved" | "rejected";

export interface ProductProfile {
    id: string;
    tenantId: string;
    /** Catalog product this profile enriches. */
    productId: string;
    attributeSetId?: string;
    shortDescription?: string;
    longDescription?: string;
    /** Attribute values keyed by the attribute set's definition keys. */
    attributes: Record<string, unknown>;
    media: MediaReference[];
    status: ProfileStatus;
    /** 0..100, recomputed on every write. */
    completeness: number;
    rejectionReason?: string;
    approvedBy?: string;
    approvedAt?: number;
    createdAt: number;
    updatedAt: number;
}

/**
 * Completeness scoring, in quarters so the number is explainable at a
 * glance: a short description, a long description, at least one media
 * reference, and every required attribute of the set filled in are
 * worth 25 points each. A profile without an attribute set earns the
 * attribute quarter by carrying at least one attribute value.
 */
export function computeCompleteness(input: {
    shortDescription?: string;
    longDescription?: string;
    media: MediaReference[];
    attributes: Record<string, unknown>;
    requiredKeys: string[];
}): number {
    let score = 0;
    if (input.shortDescription && input.shortDescription.trim().length > 0)
        score += 25;
    if (input.longDescription && input.longDescription.trim().length > 0)
        score += 25;
    if (input.media.length > 0) score += 25;
    if (input.requiredKeys.length === 0) {
        if (Object.keys(input.attributes).length > 0) score += 25;
    } else if (
        input.requiredKeys.every(
            (key) =>
                input.attributes[key] !== undefined &&
                input.attributes[key] !== null &&
                input.attributes[key] !== "",
        )
    ) {
        score += 25;
    }
    return score;
}
