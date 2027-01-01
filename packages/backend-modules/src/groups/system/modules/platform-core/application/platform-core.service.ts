import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	PLATFORM_TENANT_ID,
	REDACTED,
	assertNonEmptyString,
	isSensitiveKey,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import type { PackageTier } from "../../../../../module-catalog";
import {
	builtInManifests,
	compareSemver,
	featureFlagBucket,
	isCoreModule,
	isValidSemver,
	resolveEnablement,
	validateManifest,
	type ConfigFieldType,
	type EffectiveConfigEntry,
	type EnablementPlan,
	type FeatureFlag,
	type FeatureFlagEvaluation,
	type LifecycleAction,
	type LifecycleStep,
	type ModuleConfigField,
	type ModuleConfigSchema,
	type ModuleLifecycleRecord,
	type ModuleManifest,
} from "../domain/platform-core";
import type {
	EnablementHistoryEntry,
	PlatformCoreStore,
} from "./platform-core-store";

/** One migrate/seed/rollback step handed to the lifecycle runner. */
export interface LifecycleStepContext {
	tenantId: string;
	slug: string;
	action: LifecycleAction;
	kind: LifecycleStep["kind"];
	name: string;
	fromVersion: string | null;
	toVersion: string;
}

export interface PlatformCoreServiceDeps {
	audit?: AuditStore;
	/** Extra manifests (future platform modules, extensions). */
	manifests?: readonly ModuleManifest[];
	/**
	 * Executes one declared migrate/seed/rollback step (PLAT-05).
	 * Defaults to recording the step as completed; the composition
	 * root wires the real migration/seeder runner here. Throwing
	 * stops the action: the step is recorded failed and the installed
	 * version does not move.
	 */
	lifecycleRunner?: (step: LifecycleStepContext) => void;
	/** Config schemas registered at construction (PLAT-06). */
	configSchemas?: readonly ModuleConfigSchema[];
	/** Feature flags seeded at construction if absent (PLAT-07). */
	featureFlags?: readonly FeatureFlagInput[];
}

export interface LifecycleOptions extends CallOptions {
	/** Target version; defaults to the manifest version. */
	version?: string;
	/**
	 * Steps shipped with the target version. Defaults to the manifest
	 * declarations; on upgrade only steps not already completed run.
	 */
	migrations?: readonly string[];
	seeders?: readonly string[];
}

export interface EffectiveConfig {
	tenantId: string;
	moduleSlug: string;
	packageTier?: PackageTier;
	/** Effective values only (fields with no value anywhere omitted). */
	values: Record<string, string | number | boolean>;
	entries: EffectiveConfigEntry[];
	schema: ModuleConfigSchema;
}

export interface FeatureFlagInput {
	key: string;
	description: string;
	defaultEnabled?: boolean;
	rolloutPercent?: number;
	tenantOverrides?: Record<string, boolean>;
}

export interface FeatureFlagPatch {
	description?: string;
	defaultEnabled?: boolean;
	rolloutPercent?: number;
	/** Merged per tenant; a null value removes that tenant's override. */
	tenantOverrides?: Record<string, boolean | null>;
}

export interface FeatureFlagState extends FeatureFlag {
	/** Present when listed/evaluated for a specific tenant. */
	enabled?: boolean;
	source?: FeatureFlagEvaluation["source"];
	bucket?: number;
}

const PACKAGE_TIERS: readonly PackageTier[] = [
	"starter",
	"growth",
	"business",
	"enterprise",
];
const CONFIG_FIELD_TYPES: readonly ConfigFieldType[] = [
	"text",
	"number",
	"boolean",
	"select",
];
const CONFIG_KEY_PATTERN = /^[a-z][a-zA-Z0-9_-]*$/;
const FLAG_KEY_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export interface CallOptions {
	actorId?: string;
	/**
	 * Tenant on whose behalf an HTTP caller acts. When set (and not
	 * the platform scope), global resources such as feature flags
	 * can only be touched for that tenant itself. Absent = trusted
	 * in-process/platform caller.
	 */
	callerTenantId?: string;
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
 * MER Platform Core service (PLAT-02..07): the module registry,
 * per-site enablement, module lifecycle, config schema and flags.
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
		for (const schema of deps.configSchemas ?? []) {
			this.registerConfigSchema(schema);
		}
		for (const flag of deps.featureFlags ?? []) {
			if (!this.store.getFlag(flag.key)) this.createFlag(flag);
		}
	}

	/** Registers a manifest after structural validation (PLAT-02). */
	registerManifest(
		manifest: ModuleManifest,
		options: CallOptions = {},
	): ModuleManifest {
		const problems = validateManifest(manifest);
		if (problems.length > 0) {
			throw new ApiError(
				"MANIFEST_INVALID",
				`Manifest ${manifest.slug} is invalid: ${problems.join("; ")}`,
				400,
				{ slug: manifest.slug, problems },
			);
		}
		if (this.manifests.has(manifest.slug)) {
			throw new ApiError(
				"MANIFEST_DUPLICATE",
				`Module ${manifest.slug} already exists in the registry`,
				409,
				{ slug: manifest.slug },
			);
		}
		this.manifests.set(manifest.slug, manifest);
		this.audit(
			options,
			PLATFORM_TENANT_ID,
			"platform.module-registered",
			manifest.slug,
			{
				slug: manifest.slug,
				name: manifest.name,
				version: manifest.version,
				group: manifest.group,
				tier: manifest.tier,
				core: manifest.core,
				dependencies: manifest.dependencies.map((dep) => dep.slug),
			},
		);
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
				`Module ${slug} is not in registry`,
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
			this.store.getRecord(assertNonEmptyString(tenantId, "orgId"), slug)
				?.enabled === true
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
				`Cannot enable module: ${plan.problems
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
				`Module CORE ${manifest.slug} is always enabled and cannot be disabled per site`,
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
				`Cannot disable ${manifest.slug} because it is used by: ${dependents.join(", ")}`,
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

	// -----------------------------------------------------------------
	// PLAT-05: module lifecycle (install / upgrade / uninstall / rollback)
	// -----------------------------------------------------------------

	listLifecycle(tenantId: string): ModuleLifecycleRecord[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listLifecycle(tenant)
			.sort((a, b) => a.slug.localeCompare(b.slug));
	}

	getLifecycle(
		tenantId: string,
		slug: string,
	): ModuleLifecycleRecord | undefined {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store.getLifecycle(tenant, slug);
	}

	/**
	 * Installs a module for a tenant at the manifest version (or an
	 * explicit one), running the declared migrations then seeders in
	 * order and tracing every step. Reinstalling after uninstall runs
	 * only steps that never completed — data was retained.
	 */
	installModule(
		tenantId: string,
		slug: string,
		options: LifecycleOptions = {},
	): ModuleLifecycleRecord {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const manifest = this.getManifest(slug);
		const existing = this.store.getLifecycle(tenant, manifest.slug);
		if (existing && existing.status !== "uninstalled") {
			throw new ApiError(
				"MODULE_ALREADY_INSTALLED",
				`Module ${manifest.slug} is already installed for the tenant at version ${existing.version}`,
				409,
				{ slug: manifest.slug, version: existing.version },
			);
		}
		const toVersion = this.parseTargetVersion(options.version, manifest);
		return this.runLifecycle(tenant, manifest, "install", existing, {
			...options,
			toVersion,
			status: "installed",
		});
	}

	/**
	 * Upgrades an installed module to a strictly newer version,
	 * running only the supplementary migrate/seed steps that have not
	 * completed before. Downgrades go through rollback, never here.
	 */
	upgradeModule(
		tenantId: string,
		slug: string,
		options: LifecycleOptions = {},
	): ModuleLifecycleRecord {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const manifest = this.getManifest(slug);
		const existing = this.requireInstalled(tenant, manifest.slug);
		const toVersion = this.parseTargetVersion(options.version, manifest);
		if (compareSemver(toVersion, existing.version ?? "0.0.0") <= 0) {
			throw new ApiError(
				"VERSION_NOT_NEWER",
				`Cannot upgrade ${manifest.slug} from ${existing.version} to ${toVersion}: the target version must be newer (use rollback to downgrade)`,
				409,
				{
					slug: manifest.slug,
					fromVersion: existing.version,
					toVersion,
				},
			);
		}
		return this.runLifecycle(tenant, manifest, "upgrade", existing, {
			...options,
			toVersion,
			status: "upgraded",
		});
	}

	/**
	 * Uninstalls a module for a tenant: status flips, data and the
	 * installed version are retained. CORE modules cannot be removed.
	 */
	uninstallModule(
		tenantId: string,
		slug: string,
		options: CallOptions = {},
	): ModuleLifecycleRecord {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const manifest = this.getManifest(slug);
		if (manifest.core || isCoreModule(manifest.slug)) {
			throw new ApiError(
				"CORE_MODULE_LOCKED",
				`Module CORE ${manifest.slug} is always installed and cannot be removed per site`,
				409,
				{ slug: manifest.slug },
			);
		}
		const existing = this.requireInstalled(tenant, manifest.slug);
		const now = Date.now();
		const record: ModuleLifecycleRecord = {
			...existing,
			status: "uninstalled",
			history: [
				...existing.history,
				{
					id: randomUUID(),
					action: "uninstall",
					fromVersion: existing.version,
					toVersion: existing.version ?? manifest.version,
					status: "completed",
					steps: [],
					actorId: options.actorId,
					reason: options.reason,
					createdAt: now,
				},
			],
			updatedBy: options.actorId,
			updatedAt: now,
		};
		this.store.putLifecycle(record);
		this.auditLifecycle(
			tenant,
			manifest.slug,
			"uninstall",
			record,
			options,
			existing,
		);
		return record;
	}

	/**
	 * Rolls back to the previous version recorded in the lifecycle
	 * history, tracing a rollback step through the runner. A failed
	 * rollback step leaves the current version untouched.
	 */
	rollbackModule(
		tenantId: string,
		slug: string,
		options: CallOptions = {},
	): ModuleLifecycleRecord {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const manifest = this.getManifest(slug);
		const existing = this.requireInstalled(tenant, manifest.slug);
		const previous = [...existing.history]
			.reverse()
			.find(
				(entry) =>
					entry.status === "completed" &&
					entry.toVersion !== existing.version &&
					(entry.action === "install" ||
						entry.action === "upgrade" ||
						entry.action === "rollback"),
			)?.toVersion;
		if (!previous) {
			throw new ApiError(
				"NO_PREVIOUS_VERSION",
				`Module ${manifest.slug} has no previous version to roll back to`,
				409,
				{ slug: manifest.slug, version: existing.version },
			);
		}
		return this.runLifecycle(tenant, manifest, "rollback", existing, {
			...options,
			toVersion: previous,
			status: "installed",
			migrations: [],
			seeders: [],
			rollbackStep: `rollback:${existing.version}->${previous}`,
		});
	}

	private requireInstalled(
		tenant: string,
		slug: string,
	): ModuleLifecycleRecord {
		const existing = this.store.getLifecycle(tenant, slug);
		if (
			!existing ||
			existing.status === "uninstalled" ||
			!existing.version
		) {
			throw new ApiError(
				"MODULE_NOT_INSTALLED",
				`Module ${slug} is not installed for this tenant`,
				409,
				{ slug },
			);
		}
		return existing;
	}

	private parseTargetVersion(
		version: string | undefined,
		manifest: ModuleManifest,
	): string {
		if (version === undefined) return manifest.version;
		if (!isValidSemver(version)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`version must be a semver version x.y.z: ${version}`,
				400,
				{
					fields: [
						{
							field: "version",
							code: "INVALID_SEMVER",
							message: `version must be a semver version x.y.z: ${version}`,
						},
					],
				},
			);
		}
		return version;
	}

	private runLifecycle(
		tenant: string,
		manifest: ModuleManifest,
		action: LifecycleAction,
		existing: ModuleLifecycleRecord | undefined,
		options: LifecycleOptions & {
			toVersion: string;
			status: ModuleLifecycleRecord["status"];
			rollbackStep?: string;
		},
	): ModuleLifecycleRecord {
		const fromVersion = existing?.version ?? null;
		const completedBefore = new Set(
			(existing?.history ?? []).flatMap((entry) =>
				entry.steps
					.filter((step) => step.status === "completed")
					.map((step) => `${step.kind}:${step.name}`),
			),
		);
		const declared: { kind: LifecycleStep["kind"]; name: string }[] = [
			...(options.migrations ?? manifest.migrations).map((name) => ({
				kind: "migration" as const,
				name,
			})),
			...(options.seeders ?? manifest.seeders).map((name) => ({
				kind: "seeder" as const,
				name,
			})),
			...(options.rollbackStep
				? [{ kind: "rollback" as const, name: options.rollbackStep }]
				: []),
		];
		// Supplementary steps only: anything already completed in an
		// earlier action is not re-run on upgrade/reinstall. Explicitly
		// declared steps for this action always run.
		const explicit =
			options.migrations !== undefined || options.seeders !== undefined;
		const planned = declared.filter(
			(step) =>
				explicit ||
				action === "rollback" ||
				!completedBefore.has(`${step.kind}:${step.name}`),
		);

		const steps: LifecycleStep[] = [];
		let failure:
			{ step: (typeof planned)[number]; error: string } | undefined;
		for (const step of planned) {
			try {
				this.deps.lifecycleRunner?.({
					tenantId: tenant,
					slug: manifest.slug,
					action,
					kind: step.kind,
					name: step.name,
					fromVersion,
					toVersion: options.toVersion,
				});
				steps.push({ ...step, status: "completed", at: Date.now() });
			} catch (error) {
				const message =
					error instanceof Error ? error.message : String(error);
				steps.push({
					...step,
					status: "failed",
					at: Date.now(),
					error: message,
				});
				failure = { step, error: message };
				break;
			}
		}

		const now = Date.now();
		const entry = {
			id: randomUUID(),
			action,
			fromVersion,
			toVersion: options.toVersion,
			status: failure ? ("failed" as const) : ("completed" as const),
			steps,
			actorId: options.actorId,
			reason: options.reason,
			createdAt: now,
		};
		const record: ModuleLifecycleRecord = failure
			? {
					// Version and status do not move on failure; only the
					// failed attempt is traced.
					tenantId: tenant,
					slug: manifest.slug,
					version: fromVersion,
					status: existing?.status ?? "uninstalled",
					history: [...(existing?.history ?? []), entry],
					installedAt: existing?.installedAt,
					updatedBy: options.actorId,
					updatedAt: now,
				}
			: {
					tenantId: tenant,
					slug: manifest.slug,
					version: options.toVersion,
					status: options.status,
					history: [...(existing?.history ?? []), entry],
					installedAt:
						action === "install" ? now : existing?.installedAt,
					updatedBy: options.actorId,
					updatedAt: now,
				};
		this.store.putLifecycle(record);
		this.auditLifecycle(tenant, manifest.slug, action, record, options, existing);
		if (failure) {
			throw new ApiError(
				"LIFECYCLE_STEP_FAILED",
				`Step ${failure.step.kind} ${failure.step.name} of ${manifest.slug} failed: ${failure.error}`,
				422,
				{
					slug: manifest.slug,
					action,
					step: failure.step,
					fromVersion,
					toVersion: options.toVersion,
				},
			);
		}
		return record;
	}

	private auditLifecycle(
		tenant: string,
		slug: string,
		action: LifecycleAction,
		record: ModuleLifecycleRecord,
		options: CallOptions,
		existing?: ModuleLifecycleRecord,
	): void {
		const last = record.history.at(-1);
		this.audit(
			options,
			tenant,
			`platform.module-${action}`,
			slug,
			{
				slug,
				version: record.version,
				status: record.status,
				actionStatus: last?.status ?? null,
				fromVersion: last?.fromVersion ?? null,
				toVersion: last?.toVersion ?? null,
				reason: options.reason ?? null,
			},
			{
				slug,
				version: existing?.version ?? null,
				status: existing?.status ?? "uninstalled",
			},
		);
	}

	// -----------------------------------------------------------------
	// PLAT-06: per-module config schema
	// -----------------------------------------------------------------

	/**
	 * Registers (or replaces, on re-registration at boot) the config
	 * schema of a registry module. The whole definition is validated
	 * and every problem reported together.
	 */
	registerConfigSchema(
		schema: ModuleConfigSchema,
		options: CallOptions = {},
	): ModuleConfigSchema {
		const manifest = this.getManifest(schema?.moduleSlug);
		const v = new FieldValidator();
		const fields = Array.isArray(schema?.fields) ? schema.fields : null;
		if (!fields) {
			v.add("fields", "REQUIRED", "fields is required and must be an array");
		}
		const seen = new Set<string>();
		for (const [index, field] of (fields ?? []).entries()) {
			const at = `fields[${index}]`;
			if (!field || typeof field !== "object") {
				v.add(
					at,
					"INVALID_TYPE",
					`${at} must be a config field object`,
				);
				continue;
			}
			if (
				typeof field.key !== "string" ||
				!CONFIG_KEY_PATTERN.test(field.key)
			) {
				v.add(
					`${at}.key`,
					"INVALID_KEY",
					`${at}.key is invalid: ${field.key}`,
				);
			} else {
				if (seen.has(field.key)) {
					v.add(
						`${at}.key`,
						"DUPLICATE_KEY",
						`Duplicate config field: ${field.key}`,
					);
				}
				seen.add(field.key);
				if (
					manifest.configKeys.length > 0 &&
					!manifest.configKeys.includes(field.key)
				) {
					v.add(
						`${at}.key`,
						"UNKNOWN_CONFIG_KEY",
						`Module ${manifest.slug} does not declare config key ${field.key} in the manifest`,
					);
				}
			}
			if (typeof field.label !== "string" || !field.label.trim()) {
				v.add(`${at}.label`, "REQUIRED", `${at}.label is required`);
			}
			if (!CONFIG_FIELD_TYPES.includes(field.type)) {
				v.add(
					`${at}.type`,
					"INVALID_ENUM",
					`${at}.type must be one of: ${CONFIG_FIELD_TYPES.join(", ")}`,
				);
				continue;
			}
			if (field.type === "select") {
				const options = field.options;
				if (
					!Array.isArray(options) ||
					options.length === 0 ||
					options.some((o) => typeof o !== "string" || !o.trim()) ||
					new Set(options).size !== options.length
				) {
					v.add(
						`${at}.options`,
						"INVALID_OPTIONS",
						`${at}.options must be a non-empty array of unique strings for a select field`,
					);
				}
			} else if (field.options !== undefined) {
				v.add(
					`${at}.options`,
					"OPTIONS_NOT_ALLOWED",
					`${at}.options is only used for select fields`,
				);
			}
			if (field.defaultValue !== undefined) {
				this.checkConfigValue(
					v,
					field,
					field.defaultValue,
					`${at}.defaultValue`,
				);
			}
			for (const [tier, value] of Object.entries(
				field.packageDefaults ?? {},
			)) {
				if (!PACKAGE_TIERS.includes(tier as PackageTier)) {
					v.add(
						`${at}.packageDefaults.${tier}`,
						"INVALID_PACKAGE_TIER",
						`Invalid package: ${tier} (only ${PACKAGE_TIERS.join(", ")})`,
					);
				} else if (value !== undefined) {
					this.checkConfigValue(
						v,
						field,
						value,
						`${at}.packageDefaults.${tier}`,
					);
				}
			}
		}
		v.throwIfInvalid();
		const stored: ModuleConfigSchema = {
			moduleSlug: manifest.slug,
			fields: structuredClone(fields ?? []),
		};
		const previousSchema = this.store.getConfigSchema(manifest.slug);
		this.store.putConfigSchema(stored);
		this.audit(
			options,
			PLATFORM_TENANT_ID,
			"platform.module-config-schema-registered",
			manifest.slug,
			this.configSchemaSnapshot(stored),
			previousSchema
				? this.configSchemaSnapshot(previousSchema)
				: undefined,
		);
		return structuredClone(stored);
	}

	getConfigSchema(moduleSlug: string): ModuleConfigSchema {
		this.getManifest(moduleSlug);
		const schema = this.store.getConfigSchema(moduleSlug);
		if (!schema) {
			throw new ApiError(
				"CONFIG_SCHEMA_NOT_FOUND",
				`Module ${moduleSlug} has not registered a config schema`,
				404,
				{ slug: moduleSlug },
			);
		}
		return schema;
	}

	/**
	 * Sets tenant config overrides (partial merge; null removes an
	 * override). Every invalid value is reported together and nothing
	 * is written when validation fails.
	 */
	setConfig(
		tenantId: string,
		moduleSlug: string,
		values: Record<string, unknown>,
		options: CallOptions = {},
	): EffectiveConfig {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const schema = this.getConfigSchema(moduleSlug);
		if (!values || typeof values !== "object" || Array.isArray(values)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"values is required and must be an object",
				400,
				{
					fields: [
						{
							field: "values",
							code: "REQUIRED",
							message: "values is required and must be an object",
						},
					],
				},
			);
		}
		const byKey = new Map(schema.fields.map((f) => [f.key, f]));
		const v = new FieldValidator();
		const previousValues = {
			...(this.store.getTenantConfig(tenant, moduleSlug)?.values ?? {}),
		};
		const merged: Record<string, string | number | boolean> = {
			...previousValues,
		};
		for (const [key, value] of Object.entries(values)) {
			const field = byKey.get(key);
			if (!field) {
				v.add(
					key,
					"UNKNOWN_CONFIG_KEY",
					`Module ${moduleSlug} has no config field ${key}`,
				);
				continue;
			}
			if (value === null) {
				delete merged[key];
				continue;
			}
			if (this.checkConfigValue(v, field, value, key)) {
				merged[key] = value as string | number | boolean;
			}
		}
		for (const field of schema.fields) {
			if (
				field.required &&
				merged[field.key] === undefined &&
				field.defaultValue === undefined &&
				!Object.values(field.packageDefaults ?? {}).some(
					(value) => value !== undefined,
				)
			) {
				v.add(
					field.key,
					"REQUIRED",
					`Config field ${field.key} is required`,
				);
			}
		}
		v.throwIfInvalid();
		this.store.putTenantConfig({
			tenantId: tenant,
			moduleSlug,
			values: merged,
			updatedBy: options.actorId,
			updatedAt: Date.now(),
		});
		this.audit(
			options,
			tenant,
			"platform.module-config-updated",
			moduleSlug,
			{
				slug: moduleSlug,
				keys: Object.keys(values),
				values: this.maskedConfigValues(merged),
			},
			{
				slug: moduleSlug,
				keys: Object.keys(values),
				values: this.maskedConfigValues(previousValues),
			},
		);
		return this.getConfig(tenant, moduleSlug);
	}

	/**
	 * Effective config for a tenant: schema default, then the package
	 * tier default, then the tenant override — with the source of
	 * every value.
	 */
	getConfig(
		tenantId: string,
		moduleSlug: string,
		packageTier?: PackageTier,
	): EffectiveConfig {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const schema = this.getConfigSchema(moduleSlug);
		if (packageTier !== undefined && !PACKAGE_TIERS.includes(packageTier)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`packageTier must be one of: ${PACKAGE_TIERS.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "packageTier",
							code: "INVALID_ENUM",
							message: `packageTier must be one of: ${PACKAGE_TIERS.join(", ")}`,
						},
					],
				},
			);
		}
		const tenantValues =
			this.store.getTenantConfig(tenant, moduleSlug)?.values ?? {};
		const entries: EffectiveConfigEntry[] = schema.fields.map((field) => {
			if (tenantValues[field.key] !== undefined) {
				return {
					key: field.key,
					label: field.label,
					type: field.type,
					value: tenantValues[field.key] ?? null,
					source: "tenant" as const,
				};
			}
			const packageValue = packageTier
				? field.packageDefaults?.[packageTier]
				: undefined;
			if (packageValue !== undefined) {
				return {
					key: field.key,
					label: field.label,
					type: field.type,
					value: packageValue,
					source: "package" as const,
				};
			}
			return {
				key: field.key,
				label: field.label,
				type: field.type,
				value: field.defaultValue ?? null,
				source: "default" as const,
			};
		});
		const values: Record<string, string | number | boolean> = {};
		for (const entry of entries) {
			if (entry.value !== null) values[entry.key] = entry.value;
		}
		return {
			tenantId: tenant,
			moduleSlug,
			packageTier,
			values,
			entries,
			schema,
		};
	}

	private checkConfigValue(
		v: FieldValidator,
		field: ModuleConfigField,
		value: unknown,
		at: string,
	): boolean {
		const fail = (code: string, message: string) => {
			v.add(at, code, message);
			return false;
		};
		switch (field.type) {
			case "text":
				return typeof value === "string"
					? true
					: fail("INVALID_TYPE", `${at} must be a string`);
			case "number":
				return typeof value === "number" && Number.isFinite(value)
					? true
					: fail("INVALID_TYPE", `${at} must be a number`);
			case "boolean":
				return typeof value === "boolean"
					? true
					: fail("INVALID_TYPE", `${at} must be true/false`);
			case "select":
				return typeof value === "string" &&
					(field.options ?? []).includes(value)
					? true
					: fail(
							"INVALID_OPTION",
							`${at} must be one of: ${(field.options ?? []).join(", ")}`,
						);
		}
	}

	// -----------------------------------------------------------------
	// PLAT-07: feature flags with staged rollout
	// -----------------------------------------------------------------

	createFlag(
		input: FeatureFlagInput,
		options: CallOptions = {},
	): FeatureFlag {
		this.assertFlagCallerScope(options, input?.tenantOverrides, true);
		const parsed = this.parseFlagInput(input);
		if (this.store.getFlag(parsed.key)) {
			throw new ApiError(
				"FEATURE_FLAG_EXISTS",
				`Feature flag ${parsed.key} already exists`,
				409,
				{ key: parsed.key },
			);
		}
		const now = Date.now();
		const flag: FeatureFlag = { ...parsed, createdAt: now, updatedAt: now };
		this.store.putFlag(flag);
		this.auditFlag(flag, "platform.feature-flag-created", options);
		return structuredClone(flag);
	}

	updateFlag(
		key: string,
		patch: FeatureFlagPatch,
		options: CallOptions = {},
	): FeatureFlag {
		const existing = this.getFlag(key);
		this.assertFlagCallerScope(
			options,
			patch?.tenantOverrides,
			patch?.description !== undefined ||
				patch?.defaultEnabled !== undefined ||
				patch?.rolloutPercent !== undefined,
		);
		const v = new FieldValidator();
		const next: FeatureFlag = { ...existing };
		if (patch?.description !== undefined) {
			if (
				typeof patch.description !== "string" ||
				!patch.description.trim()
			) {
				v.add("description", "REQUIRED", "description is required");
			} else {
				next.description = patch.description.trim();
			}
		}
		if (patch?.defaultEnabled !== undefined) {
			if (typeof patch.defaultEnabled !== "boolean") {
				v.add(
					"defaultEnabled",
					"INVALID_TYPE",
					"defaultEnabled must be true/false",
				);
			} else {
				next.defaultEnabled = patch.defaultEnabled;
			}
		}
		if (patch?.rolloutPercent !== undefined) {
			if (!this.isValidRollout(patch.rolloutPercent)) {
				v.add(
					"rolloutPercent",
					"OUT_OF_RANGE",
					"rolloutPercent must be an integer 0-100",
				);
			} else {
				next.rolloutPercent = patch.rolloutPercent;
			}
		}
		if (patch?.tenantOverrides !== undefined) {
			if (
				!patch.tenantOverrides ||
				typeof patch.tenantOverrides !== "object" ||
				Array.isArray(patch.tenantOverrides)
			) {
				v.add(
					"tenantOverrides",
					"INVALID_TYPE",
					"tenantOverrides must be an object tenant -> true/false",
				);
			} else {
				const overrides = { ...next.tenantOverrides };
				for (const [tenant, value] of Object.entries(
					patch.tenantOverrides,
				)) {
					const tenantKey = tenant.trim().toLowerCase();
					if (!tenantKey) {
						v.add(
							"tenantOverrides",
							"INVALID_KEY",
							"tenant override must not be empty",
						);
					} else if (value === null) {
						delete overrides[tenantKey];
					} else if (typeof value !== "boolean") {
						v.add(
							`tenantOverrides.${tenant}`,
							"INVALID_TYPE",
							`tenantOverrides.${tenant} must be true/false`,
						);
					} else {
						overrides[tenantKey] = value;
					}
				}
				next.tenantOverrides = overrides;
			}
		}
		v.throwIfInvalid();
		next.updatedAt = Date.now();
		this.store.putFlag(next);
		this.auditFlag(next, "platform.feature-flag-updated", options, existing);
		return structuredClone(next);
	}

	getFlag(key: string): FeatureFlag {
		const flag = this.store.getFlag(assertNonEmptyString(key, "key"));
		if (!flag) {
			throw new ApiError(
				"FEATURE_FLAG_NOT_FOUND",
				`Feature flag ${key} does not exist`,
				404,
				{ key },
			);
		}
		return flag;
	}

	private assertFlagCallerScope(
		options: CallOptions,
		tenantOverrides: Record<string, boolean | null> | undefined,
		touchesGlobalFields: boolean,
	): void {
		const caller = options.callerTenantId?.trim().toLowerCase();
		if (!caller || caller === PLATFORM_TENANT_ID) return;
		if (touchesGlobalFields) {
			throw new ApiError(
				"FEATURE_FLAG_PLATFORM_ONLY",
				"Feature flag definition and rollout are platform-scope; a tenant may only set its own override",
				403,
			);
		}
		for (const tenant of Object.keys(tenantOverrides ?? {})) {
			if (tenant.trim().toLowerCase() !== caller) {
				throw new ApiError(
					"FEATURE_FLAG_OVERRIDE_FORBIDDEN",
					"A tenant may only override a feature flag for itself",
					403,
				);
			}
		}
	}

	/** Flags, annotated with the evaluation for one tenant when given. */
	listFlags(tenantId?: string): FeatureFlagState[] {
		return this.store
			.listFlags()
			.sort((a, b) => a.key.localeCompare(b.key))
			.map((rawFlag) => {
				if (tenantId === undefined) return rawFlag;
				const tenant = tenantId.trim().toLowerCase();
				const own = rawFlag.tenantOverrides[tenant];
				// Never leak other tenants' override membership.
				const flag: FeatureFlag = {
					...rawFlag,
					tenantOverrides: own === undefined ? {} : { [tenant]: own },
				};
				const evaluation = this.evaluateFlag(tenantId, flag.key);
				return {
					...flag,
					enabled: evaluation.enabled,
					source: evaluation.source,
					bucket: evaluation.bucket,
				};
			});
	}

	/**
	 * Flag decision for a tenant: tenant override wins; otherwise the
	 * staged rollout decides by stable bucket while rolloutPercent > 0
	 * (raising the percent never switches an enabled tenant off);
	 * with no rollout running, defaultEnabled decides.
	 */
	evaluateFlag(tenantId: string, key: string): FeatureFlagEvaluation {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const flag = this.getFlag(key);
		const bucket = featureFlagBucket(tenant, flag.key);
		const override = flag.tenantOverrides[tenant];
		if (override !== undefined) {
			return {
				key: flag.key,
				tenantId: tenant,
				enabled: override,
				source: "override",
				bucket,
				rolloutPercent: flag.rolloutPercent,
			};
		}
		if (flag.rolloutPercent > 0) {
			return {
				key: flag.key,
				tenantId: tenant,
				enabled: bucket < flag.rolloutPercent,
				source: "rollout",
				bucket,
				rolloutPercent: flag.rolloutPercent,
			};
		}
		return {
			key: flag.key,
			tenantId: tenant,
			enabled: flag.defaultEnabled,
			source: "default",
			bucket,
			rolloutPercent: flag.rolloutPercent,
		};
	}

	isFlagEnabled(tenantId: string, key: string): boolean {
		return this.evaluateFlag(tenantId, key).enabled;
	}

	private isValidRollout(value: unknown): value is number {
		return (
			typeof value === "number" &&
			Number.isInteger(value) &&
			value >= 0 &&
			value <= 100
		);
	}

	private parseFlagInput(
		input: FeatureFlagInput,
	): Omit<FeatureFlag, "createdAt" | "updatedAt"> {
		const v = new FieldValidator();
		const key = typeof input?.key === "string" ? input.key.trim() : "";
		if (!FLAG_KEY_PATTERN.test(key)) {
			v.add("key", "INVALID_KEY", `key must be a slug: ${input?.key}`);
		}
		const description =
			typeof input?.description === "string"
				? input.description.trim()
				: "";
		if (!description)
			v.add("description", "REQUIRED", "description is required");
		let defaultEnabled = false;
		if (input?.defaultEnabled !== undefined) {
			if (typeof input.defaultEnabled !== "boolean") {
				v.add(
					"defaultEnabled",
					"INVALID_TYPE",
					"defaultEnabled must be true/false",
				);
			} else {
				defaultEnabled = input.defaultEnabled;
			}
		}
		let rolloutPercent = 0;
		if (input?.rolloutPercent !== undefined) {
			if (!this.isValidRollout(input.rolloutPercent)) {
				v.add(
					"rolloutPercent",
					"OUT_OF_RANGE",
					"rolloutPercent must be an integer 0-100",
				);
			} else {
				rolloutPercent = input.rolloutPercent;
			}
		}
		const tenantOverrides: Record<string, boolean> = {};
		if (input?.tenantOverrides !== undefined) {
			if (
				!input.tenantOverrides ||
				typeof input.tenantOverrides !== "object" ||
				Array.isArray(input.tenantOverrides)
			) {
				v.add(
					"tenantOverrides",
					"INVALID_TYPE",
					"tenantOverrides must be an object tenant -> true/false",
				);
			} else {
				for (const [tenant, value] of Object.entries(
					input.tenantOverrides,
				)) {
					const tenantKey = tenant.trim().toLowerCase();
					if (!tenantKey || typeof value !== "boolean") {
						v.add(
							`tenantOverrides.${tenant}`,
							"INVALID_TYPE",
							`tenantOverrides.${tenant} must be true/false`,
						);
					} else {
						tenantOverrides[tenantKey] = value;
					}
				}
			}
		}
		v.throwIfInvalid();
		return {
			key,
			description,
			defaultEnabled,
			rolloutPercent,
			tenantOverrides,
		};
	}

	private flagSnapshot(flag: FeatureFlag): Record<string, unknown> {
		return {
			key: flag.key,
			description: flag.description,
			defaultEnabled: flag.defaultEnabled,
			rolloutPercent: flag.rolloutPercent,
			overrideCount: Object.keys(flag.tenantOverrides).length,
			tenantOverrides: { ...flag.tenantOverrides },
		};
	}

	private auditFlag(
		flag: FeatureFlag,
		action: string,
		options: CallOptions,
		before?: FeatureFlag,
	): void {
		this.audit(
			options,
			PLATFORM_TENANT_ID,
			action,
			flag.key,
			this.flagSnapshot(flag),
			before ? this.flagSnapshot(before) : undefined,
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
		const previous = this.store.getRecord(tenantId, slug);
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
		this.audit(
			options,
			tenantId,
			enabled ? "platform.module-enabled" : "platform.module-disabled",
			slug,
			{ slug, enabled, autoEnabled, reason: options.reason ?? null },
			{
				slug,
				enabled: previous?.enabled ?? isCoreModule(slug),
				autoEnabled: previous?.autoEnabled ?? false,
				reason: null,
			},
		);
	}

	// ── Audit (before/after allowlist snapshots) ────────────────────

	/**
	 * Config values are operator-supplied and may hold credentials:
	 * any value under a sensitive key (token/secret/password/api-key/
	 * credential/…) is masked here, before it reaches the trail, so
	 * neither before/after nor the field-level diff can leak it.
	 */
	private maskedConfigValues(
		values: Record<string, string | number | boolean>,
	): Record<string, unknown> {
		const out: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(values)) {
			out[key] =
				isSensitiveKey(key) || /credential|private|auth/i.test(key)
					? REDACTED
					: value;
		}
		return out;
	}

	private configSchemaSnapshot(
		schema: ModuleConfigSchema,
	): Record<string, unknown> {
		return {
			slug: schema.moduleSlug,
			fieldCount: schema.fields.length,
			fields: schema.fields.map((field) => ({
				key: field.key,
				type: field.type,
				required: field.required === true,
				defaultValue:
					field.defaultValue === undefined
						? null
						: isSensitiveKey(field.key) ||
							  /credential|private|auth/i.test(field.key)
							? REDACTED
							: field.defaultValue,
			})),
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "platform-core",
			objectId,
			module: "platform-core",
			correlationId: options.correlationId,
			// Who granted the change (module enable / config / flag).
			grantedById: options.actorId,
			before,
			after,
		});
	}
}
