import createClient from "openapi-fetch";
import type { paths } from "./schema";

/**
 * The generated `paths` already carry the full `/api/v1/...` prefix,
 * so the client base must be the API origin. Every other MER surface
 * configures NEXT_PUBLIC_MER_API_URL as `https://api.mercms.shop/api/v1`;
 * passing that value straight through used to produce
 * `/api/v1/api/v1/...` on every call. Accept origin, origin + `/api`
 * and the full versioned base, and normalize to the origin.
 */
export function normalizeMerClientBaseUrl(baseUrl: string): string {
	return baseUrl
		.trim()
		.replace(/\/+$/, "")
		.replace(/\/api\/v1$/i, "")
		.replace(/\/api$/i, "");
}

export const merClient = (baseUrl: string) =>
	createClient<paths>({ baseUrl: normalizeMerClientBaseUrl(baseUrl) });
