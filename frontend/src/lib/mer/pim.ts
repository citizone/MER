import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  merPut,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// product-pim API surface (frontend Phase 4 — Catalog & PIM, FE-06 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/ecommerce/modules/product-pim/
// domain/product-pim.ts): the catalog owns the sellable fact of a
// product; PIM owns everything a customer reads about it — attribute
// sets, governed profiles (draft → in-review → approved / rejected,
// completeness scored in quarters), per-channel profile layers with a
// version history (PIM-03), governed price lists with priority +
// schedule conflict detection and a resolution rule (PIM-04), and the
// channel rule sets + bulk publishing flow with per-field preview
// errors and selective re-send (PIM-05). Only an approved profile may
// be published; publishing talks to channels through an adapter seam.
//
// ─────────────────────────────────────────────────────────────────────────────

export type AttributeValueType = "text" | "number" | "boolean" | "select";

export interface AttributeDefinition {
  key: string;
  label: string;
  type: AttributeValueType;
  required: boolean;
  options?: string[];
}

export interface AttributeSet {
  id: string;
  tenantId: string;
  name: string;
  category?: string;
  attributes: AttributeDefinition[];
  createdAt: number;
  updatedAt: number;
}

export type MediaKind = "image" | "video" | "document";

export interface MediaReference {
  kind: MediaKind;
  url: string;
  alt?: string;
}

export type ProfileStatus = "draft" | "in-review" | "approved" | "rejected";

export interface ProductProfile {
  id: string;
  tenantId: string;
  productId: string;
  attributeSetId?: string;
  shortDescription?: string;
  longDescription?: string;
  attributes: Record<string, unknown>;
  media: MediaReference[];
  status: ProfileStatus;
  completeness: number;
  version: number;
  rejectionReason?: string;
  approvedBy?: string;
  approvedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ChannelProfile {
  id: string;
  tenantId: string;
  profileId: string;
  productId: string;
  channel: string;
  title?: string;
  shortDescription?: string;
  longDescription?: string;
  attributes: Record<string, unknown>;
  media?: MediaReference[];
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface EffectiveChannelProfile {
  profile: ProductProfile;
  channelProfile?: ChannelProfile;
  effective: {
    title?: string;
    shortDescription?: string;
    longDescription?: string;
    attributes: Record<string, unknown>;
    media: MediaReference[];
  };
}

export interface ProfileVersion {
  id: string;
  tenantId: string;
  profileId: string;
  scope: string;
  version: number;
  authorId?: string;
  diffSummary: string[];
  createdAt: number;
}

export interface ChannelSkuMapping {
  id: string;
  tenantId: string;
  productId: string;
  channel: string;
  channelSku: string;
  externalSku?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PriceScope {
  channel?: string;
  branchId?: string;
  segmentId?: string;
}

export interface PriceListEntry {
  sku: string;
  unitPrice: number;
  compareAtPrice?: number;
}

export type PriceListStatus = "scheduled" | "active" | "expired";

export interface PriceList {
  id: string;
  tenantId: string;
  name: string;
  scope: PriceScope;
  priority: number;
  effectiveFrom?: number;
  effectiveTo?: number;
  entries: PriceListEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface PriceResolution {
  sku: string;
  unitPrice: number;
  compareAtPrice?: number;
  priceListId: string;
  priceListName: string;
  priority: number;
  scope: PriceScope;
  resolvedAt: number;
}

export const PUBLISHABLE_FIELDS = [
  "title",
  "shortDescription",
  "longDescription",
  "media",
  "channelSku",
  "price",
] as const;

export type PublishableField = (typeof PUBLISHABLE_FIELDS)[number];

export interface ChannelRuleSet {
  id: string;
  tenantId: string;
  channel: string;
  requiredFields: PublishableField[];
  minMedia: number;
  requiredAttributes: string[];
  createdAt: number;
  updatedAt: number;
}

export interface PublishFieldIssue {
  field: string;
  code: string;
  message: string;
  messageKey?: string;
  messageParams?: Record<string, string | number>;
  messageFieldKey?: string;
  messageChannelKey?: string;
  messageStatusKey?: string;
}

export type PublishItemStatus = "pending" | "published" | "failed";

export interface PublishItem {
  productId: string;
  sku: string;
  channel: string;
  status: PublishItemStatus;
  errors: PublishFieldIssue[];
  warnings: PublishFieldIssue[];
  externalId?: string;
  runId?: string;
  attempts: number;
  publishedAt?: number;
  profileVersion?: number;
}

export interface PublishRun {
  id: string;
  kind: "publish" | "resend";
  itemKeys: string[];
  publishedCount: number;
  failedCount: number;
  skippedCount: number;
  actorId?: string;
  createdAt: number;
}

export type PublishBatchStatus =
  | "previewed"
  | "partially-published"
  | "published";

export interface PublishBatch {
  id: string;
  tenantId: string;
  number: string;
  status: PublishBatchStatus;
  items: PublishItem[];
  runs: PublishRun[];
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PublishPreview {
  items: PublishItem[];
  validCount: number;
  errorCount: number;
}

const base = (orgId: string) => `/orgs/${orgId}/pim`;

export const pimOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  dataPromise: Promise<any>,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await dataPromise;
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

const SET_ID = "a1111111-1111-4111-8111-111111111111";
const PROFILE_ID = "a2222222-2222-4222-8222-222222222222";
const PRODUCT_ID = "a3333333-3333-4333-8333-333333333333";
const PRODUCT2_ID = "a4444444-4444-4444-8444-444444444444";

// ── Attribute sets (configuration) ─────────────────────────────────────────
export interface AttributeSetBody {
  name: string;
  category?: string;
  attributes: AttributeDefinition[];
}

export async function listAttributeSets(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AttributeSet>> {
    return pageOf<AttributeSet>(merGet<any>(`${base(orgId)}/attribute-sets`, { params: { page, pageSize } }), { page, pageSize });
}

export async function getAttributeSet(
  orgId: string,
  setId: string
): Promise<AttributeSet> {
    return merGet<AttributeSet>(`${base(orgId)}/attribute-sets/${encodeURIComponent(setId)}`);
}

export async function createAttributeSet(
  orgId: string,
  body: AttributeSetBody
): Promise<AttributeSet> {
    return merPost<AttributeSet>(`${base(orgId)}/attribute-sets`, body);
}

export async function updateAttributeSet(
  orgId: string,
  setId: string,
  body: Partial<AttributeSetBody>
): Promise<AttributeSet> {
    return merPatch<AttributeSet>(`${base(orgId)}/attribute-sets/${encodeURIComponent(setId)}`, body);
}

// ── Profiles + approval workflow (configuration) ───────────────────────────
export interface ProfileBody {
  attributeSetId?: string;
  shortDescription?: string;
  longDescription?: string;
  attributes?: Record<string, unknown>;
  media?: MediaReference[];
}

export async function listProfiles(
  orgId: string,
  filter: { status?: ProfileStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ProductProfile>> {
    return pageOf<ProductProfile>(merGet<any>(`${base(orgId)}/profiles`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getProfile(
  orgId: string,
  profileId: string
): Promise<ProductProfile> {
    return merGet<ProductProfile>(`${base(orgId)}/profiles/${encodeURIComponent(profileId)}`);
}

export async function getProfileByProduct(
  orgId: string,
  productId: string
): Promise<ProductProfile> {
    return merGet<ProductProfile>(`${base(orgId)}/profiles/by-product/${encodeURIComponent(productId)}`);
}

export async function upsertProfile(
  orgId: string,
  body: ProfileBody & { productId: string }
): Promise<ProductProfile> {
    return merPost<ProductProfile>(`${base(orgId)}/profiles`, body);
}

export async function updateProfile(
  orgId: string,
  profileId: string,
  body: ProfileBody
): Promise<ProductProfile> {
    return merPatch<ProductProfile>(`${base(orgId)}/profiles/${encodeURIComponent(profileId)}`, body);
}

async function profileAction(
  orgId: string,
  profileId: string,
  action: "submit" | "approve" | "reject" | "reopen",
  body: Record<string, unknown> = {}
): Promise<ProductProfile> {
    return merPost<ProductProfile>(
    `${base(orgId)}/profiles/${encodeURIComponent(profileId)}/${encodeURIComponent(action)}`,
    body
  );
}

export const submitProfile = (orgId: string, profileId: string) =>
  profileAction(orgId, profileId, "submit");
export const approveProfile = (orgId: string, profileId: string) =>
  profileAction(orgId, profileId, "approve");
export const rejectProfile = (
  orgId: string,
  profileId: string,
  reason: string
) => profileAction(orgId, profileId, "reject", { reason });
export const reopenProfile = (orgId: string, profileId: string) =>
  profileAction(orgId, profileId, "reopen");

// ── Channel profiles + version history (PIM-03) ────────────────────────────
export interface ChannelProfileBody {
  title?: string;
  shortDescription?: string;
  longDescription?: string;
  attributes?: Record<string, unknown>;
  media?: MediaReference[];
}

export async function upsertChannelProfile(
  orgId: string,
  profileId: string,
  channel: string,
  body: ChannelProfileBody
): Promise<ChannelProfile> {
    return merPut<ChannelProfile>(
    `${base(orgId)}/profiles/${encodeURIComponent(profileId)}/channels/${encodeURIComponent(channel)}`,
    body
  );
}

export async function getChannelProfile(
  orgId: string,
  profileId: string,
  channel: string
): Promise<EffectiveChannelProfile> {
    return merGet<EffectiveChannelProfile>(
    `${base(orgId)}/profiles/${encodeURIComponent(profileId)}/channels/${encodeURIComponent(channel)}`
  );
}

export async function listProfileVersions(
  orgId: string,
  profileId: string
): Promise<ProfileVersion[]> {
    const data: any = await merGet<any>(
    `${base(orgId)}/profiles/${encodeURIComponent(profileId)}/versions`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Channel SKU mappings (PIM-03) ──────────────────────────────────────────
export interface ChannelSkuMappingBody {
  productId: string;
  channel: string;
  channelSku: string;
  externalSku?: string;
}

export async function listChannelSkuMappings(
  orgId: string,
  filter: { channel?: string; productId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ChannelSkuMapping>> {
    return pageOf<ChannelSkuMapping>(merGet<any>(`${base(orgId)}/channel-sku-mappings`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function setChannelSkuMapping(
  orgId: string,
  body: ChannelSkuMappingBody
): Promise<ChannelSkuMapping> {
    return merPost<ChannelSkuMapping>(`${base(orgId)}/channel-sku-mappings`, body);
}

// ── Price lists + resolution (PIM-04) ──────────────────────────────────────
export interface PriceListBody {
  name: string;
  scope?: PriceScope;
  priority?: number;
  effectiveFrom?: number;
  effectiveTo?: number;
  entries: PriceListEntry[];
}

export async function listPriceLists(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PriceList>> {
    return pageOf<PriceList>(merGet<any>(`${base(orgId)}/price-lists`, { params: { page, pageSize } }), { page, pageSize });
}

export async function getPriceList(
  orgId: string,
  listId: string
): Promise<PriceList> {
    return merGet<PriceList>(`${base(orgId)}/price-lists/${encodeURIComponent(listId)}`);
}

export async function createPriceList(
  orgId: string,
  body: PriceListBody
): Promise<PriceList> {
    return merPost<PriceList>(`${base(orgId)}/price-lists`, body);
}

export async function updatePriceList(
  orgId: string,
  listId: string,
  body: Partial<PriceListBody>
): Promise<PriceList> {
    return merPatch<PriceList>(`${base(orgId)}/price-lists/${encodeURIComponent(listId)}`, body);
}

export async function deletePriceList(
  orgId: string,
  listId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/price-lists/${encodeURIComponent(listId)}`);
}

export async function resolvePrice(
  orgId: string,
  query: {
    sku: string;
    channel?: string;
    branchId?: string;
    segmentId?: string;
    at?: number;
  }
): Promise<PriceResolution> {
    return merGet<PriceResolution>(`${base(orgId)}/price-resolution`, {
    params: query,
  });
}

// ── Channel rule sets (PIM-05) ─────────────────────────────────────────────
export interface ChannelRuleSetBody {
  requiredFields?: PublishableField[];
  minMedia?: number;
  requiredAttributes?: string[];
}

export async function listChannelRuleSets(
  orgId: string
): Promise<ChannelRuleSet[]> {
    const data: any = await merGet<any>(`${base(orgId)}/channel-rule-sets`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getChannelRuleSet(
  orgId: string,
  channel: string
): Promise<ChannelRuleSet> {
    return merGet<ChannelRuleSet>(`${base(orgId)}/channel-rule-sets/${encodeURIComponent(channel)}`);
}

export async function upsertChannelRuleSet(
  orgId: string,
  channel: string,
  body: ChannelRuleSetBody
): Promise<ChannelRuleSet> {
    return merPut<ChannelRuleSet>(
    `${base(orgId)}/channel-rule-sets/${encodeURIComponent(channel)}`,
    body
  );
}

// ── Bulk publishing (PIM-05) ───────────────────────────────────────────────
export interface PublishItemInput {
  productId: string;
  sku: string;
  channel: string;
}

export async function previewPublish(
  orgId: string,
  items: PublishItemInput[]
): Promise<PublishPreview> {
    return merPost<PublishPreview>(`${base(orgId)}/publish-batches/preview`, {
    items,
  });
}

export interface CreatePublishBatchBody {
  items: (PublishItemInput & { channelProfile?: ChannelProfileBody })[];
}

export async function createPublishBatch(
  orgId: string,
  body: CreatePublishBatchBody
): Promise<PublishBatch> {
    return merPost<PublishBatch>(`${base(orgId)}/publish-batches`, body);
}

export async function listPublishBatches(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PublishBatch>> {
    return pageOf<PublishBatch>(merGet<any>(`${base(orgId)}/publish-batches`, { params: { page, pageSize } }), { page, pageSize });
}

export async function getPublishBatch(
  orgId: string,
  batchId: string
): Promise<PublishBatch> {
    return merGet<PublishBatch>(`${base(orgId)}/publish-batches/${encodeURIComponent(batchId)}`);
}

export async function publishBatch(
  orgId: string,
  batchId: string
): Promise<PublishBatch> {
  const data: any = await merPost<any>(`${base(orgId)}/publish-batches/${encodeURIComponent(batchId)}/publish`, {});
  return (data?.batch ?? data) as PublishBatch;
}

export async function resendPublishBatch(
  orgId: string,
  batchId: string,
  productIds?: string[]
): Promise<PublishBatch> {
  const data: any = await merPost<any>(`${base(orgId)}/publish-batches/${encodeURIComponent(batchId)}/resend`, {
    productIds,
  });
  return (data?.batch ?? data) as PublishBatch;
}
