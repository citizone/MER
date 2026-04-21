import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type { MerApiEnvelope, MerListResult, PaginationParams } from '@/types'

export interface MerIamRole {
  id: number
  name: string
  slug: string
  description?: string | null
  is_system?: boolean
}

export interface MerIamPermission {
  id: number
  name: string
  flag: string
  group_name?: string | null
}

export interface MerIamUserAcl {
  id: number
  email: string
  full_name: string
  status: string
  legacy_role: string
  roles: MerIamRole[]
  permissions: MerIamPermission[]
}

interface EffectivePermissionsPayload {
  user: MerIamUserAcl
  effective_permissions: MerIamPermission[]
}

export const iamApi = {
  async getRoles(params: PaginationParams = {}): Promise<MerListResult<MerIamRole>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/admin/roles', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
      },
    })

    return toListResult<MerIamRole>(response)
  },

  async getPermissions(params: PaginationParams = {}): Promise<MerListResult<MerIamPermission>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/admin/permissions', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
      },
    })

    return toListResult<MerIamPermission>(response)
  },

  async getUserEffectivePermissions(userId: number): Promise<EffectivePermissionsPayload> {
    const response = await apiClient.get<MerApiEnvelope<EffectivePermissionsPayload>>(
      `/admin/users/${userId}/permissions/effective`
    )

    return ensureData(response)
  },

  async updateUserRoles(userId: number, roleIds: number[]): Promise<MerIamUserAcl> {
    const response = await apiClient.patch<MerApiEnvelope<MerIamUserAcl>>(`/admin/users/${userId}/roles`, {
      role_ids: roleIds,
    })

    return ensureData(response)
  },

  async updateUserPermissions(userId: number, permissionIds: number[]): Promise<MerIamUserAcl> {
    const response = await apiClient.patch<MerApiEnvelope<MerIamUserAcl>>(`/admin/users/${userId}/permissions`, {
      permission_ids: permissionIds,
    })

    return ensureData(response)
  },
}
