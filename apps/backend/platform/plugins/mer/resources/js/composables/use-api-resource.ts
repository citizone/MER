import { computed, ref } from 'vue'

type JsonObject = Record<string, any>

export interface ApiEnvelope<T = any> {
    success?: boolean
    message?: string
    data?: T
    [key: string]: any
}

export interface ApiResourceClient {
    get: <T = any>(path: string, requireAuth?: boolean) => Promise<ApiEnvelope<T>>
    post: <T = any>(path: string, payload: JsonObject, requireAuth?: boolean) => Promise<ApiEnvelope<T>>
    put: <T = any>(path: string, payload: JsonObject, requireAuth?: boolean) => Promise<ApiEnvelope<T>>
    delete: <T = any>(path: string, requireAuth?: boolean) => Promise<ApiEnvelope<T>>
}

export interface PaginatedPayload<T = any> {
    items: T[]
    page: number
    per_page: number
    total: number
    last_page: number
}

export type ApiDataState = 'idle' | 'loading' | 'ready' | 'empty' | 'error'

interface ResourceListResult<T = any> {
    envelope: ApiEnvelope<JsonObject>
    payload: PaginatedPayload<T>
    filters: JsonObject
    resource: JsonObject
}

function toNumber(value: any, fallback = 0): number {
    const parsed = Number(value)

    return Number.isFinite(parsed) ? parsed : fallback
}

function buildQuery(params: Record<string, any>): string {
    const search = new URLSearchParams()

    Object.entries(params).forEach(([key, value]) => {
        if (value === null || value === undefined) {
            return
        }

        const normalized = String(value).trim()

        if (normalized === '') {
            return
        }

        search.set(key, normalized)
    })

    const serialized = search.toString()

    return serialized === '' ? '' : `?${serialized}`
}

function asObject(value: unknown): JsonObject {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return {}
    }

    return value as JsonObject
}

export function normalizeApiErrorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message
    }

    return String(error || 'Unknown API error')
}

export function normalizePaginatedPayload<T = any>(payload: any): PaginatedPayload<T> {
    if (Array.isArray(payload)) {
        return {
            items: payload as T[],
            page: 1,
            per_page: payload.length,
            total: payload.length,
            last_page: 1,
        }
    }

    const envelope = asObject(payload)
    const nestedData = asObject(envelope.data)
    const data = Object.keys(nestedData).length > 0 ? nestedData : envelope

    const envelopeMeta = asObject(envelope.meta)
    const dataMeta = asObject(data.meta)
    const dataPagination = asObject(dataMeta.pagination)
    const envelopePagination = asObject(envelopeMeta.pagination)
    const paginationMeta =
        Object.keys(dataPagination).length > 0
            ? dataPagination
            : Object.keys(envelopePagination).length > 0
              ? envelopePagination
              : Object.keys(dataMeta).length > 0
                ? dataMeta
                : envelopeMeta

    const rawItems = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.data)
          ? data.data
          : Array.isArray(envelope.items)
            ? envelope.items
            : Array.isArray(envelope.data)
              ? envelope.data
              : []

    const items = Array.isArray(rawItems) ? (rawItems as T[]) : []
    const page = toNumber(data.page ?? envelope.page ?? paginationMeta.current_page ?? paginationMeta.page, 1)
    const perPage = toNumber(data.per_page ?? envelope.per_page ?? paginationMeta.per_page, items.length || 20)
    const total = toNumber(data.total ?? envelope.total ?? paginationMeta.total, items.length)
    const lastPage = toNumber(
        data.last_page ?? envelope.last_page ?? paginationMeta.last_page,
        Math.max(1, Math.ceil(total / Math.max(perPage, 1)))
    )

    return {
        items,
        page: Math.max(1, page),
        per_page: Math.max(1, perPage),
        total: Math.max(0, total),
        last_page: Math.max(1, lastPage),
    }
}

export function useApiResource(client: ApiResourceClient) {
    const loading = ref(false)
    const error = ref('')
    const message = ref('')
    const state = ref<ApiDataState>('idle')

    const setReadyState = (itemsLength: number): void => {
        state.value = itemsLength > 0 ? 'ready' : 'empty'
    }

    const run = async <T = JsonObject>(
        request: () => Promise<ApiEnvelope<T>>,
        options?: { emptyWhen?: (response: ApiEnvelope<T>) => boolean }
    ): Promise<ApiEnvelope<T> | null> => {
        loading.value = true
        error.value = ''
        message.value = ''
        state.value = 'loading'

        try {
            const response = await request()
            message.value = String(response.message || '').trim()

            if (options?.emptyWhen) {
                state.value = options.emptyWhen(response) ? 'empty' : 'ready'
            } else {
                state.value = 'ready'
            }

            return response
        } catch (requestError) {
            error.value = normalizeApiErrorMessage(requestError)
            state.value = 'error'

            return null
        } finally {
            loading.value = false
        }
    }

    const list = async <T = JsonObject>(
        resource: string,
        query: Record<string, any> = {},
        requireAuth = true
    ): Promise<ResourceListResult<T> | null> => {
        const resourceKey = String(resource || '').trim()

        if (resourceKey === '') {
            error.value = 'Missing resource key for list()'
            state.value = 'error'

            return null
        }

        const queryParams: Record<string, any> = {
            search: query.search ?? query.q ?? '',
            page: query.page ?? 1,
            per_page: query.per_page ?? 20,
            sort_by: query.sort_by ?? '',
            sort_direction: query.sort_direction ?? '',
        }

        Object.entries(query).forEach(([key, value]) => {
            queryParams[key] = value
        })
        delete queryParams.q

        const queryString = buildQuery(queryParams)
        const response = await run<JsonObject>(
            () => client.get<JsonObject>(`/admin-hub/resources/${resourceKey}${queryString}`, requireAuth),
            {
                emptyWhen: (envelope) => normalizePaginatedPayload<T>(envelope.data).items.length === 0,
            }
        )

        if (!response) {
            return null
        }

        const responseData = asObject(response.data)
        const payload = normalizePaginatedPayload<T>(responseData)
        setReadyState(payload.items.length)

        return {
            envelope: response,
            payload,
            filters: asObject(responseData.filters),
            resource: asObject(responseData.resource),
        }
    }

    const show = async <T = JsonObject>(
        resource: string,
        id: number | string,
        requireAuth = true
    ): Promise<ApiEnvelope<T> | null> => {
        const resourceKey = String(resource || '').trim()
        const normalizedId = toNumber(id, 0)

        if (resourceKey === '' || normalizedId <= 0) {
            error.value = 'Invalid resource/id for show()'
            state.value = 'error'

            return null
        }

        return run<T>(() => client.get<T>(`/admin-hub/resources/${resourceKey}/${normalizedId}`, requireAuth))
    }

    const store = async <T = JsonObject>(
        resource: string,
        payload: JsonObject,
        requireAuth = true
    ): Promise<ApiEnvelope<T> | null> => {
        const resourceKey = String(resource || '').trim()

        if (resourceKey === '') {
            error.value = 'Missing resource key for store()'
            state.value = 'error'

            return null
        }

        return run<T>(() => client.post<T>(`/admin-hub/resources/${resourceKey}`, payload, requireAuth))
    }

    const update = async <T = JsonObject>(
        resource: string,
        id: number | string,
        payload: JsonObject,
        requireAuth = true
    ): Promise<ApiEnvelope<T> | null> => {
        const resourceKey = String(resource || '').trim()
        const normalizedId = toNumber(id, 0)

        if (resourceKey === '' || normalizedId <= 0) {
            error.value = 'Invalid resource/id for update()'
            state.value = 'error'

            return null
        }

        return run<T>(() => client.put<T>(`/admin-hub/resources/${resourceKey}/${normalizedId}`, payload, requireAuth))
    }

    const destroy = async <T = JsonObject>(
        resource: string,
        id: number | string,
        requireAuth = true
    ): Promise<ApiEnvelope<T> | null> => {
        const resourceKey = String(resource || '').trim()
        const normalizedId = toNumber(id, 0)

        if (resourceKey === '' || normalizedId <= 0) {
            error.value = 'Invalid resource/id for destroy()'
            state.value = 'error'

            return null
        }

        return run<T>(() => client.delete<T>(`/admin-hub/resources/${resourceKey}/${normalizedId}`, requireAuth))
    }

    const bulk = async <T = JsonObject>(
        resource: string,
        payload: JsonObject,
        requireAuth = true
    ): Promise<ApiEnvelope<T> | null> => {
        const resourceKey = String(resource || '').trim()

        if (resourceKey === '') {
            error.value = 'Missing resource key for bulk()'
            state.value = 'error'

            return null
        }

        return run<T>(() => client.post<T>(`/admin-hub/resources/${resourceKey}/bulk`, payload, requireAuth))
    }

    const resetState = (): void => {
        error.value = ''
        message.value = ''
        loading.value = false
        state.value = 'idle'
    }

    return {
        loading,
        error,
        message,
        state: computed(() => state.value),
        run,
        list,
        show,
        store,
        update,
        destroy,
        bulk,
        resetState,
    }
}
