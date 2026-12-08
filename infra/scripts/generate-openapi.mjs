#!/usr/bin/env node
/**
 * ARCH-21 — generate the public OpenAPI reference from the ARCH-03
 * route contracts.
 *
 * The contracts of record are the ROUTE_INVENTORY entries in
 * tests/contract/module-groups.test.ts (method, path without the
 * /api/v1 prefix, required permission, per module). This script
 * turns them into an OpenAPI 3.0 document at
 * infra/docs-site/openapi.json, which the docs site
 * (docs.mercms.shop) renders. Re-run it whenever routes change:
 *
 *   node infra/scripts/generate-openapi.mjs
 *
 * The output is deterministic (sorted paths and tags) and minified:
 * it is a generated artifact, regenerated — never hand-edited. Request/response BODIES are intentionally generic:
 * the inventory records the surface, not per-field schemas — the
 * ARCH-03 envelope, pagination shape and error model are described
 * exactly; per-endpoint payloads follow the module docs.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const sourcePath = join(root, "tests", "contract", "module-groups.test.ts");
const outPath = join(root, "infra", "docs-site", "openapi.json");

const source = readFileSync(sourcePath, "utf8");
const inventoryStart = source.indexOf("ROUTE_INVENTORY");
if (inventoryStart < 0) {
	console.error(`ROUTE_INVENTORY not found in ${sourcePath}`);
	process.exit(1);
}
const inventory = source.slice(inventoryStart);

// Module blocks: `    slug: [` or `    "slug": [` ... closed by a
// line containing only the closing bracket at the same indent.
const blockPattern = /^ {4}"?([a-z0-9-]+)"?: \[\n([\s\S]*?)^ {4}\],?$/gm;
const routePattern =
	/route\(\s*"(GET|POST|PUT|PATCH|DELETE)",\s*"([^"]+)",\s*"([^"]+)"/g;

const paths = {};
const tags = new Set();
let operationCount = 0;

function toOpenApiPath(rawPath) {
	return rawPath.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
}

function pathParameters(rawPath) {
	const params = [];
	for (const match of rawPath.matchAll(/:([A-Za-z0-9_]+)/g)) {
		params.push({
			name: match[1],
			in: "path",
			required: true,
			schema: { type: "string" },
		});
	}
	return params;
}

function operationId(method, rawPath) {
	const cleaned = rawPath
		.replace(/:([A-Za-z0-9_]+)/g, "By$1")
		.replace(/[^A-Za-z0-9]+(.)/g, (_, c) => c.toUpperCase())
		.replace(/^[^A-Za-z]+/, "");
	return `${method.toLowerCase()}${cleaned.charAt(0).toUpperCase()}${cleaned.slice(1)}`;
}

const errorResponse = (description) => ({
	description,
	content: {
		"application/json": {
			schema: { $ref: "#/components/schemas/ErrorEnvelope" },
		},
	},
});

for (const block of inventory.matchAll(blockPattern)) {
	const slug = block[1];
	const body = block[2];
	tags.add(slug);
	for (const route of body.matchAll(routePattern)) {
		const [, method, rawPath, permission] = route;
		const fullPath = `/api/v1${toOpenApiPath(rawPath)}`;
		const operation = {
			tags: [slug],
			operationId: operationId(method, rawPath),
			summary: `${method} ${rawPath}`,
			"x-permission": permission,
			responses: {
				200: {
					description: "Success — payload in the ARCH-03 data envelope.",
					content: {
						"application/json": {
							schema: { $ref: "#/components/schemas/DataEnvelope" },
						},
					},
				},
				400: errorResponse("Validation failed (VALIDATION_FAILED)."),
				401: errorResponse("Unauthenticated or session expired."),
				403: errorResponse("Missing permission for this operation."),
				404: errorResponse("Resource not found."),
				409: errorResponse("Conflict (duplicate or illegal state)."),
				429: errorResponse("Rate limit exceeded — slow down and retry."),
			},
		};
		const params = pathParameters(rawPath);
		if (params.length > 0) operation.parameters = params;
		if (method === "GET" && rawPath.split("/").length <= 4) {
			operation.parameters = [
				...(operation.parameters ?? []),
				{
					name: "page",
					in: "query",
					required: false,
					schema: { type: "integer", minimum: 1, default: 1 },
				},
				{
					name: "pageSize",
					in: "query",
					required: false,
					schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
				},
			];
		}
		if (["POST", "PUT", "PATCH"].includes(method)) {
			operation.requestBody = {
				required: true,
				content: {
					"application/json": {
						schema: { type: "object", additionalProperties: true },
					},
				},
			};
			operation.parameters = [
				...(operation.parameters ?? []),
				{
					name: "Idempotency-Key",
					in: "header",
					required: false,
					description:
						"Recommended on writes: a repeated key replays the first result instead of duplicating the operation (ARCH-03).",
					schema: { type: "string" },
				},
			];
		}
		paths[fullPath] = paths[fullPath] ?? {};
		paths[fullPath][method.toLowerCase()] = operation;
		operationCount += 1;
	}
}

// The health probe lives in apps/api, outside the module inventory.
paths["/api/v1/health"] = {
	get: {
		tags: ["platform"],
		operationId: "getHealth",
		summary: "GET /health",
		description:
			"Public, minimal liveness probe (ARCH-20): returns only {\"status\":\"ok\"}; no versions or internals.",
		responses: {
			200: {
				description: "Service is up.",
				content: {
					"application/json": {
						schema: {
							type: "object",
							properties: { status: { type: "string", example: "ok" } },
							required: ["status"],
						},
					},
				},
			},
		},
	},
};
tags.add("platform");

const sortedPaths = {};
for (const key of Object.keys(paths).sort()) sortedPaths[key] = paths[key];

const document = {
	openapi: "3.0.3",
	info: {
		title: "MER ERP — REST API",
		version: "1.0.0",
		description:
			"Public REST API reference for MER ERP, generated from the ARCH-03 route contracts (tests/contract/module-groups.test.ts) by infra/scripts/generate-openapi.mjs. Base URL: https://api.mercms.shop. Every response uses the ARCH-03 envelope; errors are { error: { code, message, requestId } }.",
	},
	servers: [
		{ url: "https://api.mercms.shop", description: "Production (ARCH-20)" },
	],
	tags: [...tags].sort().map((name) => ({ name })),
	paths: sortedPaths,
	components: {
		securitySchemes: {
			bearerSession: {
				type: "http",
				scheme: "bearer",
				description:
					"Session token issued by the user-accounts login flow (USR-09); send as Authorization: Bearer <token>.",
			},
		},
		schemas: {
			DataEnvelope: {
				type: "object",
				properties: {
					data: {
						description:
							"The endpoint payload. List endpoints return the pagination object { items, page, pageSize, total, totalPages }.",
					},
				},
				required: ["data"],
			},
			ErrorEnvelope: {
				type: "object",
				properties: {
					error: {
						type: "object",
						properties: {
							code: {
								type: "string",
								description: "Stable machine-readable error code.",
							},
							message: { type: "string" },
							requestId: {
								type: "string",
								description:
									"Correlation id of the request (also the x-request-id response header).",
							},
							details: { description: "Optional structured details." },
						},
						required: ["code", "message", "requestId"],
					},
				},
				required: ["error"],
			},
		},
	},
	security: [{ bearerSession: [] }],
};

writeFileSync(outPath, `${JSON.stringify(document)}\n`);
console.log(
	`Wrote ${outPath}: ${operationCount + 1} operations across ${Object.keys(sortedPaths).length} paths, ${tags.size} module tags.`,
);
