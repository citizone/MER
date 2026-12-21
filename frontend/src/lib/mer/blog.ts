import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// Blog API surface over content-cms (BLOG-01): posts are content
// entries (schema fields per content type) carrying first-class blog
// presentation — categories, tags, featured flag/image, excerpt and
// SEO — edited by the Botble-style post editor. Categories and tags
// are their own tenant-scoped lists with permalinks and SEO.
// ─────────────────────────────────────────────────────────────────────────────

export type EntryStatus = "draft" | "in_review" | "published" | "archived";
export type ContentFieldType =
  | "text"
  | "richtext"
  | "number"
  | "boolean"
  | "date"
  | "select"
  | "media";

export interface ContentFieldDefinition {
  key: string;
  label: string;
  type: ContentFieldType;
  required: boolean;
  options?: string[];
}

export interface ContentType {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  fields: ContentFieldDefinition[];
  createdAt: number;
  updatedAt: number;
}

export interface EntrySeo {
  title?: string;
  description?: string;
  image?: string;
  index?: boolean;
}

export interface BlogEntry {
  id: string;
  tenantId: string;
  typeCode: string;
  slug: string;
  title: string;
  locale: string;
  fields: Record<string, unknown>;
  status: EntryStatus;
  categoryIds?: string[];
  tagIds?: string[];
  relatedProductIds?: string[];
  isFeatured?: boolean;
  featuredImage?: string;
  excerpt?: string;
  seo?: EntrySeo;
  publishedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface BlogCategory {
  id: string;
  tenantId: string;
  parentId?: string;
  slug: string;
  name: string;
  description?: string;
  image?: string;
  seo?: EntrySeo;
  createdAt: number;
  updatedAt: number;
}

export interface BlogTag {
  id: string;
  tenantId: string;
  slug: string;
  name: string;
  description?: string;
  image?: string;
  seo?: EntrySeo;
  createdAt: number;
  updatedAt: number;
}

export interface BlogEntryBody {
  typeCode?: string;
  slug?: string;
  title?: string;
  locale?: string;
  fields?: Record<string, unknown>;
  categoryIds?: string[];
  tagIds?: string[];
  relatedProductIds?: string[];
  isFeatured?: boolean;
  featuredImage?: string;
  excerpt?: string;
  seo?: EntrySeo;
}

export interface BlogCategoryBody {
  name?: string;
  slug?: string;
  parentId?: string | null;
  description?: string;
  image?: string;
  seo?: EntrySeo;
}

export interface BlogTagBody {
  name?: string;
  slug?: string;
  description?: string;
  image?: string;
  seo?: EntrySeo;
}

const base = (orgId: string) => `/orgs/${orgId}/content-cms`;

export const blogOrgId = (): string => getDefaultOrgId();

function asList<T>(data: any): T[] {
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listContentTypes(orgId: string): Promise<ContentType[]> {
  return asList<ContentType>(await merGet<any>(`${base(orgId)}/types`));
}

export async function listBlogEntries(
  orgId: string,
  filter: {
    typeCode?: string;
    status?: EntryStatus;
    locale?: string;
    search?: string;
    categoryId?: string;
    tagId?: string;
    featured?: boolean;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<BlogEntry>> {
  const data: any = await merGet<any>(`${base(orgId)}/entries`, {
    params: { ...filter, page, pageSize },
  });
  const items: BlogEntry[] = data?.items ?? asList<BlogEntry>(data);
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

export async function getBlogEntry(
  orgId: string,
  entryId: string
): Promise<BlogEntry> {
  return merGet<BlogEntry>(`${base(orgId)}/entries/${encodeURIComponent(entryId)}`);
}

export async function createBlogEntry(
  orgId: string,
  body: BlogEntryBody
): Promise<BlogEntry> {
  return merPost<BlogEntry>(`${base(orgId)}/entries`, body);
}

export async function updateBlogEntry(
  orgId: string,
  entryId: string,
  body: BlogEntryBody
): Promise<BlogEntry> {
  return merPatch<BlogEntry>(`${base(orgId)}/entries/${encodeURIComponent(entryId)}`, body);
}

export async function transitionBlogEntry(
  orgId: string,
  entryId: string,
  to: EntryStatus
): Promise<BlogEntry> {
  return merPost<BlogEntry>(`${base(orgId)}/entries/${encodeURIComponent(entryId)}/transition`, {
    to,
  });
}

export async function listBlogCategories(
  orgId: string
): Promise<BlogCategory[]> {
  return asList<BlogCategory>(await merGet<any>(`${base(orgId)}/categories`));
}

export async function createBlogCategory(
  orgId: string,
  body: BlogCategoryBody
): Promise<BlogCategory> {
  return merPost<BlogCategory>(`${base(orgId)}/categories`, body);
}

export async function updateBlogCategory(
  orgId: string,
  categoryId: string,
  body: BlogCategoryBody
): Promise<BlogCategory> {
  return merPatch<BlogCategory>(
    `${base(orgId)}/categories/${encodeURIComponent(categoryId)}`,
    body
  );
}

export async function deleteBlogCategory(
  orgId: string,
  categoryId: string
): Promise<BlogCategory> {
  return merDelete<BlogCategory>(`${base(orgId)}/categories/${encodeURIComponent(categoryId)}`);
}

export async function listBlogTags(orgId: string): Promise<BlogTag[]> {
  return asList<BlogTag>(await merGet<any>(`${base(orgId)}/tags`));
}

export async function createBlogTag(
  orgId: string,
  body: BlogTagBody
): Promise<BlogTag> {
  return merPost<BlogTag>(`${base(orgId)}/tags`, body);
}

export async function updateBlogTag(
  orgId: string,
  tagId: string,
  body: BlogTagBody
): Promise<BlogTag> {
  return merPatch<BlogTag>(`${base(orgId)}/tags/${encodeURIComponent(tagId)}`, body);
}

export async function deleteBlogTag(
  orgId: string,
  tagId: string
): Promise<BlogTag> {
  return merDelete<BlogTag>(`${base(orgId)}/tags/${encodeURIComponent(tagId)}`);
}
