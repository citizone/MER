import { randomUUID } from "node:crypto";
import { ApiError, assertNonEmptyString } from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import type { PackageTier } from "../../../../../module-catalog";
import {
	builtInManifests,
	isCoreModule,
	resolveEnablement,
	validateManifest,
	type EnablementPlan,
	type ModuleManifest,
} from "../domain/platform-core";
import type {
	EnablementHistoryEntry,
	PlatformCoreStore,
} from "./platform-core-store";

export interface PlatformCoreServiceDeps {
	audit?: AuditStore;
	/** Extra manifests (future platform modules, extensions). */
	manifests?: readonly ModuleManifest[];
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	reason?: string;
	emitSideEffects?: boolean;
}

export interface SiteModuleState {
	slug: string;
	name: string;
	version: string;
	group: string;
	tier: ModuleManifest["tier"];
	core: boolean;
	enabled: boolean;
	autoEnabled: boolean;
	dependencies: string[];
	updatedAt?: number;
}

export interface EnablementResult {
	tenantId: string;
	/** Modules whose state actually changed, dependencies first. */
	changed: string[];
	/** Requested modules already enabled (idempotent no-ops). */
	alreadyEnabled: string[];
	modules: SiteModuleState[];
}

/**
 * MER Platform Core service (PLAT-02..04): the module registry and
 * per-site enablement.
 *
 * - Registry: built-in manifests derived from the module catalog,
 *   plus manifests registered at construction (future platform
 *   modules and extensions declare the same shape). Invalid or
 *   duplicate manifests are refused loudly at registration time.
 * - Resolution: enabling a module first resolves its dependency
 *   closure; unknown modules, version incompatibility, package-tier
 *   exclusion and cycles are all reported together and nothing is
 *   enabled halfway.
 * - Enable/disable per site needs no redeploy and never deletes
 *   data: disabling flips registry state only. CORE modules cannot
 *   be disabled, and a module cannot be disabled while enabled
 *   dependents still need it.
 */
export class PlatformCoreService {
	private readonly manifests = new Map<string, ModuleManifest>();

	constructor(
		private readonly store: PlatformCoreStore,
		private readonly deps: PlatformCoreServiceDeps = {},
	) {
		for (const manifest of builtInManifests()) {
			this.manifests.set(manifest.slug, manifest);
		}
		for (const manifest of deps.manifests ?? []) {
			this.registerManifest(manifest);
		}
	}

	/** Registers a manifest after structural validation (PLAT-02). */
	registerManifest(manifest: ModuleManifest): ModuleManifest {
		const problems = validateManifest(manifest);
		if (problems.length > 0) {
			throw new ApiError(
				"MANIFEST_INVALID",
				`Manifest ${manifest.slug} không hợp lệ: ${problems.join("; ")}`,
				400,
				{ slug: manifest.slug, problems },
			);
		}
		if (this.manifests.has(manifest.slug)) {
			throw new ApiError(
				"MANIFEST_DUPLICATE",
				`Module ${manifest.slug} đã có trong registry`,
				409,
				{ slug: manifest.slug },
			);
		}
		this.manifests.set(manifest.slug, manifest);
		return manifest;
	}

	listManifests(): ModuleManifest[] {
		return [...this.manifests.values()].sort((a, b) =>
			a.slug.localeCompare(b.slug),
		);
	}

	getManifest(slug: string): ModuleManifest {
		const manifest = this.manifests.get(assertNonEmptyString(slug, "slug"));
		if (!manifest) {
			throw new ApiError(
				"MODULE_NOT_FOUND",
				`Module ${slug} không có trong registry`,
				404,
				{ slug },
			);
		}
		return manifest;
	}

	/** Dry-run dependency resolution for a set of modules (PLAT-03). */
	resolve(
		requested: readonly string[],
		options: { packageTier?: PackageTier } = {},
	): EnablementPlan {
		const slugs = requested.map((slug) =>
			assertNonEmptyString(slug, "modules"),
		);
		return resolveEnablement(this.listManifests(), slugs, options);
	}

	/** Every registry module with its state on one site (PLAT-04). */
	listSiteModules(tenantId: string): SiteModuleState[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const records = new Map(
			this.store.listRecords(tenant).map((r) => [r.slug, r]),
		);
		return this.listManifests().map((manifest) => {
			const record = records.get(manifest.slug);
			return {
				slug: manifest.slug,
				name: manifest.name,
				version: manifest.version,
				group: manifest.group,
				tier: manifest.tier,
				core: manifest.core,
				// CORE is always on; other modules default to off until
				// a site enables them (directly or as a dependency).
				enabled: manifest.core || record?.enabled === true,
				autoEnabled: record?.autoEnabled === true,
				dependencies: manifest.dependencies.map((d) => d.slug),
				updatedAt: record?.updatedAt,
			};
		});
	}

	isEnabled(tenantId: string, slug: string): boolean {
		if (isCoreModule(slug)) return true;
		return (
			this.store.getRecord(
				assertNonEmptyString(tenantId, "orgId"),
				slug,
			)?.enabled === true
		);
	}

	/**
	 * Enables modules (and their dependency closure) for a site.
	 * Idempotent: already-enabled modules are reported, not rewritten.
	 * Any resolution problem aborts the whole request before a single
	 * record is written.
	 */
	enableModules(
		tenantId: string,
		requested: readonly string[],
		options: CallOptions & { packageTier?: PackageTier } = {},
	): EnablementResult {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const plan = this.resolve(requested, {
			packageTier: options.packageTier,
		});
		if (plan.problems.length > 0) {
			throw new ApiError(
				"MODULE_RESOLUTION_FAILED",
				`Không bật được module: ${plan.problems
					.map((p) => p.message)
					.join("; ")}`,
				422,
				{ problems: plan.problems },
			);
		}
		const requestedSet = new Set(plan.requested);
		const changed: string[] = [];
		const alreadyEnabled: string[] = [];
		for (const slug of plan.order) {
			if (this.isEnabled(tenant, slug)) {
				if (requestedSet.has(slug)) alreadyEnabled.push(slug);
				continue;
			}
			const autoEnabled = !requestedSet.has(slug);
			this.writeState(tenant, slug, true, autoEnabled, options);
			changed.push(slug);
		}
		return {
			tenantId: tenant,
			changed,
			alreadyEnabled,
			modules: this.listSiteModules(tenant),
		};
	}

	/**
	 * Disables one module for a site. Data is retained; only the
	 * registry state flips. CORE modules and modules with enabled
	 * dependents are refused with the blocking reason.
	 */
	disableModule(
		tenantId: string,
		slug: string,
		options: CallOptions = {},
	): EnablementResult {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const manifest = this.getManifest(slug);
		if (manifest.core || isCoreModule(manifest.slug)) {
			throw new ApiError(
				"CORE_MODULE_LOCKED",
				`Module CORE ${manifest.slug} luôn bật, không tắt được theo site`,
				409,
				{ slug: manifest.slug },
			);
		}
		const dependents = this.listSiteModules(tenant)
			.filter(
				(state) =>
					state.enabled &&
					state.slug !== manifest.slug &&
					state.dependencies.includes(manifest.slug),
			)
			.map((state) => state.slug);
		if (dependents.length > 0) {
			throw new ApiError(
				"MODULE_HAS_DEPENDENTS",
				`Không tắt được ${manifest.slug} vì đang được dùng bởi: ${dependents.join(", ")}`,
				409,
				{ slug: manifest.slug, dependents },
			);
		}
		const changed: string[] = [];
		if (this.isEnabled(tenant, manifest.slug)) {
			this.writeState(tenant, manifest.slug, false, false, options);
			changed.push(manifest.slug);
		}
		return {
			tenantId: tenant,
			changed,
			alreadyEnabled: [],
			modules: this.listSiteModules(tenant),
		};
	}

	listHistory(tenantId: string): EnablementHistoryEntry[] {
		return this.store.listHistory(
			assertNonEmptyString(tenantId, "orgId").toLowerCase(),
		);
	}

	private writeState(
		tenantId: string,
		slug: string,
		enabled: boolean,
		autoEnabled: boolean,
		options: CallOptions,
	): void {
		const now = Date.now();
		this.store.putRecord({
			tenantId,
			slug,
			enabled,
			autoEnabled,
			updatedBy: options.actorId,
			updatedAt: now,
		});
		this.store.appendHistory({
			id: randomUUID(),
			tenantId,
			slug,
			action: enabled ? "enabled" : "disabled",
			autoEnabled,
			actorId: options.actorId,
			reason: options.reason,
			createdAt: now,
		});
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId,
				actorId: options.actorId ?? "system",
				action: enabled
					? "platform.module-enabled"
					: "platform.module-disabled",
				objectType: "platform-core",
				objectId: slug,
				correlationId: options.correlationId,
				after: { slug, enabled, autoEnabled },
			});
		}
	}
}
