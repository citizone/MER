import { ApiError } from "./api-standard";

export interface TenantContext {
	tenantId: string;
	userId?: string;
	permissions: readonly string[];
}

const TENANT_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** Tenant scope violation; maps to HTTP 403 in the API error envelope. */
export class TenantScopeError extends ApiError {
	constructor(message = "Resource does not belong to the current tenant") {
		super("TENANT_SCOPE_DENIED", message, 403);
		this.name = "TenantScopeError";
	}
}

/**
 * Builds the server-side tenant context. The tenant is always derived from
 * the authenticated session/membership, never from a client-supplied field
 * alone; route params are checked against it with assertSameTenant.
 */
export function createTenantContext(input: {
	tenantId: string;
	userId?: string;
	permissions?: readonly string[];
}): TenantContext {
	const tenantId = input.tenantId.trim().toLowerCase();
	if (!TENANT_ID_PATTERN.test(tenantId))
		throw new RangeError("Invalid tenant id");
	return {
		tenantId,
		userId: input.userId,
		permissions: input.permissions ?? [],
	};
}

export function assertSameTenant(
	context: TenantContext,
	tenantId: string,
): void {
	if (context.tenantId !== tenantId.trim().toLowerCase())
		throw new TenantScopeError();
}

export function hasPermission(
	context: TenantContext,
	permission: string,
): boolean {
	return context.permissions.includes(permission);
}

export function assertPermission(
	context: TenantContext,
	permission: string,
): void {
	if (!hasPermission(context, permission)) {
		throw new ApiError(
			"PERMISSION_DENIED",
			`Missing permission: ${permission}`,
			403,
		);
	}
}

/** Filters rows down to the current tenant; use for every list/read path. */
export function scopeToTenant<T extends { tenantId: string }>(
	context: TenantContext,
	rows: readonly T[],
): T[] {
	return rows.filter((row) => row.tenantId === context.tenantId);
}

/** Returns the row only when it belongs to the current tenant, else throws. */
export function requireTenantRow<T extends { tenantId: string }>(
	context: TenantContext,
	row: T | undefined,
): T {
	if (!row) throw new ApiError("NOT_FOUND", "Resource not found", 404);
	assertSameTenant(context, row.tenantId);
	return row;
}

/**
 * Reserved tenant id of the platform operator scope (CORE-01). Platform
 * sessions live under this tenant id; platform-admin permissions
 * (`platform.*`) are only honoured on sessions of this scope, never on
 * a tenant's own session.
 */
export const PLATFORM_TENANT_ID = "platform";

/** Lifecycle status of a tenant on the platform (CORE-01). */
export type TenantStatus = "active" | "suspended";

/**
 * Process-wide view of tenant lifecycle status. The platform-admin
 * module is the only writer (provisioning registers a tenant as
 * active; suspend/activate flip the status); the API session guard is
 * the reader that enforces it on org-scoped routes. Tenants the
 * platform API never provisioned (deployment-seeded tenants) have no
 * entry and are treated as active. The same contract is what a
 * persistent (database-backed) registry must honour.
 */
export class TenantStatusRegistry {
	private readonly statuses = new Map<string, TenantStatus>();

	setStatus(tenantId: string, status: TenantStatus): void {
		this.statuses.set(tenantId.trim().toLowerCase(), status);
	}

	getStatus(tenantId: string): TenantStatus | undefined {
		return this.statuses.get(tenantId.trim().toLowerCase());
	}

	isSuspended(tenantId: string): boolean {
		return this.getStatus(tenantId) === "suspended";
	}
}

/** The shared registry instance the guard and platform-admin agree on. */
export const sharedTenantStatusRegistry = new TenantStatusRegistry();

/**
 * The suspension gate for org-scoped traffic (CORE-01): throws
 * TENANT_SUSPENDED (403) when the tenant is marked suspended in the
 * registry. The session guard calls this for every org-scoped route;
 * services may call it too when they act on a tenant outside a request.
 */
export function assertTenantActive(
	tenantId: string,
	registry: TenantStatusRegistry = sharedTenantStatusRegistry,
): void {
	if (registry.isSuspended(tenantId)) {
		throw new ApiError(
			"TENANT_SUSPENDED",
			"Tenant is suspended; its org-scoped APIs are unavailable",
			403,
		);
	}
}
