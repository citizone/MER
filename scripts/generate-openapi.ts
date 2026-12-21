import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	buildOpenApiDocument,
	routeRegistry,
} from "../packages/backend-platform/src/index";

/**
 * Regenerate packages/contracts/openapi/v1.json from the live route
 * registry (controller sources). Run:
 *   node --import tsx scripts/generate-openapi.ts
 * The contract test fails when the committed document drifts from the
 * registry, so a new route without a regenerated OpenAPI is caught.
 */
const routes = routeRegistry(process.cwd());
if (routes.length === 0) {
	console.error("route registry is empty — run from the repo root");
	process.exit(1);
}
const document = buildOpenApiDocument(routes);
const out = join(process.cwd(), "packages/contracts/openapi/v1.json");
writeFileSync(out, `${JSON.stringify(document, null, 2)}\n`);
console.log(
	`wrote ${out}: ${document["x-mer-module-count"]} modules, ${document["x-mer-route-count"]} routes, ${Object.keys(document.paths).length} paths`,
);
