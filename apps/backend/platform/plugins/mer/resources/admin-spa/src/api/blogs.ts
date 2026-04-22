import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type { BlogPost, MerApiEnvelope, MerListResult, PaginationParams } from '@/types'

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
}
