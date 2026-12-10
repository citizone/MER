import type {
	PlatformTenant,
	SupportSession,
	TenantBranding,
	TenantUsageSnapshot,
} from "../domain/platform-admin";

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
	/** PADM-UP26: usage snapshots ingested from platform collectors. */
	insertUsageSnapshot(snapshot: TenantUsageSnapshot): void;
	listUsageSnapshots(tenantId: string): TenantUsageSnapshot[];
	/** PADM-UP26: consented support screen-view sessions. */
	insertSupportSession(session: SupportSession): void;
	updateSupportSession(session: SupportSession): void;
	findSupportSession(
		tenantId: string,
		sessionId: string,
	): SupportSession | undefined;
	listSupportSessions(tenantId: string): SupportSession[];
}

function key(value: string): string {
	return value.trim().toLowerCase();
}

export class InMemoryPlatformTenantStore implements PlatformTenantStore {
	private readonly tenants = new Map<string, PlatformTenant>();
	private readonly branding = new Map<string, TenantBranding>();
	private readonly usageSnapshots = new Map<string, TenantUsageSnapshot[]>();
	private readonly supportSessions = new Map<string, SupportSession[]>();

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

	insertUsageSnapshot(snapshot: TenantUsageSnapshot): void {
		const list = this.usageSnapshots.get(key(snapshot.tenantId)) ?? [];
		list.push(snapshot);
		this.usageSnapshots.set(key(snapshot.tenantId), list);
	}

	listUsageSnapshots(tenantId: string): TenantUsageSnapshot[] {
		return [...(this.usageSnapshots.get(key(tenantId)) ?? [])].sort(
			(a, b) => b.capturedAt - a.capturedAt,
		);
	}

	insertSupportSession(session: SupportSession): void {
		const list = this.supportSessions.get(key(session.tenantId)) ?? [];
		list.push(session);
		this.supportSessions.set(key(session.tenantId), list);
	}

	updateSupportSession(session: SupportSession): void {
		const list = this.supportSessions.get(key(session.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === session.id);
		if (index >= 0) list[index] = session;
		this.supportSessions.set(key(session.tenantId), list);
	}

	findSupportSession(
		tenantId: string,
		sessionId: string,
	): SupportSession | undefined {
		return this.listSupportSessions(tenantId).find(
			(entry) => entry.id === sessionId,
		);
	}

	listSupportSessions(tenantId: string): SupportSession[] {
		return [...(this.supportSessions.get(key(tenantId)) ?? [])].sort(
			(a, b) => b.createdAt - a.createdAt,
		);
	}
}
