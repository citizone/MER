import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestApi, TestActor } from "./api-harness";
import { listBackendRoutes, type BackendRoute } from "./inventory";

export function routesForModule(module: string): BackendRoute[] {
	return listBackendRoutes().filter((r) => r.module === module);
}

/** Fill :param segments with plausible ids (uuid where orgId, else probe id). */
export function materialize(route: BackendRoute, tenantId: string): string {
	const path = route.path
		.split("/")
		.map((seg) => {
			if (!seg.startsWith(":")) return seg;
			if (seg === ":orgId") return tenantId;
			if (/id$/i.test(seg) || seg === ":siteId") return randomUUID();
			return "probe-value";
		})
		.join("/");
	return `/${path}`;
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Systematic per-route matrix. For every route of the module:
 *  - unauthenticated: 401 (unless public route)
 *  - cross-tenant owner: 403 (tenant isolation; platform routes 403 too)
 *  - staff without module permission: 403 when permission is module-scoped
 *  - owner with malformed/empty body: never 500, never route-404, never 403
 *    (400/404-resource/409/422 are acceptable domain answers; 2xx ok)
 * Returns the routes exercised so callers can assert completeness.
 */
export async function runRouteMatrix(
	api: TestApi,
	module: string,
	actors: { owner: TestActor; staff: TestActor; otherTenantOwner: TestActor },
): Promise<BackendRoute[]> {
	const routes = routesForModule(module);
	assert.ok(routes.length > 0, `module ${module} has no routes inventoried`);
	for (const route of routes) {
		const label = `${route.method} /${route.path}`;
		const ownPath = materialize(route, actors.owner.tenantId);
		const body = MUTATING.has(route.method) ? {} : undefined;

		if (!route.publicRoute) {
			const unauth = await api.request(route.method, ownPath, { body });
			assert.equal(
				unauth.status,
				401,
				`${label}: unauthenticated must be 401, got ${unauth.status}`,
			);
		}

		// Public (pre-auth) routes have no session to isolate by tenant;
		// their isolation is proven bespoke (credentials/proof/token
		// are bound to the org in the path).
		if (route.path.includes(":orgId") && !route.publicRoute) {
			const cross = await api.request(route.method, ownPath, {
				token: actors.otherTenantOwner.token,
				body,
			});
			assert.equal(
				cross.status,
				403,
				`${label}: cross-tenant must be 403, got ${cross.status}`,
			);
		}

		if (
			route.permission &&
			!route.publicRoute &&
			!route.permission.startsWith("platform.") &&
			route.permission !== "public"
		) {
			const staff = await api.request(route.method, ownPath, {
				token: actors.staff.token,
				body,
			});
			// Staff may legitimately hold some read permissions via job roles;
			// only assert denial when the permission is not a staff baseline.
			const staffBaseline = [
				// Own notifications only (service-scoped to the recipient);
				// notifications.compose stays owner/admin and is asserted.
				"notifications.read",
				"notifications.manage",
				"user-accounts.read",
				"user-accounts.onboarding.read",
				"user-accounts.onboarding.write",
				"user-accounts.self.read",
				"user-accounts.self.write",
			];
			if (!staffBaseline.includes(route.permission)) {
				assert.equal(
					staff.status,
					403,
					`${label}: staff without ${route.permission} must be 403, got ${staff.status}`,
				);
			}
		}

		const owner = await api.request(route.method, ownPath, {
			token: actors.owner.token,
			body,
		});
		// Platform-permission routes are operator-only: a tenant owner is
		// legitimately Forbidden there (staff check above already skips them).
		if (!route.permission?.startsWith("platform.")) {
			assert.notEqual(owner.status, 403, `${label}: owner must not be Forbidden`);
		}
		assert.ok(
			owner.status < 500,
			`${label}: owner probe must not 5xx, got ${owner.status} ${JSON.stringify(owner.body).slice(0, 200)}`,
		);
		if (owner.status === 404) {
			const code = owner.body?.error?.code ?? "";
			assert.notEqual(
				code,
				"",
				`${label}: 404 must carry a domain error code, not bare route-missing`,
			);
		}
	}
	return routes;
}

/** Standard envelope assertion for success + error shapes. */
export function assertEnvelope(body: any, label: string): void {
	assert.ok(body && typeof body === "object", `${label}: body must be object`);
	assert.ok(
		"data" in body || "error" in body,
		`${label}: envelope must carry data or error`,
	);
	if ("error" in body) {
		assert.equal(typeof body.error.code, "string", `${label}: error.code`);
		assert.equal(typeof body.error.message, "string", `${label}: error.message`);
	}
}
