import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

/**
 * VPS-LOG-2312 (Docker/deploy) regressions:
 *
 * 1. Web EACCES every minute: "Failed to update prerender cache for
 *    /index ... open /srv/apps/web/.next/server/app/index.html".
 *    The runtime image chowned only .next/cache, but Next ISR
 *    regeneration rewrites prerender files under .next/server/app,
 *    which stayed root-owned while the container runs as `node`.
 * 2. `manage.sh update` reported "Up thất bại: toàn bộ stack (marker
 *    deploy KHÔNG được ghi)" while api was healthy, RestartCount=0
 *    and migrate ExitCode=0: nginx depends_on api/web/frontend
 *    service_healthy, so one transient unhealthy verdict (cold ISR /
 *    /login render under the prod CPU caps, 5s probe timeout) failed
 *    the whole `compose up -d`, and the die message never named the
 *    failing service/gate.
 */

const webDockerfile = readFileSync("infra/docker/Dockerfile", "utf8");
const frontendDockerfile = readFileSync("frontend/Dockerfile", "utf8");
const manage = readFileSync("scripts/manage.sh", "utf8");

function parseCompose(file: string): Record<string, any> {
	const require = createRequire(import.meta.url);
	const yaml = require("js-yaml") as {
		load: (src: string, opts?: unknown) => unknown;
		Schema: new (tags: unknown[]) => unknown;
		YAML11_SCHEMA: { tags: unknown[] };
		defineSequenceTag: (tag: string, opts: unknown) => unknown;
	};
	// js-yaml 5: Schema + defineSequenceTag (DEFAULT_SCHEMA/Type gone).
	// js-yaml 4 (stale hoisted install): Type + DEFAULT_SCHEMA.extend.
	const legacy = yaml as unknown as {
		Type?: new (
			tag: string,
			opts: { kind: string; construct: (data: unknown) => unknown },
		) => unknown;
		DEFAULT_SCHEMA?: { extend: (types: unknown[]) => unknown };
	};
	if (!yaml.YAML11_SCHEMA && legacy.Type && legacy.DEFAULT_SCHEMA) {
		const schema = legacy.DEFAULT_SCHEMA.extend([
			new legacy.Type("!reset", {
				kind: "sequence",
				construct: () => [],
			}),
			new legacy.Type("!override", {
				kind: "sequence",
				construct: (data) => data,
			}),
		]);
		return yaml.load(readFileSync(file, "utf8"), { schema }) as Record<
			string,
			any
		>;
	}
	const sequenceTag = (tag: string, finalize: (data: unknown[]) => unknown) =>
		yaml.defineSequenceTag(tag, {
			create: () => [] as unknown[],
			addItem: (carrier: unknown[], item: unknown) => {
				carrier.push(item);
			},
			finalize,
			identify: () => false,
		});
	const schema = new yaml.Schema([
		...yaml.YAML11_SCHEMA.tags,
		sequenceTag("!reset", () => []),
		sequenceTag("!override", (data) => data),
	]);
	return yaml.load(readFileSync(file, "utf8"), { schema }) as Record<
		string,
		any
	>;
}

test("web/frontend images: .next node-owned in build layer, never root, no 777", () => {
	// Whole .next tree (incl. server/app prerender output) chowned to
	// the runtime user in the same RUN as the build — a separate chown
	// layer would copy-up the tree and bloat the image. The BuildKit
	// cache mount is pruned out; the runtime stage recreates that dir.
	assert.match(
		webDockerfile,
		/pnpm --filter @mer\/web build \\\n && find apps\/web\/\.next -path apps\/web\/\.next\/cache -prune \\\n\s+-o -exec chown node:node \{\} \+/,
	);
	assert.match(
		frontendDockerfile,
		/npm run build \\\n && find \.next -path \.next\/cache -prune -o -exec chown node:node \{\} \+/,
	);
	// Runtime stages still drop to the node user and recreate the
	// cache-mount directory node-owned.
	assert.match(webDockerfile, /chown node:node apps\/web\/\.next\/cache/);
	assert.match(frontendDockerfile, /chown node:node \.next\/cache/);
	for (const dockerfile of [webDockerfile, frontendDockerfile]) {
		assert.match(dockerfile, /^USER node$/m);
		assert.doesNotMatch(dockerfile, /chmod\s+(-R\s+)?777/);
		assert.doesNotMatch(dockerfile, /^USER root$/m);
	}
	// No volume over .next in any compose file: upgrading from an old
	// root-owned image must not inherit a stale root-owned cache.
	for (const file of [
		"compose.yaml",
		"compose.prod.yaml",
		"compose.dev.yaml",
		"compose.db-access.yaml",
	]) {
		assert.doesNotMatch(
			readFileSync(file, "utf8"),
			/:\/(srv\/apps\/web|app)\/\.next(\b|:)/,
			`${file} must not mount a volume over .next`,
		);
	}
});

test("compose health gates: cold-start windows wide enough, db probe uses configured user", () => {
	const base = parseCompose("compose.yaml");
	const prod = parseCompose("compose.prod.yaml");

	// The gate that failed the whole up: nginx waits for these three.
	assert.deepEqual(prod.services.nginx.depends_on, {
		api: { condition: "service_healthy" },
		web: { condition: "service_healthy" },
		frontend: { condition: "service_healthy" },
	});
	// Migrate one-shot gate for api/worker/web stays intact.
	assert.equal(base.services.migrate.healthcheck.disable, true);

	// Web homepage probe renders ISR: 15s x 12 + 60s start period,
	// fetch aborting inside the probe timeout.
	const web = base.services.web.healthcheck;
	assert.equal(web.interval, "15s");
	assert.equal(web.timeout, "10s");
	assert.equal(web.start_period, "60s");
	assert.ok(web.retries >= 12);
	assert.match(web.test[3], /AbortSignal\.timeout\(8000\)/);

	// Frontend /login first render under the 0.5 CPU cap.
	const frontend = prod.services.frontend.healthcheck;
	assert.equal(frontend.interval, "15s");
	assert.equal(frontend.timeout, "10s");
	assert.equal(frontend.start_period, "90s");
	assert.ok(frontend.retries >= 12);
	assert.match(frontend.test[3], /AbortSignal\.timeout\(8000\)/);

	// API probe also aborts cleanly instead of being killed at timeout.
	assert.equal(base.services.api.healthcheck.timeout, "10s");
	assert.match(base.services.api.healthcheck.test[3], /AbortSignal\.timeout/);

	// DB probe must follow POSTGRES_USER/DB, not hard-coded mer/mer.
	assert.match(base.services.db.healthcheck.test[1], /\$\$\{POSTGRES_USER/);
	assert.match(base.services.db.healthcheck.test[1], /\$\$\{POSTGRES_DB/);
});

test("manage.sh: up failure names the service, full-stack up converges once, marker stays honest", () => {
	// Diagnostics name the failing gate/service before the log dump.
	assert.match(manage, /up_failure_summary\(\)/);
	assert.match(manage, /stack_state_summary\(\)/);
	assert.match(manage, /dependency failed\|is unhealthy\|exited with code/);
	assert.match(manage, /migrate_failed\(\)/);

	// Full-stack up (cmd_up) and the dependency-gated convergence ups
	// (ensure_core_services, recreate_nginx) converge: wait healthy +
	// one idempotent retry on a transient healthy-gate failure; a real
	// migrate failure is not retried. Smart deploy/update paths
	// (011-016/034) up only changed services with --no-deps instead of
	// a full-stack up, so they need no converge retry.
	const convergeSites = manage.match(/UP_CONVERGE=1 up_or_die/g);
	assert.ok(
		(convergeSites?.length ?? 0) >= 3,
		`expected >=3 converge up sites, got ${convergeSites?.length}`,
	);
	assert.match(manage, /smart_plan/);
	assert.match(manage, /ensure_core_services/);
	assert.match(manage, /MER_UP_RETRY_WAIT_S/);
	assert.match(manage, /gate service_completed_successfully fail thật, không retry/);

	// wait_healthy no longer bails on the first unhealthy verdict.
	assert.doesNotMatch(manage, /dừng chờ healthy ngay/);
	assert.match(manage, /exited\/dead bền vững/);
	assert.match(manage, /Chưa đạt: \$\{pending\}/);

	// Health check retries briefly before declaring the update failed.
	assert.match(manage, /MER_HEALTH_ATTEMPTS:-3/);

	// Marker is still written only after health passes, in both
	// cmd_deploy and cmd_update (no fake marker on the retry path).
	for (const fn of ["cmd_deploy", "cmd_update"]) {
		const start = manage.indexOf(`${fn}() {`);
		assert.ok(start >= 0, `${fn} exists`);
		const nextFn = manage.indexOf("\ncmd_", start + 1);
		const body = manage.slice(start, nextFn > start ? nextFn : undefined);
		const healthAt = body.indexOf("health_or_die");
		const markerAt = body.indexOf("record_deploy_proof marker");
		assert.ok(healthAt >= 0, `${fn}: health gate present`);
		assert.ok(markerAt > healthAt, `${fn}: marker only after health`);
	}
});

test("nuxt storefront: opt-in profile only, Next web untouched, loopback port", () => {
	const prod = parseCompose("compose.prod.yaml");
	const nuxt = prod.services["storefront-nuxt"];
	assert.ok(nuxt, "storefront-nuxt service exists in compose.prod.yaml");
	// Never starts by default: profile-gated, while web/nginx keep
	// their always-on shape and nginx does not depend on Nuxt.
	assert.deepEqual(nuxt.profiles, ["nuxt"]);
	assert.equal(prod.services.web.profiles, undefined);
	assert.equal(prod.services.nginx.depends_on["storefront-nuxt"], undefined);
	// Loopback-only side-by-side port, distinct from web/api/admin
	// local ports (13000/13001/13002); no public publish.
	assert.deepEqual(nuxt.ports, ["127.0.0.1:${MER_NUXT_PORT:-13003}:3000"]);
	assert.equal(nuxt.depends_on.api.condition, "service_healthy");
	assert.equal(nuxt.healthcheck.interval, "15s");
	assert.ok(nuxt.healthcheck.retries >= 12);
	// App convention: NUXT_PUBLIC_API_BASE, public api host default
	// (browser-reachable), never the internal api:3001.
	assert.match(
		nuxt.environment.NUXT_PUBLIC_API_BASE,
		/https:\/\/api\.\$\{DOMAIN/
	);
	assert.doesNotMatch(nuxt.environment.NUXT_PUBLIC_API_BASE, /api:3001/);
	// Image: repo-root context (pnpm workspace lockfile), Nuxt build
	// output served by Nitro as the non-root node user.
	assert.equal(nuxt.build.context, ".");
	assert.equal(nuxt.build.dockerfile, "apps/storefront/Dockerfile");
	const dockerfile = readFileSync("apps/storefront/Dockerfile", "utf8");
	assert.match(dockerfile, /pnpm --filter @mer\/storefront build/);
	assert.match(
		dockerfile,
		/CMD \["node", "apps\/storefront\/\.output\/server\/index\.mjs"\]/,
	);
	assert.match(dockerfile, /^USER node$/m);
	assert.doesNotMatch(dockerfile, /^USER root$/m);
	assert.doesNotMatch(dockerfile, /chmod\s+(-R\s+)?777/);
	const pkg = JSON.parse(readFileSync("apps/storefront/package.json", "utf8"));
	assert.equal(pkg.scripts.build, "nuxt build");
});
