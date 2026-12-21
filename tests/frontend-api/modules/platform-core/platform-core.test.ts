import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");
const suffix = randomUUID().slice(0, 8);

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("platformRows + platformStatusLabel mapping", () => {
	assert.deepEqual(lib.platformRows([{ a: 1 }, 2]), [{ a: 1 }, { value: 2 }]);
	assert.deepEqual(lib.platformRows({ items: [{ a: 1 }] }), [{ a: 1 }]);
	assert.deepEqual(lib.platformRows({ snapshots: [{ version: 3 }] }), [
		{ version: 3 },
	]);
	assert.deepEqual(lib.platformRows({ slots: [{ slot: "top" }] }), [
		{ slot: "top" },
	]);
	assert.deepEqual(lib.platformRows({ code: "news" }), [{ code: "news" }]);
	assert.deepEqual(lib.platformRows(null), []);
	assert.deepEqual(lib.platformRows("x"), []);
	assert.equal(lib.platformStatusLabel("draft"), "mer.platform.draft");
	assert.equal(lib.platformStatusLabel(true), "mer.platform.yes");
	assert.equal(lib.platformStatusLabel(false), "mer.platform.no");
	assert.equal(lib.platformStatusLabel("unknown-value"), "unknown-value");
	assert.equal(lib.platformStatusLabel(null), "—");
});

test("list modules/site-modules/history/lifecycle through the frontend client", async () => {
	const modules = await lib.platformList(
		owner.tenantId,
		"platform-core",
		"/modules",
	);
	assert.ok(
		modules.some((m) => m.slug === "platform-core" && m.core === true),
	);
	const one = await lib.platformList(
		owner.tenantId,
		"platform-core",
		"/modules/site-builder",
	);
	assert.equal(one[0]?.slug, "site-builder");
	const siteModules = await lib.platformList(
		owner.tenantId,
		"platform-core",
		"/site-modules",
	);
	assert.equal(
		siteModules.find((m) => m.slug === "platform-core")?.enabled,
		true,
	);
	assert.deepEqual(
		await lib.platformList(owner.tenantId, "platform-core", "/history"),
		[],
	);
	assert.deepEqual(
		await lib.platformList(owner.tenantId, "platform-core", "/lifecycle"),
		[],
	);
});

test("enable/disable/resolve actions and lifecycle install via platformAction", async () => {
	const plan: any = await lib.platformAction(
		owner.tenantId,
		"platform-core",
		"/resolve",
		{
			modules: ["pos-sales"],
		},
	);
	assert.equal(plan.order.at(-1), "pos-sales");
	const enabled: any = await lib.platformAction(
		owner.tenantId,
		"platform-core",
		"/enable",
		{
			modules: ["omnichannel"],
		},
	);
	assert.ok(enabled.changed.includes("omnichannel"));
	const disabled: any = await lib.platformAction(
		owner.tenantId,
		"platform-core",
		"/modules/omnichannel/disable",
	);
	assert.deepEqual(disabled.changed, ["omnichannel"]);
	const history = await lib.platformList(
		owner.tenantId,
		"platform-core",
		"/history",
	);
	assert.ok(history.length >= 3);
	assert.ok(history.every((h) => h.actorId === owner.accountId));

	const installed: any = await lib.platformAction(
		owner.tenantId,
		"platform-core",
		"/lifecycle/install",
		{ slug: "pos-sales" },
	);
	assert.equal(installed.status, "installed");
	const upgraded: any = await lib.platformAction(
		owner.tenantId,
		"platform-core",
		"/lifecycle/upgrade",
		{ slug: "pos-sales", version: "1.1.0" },
	);
	assert.equal(upgraded.version, "1.1.0");
	const rolled: any = await lib.platformAction(
		owner.tenantId,
		"platform-core",
		"/lifecycle/rollback",
		{ slug: "pos-sales" },
	);
	assert.equal(rolled.version, "1.0.0");
	const removed: any = await lib.platformAction(
		owner.tenantId,
		"platform-core",
		"/lifecycle/uninstall",
		{ slug: "pos-sales" },
	);
	assert.equal(removed.status, "uninstalled");
});

test("flags: tenant list/override/evaluate; global create is not a tenant endpoint", async () => {
	const key = `fe-beta-${suffix}`;
	await assert.rejects(
		lib.platformCreate(owner.tenantId, "platform-core", "/flags", {
			key,
			description: "Beta",
		}),
		/not declared/,
	);
	// Seed the flag through the platform-scope API, then drive the tenant
	// surface through the frontend client.
	const platform = await api.createActor("platform", "owner");
	for (const row of api.db.sessions.values()) {
		if (row.account_id === platform.accountId) {
			row.permissions.push("platform.feature-flags.manage");
		}
	}
	const created = await api.request("POST", "/platform/feature-flags", {
		token: platform.token,
		body: { key, description: "Beta", defaultEnabled: false },
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));

	let flags = await lib.platformList(
		owner.tenantId,
		"platform-core",
		"/flags",
	);
	assert.equal(flags.find((f) => f.key === key)?.enabled, false);
	const updated: any = await lib.platformUpdate(
		owner.tenantId,
		"platform-core",
		`/flags/${key}`,
		{ enabledForTenant: true },
		"PUT",
	);
	assert.equal(updated.key, key);
	flags = await lib.platformList(owner.tenantId, "platform-core", "/flags");
	assert.equal(flags.find((f) => f.key === key)?.enabled, true);
	const evaluated = await lib.platformList(
		owner.tenantId,
		"platform-core",
		`/flags/${key}/evaluate`,
	);
	assert.equal(evaluated[0]?.enabled, true);
	assert.equal(evaluated[0]?.source, "override");
});

test("errors map to MerApiError; undeclared paths are refused client-side", async () => {
	await assert.rejects(
		lib.platformList(
			owner.tenantId,
			"platform-core",
			"/config/platform-core",
		),
		(error: any) =>
			error.status === 404 && error.code === "CONFIG_SCHEMA_NOT_FOUND",
	);
	await assert.rejects(
		lib.platformUpdate(
			owner.tenantId,
			"platform-core",
			"/config/platform-core",
			{ values: {} },
			"PUT",
		),
		(error: any) =>
			error.status === 404 && error.code === "CONFIG_SCHEMA_NOT_FOUND",
	);
	await assert.rejects(
		lib.platformList(
			owner.tenantId,
			"platform-core",
			"/modules/no-such-module",
		),
		(error: any) =>
			error.status === 404 && error.code === "MODULE_NOT_FOUND",
	);
	for (const [moduleSlug, path] of [
		["platform-core", "/no-such-route"],
		["platform-core", "/modules/../../flags"],
		["no-such-module", "/modules"],
	] as const) {
		await assert.rejects(
			lib.platformList(owner.tenantId, moduleSlug, path),
			/not declared/,
		);
	}
	await assert.rejects(
		lib.platformDelete(
			owner.tenantId,
			"platform-core",
			"/modules/pos-sales",
		),
		/not declared/,
	);
});
