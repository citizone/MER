import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Guards the rebuild-speed contract (docs/deployment.md §12): runtime
 * images must not re-copy the whole workspace tree (that re-exported
 * ~470 MB backend / ~2.7 GB frontend node_modules on every rebuild),
 * the backend target must not pay for tsc + the web Next build, and
 * manage.sh must map changed files to only the affected services.
 * It also guards deployed-revision tracking: `update` must compare the
 * .mer-deployed-revision marker with HEAD instead of skipping the
 * build whenever the pull fetched no new commits (code pulled outside
 * manage.sh left production running old containers while update
 * falsely reported "up to date").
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

test("docker: in-image tsc uses the production config, not the test config", () => {
	// Regression (2026-12-11 VPS build): the root tsconfig.json includes
	// tests/, whose frontend-api suites import frontend/src — excluded
	// from this image's context by .dockerignore — so the web build died
	// with TS2307 for every frontend module. The image must typecheck
	// production sources only; tests stay gated locally/CI.
	const dockerfile = readFileSync("infra/docker/Dockerfile", "utf8");
	assert.ok(dockerfile.includes("tsc -p tsconfig.build.json"));
	assert.ok(!dockerfile.includes("tsc -p tsconfig.json"));

	const build = JSON.parse(readFileSync("tsconfig.build.json", "utf8"));
	assert.ok(
		build.include.every(
			(pattern: string) =>
				!pattern.startsWith("tests/") && !pattern.startsWith("frontend/"),
		),
	);
	assert.ok(build.include.includes("apps/api/**/*.ts"));
	assert.ok(build.include.includes("packages/backend*/**/*.ts"));

	const ignore = readFileSync(".dockerignore", "utf8");
	assert.ok(/^tests$/m.test(ignore));
	assert.ok(/^frontend$/m.test(ignore));
});

test("docker: deps stage copies every lockfile workspace manifest", () => {
	// Regression (2027-01-01 deploy audit): apps/storefront was added to
	// the workspace + lockfile but its manifest was never COPYed into the
	// deps stage, so the image silently shipped without the Nuxt
	// storefront dependencies (pnpm ignores absent importers instead of
	// failing the frozen install). Every importer in the lockfile must
	// have its manifest copied before `pnpm install --frozen-lockfile`.
	const dockerfile = readFileSync("infra/docker/Dockerfile", "utf8");
	const lock = readFileSync("pnpm-lock.yaml", "utf8");
	const importers = lock
		.slice(lock.indexOf("\nimporters:"), lock.indexOf("\npackages:"))
		.split("\n")
		.map((line) => line.match(/^ {2}([^\s].*):$/)?.[1])
		.filter((name): name is string => Boolean(name) && name !== ".");
	assert.ok(importers.includes("apps/storefront"));
	for (const importer of importers) {
		assert.ok(
			dockerfile.includes(
				`COPY ${importer}/package.json ./${importer}/package.json`,
			),
			`Dockerfile deps stage must COPY ${importer}/package.json`,
		);
	}
});

test("docker: env preflight only requires keys production actually reads", () => {
	// SSL_EMAIL is not read by compose/certbot (the aaPanel gateway holds
	// certificates) and PGADMIN_DEFAULT_PASSWORD only matters with the
	// opt-in "admin" profile (empty = pgAdmin refuses to start,
	// fail-closed on 127.0.0.1). Requiring either blocked `update` on
	// older .env files that run production fine.
	const manage = readFileSync("scripts/manage.sh", "utf8");
	assert.ok(manage.includes("for key in DOMAIN POSTGRES_PASSWORD; do"));
	assert.ok(!manage.includes("DOMAIN POSTGRES_PASSWORD SSL_EMAIL"));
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

test("docker: manage.sh tracks deployed revision instead of trusting the pull", () => {
	const manage = readFileSync("scripts/manage.sh", "utf8");
	// Marker lives in the project root and is never committed.
	assert.ok(manage.includes('DEPLOYED_REVISION_FILE="$PROJECT_DIR/.mer-deployed-revision"'));
	assert.ok(readFileSync(".gitignore", "utf8").includes(".mer-deployed-revision"));
	// The build is skipped only when the marker proves containers run HEAD.
	assert.ok(manage.includes('if [[ "$deployed" == "$head" ]]'));
	// Regression: skipping solely because this pull fetched nothing is gone.
	assert.ok(!manage.includes("elif (( PULL_CHANGED == 0 ))"));
	// A stale-but-valid marker rebuilds exactly the undeployed diff.
	assert.ok(manage.includes('files="$(git diff --name-only "$deployed" "$head")"'));
	assert.ok(manage.includes('git merge-base --is-ancestor "$deployed" "$head"'));
	// Marker is written after successful deploy and full update only,
	// through record_deploy_proof (034: verify container/image proof ->
	// fingerprints -> marker), exactly two marker call sites, and
	// targeted `update <service>` records only its own fingerprint
	// proof (nomarker), never the whole-stack marker.
	assert.equal(manage.split("record_deploy_proof marker").length - 1, 2);
	const targeted = manage.slice(
		manage.indexOf('if [[ -n "$target" ]]'),
		manage.indexOf('local head deployed files svcs'),
	);
	assert.ok(!targeted.includes("record_deploy_proof marker"));
	assert.ok(targeted.includes("record_deploy_proof nomarker"));
});
