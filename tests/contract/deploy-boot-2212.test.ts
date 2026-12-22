import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { MerPlatformBootstrapService } from "../../apps/api/src/bootstrap/mer-platform-bootstrap.service";

/**
 * DEPLOY-FIX-2212 regression: VPS update left mer-cms-api unhealthy
 * for minutes — log stopped after MerPlatformBootstrap "verified",
 * never listened. Bootstrap catalog work and the legacy outbox
 * backlog must never block listen/health again.
 */

test("outbox dispatch pass is bounded and yields the backlog", async () => {
	const outbox = new OutboxStore();
	for (let i = 0; i < 250; i += 1) {
		outbox.append({
			type: "pos.order-completed" as never,
			tenantId: "org-1",
			correlationId: `c-${i}`,
			payload: {} as never,
		});
	}
	const first = await outbox.dispatchPending();
	assert.equal(first.dispatched, 200);
	const second = await outbox.dispatchPending();
	assert.equal(second.dispatched, 50);
});

test("outbox hung handler times out and failed record backs off", async () => {
	process.env.MER_OUTBOX_HANDLER_TIMEOUT_MS = "50";
	try {
		const outbox = new OutboxStore();
		let calls = 0;
		outbox.subscribe("pos.order-completed" as never, async () => {
			calls += 1;
			await new Promise(() => undefined); // hangs forever
		});
		outbox.append({
			type: "pos.order-completed" as never,
			tenantId: "org-1",
			correlationId: "c-hang",
			payload: {} as never,
		});
		const result = await outbox.dispatchPending();
		assert.equal(result.failed, 1);
		assert.equal(calls, 1);
		const record = outbox.list("org-1")[0]!;
		assert.equal(record.status, "failed");
		assert.ok((record.nextRetryAt ?? 0) > Date.now());
		// Scheduled passes must not hot-loop the failing handler
		// (explicit dispatchPending() still force-retries on demand).
		const again = await outbox.dispatchPending({ respectBackoff: true });
		assert.equal(again.failed, 0);
		assert.equal(calls, 1);
	} finally {
		delete process.env.MER_OUTBOX_HANDLER_TIMEOUT_MS;
	}
});

test("mer-platform bootstrap does not await catalog migration", async () => {
	let releaseMigration: (() => void) | undefined;
	const migrationGate = new Promise<void>((resolve) => {
		releaseMigration = resolve;
	});
	const platform = {
		siteKeyOwner: () => "org-1",
		dashboard: () => ({
			settingsPublished: true,
			siteKey: "mercms",
			publishedVersion: 2,
			submissionCounts: { total: 4, byStatus: { new: 2 } },
		}),
		seedDefaults: () => ({ created: 0, repaired: 0 }),
		migrateTechProductsToCatalog: async () => {
			await migrationGate; // slow catalog scan
			return { legacyCount: 0, created: [], updated: [], conflicts: [] };
		},
	};
	const tenants = {
		listTenants: () => [{ id: "org-1", slug: "mer" }],
	};
	const catalog = {
		ensureCatalogBootstrap: () => ({ created: 0, existing: 10 }),
		reconcileSeoProjections: async () => ({ scanned: 0 }),
	};
	const bootstrap = new MerPlatformBootstrapService(
		platform as never,
		tenants as never,
		catalog as never,
	);
	// Must resolve (listen path) while migration is still gated.
	await bootstrap.ensurePublicSite();
	releaseMigration?.();
	await bootstrap.whenCatalogBootstrapDone();
});

test("compose prod volumes external pinned; manage prints diagnostics", () => {
	const prod = readFileSync("compose.prod.yaml", "utf8");
	assert.match(prod, /mer-db: \{ external: true, name: mer-cms_mer-db \}/);
	assert.match(
		prod,
		/mer-nginx-signal: \{ external: true, name: mer-cms_mer-nginx-signal \}/,
	);
	const base = readFileSync("compose.yaml", "utf8");
	assert.match(base, /healthcheck: \{ disable: true \}/); // migrate one-shot
	const manage = readFileSync("scripts/manage.sh", "utf8");
	assert.match(manage, /dump_diagnostics\(\)/);
	assert.match(manage, /ensure_external_volumes\(\)/);
	assert.match(manage, /up_or_die "toàn bộ stack" dc up -d/);
	assert.doesNotMatch(manage, /dc up -d \|\| die "Up stack thất bại\."/);
});
