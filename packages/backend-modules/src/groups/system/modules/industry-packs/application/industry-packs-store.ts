import type { PackApplication } from "../domain/industry-packs";

/**
 * Storage contract for the industry-packs module. The pack templates
 * themselves are code constants; only tenant applications are stored.
 * The same interface is what a persistent (PostgreSQL) implementation
 * must honour.
 */
export interface IndustryPacksStore {
    insertApplication(application: PackApplication): void;
    updateApplication(application: PackApplication): void;
    listApplications(tenantId: string): PackApplication[];
    findApplication(
        tenantId: string,
        applicationId: string,
    ): PackApplication | undefined;
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory IndustryPacksStore keyed by tenant. */
export class InMemoryIndustryPacksStore implements IndustryPacksStore {
    private readonly applications = new Map<string, PackApplication[]>();

    insertApplication(application: PackApplication): void {
        const key = tenantKey(application.tenantId);
        const list = this.applications.get(key) ?? [];
        list.push(application);
        this.applications.set(key, list);
    }

    updateApplication(application: PackApplication): void {
        const list =
            this.applications.get(tenantKey(application.tenantId)) ?? [];
        const index = list.findIndex((entry) => entry.id === application.id);
        if (index >= 0) list[index] = application;
    }

    listApplications(tenantId: string): PackApplication[] {
        return [...(this.applications.get(tenantKey(tenantId)) ?? [])];
    }

    findApplication(
        tenantId: string,
        applicationId: string,
    ): PackApplication | undefined {
        return this.listApplications(tenantId).find(
            (application) => application.id === applicationId,
        );
    }
}
