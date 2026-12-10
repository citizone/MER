import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Guards the rebuild-speed contract (docs/deployment.md §12): runtime
 * images must not re-copy the whole workspace tree (that re-exported
 * ~470 MB backend / ~2.7 GB frontend node_modules on every rebuild),
 * the backend target must not pay for tsc + the web Next build, and
 * manage.sh must map changed files to only the affected services.
 */
test("docker: runtime stages extend build/deps instead of copying the tree", () => {
	const backend = readFileSync("infra/docker/Dockerfile", "utf8");
	assert.ok(backend.includes("FROM deps AS runtime-api"));
	assert.ok(backend.includes("FROM build AS runtime-web"));
	assert.ok(!backend.includes("COPY --from=build"));

	const frontend = readFileSync("frontend/Dockerfile", "utf8");
	assert.ok(frontend.includes("FROM build AS runtime"));
	assert.ok(!frontend.includes("COPY --from=build"));
});

test("docker: compose builds backend and web as separate targets", () => {
	const compose = readFileSync("compose.yaml", "utf8");
	assert.ok(compose.includes("target: runtime-api"));
	assert.ok(compose.includes("target: runtime-web"));
	assert.ok(compose.includes("image: mer-cms-app:latest"));
	assert.ok(compose.includes("image: mer-cms-web:latest"));
});

test("docker: manage.sh maps changes to only the affected services", () => {
	const manage = readFileSync("scripts/manage.sh", "utf8");
	// Migrations/seed ship in the api image and must trigger a rebuild.
	assert.ok(manage.includes("database/*|seed-data/*"));
	// Storefront-only inputs must not rebuild the backend.
	assert.ok(
		manage.includes(
			"apps/web/*|packages/ui/*|packages/api-client/*|packages/i18n/*",
		),
	);
});
