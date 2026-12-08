import type { PlatformTenant, TenantBranding } from "../domain/platform-admin";

/**
 * Storage contract for the platform-admin module. It stores only the
 * platform registry itself — tenant records, their provisioning
 * (idempotency) keys and their branding. Everything inside a tenant
 * (accounts, orders, stock…) stays with the owning modules; the
 * registry references the first owner by account id only. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour.
 */
export interface PlatformTenantStore {
	insertTenant(tenant: PlatformTenant): void;
	updateTenant(tenant: PlatformTenant): void;
	findTenantById(tenantId: string): PlatformTenant | undefined;
	findTenantBySlug(slug: string): PlatformTenant | undefined;
	findTenantByProvisioningKey(key: string): PlatformTenant | undefined;
	listTenants(): PlatformTenant[];
	saveBranding(branding: TenantBranding): void;
	findBranding(tenantId: string): TenantBranding | undefined;
}

function key(value: string): string {
	return value.trim().toLowerCase();
}

export class InMemoryPlatformTenantStore implements PlatformTenantStore {
	private readonly tenants = new Map<string, PlatformTenant>();
	private readonly branding = new Map<string, TenantBranding>();

	insertTenant(tenant: PlatformTenant): void {
		this.tenants.set(key(tenant.id), tenant);
	}

	updateTenant(tenant: PlatformTenant): void {
		this.tenants.set(key(tenant.id), tenant);
	}

	findTenantById(tenantId: string): PlatformTenant | undefined {
		return this.tenants.get(key(tenantId));
	}

	findTenantBySlug(slug: string): PlatformTenant | undefined {
		const wanted = key(slug);
		return [...this.tenants.values()].find(
			(tenant) => key(tenant.slug) === wanted,
		);
	}

	findTenantByProvisioningKey(
		provisioningKey: string,
	): PlatformTenant | undefined {
		return [...this.tenants.values()].find(
			(tenant) => tenant.provisioningKey === provisioningKey,
		);
	}

	listTenants(): PlatformTenant[] {
		return [...this.tenants.values()].sort(
			(a, b) => a.createdAt - b.createdAt,
		);
	}

	saveBranding(branding: TenantBranding): void {
		this.branding.set(key(branding.tenantId), branding);
	}

	findBranding(tenantId: string): TenantBranding | undefined {
		return this.branding.get(key(tenantId));
	}
}
