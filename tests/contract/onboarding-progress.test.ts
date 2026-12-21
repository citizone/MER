import assert from "node:assert/strict";
import test from "node:test";
import {
	ApiError,
	AuditStore,
} from "../../packages/backend-platform/src/index";
import {
	InMemoryOnboardingProgressStore,
	OnboardingProgressService,
} from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/onboarding-progress.service";
import { OnboardingController } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/presentation/http/onboarding.controller";
import { ROLE_PERMISSIONS } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/account";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const USER_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function hasCode(code: string) {
	return (error: unknown) => error instanceof ApiError && error.code === code;
}

function makeService() {
	let now = 1_700_000_000_000;
	const audit = new AuditStore();
	const service = new OnboardingProgressService(
		new InMemoryOnboardingProgressStore(),
		audit,
		() => now++,
	);
	return { service, audit };
}

// UX-07-T2: leave mid-flow, come back, resume at the same step with
// the draft reference into the owning module intact.
test("onboarding progress saves and resumes per org, user and flow", () => {
	const { service } = makeService();
	const saved = service.saveProgress(TENANT_A, USER_1, "import", {
		currentStepCode: "IMPORT-02",
		draftRef: "batch-123",
	});
	assert.equal(saved.currentStepCode, "IMPORT-02");
	assert.equal(saved.draftRef, "batch-123");

	service.saveProgress(TENANT_A, USER_1, "setup", {
		currentStepCode: "SETUP-02",
	});
	const listed = service.listProgress(TENANT_A, USER_1);
	assert.deepEqual(
		listed.flows.map((flow) => flow.flowId),
		["import", "setup"],
	);
	assert.equal(
		listed.flows.find((flow) => flow.flowId === "import")?.draftRef,
		"batch-123",
	);

	// Another user and another tenant see nothing of it.
	assert.deepEqual(service.listProgress(TENANT_A, USER_2).flows, []);
	assert.deepEqual(service.listProgress(TENANT_B, USER_1).flows, []);
});

// UX-NC03: double submit / retry after a network drop converges on
// one record; clearing a completed flow is itself idempotent.
test("onboarding progress save and clear are idempotent", () => {
	const { service, audit } = makeService();
	const input = { currentStepCode: "SALE-01", draftRef: "shift-9" };
	service.saveProgress(TENANT_A, USER_1, "sale", input);
	const replayed = service.saveProgress(TENANT_A, USER_1, "sale", input);
	assert.equal(service.listProgress(TENANT_A, USER_1).flows.length, 1);
	assert.equal(replayed.currentStepCode, "SALE-01");

	assert.deepEqual(service.clearProgress(TENANT_A, USER_1, "sale"), {
		flowId: "sale",
		cleared: true,
	});
	assert.deepEqual(service.clearProgress(TENANT_A, USER_1, "sale"), {
		flowId: "sale",
		cleared: false,
	});
	assert.deepEqual(service.listProgress(TENANT_A, USER_1).flows, []);

	const actions = audit
		.query(TENANT_A, { actorId: USER_1 }, { page: 1, pageSize: 50 })
		.items.map((event) => event.action)
		.sort();
	assert.deepEqual(actions, [
		"onboarding.flow-completed",
		"onboarding.progress-saved",
		"onboarding.step-resumed",
	]);
});

test("onboarding progress rejects unknown flows, foreign steps and anonymous callers", () => {
	const { service } = makeService();
	assert.throws(
		() =>
			service.saveProgress(TENANT_A, USER_1, "nope", {
				currentStepCode: "SETUP-01",
			}),
		hasCode("ONBOARDING_FLOW_INVALID"),
	);
	// A step code from another flow is not accepted for this flow.
	assert.throws(
		() =>
			service.saveProgress(TENANT_A, USER_1, "setup", {
				currentStepCode: "IMPORT-01",
			}),
		hasCode("ONBOARDING_STEP_INVALID"),
	);
	assert.throws(
		() => service.listProgress(TENANT_A, ""),
		hasCode("ONBOARDING_ACTOR_REQUIRED"),
	);
	assert.throws(
		() =>
			service.saveProgress(TENANT_A, USER_1, "setup", {
				currentStepCode: "SETUP-01",
				draftRef: "x".repeat(201),
			}),
		hasCode("ONBOARDING_DRAFT_REF_INVALID"),
	);
});

// The HTTP surface is the documented contract:
// GET/PUT/DELETE /orgs/:orgId/onboarding/progress[/:flowId], with the
// actor taken from the guard-written x-actor-id header.
test("onboarding controller exposes the progress contract", async () => {
	const { service } = makeService();
	const controller = new OnboardingController(service);

	const put = await controller.saveProgress(TENANT_A, "setup", USER_1, {
		currentStepCode: "SETUP-03",
	});
	assert.equal(put.data.currentStepCode, "SETUP-03");

	const listed = await controller.listProgress(TENANT_A, USER_1);
	assert.equal(listed.data.flows.length, 1);

	const cleared = await controller.clearProgress(TENANT_A, "setup", USER_1);
	assert.equal(cleared.data.cleared, true);

	// No actor header (legacy session) is refused, never guessed.
	await assert.rejects(
		() => controller.listProgress(TENANT_A, undefined),
		hasCode("ONBOARDING_ACTOR_REQUIRED"),
	);
});

test("staff-facing roles carry the onboarding permissions, customers do not", () => {
	for (const role of ["owner", "admin", "staff"] as const) {
		assert.ok(
			ROLE_PERMISSIONS[role].includes("user-accounts.onboarding.read"),
			role,
		);
		assert.ok(
			ROLE_PERMISSIONS[role].includes("user-accounts.onboarding.write"),
			role,
		);
	}
	assert.deepEqual(ROLE_PERMISSIONS.customer, []);
});
