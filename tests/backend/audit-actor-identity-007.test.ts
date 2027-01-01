import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import test from "node:test";

/** rxjs is an apps/api dependency, not a root one: load it from there. */
const { lastValueFrom, of } = createRequire(
	join(process.cwd(), "apps/api/package.json"),
)("rxjs") as {
	lastValueFrom: <T>(source: unknown) => Promise<T>;
	of: (value: unknown) => never;
};
import {
	ActorIdentityRegistry,
	sharedActorIdentityRegistry,
} from "../../packages/backend-platform/src/audit/actor-identity";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import {
	AuditLogInterceptor,
	resolveAuditBranch,
} from "../../apps/api/src/audit-log.interceptor";
import { SessionGuard } from "../../apps/api/src/session.guard";

const TENANT = "11111111-1111-4111-8111-111111111111";
const ACTOR = "33333333-3333-4333-8333-333333333333";

test("registry merges name/roles and branch scope independently", () => {
	const registry = new ActorIdentityRegistry();
	registry.register(TENANT, ACTOR, {
		actorName: "  Nguyễn Văn A  ",
		actorRoles: ["staff", "cashier", "staff"],
	});
	registry.register(TENANT.toUpperCase(), ACTOR, {
		branchIds: ["branch-1", "branch-2", "bad branch!"],
	});
	assert.deepEqual(registry.get(TENANT, ACTOR), {
		actorName: "Nguyễn Văn A",
		actorRoles: ["staff", "cashier"],
		branchIds: ["branch-1", "branch-2"],
	});
	// Re-issuance refreshes name/roles, branch scope survives.
	registry.register(TENANT, ACTOR, {
		actorName: "Nguyễn Văn B",
		actorRoles: ["manager"],
	});
	assert.deepEqual(registry.get(TENANT, ACTOR), {
		actorName: "Nguyễn Văn B",
		actorRoles: ["manager"],
		branchIds: ["branch-1", "branch-2"],
	});
	assert.equal(registry.get(TENANT, "nobody"), undefined);
	registry.clear(TENANT, ACTOR);
	assert.equal(registry.get(TENANT, ACTOR), undefined);
});

test("branch resolution honours assigned scope, drops forgeries", () => {
	// Declared inside scope wins; outside scope is dropped.
	assert.equal(
		resolveAuditBranch("branch-2", ["branch-1", "branch-2"]),
		"branch-2",
	);
	assert.equal(
		resolveAuditBranch("branch-9", ["branch-1", "branch-2"]),
		undefined,
	);
	// No declaration: single assigned branch is the actor's branch,
	// multiple assigned branches stay unscoped rather than guessing.
	assert.equal(resolveAuditBranch(undefined, ["branch-1"]), "branch-1");
	assert.equal(
		resolveAuditBranch(undefined, ["branch-1", "branch-2"]),
		undefined,
	);
	// Unscoped actor: declared branch kept after shape check only.
	assert.equal(resolveAuditBranch("branch-1", []), "branch-1");
	assert.equal(resolveAuditBranch("bad branch!", []), undefined);
	assert.equal(resolveAuditBranch(undefined, undefined), undefined);
});

function fakeContext(request: Record<string, unknown>) {
	return {
		getClass: () => class Dummy {},
		getHandler: () => function handler() {},
		switchToHttp: () => ({
			getRequest: () => request,
			getResponse: () => ({
				statusCode: 200,
				setHeader: () => undefined,
			}),
		}),
	} as never;
}

test("interceptor context carries stamped name, roles and branch", async () => {
	const store = new AuditStore();
	const interceptor = new AuditLogInterceptor(store);
	await lastValueFrom(
		interceptor.intercept(
			fakeContext({
				method: "POST",
				originalUrl: `/v1/orgs/${TENANT}/catalog/products`,
				params: { orgId: TENANT },
				query: {},
				body: { name: "Điện thoại X", branchId: "branch-9" },
				headers: {
					"x-actor-id": ACTOR,
					"x-actor-permissions": "catalog.manage",
					"x-actor-name": encodeURIComponent("Nguyễn Văn A"),
					"x-actor-roles": "staff,cashier",
					"x-actor-branch-ids": "branch-1,branch-2",
				},
				socket: { remoteAddress: "203.0.113.7" },
			}),
			{
				handle: () => of({ data: { id: "product-9" } }),
			} as never,
		),
	);
	const event = store.query(TENANT).items[0]!;
	assert.equal(event.actorName, "Nguyễn Văn A");
	assert.deepEqual(event.actorRoles, ["staff", "cashier"]);
	// Body claimed branch-9, outside the assigned scope: dropped.
	assert.equal(event.branchId, undefined);
});

function guardHarness(
	store: AuditStore,
	request: Record<string, unknown>,
	permission: string,
	sessionPermissions: string[],
) {
	const db = {
		query: async () => [
			{
				tenant_id: TENANT,
				account_id: ACTOR,
				permissions: sessionPermissions,
			},
		],
	};
	const context = {
		getClass: () => class Dummy {},
		getHandler: () => function handler() {},
		switchToHttp: () => ({
			getRequest: () => request,
			getResponse: () => ({ setHeader: () => undefined }),
		}),
	} as never;
	const reflector = {
		get: (key: string) =>
			key === "mer:required-permission" ? permission : undefined,
	} as never;
	return new SessionGuard(db as never, reflector, store);
}

test("guard stamps real identity and strips spoofed actor headers", async () => {
	sharedActorIdentityRegistry.register(TENANT, ACTOR, {
		actorName: "Nguyễn Văn A",
		actorRoles: ["staff", "cashier"],
		branchIds: ["branch-1"],
	});
	const store = new AuditStore();
	const request: Record<string, unknown> = {
		headers: {
			authorization: `Bearer ${"a".repeat(48)}`,
			"x-actor-name": encodeURIComponent("Kẻ Giả Mạo"),
			"x-actor-roles": "super-admin",
			"x-actor-branch-ids": "branch-9",
		},
		params: { orgId: TENANT },
		method: "POST",
		originalUrl: `/api/v1/orgs/${TENANT}/catalog/products`,
		socket: { remoteAddress: "203.0.113.8" },
	};
	const guard = guardHarness(store, request, "catalog.manage", [
		"catalog.manage",
	]);
	assert.equal(await guard.canActivate(fakeContext(request)), true);
	const headers = request.headers as Record<string, string>;
	assert.equal(decodeURIComponent(headers["x-actor-name"]!), "Nguyễn Văn A");
	assert.equal(headers["x-actor-roles"], "staff,cashier");
	assert.equal(headers["x-actor-branch-ids"], "branch-1");
});

test("guard denial records actor name, roles and assigned branch", async () => {
	sharedActorIdentityRegistry.register(TENANT, ACTOR, {
		actorName: "Nguyễn Văn A",
		actorRoles: ["staff", "cashier"],
		branchIds: ["branch-1"],
	});
	const store = new AuditStore();
	const request: Record<string, unknown> = {
		headers: {
			authorization: `Bearer ${"a".repeat(48)}`,
			"x-branch-id": "branch-9",
		},
		params: { orgId: TENANT },
		method: "POST",
		originalUrl: `/api/v1/orgs/${TENANT}/catalog/products`,
		socket: { remoteAddress: "203.0.113.8" },
	};
	const guard = guardHarness(store, request, "catalog.manage", [
		"catalog.read",
	]);
	await assert.rejects(guard.canActivate(fakeContext(request)));
	const denied = store.query(TENANT).items[0]!;
	assert.equal(denied.action, "authz.denied");
	assert.equal(denied.actorName, "Nguyễn Văn A");
	assert.deepEqual(denied.actorRoles, ["staff", "cashier"]);
	// Declared branch-9 is outside scope; single assigned branch wins.
	assert.equal(denied.branchId, "branch-1");
});
