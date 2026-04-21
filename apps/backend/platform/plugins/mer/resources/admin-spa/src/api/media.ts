import apiClient from './client'
import { toListResult } from './helpers'
import type { MediaAlbum, MediaFile, MerApiEnvelope, MerListResult, PaginationParams } from '@/types'

export const mediaApi = {
  async getAlbums(params: PaginationParams = {}): Promise<MerListResult<MediaAlbum>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/media/albums', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        q: params.q ?? params.search,
      },
    })

    return toListResult<MediaAlbum>(response)
  },

  async getFiles(params: PaginationParams = {}): Promise<MerListResult<MediaFile>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/media/files', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        q: params.q ?? params.search,
        album_id: params.album_id,
      },
    })

    return toListResult<MediaFile>(response)
  },
}
