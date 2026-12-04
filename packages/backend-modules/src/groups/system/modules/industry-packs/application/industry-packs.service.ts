import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { MODULE_CATALOG } from "../../../../module-catalog";
import {
    INDUSTRY_PACKS,
    findIndustryPack,
    type IndustryPack,
    type PackApplication,
    type PackComparison,
} from "../domain/industry-packs";
import type { IndustryPacksStore } from "./industry-packs-store";

export interface IndustryPacksServiceDeps {
    audit?: AuditStore;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

/**
 * Industry packs application service (ENT).
 *
 * Templates are constants shipped with the platform; this service is
 * the registry around them. It guards the templates against the module
 * catalog (a pack may never recommend a module that does not exist),
 * records applications per tenant with a full settings snapshot, and
 * answers the two questions onboarding asks: what would this trade's
 * setup look like (compare), and what is this tenant actually running
 * on (configuration).
 *
 * Applying the same pack twice is idempotent — the live application is
 * returned. Applying it again after another pack intervened creates a
 * fresh application and supersedes the tenant's previous application
 * of that same pack; packs of different trades may layer, and the
 * tenant configuration merges them in application order.
 */
export class IndustryPacksService {
    constructor(
        private readonly store: IndustryPacksStore,
        private readonly deps: IndustryPacksServiceDeps = {},
    ) {}

    listPacks(): IndustryPack[] {
        return [...INDUSTRY_PACKS];
    }

    getPack(code: string): IndustryPack {
        const pack = findIndustryPack(code);
        if (!pack) {
            throw new ApiError(
                "PACK_NOT_FOUND",
                `Industry pack ${code} does not exist`,
                404,
                { code },
            );
        }
        // A template that names a module the catalog does not know is a
        // platform bug; surface it loudly instead of applying halfway.
        const known = new Set(MODULE_CATALOG.map((entry) => entry.slug));
        const unknown = pack.recommendedModules.filter(
            (slug) => !known.has(slug),
        );
        if (unknown.length > 0) {
            throw new ApiError(
                "PACK_TEMPLATE_INVALID",
                `Pack ${code} recommends unknown modules: ${unknown.join(", ")}`,
                500,
                { code, unknown },
            );
        }
        return pack;
    }

    comparePacks(codeA: string, codeB: string): PackComparison {
        const a = this.getPack(assertNonEmptyString(codeA, "a"));
        const b = this.getPack(assertNonEmptyString(codeB, "b"));
        const setA = new Set(a.recommendedModules);
        const setB = new Set(b.recommendedModules);
        const keys = new Set([
            ...Object.keys(a.settings),
            ...Object.keys(b.settings),
        ]);
        const settingDiffs: PackComparison["settingDiffs"] = [];
        for (const key of keys) {
            const valueA = a.settings[key];
            const valueB = b.settings[key];
            if (JSON.stringify(valueA) !== JSON.stringify(valueB)) {
                settingDiffs.push({ key, a: valueA, b: valueB });
            }
        }
        return {
            a: a.code,
            b: b.code,
            modulesOnlyInA: a.recommendedModules.filter(
                (slug) => !setB.has(slug),
            ),
            modulesOnlyInB: b.recommendedModules.filter(
                (slug) => !setA.has(slug),
            ),
            commonModules: a.recommendedModules.filter((slug) =>
                setB.has(slug),
            ),
            settingDiffs: settingDiffs.sort((x, y) =>
                x.key.localeCompare(y.key),
            ),
        };
    }

    /**
     * Records the tenant's adoption of a pack: the recommended modules
     * and the settings snapshot are frozen onto the application so a
     * later template change never rewrites a running tenant's setup.
     */
    applyPack(
        tenantId: string,
        code: string,
        options: CallOptions = {},
    ): PackApplication {
        const pack = this.getPack(code);
        const applications = this.store.listApplications(tenantId);
        const live = applications.find(
            (application) =>
                application.packCode === pack.code &&
                application.status === "applied",
        );
        if (live) return live;
        for (const application of applications) {
            if (application.packCode === pack.code) {
                this.store.updateApplication({
                    ...application,
                    status: "superseded",
                });
            }
        }
        const application: PackApplication = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            packCode: pack.code,
            status: "applied",
            enabledModules: [...pack.recommendedModules],
            appliedSettings: { ...pack.settings },
            appliedBy: options.actorId,
            createdAt: Date.now(),
        };
        this.store.insertApplication(application);
        this.audit(
            tenantId,
            options,
            "industry-packs.pack-applied",
            application.id,
            {
                packCode: pack.code,
                moduleCount: application.enabledModules.length,
            },
        );
        return application;
    }

    listApplications(
        tenantId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PackApplication> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listApplications(tenantId)
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /**
     * The tenant's effective configuration: every live application's
     * settings merged in application order (later packs win per key),
     * plus the union of enabled modules.
     */
    getTenantConfiguration(tenantId: string): {
        tenantId: string;
        applications: PackApplication[];
        enabledModules: string[];
        settings: Record<string, unknown>;
    } {
        const applications = this.store
            .listApplications(tenantId)
            .filter((application) => application.status === "applied")
            .sort((a, b) => a.createdAt - b.createdAt);
        const settings: Record<string, unknown> = {};
        const enabledModules: string[] = [];
        for (const application of applications) {
            Object.assign(settings, application.appliedSettings);
            for (const slug of application.enabledModules) {
                if (!enabledModules.includes(slug)) enabledModules.push(slug);
            }
        }
        return {
            tenantId: tenantId.trim().toLowerCase(),
            applications,
            enabledModules,
            settings,
        };
    }

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "industry-packs",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
