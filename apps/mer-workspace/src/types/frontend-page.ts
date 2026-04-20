export interface FrontendApiEndpoint {
  method: string
  label: string
  url: string
  example_url: string
}

export interface FrontendPagePayload {
  id?: number
  page_key: string
  name: string
  short_name?: string
  description?: string
  status: string
  notes?: string
  group_key?: string
  group_name?: string
  route_path?: string
  route_example_path?: string
  frontend_url?: string
  frontend_example_url?: string
  route_params?: string[]
  api_endpoints?: FrontendApiEndpoint[]
  api_examples?: string[]
  config: Record<string, unknown>
  meta: Record<string, unknown>
}

export interface FrontendPageUpdatePayload {
  status: string
  notes?: string
  config: Record<string, unknown>
  meta?: Record<string, unknown>
}
