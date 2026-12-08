import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  merPut,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const SET_ID = "a1111111-1111-4111-8111-111111111111";
const PROFILE_ID = "a2222222-2222-4222-8222-222222222222";
const PRODUCT_ID = "a3333333-3333-4333-8333-333333333333";
const PRODUCT2_ID = "a4444444-4444-4444-8444-444444444444";

let mockSets: AttributeSet[] = [
  {
    id: SET_ID,
    tenantId: "mock",
    name: "Điện thoại thông minh",
    category: "dien-thoai",
    attributes: [
      { key: "manHinh", label: "Màn hình", type: "text", required: true },
      {
        key: "ram",
        label: "RAM",
        type: "select",
        required: true,
        options: ["8GB", "12GB", "16GB"],
      },
      { key: "chongNuoc", label: "Chống nước IP68", type: "boolean", required: false },
    ],
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockProfiles: ProductProfile[] = [
  {
    id: PROFILE_ID,
    tenantId: "mock",
    productId: PRODUCT_ID,
    attributeSetId: SET_ID,
    shortDescription: "Điện thoại cao cấp, màn hình 120Hz, pin 5.000mAh.",
    longDescription:
      "Thiết kế nguyên khối, camera 50MP, sạc nhanh 67W — phù hợp người dùng cần hiệu năng và thời lượng pin cả ngày.",
    attributes: { manHinh: "6.7 inch AMOLED 120Hz", ram: "12GB", chongNuoc: true },
    media: [
      { kind: "image", url: "https://cdn.example.vn/ip15/front.jpg", alt: "Mặt trước" },
    ],
    status: "approved",
    completeness: 100,
    version: 3,
    approvedBy: "merch-lead",
    approvedAt: 1733200000000,
    createdAt: 1732100000000,
    updatedAt: 1733200000000,
  },
  {
    id: "a5555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    productId: PRODUCT2_ID,
    attributeSetId: SET_ID,
    shortDescription: "Bản rút gọn đang soạn.",
    attributes: { manHinh: "6.1 inch OLED" },
    media: [],
    status: "draft",
    completeness: 25,
    version: 1,
    createdAt: 1733300000000,
    updatedAt: 1733300000000,
  },
];

let mockChannelProfiles: ChannelProfile[] = [
  {
    id: "a6666666-6666-4666-8666-666666666666",
    tenantId: "mock",
    profileId: PROFILE_ID,
    productId: PRODUCT_ID,
    channel: "shopee",
    title: "[Chính hãng] Điện thoại X Pro 12GB/256GB — Bảo hành 12 tháng",
    attributes: { ram: "12GB" },
    version: 1,
    createdAt: 1733250000000,
    updatedAt: 1733250000000,
  },
];

let mockVersions: ProfileVersion[] = [
  {
    id: "a7777777-7777-4777-8777-777777777777",
    tenantId: "mock",
    profileId: PROFILE_ID,
    scope: "master",
    version: 2,
    authorId: "merch-1",
    diffSummary: ["shortDescription", "media"],
    createdAt: 1733100000000,
  },
  {
    id: "a8888888-8888-4888-8888-888888888888",
    tenantId: "mock",
    profileId: PROFILE_ID,
    scope: "master",
    version: 3,
    authorId: "merch-lead",
    diffSummary: ["status: in-review → approved"],
    createdAt: 1733200000000,
  },
  {
    id: "a9999999-9999-4999-8999-999999999999",
    tenantId: "mock",
    profileId: PROFILE_ID,
    scope: "shopee",
    version: 1,
    authorId: "merch-1",
    diffSummary: ["title", "attributes.ram"],
    createdAt: 1733250000000,
  },
];

let mockMappings: ChannelSkuMapping[] = [
  {
    id: "ab111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    productId: PRODUCT_ID,
    channel: "shopee",
    channelSku: "SHP-IP15-128-BLK",
    externalSku: "100234567890",
    createdAt: 1733250000000,
    updatedAt: 1733250000000,
  },
];

let mockPriceLists: PriceList[] = [
  {
    id: "ac111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    name: "Giá mặc định toàn hệ thống",
    scope: {},
    priority: 0,
    entries: [{ sku: "IP15-128-BLK", unitPrice: 21990000, compareAtPrice: 23990000 }],
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
  {
    id: "ac222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    name: "Giá Shopee — chiến dịch 12.12",
    scope: { channel: "shopee" },
    priority: 10,
    effectiveFrom: 1733500000000,
    effectiveTo: 1736200000000,
    entries: [{ sku: "IP15-128-BLK", unitPrice: 20490000, compareAtPrice: 23990000 }],
    createdAt: 1732100000000,
    updatedAt: 1732100000000,
  },
];

let mockRuleSets: ChannelRuleSet[] = [
  {
    id: "ad111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    channel: "shopee",
    requiredFields: ["title", "shortDescription", "media", "channelSku", "price"],
    minMedia: 1,
    requiredAttributes: ["manHinh", "ram"],
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockBatches: PublishBatch[] = [
  {
    id: "ae111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    number: "PUB-0001",
    status: "partially-published",
    items: [
      {
        productId: PRODUCT_ID,
        sku: "IP15-128-BLK",
        channel: "shopee",
        status: "published",
        errors: [],
        warnings: [],
        externalId: "shopee-item-88112233",
        runId: "af111111-1111-4111-8111-111111111111",
        attempts: 1,
        publishedAt: 1734000000000,
        profileVersion: 1,
      },
      {
        productId: PRODUCT2_ID,
        sku: "IP15-64-WHT",
        channel: "shopee",
        status: "failed",
        errors: [
          {
            field: "profile",
            code: "PROFILE_NOT_APPROVED",
            message: "Profile is draft; only approved profiles may be published",
          },
          {
            field: "media",
            code: "REQUIRED_FIELD_MISSING",
            message: "Field media is required by channel shopee and is missing",
          },
        ],
        warnings: [],
        attempts: 1,
        profileVersion: 1,
      },
    ],
    runs: [
      {
        id: "af111111-1111-4111-8111-111111111111",
        kind: "publish",
        itemKeys: [`${PRODUCT_ID}::shopee`, `${PRODUCT2_ID}::shopee`],
        publishedCount: 1,
        failedCount: 1,
        skippedCount: 0,
        createdAt: 1734000000000,
      },
    ],
    createdAt: 1733900000000,
    updatedAt: 1734000000000,
  },
];

const mockCompleteness = (p: {
  shortDescription?: string;
  longDescription?: string;
  media: MediaReference[];
  attributes: Record<string, unknown>;
}): number => {
  let score = 0;
  if (p.shortDescription?.trim()) score += 25;
  if (p.longDescription?.trim()) score += 25;
  if (p.media.length > 0) score += 25;
  if (Object.keys(p.attributes).length > 0) score += 25;
  return score;
};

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
  if (USE_MOCK) return mockDelay(mockPage(mockSets, page, pageSize));
  return pageOf<AttributeSet>(`${base(orgId)}/attribute-sets`, { page, pageSize });
}

export async function getAttributeSet(
  orgId: string,
  setId: string
): Promise<AttributeSet> {
  if (USE_MOCK) {
    return mockDelay(mockSets.find(s => s.id === setId) as AttributeSet);
  }
  return merGet<AttributeSet>(`${base(orgId)}/attribute-sets/${setId}`);
}

export async function createAttributeSet(
  orgId: string,
  body: AttributeSetBody
): Promise<AttributeSet> {
  if (USE_MOCK) {
    const set: AttributeSet = {
      id: `a1000000-0000-4000-8000-${String(mockSets.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockSets = [...mockSets, set];
    return mockDelay(set);
  }
  return merPost<AttributeSet>(`${base(orgId)}/attribute-sets`, body);
}

export async function updateAttributeSet(
  orgId: string,
  setId: string,
  body: Partial<AttributeSetBody>
): Promise<AttributeSet> {
  if (USE_MOCK) {
    mockSets = mockSets.map(s =>
      s.id === setId ? { ...s, ...body, updatedAt: Date.now() } : s
    );
    return mockDelay(mockSets.find(s => s.id === setId) as AttributeSet);
  }
  return merPatch<AttributeSet>(`${base(orgId)}/attribute-sets/${setId}`, body);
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockProfiles.filter(p => !filter.status || p.status === filter.status),
        page,
        pageSize
      )
    );
  }
  return pageOf<ProductProfile>(`${base(orgId)}/profiles`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getProfile(
  orgId: string,
  profileId: string
): Promise<ProductProfile> {
  if (USE_MOCK) {
    return mockDelay(mockProfiles.find(p => p.id === profileId) as ProductProfile);
  }
  return merGet<ProductProfile>(`${base(orgId)}/profiles/${profileId}`);
}

export async function getProfileByProduct(
  orgId: string,
  productId: string
): Promise<ProductProfile> {
  if (USE_MOCK) {
    return mockDelay(
      mockProfiles.find(p => p.productId === productId) as ProductProfile
    );
  }
  return merGet<ProductProfile>(`${base(orgId)}/profiles/by-product/${productId}`);
}

export async function upsertProfile(
  orgId: string,
  body: ProfileBody & { productId: string }
): Promise<ProductProfile> {
  if (USE_MOCK) {
    const existing = mockProfiles.find(p => p.productId === body.productId);
    if (existing) {
      const next: ProductProfile = {
        ...existing,
        ...body,
        attributes: body.attributes ?? existing.attributes,
        media: body.media ?? existing.media,
        version: existing.version + 1,
        updatedAt: Date.now(),
      };
      next.completeness = mockCompleteness(next);
      mockProfiles = mockProfiles.map(p => (p.id === existing.id ? next : p));
      return mockDelay(next);
    }
    const profile: ProductProfile = {
      id: `a2000000-0000-4000-8000-${String(mockProfiles.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      productId: body.productId,
      attributeSetId: body.attributeSetId,
      shortDescription: body.shortDescription,
      longDescription: body.longDescription,
      attributes: body.attributes ?? {},
      media: body.media ?? [],
      status: "draft",
      completeness: 0,
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    profile.completeness = mockCompleteness(profile);
    mockProfiles = [...mockProfiles, profile];
    return mockDelay(profile);
  }
  return merPost<ProductProfile>(`${base(orgId)}/profiles`, body);
}

export async function updateProfile(
  orgId: string,
  profileId: string,
  body: ProfileBody
): Promise<ProductProfile> {
  if (USE_MOCK) {
    mockProfiles = mockProfiles.map(p => {
      if (p.id !== profileId) return p;
      const next = {
        ...p,
        ...body,
        attributes: body.attributes ?? p.attributes,
        media: body.media ?? p.media,
        version: p.version + 1,
        updatedAt: Date.now(),
      };
      next.completeness = mockCompleteness(next);
      return next;
    });
    return mockDelay(mockProfiles.find(p => p.id === profileId) as ProductProfile);
  }
  return merPatch<ProductProfile>(`${base(orgId)}/profiles/${profileId}`, body);
}

async function profileAction(
  orgId: string,
  profileId: string,
  action: "submit" | "approve" | "reject" | "reopen",
  body: Record<string, unknown> = {}
): Promise<ProductProfile> {
  if (USE_MOCK) {
    const status: ProfileStatus =
      action === "submit"
        ? "in-review"
        : action === "approve"
          ? "approved"
          : action === "reject"
            ? "rejected"
            : "draft";
    mockProfiles = mockProfiles.map(p =>
      p.id === profileId
        ? {
            ...p,
            status,
            rejectionReason:
              action === "reject" ? String(body.reason ?? "") : p.rejectionReason,
            version: p.version + 1,
            updatedAt: Date.now(),
          }
        : p
    );
    return mockDelay(mockProfiles.find(p => p.id === profileId) as ProductProfile);
  }
  return merPost<ProductProfile>(
    `${base(orgId)}/profiles/${profileId}/${action}`,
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
  if (USE_MOCK) {
    const existing = mockChannelProfiles.find(
      c => c.profileId === profileId && c.channel === channel
    );
    if (existing) {
      const next: ChannelProfile = {
        ...existing,
        ...body,
        attributes: body.attributes ?? existing.attributes,
        version: existing.version + 1,
        updatedAt: Date.now(),
      };
      mockChannelProfiles = mockChannelProfiles.map(c =>
        c.id === existing.id ? next : c
      );
      return mockDelay(next);
    }
    const master = mockProfiles.find(p => p.id === profileId);
    const layer: ChannelProfile = {
      id: `a6000000-0000-4000-8000-${String(mockChannelProfiles.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      profileId,
      productId: master?.productId ?? "",
      channel,
      ...body,
      attributes: body.attributes ?? {},
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockChannelProfiles = [...mockChannelProfiles, layer];
    return mockDelay(layer);
  }
  return merPut<ChannelProfile>(
    `${base(orgId)}/profiles/${profileId}/channels/${channel}`,
    body
  );
}

export async function getChannelProfile(
  orgId: string,
  profileId: string,
  channel: string
): Promise<EffectiveChannelProfile> {
  if (USE_MOCK) {
    const profile = mockProfiles.find(p => p.id === profileId) as ProductProfile;
    const layer = mockChannelProfiles.find(
      c => c.profileId === profileId && c.channel === channel
    );
    return mockDelay({
      profile,
      channelProfile: layer,
      effective: {
        title: layer?.title,
        shortDescription: layer?.shortDescription ?? profile.shortDescription,
        longDescription: layer?.longDescription ?? profile.longDescription,
        attributes: { ...profile.attributes, ...(layer?.attributes ?? {}) },
        media: layer?.media ?? profile.media,
      },
    });
  }
  return merGet<EffectiveChannelProfile>(
    `${base(orgId)}/profiles/${profileId}/channels/${channel}`
  );
}

export async function listProfileVersions(
  orgId: string,
  profileId: string
): Promise<ProfileVersion[]> {
  if (USE_MOCK) {
    return mockDelay(mockVersions.filter(v => v.profileId === profileId));
  }
  const data: any = await merGet<any>(
    `${base(orgId)}/profiles/${profileId}/versions`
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockMappings.filter(
          m =>
            (!filter.channel || m.channel === filter.channel) &&
            (!filter.productId || m.productId === filter.productId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<ChannelSkuMapping>(`${base(orgId)}/channel-sku-mappings`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function setChannelSkuMapping(
  orgId: string,
  body: ChannelSkuMappingBody
): Promise<ChannelSkuMapping> {
  if (USE_MOCK) {
    const existing = mockMappings.find(
      m => m.productId === body.productId && m.channel === body.channel
    );
    if (existing) {
      const next = { ...existing, ...body, updatedAt: Date.now() };
      mockMappings = mockMappings.map(m => (m.id === existing.id ? next : m));
      return mockDelay(next);
    }
    const mapping: ChannelSkuMapping = {
      id: `ab000000-0000-4000-8000-${String(mockMappings.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockMappings = [...mockMappings, mapping];
    return mockDelay(mapping);
  }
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
  if (USE_MOCK) return mockDelay(mockPage(mockPriceLists, page, pageSize));
  return pageOf<PriceList>(`${base(orgId)}/price-lists`, { page, pageSize });
}

export async function getPriceList(
  orgId: string,
  listId: string
): Promise<PriceList> {
  if (USE_MOCK) {
    return mockDelay(mockPriceLists.find(l => l.id === listId) as PriceList);
  }
  return merGet<PriceList>(`${base(orgId)}/price-lists/${listId}`);
}

export async function createPriceList(
  orgId: string,
  body: PriceListBody
): Promise<PriceList> {
  if (USE_MOCK) {
    const list: PriceList = {
      id: `ac000000-0000-4000-8000-${String(mockPriceLists.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      name: body.name,
      scope: body.scope ?? {},
      priority: body.priority ?? 0,
      effectiveFrom: body.effectiveFrom,
      effectiveTo: body.effectiveTo,
      entries: body.entries,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockPriceLists = [...mockPriceLists, list];
    return mockDelay(list);
  }
  return merPost<PriceList>(`${base(orgId)}/price-lists`, body);
}

export async function updatePriceList(
  orgId: string,
  listId: string,
  body: Partial<PriceListBody>
): Promise<PriceList> {
  if (USE_MOCK) {
    mockPriceLists = mockPriceLists.map(l =>
      l.id === listId ? { ...l, ...body, updatedAt: Date.now() } : l
    );
    return mockDelay(mockPriceLists.find(l => l.id === listId) as PriceList);
  }
  return merPatch<PriceList>(`${base(orgId)}/price-lists/${listId}`, body);
}

export async function deletePriceList(
  orgId: string,
  listId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockPriceLists = mockPriceLists.filter(l => l.id !== listId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/price-lists/${listId}`);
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
  if (USE_MOCK) {
    const at = query.at ?? Date.now();
    const candidates = mockPriceLists
      .filter(l => l.entries.some(e => e.sku === query.sku))
      .filter(l => !l.scope.channel || l.scope.channel === query.channel)
      .filter(l => !l.scope.branchId || l.scope.branchId === query.branchId)
      .filter(l => !l.scope.segmentId || l.scope.segmentId === query.segmentId)
      .filter(
        l =>
          (l.effectiveFrom === undefined || l.effectiveFrom <= at) &&
          (l.effectiveTo === undefined || at <= l.effectiveTo)
      )
      .sort((a, b) => b.priority - a.priority);
    const winner = candidates[0];
    if (!winner) throw new Error(`Không có bảng giá nào hiệu lực cho SKU ${query.sku}.`);
    const entry = winner.entries.find(e => e.sku === query.sku) as PriceListEntry;
    return mockDelay({
      sku: query.sku,
      unitPrice: entry.unitPrice,
      compareAtPrice: entry.compareAtPrice,
      priceListId: winner.id,
      priceListName: winner.name,
      priority: winner.priority,
      scope: winner.scope,
      resolvedAt: at,
    });
  }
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
  if (USE_MOCK) return mockDelay([...mockRuleSets]);
  const data: any = await merGet<any>(`${base(orgId)}/channel-rule-sets`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getChannelRuleSet(
  orgId: string,
  channel: string
): Promise<ChannelRuleSet> {
  if (USE_MOCK) {
    return mockDelay(mockRuleSets.find(r => r.channel === channel) as ChannelRuleSet);
  }
  return merGet<ChannelRuleSet>(`${base(orgId)}/channel-rule-sets/${channel}`);
}

export async function upsertChannelRuleSet(
  orgId: string,
  channel: string,
  body: ChannelRuleSetBody
): Promise<ChannelRuleSet> {
  if (USE_MOCK) {
    const existing = mockRuleSets.find(r => r.channel === channel);
    if (existing) {
      const next = { ...existing, ...body, updatedAt: Date.now() };
      mockRuleSets = mockRuleSets.map(r => (r.id === existing.id ? next : r));
      return mockDelay(next);
    }
    const ruleSet: ChannelRuleSet = {
      id: `ad000000-0000-4000-8000-${String(mockRuleSets.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      channel,
      requiredFields: body.requiredFields ?? [],
      minMedia: body.minMedia ?? 0,
      requiredAttributes: body.requiredAttributes ?? [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockRuleSets = [...mockRuleSets, ruleSet];
    return mockDelay(ruleSet);
  }
  return merPut<ChannelRuleSet>(
    `${base(orgId)}/channel-rule-sets/${channel}`,
    body
  );
}

// ── Bulk publishing (PIM-05) ───────────────────────────────────────────────
export interface PublishItemInput {
  productId: string;
  sku: string;
  channel: string;
}

const mockValidateItem = (item: PublishItemInput): PublishItem => {
  const profile = mockProfiles.find(p => p.productId === item.productId);
  const errors: PublishFieldIssue[] = [];
  if (!profile) {
    errors.push({
      field: "profile",
      code: "PROFILE_NOT_FOUND",
      message: "Product has no PIM profile",
    });
    return { ...item, status: "failed", errors, warnings: [], attempts: 0 };
  }
  if (profile.status !== "approved") {
    errors.push({
      field: "profile",
      code: "PROFILE_NOT_APPROVED",
      message: `Profile is ${profile.status}; only approved profiles may be published`,
    });
  }
  const rules = mockRuleSets.find(r => r.channel === item.channel);
  if (rules?.requiredFields.includes("media") && profile.media.length < rules.minMedia) {
    errors.push({
      field: "media",
      code: "REQUIRED_FIELD_MISSING",
      message: `Field media is required by channel ${item.channel} and is missing`,
    });
  }
  return {
    ...item,
    status: errors.length > 0 ? "failed" : "pending",
    errors,
    warnings: [],
    attempts: 0,
    profileVersion: profile.version,
  };
};

export async function previewPublish(
  orgId: string,
  items: PublishItemInput[]
): Promise<PublishPreview> {
  if (USE_MOCK) {
    const validated = items.map(mockValidateItem);
    return mockDelay({
      items: validated,
      validCount: validated.filter(i => i.errors.length === 0).length,
      errorCount: validated.reduce((sum, i) => sum + i.errors.length, 0),
    });
  }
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
  if (USE_MOCK) {
    const batch: PublishBatch = {
      id: `ae000000-0000-4000-8000-${String(mockBatches.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `PUB-${String(mockBatches.length + 1).padStart(4, "0")}`,
      status: "previewed",
      items: body.items.map(i =>
        mockValidateItem({ productId: i.productId, sku: i.sku, channel: i.channel })
      ),
      runs: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockBatches = [...mockBatches, batch];
    return mockDelay(batch);
  }
  return merPost<PublishBatch>(`${base(orgId)}/publish-batches`, body);
}

export async function listPublishBatches(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PublishBatch>> {
  if (USE_MOCK) return mockDelay(mockPage(mockBatches, page, pageSize));
  return pageOf<PublishBatch>(`${base(orgId)}/publish-batches`, { page, pageSize });
}

export async function getPublishBatch(
  orgId: string,
  batchId: string
): Promise<PublishBatch> {
  if (USE_MOCK) {
    return mockDelay(mockBatches.find(b => b.id === batchId) as PublishBatch);
  }
  return merGet<PublishBatch>(`${base(orgId)}/publish-batches/${batchId}`);
}

const mockRunBatch = (
  batchId: string,
  kind: "publish" | "resend",
  onlyProductIds?: string[]
): PublishBatch => {
  const batch = mockBatches.find(b => b.id === batchId) as PublishBatch;
  const run: PublishRun = {
    id: `af000000-0000-4000-8000-${String(batch.runs.length + 1).padStart(12, "0")}`,
    kind,
    itemKeys: [],
    publishedCount: 0,
    failedCount: 0,
    skippedCount: 0,
    createdAt: Date.now(),
  };
  const items = batch.items.map(item => {
    const targeted =
      kind === "publish"
        ? item.status === "pending"
        : item.status === "failed" &&
          (!onlyProductIds || onlyProductIds.includes(item.productId));
    if (!targeted) {
      if (item.status === "published") run.skippedCount += 1;
      return item;
    }
    run.itemKeys.push(`${item.productId}::${item.channel}`);
    const revalidated = mockValidateItem(item);
    if (revalidated.errors.length === 0) {
      run.publishedCount += 1;
      return {
        ...item,
        status: "published" as const,
        errors: [],
        externalId: `${item.channel}-item-${Math.floor(10000000 + Math.random() * 89999999)}`,
        runId: run.id,
        attempts: item.attempts + 1,
        publishedAt: Date.now(),
      };
    }
    run.failedCount += 1;
    return { ...item, errors: revalidated.errors, attempts: item.attempts + 1, runId: run.id };
  });
  const published = items.filter(i => i.status === "published").length;
  const next: PublishBatch = {
    ...batch,
    items,
    runs: [...batch.runs, run],
    status:
      published === items.length
        ? "published"
        : published > 0
          ? "partially-published"
          : "previewed",
    updatedAt: Date.now(),
  };
  mockBatches = mockBatches.map(b => (b.id === batchId ? next : b));
  return next;
};

export async function publishBatch(
  orgId: string,
  batchId: string
): Promise<PublishBatch> {
  if (USE_MOCK) return mockDelay(mockRunBatch(batchId, "publish"));
  return merPost<PublishBatch>(`${base(orgId)}/publish-batches/${batchId}/publish`, {});
}

export async function resendPublishBatch(
  orgId: string,
  batchId: string,
  productIds?: string[]
): Promise<PublishBatch> {
  if (USE_MOCK) return mockDelay(mockRunBatch(batchId, "resend", productIds));
  return merPost<PublishBatch>(`${base(orgId)}/publish-batches/${batchId}/resend`, {
    productIds,
  });
}
