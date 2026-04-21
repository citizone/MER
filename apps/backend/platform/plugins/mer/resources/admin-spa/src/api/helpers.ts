import type { AxiosResponse } from 'axios'
import type { MerApiEnvelope, MerListResult } from '@/types'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function toEnvelope<T>(input: AxiosResponse<MerApiEnvelope<T>> | MerApiEnvelope<T>): MerApiEnvelope<T> {
  if (isObject(input) && 'data' in input && 'status' in input) {
    return (input as AxiosResponse<MerApiEnvelope<T>>).data
  }

  return input as MerApiEnvelope<T>
}

export function ensureData<T>(input: AxiosResponse<MerApiEnvelope<T>> | MerApiEnvelope<T>): T {
  return toEnvelope(input).data
}

export function toListResult<T>(
  input: AxiosResponse<MerApiEnvelope<unknown>> | MerApiEnvelope<unknown>
): MerListResult<T> {
  const envelope = toEnvelope(input)
  const payload = envelope.data

  if (isObject(payload) && Array.isArray(payload.items)) {
    return {
      items: payload.items as T[],
      page: Number(payload.page ?? envelope.page ?? 1),
      per_page: Number(payload.per_page ?? envelope.per_page ?? 20),
      total: Number(payload.total ?? envelope.total ?? payload.items.length),
      last_page: Number(payload.last_page ?? envelope.last_page ?? 1),
    }
  }

  if (Array.isArray(payload)) {
    return {
      items: payload as T[],
      page: Number(envelope.page ?? 1),
      per_page: Number(envelope.per_page ?? (payload.length || 20)),
      total: Number(envelope.total ?? payload.length),
      last_page: Number(envelope.last_page ?? 1),
    }
  }

  const singleItem = payload as T

  return {
    items: singleItem ? [singleItem] : [],
    page: Number(envelope.page ?? 1),
    per_page: Number(envelope.per_page ?? 1),
    total: Number(envelope.total ?? (singleItem ? 1 : 0)),
    last_page: Number(envelope.last_page ?? 1),
  }
}

export function toMessage(input: AxiosResponse<MerApiEnvelope<unknown>> | MerApiEnvelope<unknown>): string {
  return toEnvelope(input).message || 'Completed'
}
