import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type {
  BlogCategory,
  BlogPost,
  BlogReport,
  BlogSettings,
  BlogTag,
  MerApiEnvelope,
  MerListResult,
  PaginationParams,
} from '@/types'

export interface BlogManagePayload {
  category: 'event' | 'health'
  title: string
  excerpt?: string
  content?: string
  thumbnail?: string
  featured?: boolean
  status?: 'published' | 'draft' | 'pending'
  slug?: string
  tags?: string[]
  category_ids?: number[]
  tag_ids?: number[]
  author?: string
  published_at?: string
}

export interface BlogCategoryPayload {
  name: string
  slug?: string
  description?: string
  parent_id?: number | null
  status?: 'published' | 'draft' | 'pending'
}

export interface BlogTagPayload {
  name: string
  slug?: string
  description?: string
  parent_id?: number | null
  status?: 'published' | 'draft' | 'pending'
}

export interface BlogSettingsPayload {
  eventCategorySlug?: string
  healthCategorySlug?: string
  defaultPerPage?: number
  maxPerPage?: number
  recentPerPage?: number
  defaultAuthor?: string
  cacheTtl?: number
  notes?: string
}

interface BlogsPayload {
  items: BlogPost[]
  page: number
  per_page: number
  total: number
  last_page: number
}

function normalizePublicItems(items: Array<Record<string, unknown>>): BlogPost[] {
  return items.map((item) => ({
    id: String(item.id ?? ''),
    title: String(item.title ?? ''),
    slug: String(item.slug ?? ''),
    excerpt: String(item.excerpt ?? ''),
    content: String(item.content ?? ''),
    thumbnail: String(item.thumbnail ?? ''),
    category: String(item.category ?? 'event'),
    author: String(item.author ?? item.author_name ?? ''),
    featured: Boolean(item.featured ?? item.is_featured),
    status: String(item.status ?? ''),
    publishedAt: String(item.publishedAt ?? item.published_at ?? ''),
    views: Number(item.views ?? 0),
  }))
}

export const blogApi = {
  async getAll(params: PaginationParams = {}): Promise<MerListResult<BlogPost>> {
    try {
      const response = await apiClient.get<MerApiEnvelope<BlogsPayload | BlogPost[]>>('/blogs/all', {
        params: {
          category: params.category,
          page: params.page,
          per_page: params.per_page ?? params.perPage,
          q: params.search ?? params.q,
          status: params.status,
          featured: params.featured,
        },
      })

      return toListResult<BlogPost>(response)
    } catch {
      const category = params.category || 'event'

      const response = await apiClient.get<MerApiEnvelope<BlogsPayload>>('/blogs', {
        params: {
          category,
          page: params.page,
          per_page: params.per_page ?? params.perPage,
          q: params.search ?? params.q,
        },
      })

      const payload = ensureData(response)
      const normalized = normalizePublicItems(
        (payload.items || []) as unknown as Array<Record<string, unknown>>
      )

      return {
        items: normalized,
        page: Number(payload.page || 1),
        per_page: Number(payload.per_page || 20),
        total: Number(payload.total || normalized.length),
        last_page: Number(payload.last_page || 1),
      }
    }
  },

  async getById(id: number): Promise<BlogPost> {
    const response = await apiClient.get<MerApiEnvelope<BlogPost>>(`/blogs/id/${id}`)
    return ensureData(response)
  },

  async create(payload: BlogManagePayload): Promise<BlogPost> {
    const response = await apiClient.post<MerApiEnvelope<BlogPost>>('/blogs/post', payload)
    return ensureData(response)
  },

  async update(id: number, payload: Partial<BlogManagePayload>): Promise<BlogPost> {
    const response = await apiClient.put<MerApiEnvelope<BlogPost>>(`/blogs/post/${id}`, payload)
    return ensureData(response)
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/blogs/post/${id}`)
  },

  async getCategories(params: PaginationParams = {}): Promise<MerListResult<BlogCategory>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/blog-categories', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
        status: params.status,
        parent_id: params.parent_id,
      },
    })

    return toListResult<BlogCategory>(response)
  },

  async getCategoryById(id: number): Promise<BlogCategory> {
    const response = await apiClient.get<MerApiEnvelope<BlogCategory>>(`/blog-categories/${id}`)
    return ensureData(response)
  },

  async createCategory(payload: BlogCategoryPayload): Promise<BlogCategory> {
    const response = await apiClient.post<MerApiEnvelope<BlogCategory>>('/blog-categories', payload)
    return ensureData(response)
  },

  async updateCategory(id: number, payload: Partial<BlogCategoryPayload>): Promise<BlogCategory> {
    const response = await apiClient.put<MerApiEnvelope<BlogCategory>>(`/blog-categories/${id}`, payload)
    return ensureData(response)
  },

  async deleteCategory(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/blog-categories/${id}`)
  },

  async getTags(params: PaginationParams = {}): Promise<MerListResult<BlogTag>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/blog-tags', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
        status: params.status,
        parent_id: params.parent_id,
      },
    })

    return toListResult<BlogTag>(response)
  },

  async getTagById(id: number): Promise<BlogTag> {
    const response = await apiClient.get<MerApiEnvelope<BlogTag>>(`/blog-tags/${id}`)
    return ensureData(response)
  },

  async createTag(payload: BlogTagPayload): Promise<BlogTag> {
    const response = await apiClient.post<MerApiEnvelope<BlogTag>>('/blog-tags', payload)
    return ensureData(response)
  },

  async updateTag(id: number, payload: Partial<BlogTagPayload>): Promise<BlogTag> {
    const response = await apiClient.put<MerApiEnvelope<BlogTag>>(`/blog-tags/${id}`, payload)
    return ensureData(response)
  },

  async deleteTag(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/blog-tags/${id}`)
  },

  async getReports(): Promise<BlogReport> {
    const response = await apiClient.get<MerApiEnvelope<BlogReport>>('/blog-reports')
    return ensureData(response)
  },

  async getSettings(): Promise<BlogSettings> {
    const response = await apiClient.get<MerApiEnvelope<BlogSettings>>('/blogs/settings')
    return ensureData(response)
  },

  async updateSettings(payload: BlogSettingsPayload): Promise<BlogSettings> {
    const response = await apiClient.put<MerApiEnvelope<BlogSettings>>('/blogs', payload)
    return ensureData(response)
  },
}
