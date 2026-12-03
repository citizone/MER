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
