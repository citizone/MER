import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/release.js");
const state: { releaseId?: string } = {};

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/release.js");
});

after(async () => {
	await api.close();
});

test("release + gates through frontend client, sign-off mapping", async () => {
	assert.equal(lib.releaseOrgId(), tenant);
	const templates = await lib.listGateTemplates(tenant);
	assert.ok(templates.length >= 6);

	const release = await lib.createRelease(tenant, {
		version: "9.0.0",
		title: "FE release",
		withStandardGates: true,
	});
	state.releaseId = release.id;
	assert.equal(release.status, "planning");
	const got = await lib.getRelease(tenant, release.id);
	assert.equal(got.version, "9.0.0");
	const page = await lib.listReleases(tenant, 1, 10);
	assert.ok(page.items.some((r) => r.id === release.id));

	const gates = await lib.listGates(tenant, release.id);
	assert.equal(gates.length, templates.length);
	const custom = await lib.addGate(tenant, release.id, {
		gateKey: "fe-check",
		title: "FE check",
		required: true,
	});
	assert.equal(custom.status, "pending");

	// Frontend {status, expected, actual} maps to backend decision/snapshots.
	await assert.rejects(
		() =>
			lib.signOffGate(tenant, release.id, custom.id, {
				status: "passed",
				expected: { rows: 10 },
				actual: { rows: 9 },
			}),
		(err: any) => err.status === 409 && err.code === "GATE_SNAPSHOT_DEVIATION",
	);
	const signed = await lib.signOffGate(tenant, release.id, custom.id, {
		status: "passed",
		evidenceRef: "ci/1",
		expected: { rows: 10 },
		actual: { rows: 10 },
	});
	assert.equal(signed.status, "passed");
	assert.equal(signed.signedOffBy, owner.accountId);

	const progress = await lib.getProgress(tenant, release.id);
	assert.equal(progress.totalGates, templates.length + 1);
	assert.ok(progress.passed >= 1);
	const notes = await lib.getReleaseNotes(tenant, release.id);
	assert.equal(notes.version, "9.0.0");

	const updated = await lib.updateRelease(tenant, release.id, {
		title: "FE release (renamed)",
	});
	assert.equal(updated.title, "FE release (renamed)");

	await assert.rejects(
		() => lib.getRelease(tenant, randomUUID()),
		(err: any) => err.status === 404,
	);
	await assert.rejects(
		() => lib.createRelease(tenant, { version: "9.0.0", title: "Dup" }),
		(err: any) => err.status === 409,
	);
});
