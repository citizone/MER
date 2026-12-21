import type { RegisteredRoute } from "./route-registry";

/**
 * OpenAPI 3.0 generation from the route registry (Platform P0).
 *
 * Every registered controller route becomes one operation: path
 * parameters are derived from :param segments, the declared permission
 * is carried as the `x-mer-permission` extension (and in the summary),
 * public routes are marked with empty security, and every operation
 * documents the standard MER success/error envelopes. Request/response
 * body schemas are intentionally the generic envelope — per-module DTO
 * schemas are a later refinement; what this guarantees today is that
 * the documented surface is exactly the real surface (no hand-written
 * stub, no missing routes), which the contract test enforces.
 */

// BUGFIX-2112: `data` is not always an object — list endpoints return
// arrays and some actions return primitives, so the schema must not
// claim `type: object` (generated clients rejected real responses).
const ENVELOPE_SCHEMA = {
	type: "object",
	required: ["data"],
	properties: {
		data: {},
		meta: { type: "object", additionalProperties: true },
		requestId: { type: "string" },
	},
} as const;

// Matches ApiError.toEnvelope: { error: { code, message, requestId,
// details? } } — field errors live under details.fields.
const ERROR_SCHEMA = {
	type: "object",
	required: ["error"],
	properties: {
		error: {
			type: "object",
			required: ["code", "message", "requestId"],
			properties: {
				code: { type: "string" },
				message: { type: "string" },
				requestId: { type: "string" },
				details: { type: "object", additionalProperties: true },
			},
		},
	},
} as const;

function operationId(route: RegisteredRoute): string {
	const parts = route.path
		.split("/")
		.filter(Boolean)
		.map((segment) =>
			segment.startsWith(":")
				? `By${segment.slice(1, 2).toUpperCase()}${segment.slice(2)}`
				: segment
						.split("-")
						.map(
							(word) =>
								`${word.slice(0, 1).toUpperCase()}${word.slice(1)}`,
						)
						.join(""),
		);
	return `${route.method.toLowerCase()}${parts.join("")}`;
}

export interface OpenApiDocument {
	openapi: string;
	info: { title: string; version: string; description: string };
	servers: { url: string }[];
	tags: { name: string }[];
	paths: Record<string, Record<string, unknown>>;
	components: Record<string, unknown>;
	"x-mer-route-count": number;
	"x-mer-module-count": number;
}

export function buildOpenApiDocument(
	routes: readonly RegisteredRoute[],
	options: { title?: string; version?: string } = {},
): OpenApiDocument {
	const paths: Record<string, Record<string, unknown>> = {};
	const modules = new Set<string>();
	const seenOperationIds = new Set<string>();
	for (const route of routes) {
		modules.add(route.module);
		const openApiPath = `/api/v1/${route.path.replace(/:([A-Za-z0-9_]+)/g, "{$1}")}`;
		const parameters = [
			...[...route.path.matchAll(/:([A-Za-z0-9_]+)/g)].map((match) => ({
				name: match[1]!,
				in: "path",
				required: true,
				schema:
					match[1] === "orgId" || match[1] === "tenantId"
						? { type: "string", format: "uuid" }
						: { type: "string" },
			})),
			// Query params the handler actually reads (@Query names from
			// the registry scan); previously undocumented, so generated
			// clients could not send page/pageSize/search/filters.
			...(route.queryParams ?? []).map((name) => ({
				name,
				in: "query",
				required: false,
				schema: { type: "string" },
			})),
		];
		let id = operationId(route);
		if (seenOperationIds.has(id)) {
			let suffix = 2;
			while (seenOperationIds.has(`${id}_${suffix}`)) suffix += 1;
			id = `${id}_${suffix}`;
		}
		seenOperationIds.add(id);
		const operation: Record<string, unknown> = {
			operationId: id,
			tags: [route.module],
			summary: route.permission
				? `${route.method} /${route.path} (permission: ${route.permission})`
				: `${route.method} /${route.path}`,
			"x-mer-module": route.module,
			"x-mer-permission": route.permission,
			"x-mer-public": route.publicRoute,
			responses: {
				// Real Nest success status: POST defaults to 201 (the
				// document used to claim 200 for every route), an explicit
				// @HttpCode wins, everything else is 200.
				[String(
					route.httpCode ?? (route.method === "POST" ? 201 : 200),
				)]: {
					description: "Success (MER envelope)",
					content: {
						"application/json": {
							schema: {
								$ref: "#/components/schemas/MerEnvelope",
							},
						},
					},
				},
				"400": {
					description:
						"Validation failed (all field errors together)",
					content: {
						"application/json": {
							schema: { $ref: "#/components/schemas/MerError" },
						},
					},
				},
				"401": {
					description: "Missing or invalid session",
					content: {
						"application/json": {
							schema: { $ref: "#/components/schemas/MerError" },
						},
					},
				},
				"403": {
					description: "Permission denied / tenant scope denied",
					content: {
						"application/json": {
							schema: { $ref: "#/components/schemas/MerError" },
						},
					},
				},
				"404": {
					description: "Not found in this tenant",
					content: {
						"application/json": {
							schema: { $ref: "#/components/schemas/MerError" },
						},
					},
				},
			},
		};
		if (parameters.length > 0) operation.parameters = parameters;
		if (route.publicRoute) operation.security = [];
		else operation.security = [{ bearerAuth: [] }];
		if (route.hasBody ?? ["POST", "PUT", "PATCH"].includes(route.method)) {
			operation.requestBody = {
				required: false,
				content: {
					"application/json": {
						schema: { type: "object", additionalProperties: true },
					},
				},
			};
		}
		paths[openApiPath] = paths[openApiPath] ?? {};
		paths[openApiPath][route.method.toLowerCase()] = operation;
	}
	const sortedPaths: Record<string, Record<string, unknown>> = {};
	for (const path of Object.keys(paths).sort())
		sortedPaths[path] = paths[path]!;
	return {
		openapi: "3.0.3",
		info: {
			title: options.title ?? "MER ERP / MER Platform API",
			version: options.version ?? "1.0.0",
			description:
				"Generated from the live route registry (controller sources). " +
				"Org-scoped routes require a session of that org carrying the " +
				"declared x-mer-permission; public routes are pre-auth. " +
				"Responses use the MER envelope { data, meta } / { error }.",
		},
		servers: [{ url: "/" }],
		tags: [...modules].sort().map((name) => ({ name })),
		paths: sortedPaths,
		components: {
			securitySchemes: {
				bearerAuth: { type: "http", scheme: "bearer" },
			},
			schemas: {
				MerEnvelope: ENVELOPE_SCHEMA,
				MerError: ERROR_SCHEMA,
			},
		},
		"x-mer-route-count": routes.length,
		"x-mer-module-count": modules.size,
	};
}
