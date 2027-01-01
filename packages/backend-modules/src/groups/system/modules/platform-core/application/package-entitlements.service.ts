import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	isValidEmail,
	matchesSearch,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	MODULE_CATALOG,
	getModuleClassification,
	type PackageTier,
} from "../../../../../module-catalog";
import {
	INDUSTRY_PACKS,
	findIndustryPack,
} from "../../industry-packs/domain/industry-packs";
import {
	isCoreModule,
	resolveEnablement,
	builtInManifests,
} from "../domain/platform-core";
import {
	QUOTA_KEYS,
	SCALE_MINIMUM_TIER,
	SOLUTION_SCALES,
	checkEntitlement,
	estimateSolution,
	packageDefinitions,
	resolveEntitlements,
	smallestCoveringTier,
	type ComposedSolution,
	type EffectiveEntitlements,
	type QuotaKey,
	type SolutionScale,
	type TenantEntitlementRecord,
} from "../domain/package-entitlements";
import type { PlatformCoreStore, SavedSolution } from "./platform-core-store";

/**
 * Package entitlements + solution composer service (Platform P0).
 *
 * Composition ports keep this service testable without importing the
 * platform-admin / customer-crm modules (no cycles):
 *  - tenantTier: the platform-admin tenant registry is the single
 *    source of truth for a tenant's package tier. When the tenant is
 *    not in the registry (self-hosted single org), the default tier
 *    applies and is reported as such — never silently upgraded.
 *  - crm: saving a solution with a contact block captures a real CRM
 *    lead (idempotent by solution id), the same captureLead the public
 *    forms use.
 */

export interface EntitlementsTenantTierPort {
	tenantPackageTier(tenantId: string): PackageTier | undefined;
}

export interface EntitlementsCrmPort {
	captureLead(
		tenantId: string,
		input: {
			submissionId: string;
			kind: string;
			pillar: "platform";
			sourcePath?: string;
			channel?: string;
			name: string;
			phone: string;
			email?: string;
			subject?: string;
			message?: string;
		},
	): { id: string; customerId: string };
}

export interface EntitlementsServiceDeps {
	audit?: AuditStore;
	tenantTier?: EntitlementsTenantTierPort;
	crm?: EntitlementsCrmPort;
	/** Tier for tenants absent from the platform registry. */
	defaultTier?: PackageTier;
	now?: () => number;
}

export interface UpdateEntitlementsInput {
	moduleOverrides?: unknown;
	quotaOverrides?: unknown;
	[key: string]: unknown;
}

export interface ComposeSolutionInput {
	industryPackCode?: unknown;
	scale?: unknown;
	branches?: unknown;
	users?: unknown;
	extraModules?: unknown;
	excludeModules?: unknown;
	[key: string]: unknown;
}

export interface SaveSolutionInput extends ComposeSolutionInput {
	name?: unknown;
	note?: unknown;
	contact?: unknown;
}

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_SAVED_SOLUTIONS = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class PackageEntitlementsService {
	constructor(
		private readonly store: PlatformCoreStore,
		private readonly deps: EntitlementsServiceDeps = {},
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	private tenant(tenantId: string): string {
		return assertNonEmptyString(tenantId, "orgId").toLowerCase();
	}

	private audit(
		tenantId: string,
		actorId: string | undefined,
		action: string,
		objectId: string,
		after?: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		this.deps.audit?.append({
			tenantId,
			actorId: actorId ?? "system",
			action,
			objectType: "package-entitlements",
			objectId,
			module: "platform-core",
			// Who granted/revoked the entitlement or saved the solution.
			grantedById: actorId,
			before,
			after,
		});
	}

	/**
	 * Allowlist snapshot of the EFFECTIVE entitlement set (tier +
	 * overrides resolved), so a grant/revoke reads as before → after
	 * module and quota values, not just the raw override maps. The
	 * tier itself is operator-owned (platform-admin) and is recorded
	 * with its source so a tier change made there is visible next to
	 * the override change made here.
	 */
	private entitlementSnapshot(
		effective: EffectiveEntitlements,
	): Record<string, unknown> {
		return {
			packageTier: effective.packageTier,
			packageTierSource: effective.packageTierSource,
			entitledModules: effective.modules
				.filter((entry) => entry.entitled)
				.map((entry) => entry.slug)
				.sort(),
			entitledCount: effective.entitledCount,
			moduleOverrides: { ...effective.moduleOverrides },
			quotaOverrides: { ...effective.quotaOverrides },
			quotas: { ...effective.quotas },
			version: effective.version,
			updatedBy: effective.updatedBy,
		};
	}

	private solutionSnapshot(saved: SavedSolution): Record<string, unknown> {
		return {
			name: saved.name,
			industryPackCode: saved.solution.industryPackCode,
			scale: saved.solution.scale,
			branches: saved.solution.branches,
			users: saved.solution.users,
			recommendedTier: saved.solution.recommendedTier,
			modules: saved.solution.modules.length,
			moduleSlugs: [...saved.solution.modules],
			crmLeadId: saved.crmLeadId,
		};
	}

	// ── Entitlements ─────────────────────────────────────────────────

	effective(tenantId: string): EffectiveEntitlements {
		const tenant = this.tenant(tenantId);
		const registryTier = this.deps.tenantTier?.tenantPackageTier(tenant);
		return resolveEntitlements({
			tenantId: tenant,
			packageTier: registryTier ?? this.deps.defaultTier ?? "starter",
			packageTierSource: registryTier ? "platform-registry" : "default",
			record: this.store.getEntitlements(tenant),
		});
	}

	/** Admin read: package definitions + this tenant's effective set. */
	dashboard(tenantId: string) {
		return {
			packages: packageDefinitions(),
			effective: this.effective(tenantId),
		};
	}

	check(tenantId: string, slug: unknown) {
		const validator = new FieldValidator();
		if (typeof slug !== "string" || slug.trim() === "")
			validator.add("module", "REQUIRED", "module is required");
		validator.throwIfInvalid();
		return checkEntitlement(
			this.effective(tenantId),
			(slug as string).trim(),
		);
	}

	/** Guard-facing decision (registered in backend-platform registry). */
	guardDecision(tenantId: string, slug: string) {
		return checkEntitlement(this.effective(tenantId), slug);
	}

	/**
	 * Replace the tenant's overrides. Every field is validated and all
	 * errors are reported together; unknown modules/quotas, dangerous
	 * keys and revoking a CORE module are refused. The package tier
	 * itself is NOT editable here — only the platform operator changes
	 * it (platform-admin), so a tenant admin cannot self-upgrade.
	 */
	update(
		tenantId: string,
		input: UpdateEntitlementsInput,
		options: { actorId?: string } = {},
	): EffectiveEntitlements {
		const tenant = this.tenant(tenantId);
		const body: UpdateEntitlementsInput = isRecord(input) ? input : {};
		const validator = new FieldValidator();
		for (const key of Object.keys(body)) {
			if (!["moduleOverrides", "quotaOverrides"].includes(key))
				validator.add(
					key,
					"UNKNOWN_FIELD",
					`${key} is not editable here (package tier is set by the platform operator)`,
				);
		}
		const moduleOverrides: Record<string, boolean> = {};
		if (body.moduleOverrides !== undefined) {
			if (!isRecord(body.moduleOverrides)) {
				validator.add(
					"moduleOverrides",
					"INVALID_TYPE",
					"moduleOverrides must be an object of module slug to boolean",
				);
			} else {
				for (const [slug, value] of Object.entries(
					body.moduleOverrides,
				)) {
					if (DANGEROUS_KEYS.has(slug)) {
						validator.add(
							`moduleOverrides.${slug}`,
							"INVALID_KEY",
							"module slug is invalid",
						);
					} else if (!getModuleClassification(slug)) {
						validator.add(
							`moduleOverrides.${slug}`,
							"UNKNOWN_MODULE",
							`unknown module: ${slug}`,
						);
					} else if (typeof value !== "boolean") {
						validator.add(
							`moduleOverrides.${slug}`,
							"INVALID_TYPE",
							"override must be true or false",
						);
					} else if (value === false && isCoreModule(slug)) {
						validator.add(
							`moduleOverrides.${slug}`,
							"CORE_MODULE",
							`CORE module ${slug} cannot be revoked`,
						);
					} else {
						moduleOverrides[slug] = value;
					}
				}
			}
		}
		const quotaOverrides: Partial<Record<QuotaKey, number | null>> = {};
		if (body.quotaOverrides !== undefined) {
			if (!isRecord(body.quotaOverrides)) {
				validator.add(
					"quotaOverrides",
					"INVALID_TYPE",
					"quotaOverrides must be an object of quota key to number or null",
				);
			} else {
				for (const [key, value] of Object.entries(
					body.quotaOverrides,
				)) {
					if (!(QUOTA_KEYS as readonly string[]).includes(key)) {
						validator.add(
							`quotaOverrides.${key}`,
							"UNKNOWN_QUOTA",
							`unknown quota: ${key}`,
						);
					} else if (
						value !== null &&
						(typeof value !== "number" ||
							!Number.isInteger(value) ||
							value < 0 ||
							value > 1_000_000_000)
					) {
						validator.add(
							`quotaOverrides.${key}`,
							"INVALID_VALUE",
							"quota override must be a non-negative integer or null (unlimited)",
						);
					} else {
						quotaOverrides[key as QuotaKey] = value as
							number | null;
					}
				}
			}
		}
		validator.throwIfInvalid();
		const effectiveBefore = this.effective(tenant);
		const previous = this.store.getEntitlements(tenant);
		const record: TenantEntitlementRecord = {
			tenantId: tenant,
			moduleOverrides,
			quotaOverrides,
			updatedBy: options.actorId,
			updatedAt: this.now(),
			version: (previous?.version ?? 0) + 1,
		};
		this.store.putEntitlements(record);
		const effectiveAfter = this.effective(tenant);
		const entitledBefore = new Set(
			effectiveBefore.modules
				.filter((entry) => entry.entitled)
				.map((entry) => entry.slug),
		);
		const entitledAfter = new Set(
			effectiveAfter.modules
				.filter((entry) => entry.entitled)
				.map((entry) => entry.slug),
		);
		this.audit(
			tenant,
			options.actorId,
			"entitlements.updated",
			tenant,
			{
				...this.entitlementSnapshot(effectiveAfter),
				grantedModules: [...entitledAfter]
					.filter((slug) => !entitledBefore.has(slug))
					.sort(),
				revokedModules: [...entitledBefore]
					.filter((slug) => !entitledAfter.has(slug))
					.sort(),
			},
			this.entitlementSnapshot(effectiveBefore),
		);
		return effectiveAfter;
	}

	// ── Solution composer ────────────────────────────────────────────

	/** Composer inputs: real industry packs, scales, catalog modules. */
	composerOptions() {
		return {
			industryPacks: INDUSTRY_PACKS.map((pack) => ({
				code: pack.code,
				name: pack.name,
				nameKey: pack.nameKey ?? null,
				industry: pack.industry,
				recommendedModules: [...pack.recommendedModules],
			})),
			scales: SOLUTION_SCALES.map((scale) => ({
				scale,
				minimumTier: SCALE_MINIMUM_TIER[scale],
			})),
			modules: MODULE_CATALOG.map((entry) => ({
				slug: entry.slug,
				name: entry.name,
				group: entry.group,
				tier: entry.tier,
				core: isCoreModule(entry.slug),
				packageTiers: [...entry.packageTiers],
				dependencies: [...entry.dependencies],
			})),
			packages: packageDefinitions(),
		};
	}

	private parseComposeInput(
		input: ComposeSolutionInput,
		validator: FieldValidator,
	): {
		packCode: string | null;
		scale: SolutionScale;
		branches: number;
		users: number;
		extraModules: string[];
		excludeModules: string[];
	} {
		const body: ComposeSolutionInput = isRecord(input) ? input : {};
		let packCode: string | null = null;
		if (
			body.industryPackCode !== undefined &&
			body.industryPackCode !== null &&
			body.industryPackCode !== ""
		) {
			if (
				typeof body.industryPackCode !== "string" ||
				!findIndustryPack(body.industryPackCode.trim())
			) {
				validator.add(
					"industryPackCode",
					"UNKNOWN_PACK",
					`industryPackCode must be one of: ${INDUSTRY_PACKS.map((p) => p.code).join(", ")}`,
				);
			} else {
				packCode = body.industryPackCode.trim();
			}
		}
		let scale: SolutionScale = "single-store";
		if (
			body.scale !== undefined &&
			body.scale !== null &&
			body.scale !== ""
		) {
			if (
				typeof body.scale !== "string" ||
				!(SOLUTION_SCALES as readonly string[]).includes(body.scale)
			) {
				validator.add(
					"scale",
					"INVALID_ENUM",
					`scale must be one of: ${SOLUTION_SCALES.join(", ")}`,
				);
			} else {
				scale = body.scale as SolutionScale;
			}
		}
		const count = (
			value: unknown,
			field: string,
			fallback: number,
			max: number,
		): number => {
			if (value === undefined || value === null || value === "")
				return fallback;
			if (
				typeof value !== "number" ||
				!Number.isInteger(value) ||
				value < 1 ||
				value > max
			) {
				validator.add(
					field,
					"INVALID_VALUE",
					`${field} must be an integer between 1 and ${max}`,
				);
				return fallback;
			}
			return value;
		};
		const branches = count(body.branches, "branches", 1, 10_000);
		const users = count(body.users, "users", 1, 100_000);
		const moduleList = (value: unknown, field: string): string[] => {
			if (value === undefined || value === null) return [];
			if (!Array.isArray(value)) {
				validator.add(
					field,
					"INVALID_TYPE",
					`${field} must be an array`,
				);
				return [];
			}
			const out: string[] = [];
			value.forEach((entry, index) => {
				if (
					typeof entry !== "string" ||
					!getModuleClassification(entry)
				) {
					validator.add(
						`${field}[${index}]`,
						"UNKNOWN_MODULE",
						`unknown module: ${String(entry)}`,
					);
				} else if (!out.includes(entry)) {
					out.push(entry);
				}
			});
			return out;
		};
		const extraModules = moduleList(body.extraModules, "extraModules");
		const excludeModules = moduleList(
			body.excludeModules,
			"excludeModules",
		);
		for (const slug of excludeModules) {
			if (isCoreModule(slug))
				validator.add(
					"excludeModules",
					"CORE_MODULE",
					`CORE module ${slug} cannot be excluded`,
				);
		}
		return {
			packCode,
			scale,
			branches,
			users,
			extraModules,
			excludeModules,
		};
	}

	/**
	 * Compose a configuration: CORE + industry pack modules + extras,
	 * minus exclusions, dependency-resolved. Problems (unknown module,
	 * cycle) are reported together, never a partial silent config.
	 */
	compose(input: ComposeSolutionInput): ComposedSolution {
		const validator = new FieldValidator();
		const parsed = this.parseComposeInput(input, validator);
		validator.throwIfInvalid();
		const pack = parsed.packCode
			? findIndustryPack(parsed.packCode)
			: undefined;
		const requested = [
			...new Set([
				...(pack?.recommendedModules ?? []),
				...parsed.extraModules,
			]),
		].filter((slug) => !parsed.excludeModules.includes(slug));
		const plan = resolveEnablement(builtInManifests(), [
			...new Set([
				...MODULE_CATALOG.filter((e) => isCoreModule(e.slug)).map(
					(e) => e.slug,
				),
				...requested,
			]),
		]);
		const problems = plan.problems.filter(
			(problem) => problem.code !== "PACKAGE_TIER_EXCLUDED",
		);
		if (problems.length > 0) {
			throw new ApiError(
				"SOLUTION_UNRESOLVABLE",
				problems.map((p) => p.message).join("; "),
				400,
				{
					fields: problems.map((p) => ({
						field: "extraModules",
						code: p.code,
						message: p.message,
					})),
				},
			);
		}
		// Excluding a module another resolved module depends on would
		// leave a broken configuration: report every such conflict
		// together instead of silently dropping the dependency.
		const manifests = new Map(
			builtInManifests().map((manifest) => [manifest.slug, manifest]),
		);
		const excludedDependencies = plan.order.flatMap((slug) =>
			(manifests.get(slug)?.dependencies ?? [])
				.filter((dep) => parsed.excludeModules.includes(dep.slug))
				.map((dep) => ({ slug, dependency: dep.slug })),
		);
		if (excludedDependencies.length > 0) {
			throw new ApiError(
				"SOLUTION_UNRESOLVABLE",
				excludedDependencies
					.map(
						(row) =>
							`${row.slug} depends on excluded module ${row.dependency}`,
					)
					.join("; "),
				400,
				{
					fields: excludedDependencies.map((row) => ({
						field: "excludeModules",
						code: "EXCLUDED_DEPENDENCY",
						message: `${row.slug} depends on excluded module ${row.dependency}`,
					})),
				},
			);
		}
		const modules = plan.order.filter(
			(slug) => !parsed.excludeModules.includes(slug),
		);
		const dependencyModules = modules.filter(
			(slug) => !requested.includes(slug) && !isCoreModule(slug),
		);
		const recommendedTier = smallestCoveringTier(
			modules,
			SCALE_MINIMUM_TIER[parsed.scale],
		);
		return {
			industryPackCode: parsed.packCode,
			scale: parsed.scale,
			branches: parsed.branches,
			users: parsed.users,
			modules,
			dependencyModules,
			recommendedTier,
			quotas: {
				...packageDefinitions().find((p) => p.tier === recommendedTier)!
					.quotas,
			},
			estimate: estimateSolution({
				modules,
				scale: parsed.scale,
				branches: parsed.branches,
				users: parsed.users,
				recommendedTier,
			}),
		};
	}

	/**
	 * Save a composed solution for this tenant. With a contact block the
	 * save also captures a CRM lead (same idempotent capture as public
	 * forms) before storing: if capture fails the whole save fails and
	 * nothing is stored, so the admin can retry without an orphan
	 * solution that silently lost its lead. Contact validation errors
	 * join the compose validation report before anything is stored.
	 */
	saveSolution(
		tenantId: string,
		input: SaveSolutionInput,
		options: { actorId?: string } = {},
	): SavedSolution {
		const tenant = this.tenant(tenantId);
		const body: SaveSolutionInput = isRecord(input) ? input : {};
		const validator = new FieldValidator();
		const name = typeof body.name === "string" ? body.name.trim() : "";
		if (!name) validator.add("name", "REQUIRED", "name is required");
		if (name.length > 200)
			validator.add("name", "TOO_LONG", "name is at most 200 characters");
		const note = typeof body.note === "string" ? body.note.trim() : "";
		if (note.length > 2_000)
			validator.add(
				"note",
				"TOO_LONG",
				"note is at most 2000 characters",
			);
		let contact: { name: string; phone: string; email?: string } | null =
			null;
		if (body.contact !== undefined && body.contact !== null) {
			if (!isRecord(body.contact)) {
				validator.add(
					"contact",
					"INVALID_TYPE",
					"contact must be an object",
				);
			} else {
				const contactName =
					typeof body.contact.name === "string"
						? body.contact.name.trim()
						: "";
				const phone =
					typeof body.contact.phone === "string"
						? body.contact.phone.trim()
						: "";
				const email =
					typeof body.contact.email === "string"
						? body.contact.email.trim()
						: "";
				if (!contactName)
					validator.add(
						"contact.name",
						"REQUIRED",
						"contact.name is required",
					);
				if (!/^\+?[0-9\s.]{9,15}$/.test(phone))
					validator.add(
						"contact.phone",
						"INVALID_PHONE",
						"contact.phone must contain 9-15 digits",
					);
				if (email && !isValidEmail(email))
					validator.add(
						"contact.email",
						"INVALID_EMAIL",
						"contact.email is invalid",
					);
				if (contactName && phone)
					contact = {
						name: contactName,
						phone,
						email: email || undefined,
					};
			}
		}
		// Compose first so module/scale errors join the same report.
		const parsed = this.parseComposeInput(body, validator);
		validator.throwIfInvalid();
		void parsed;
		const solution = this.compose(body);
		const existing = this.store.listSolutions(tenant);
		if (existing.length >= MAX_SAVED_SOLUTIONS)
			throw new ApiError(
				"SOLUTION_LIMIT",
				`at most ${MAX_SAVED_SOLUTIONS} saved solutions per organisation`,
				400,
			);
		const now = this.now();
		const saved: SavedSolution = {
			id: randomUUID(),
			tenantId: tenant,
			name,
			note,
			solution,
			crmLeadId: null,
			crmCustomerId: null,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		if (contact && this.deps.crm) {
			const lead = this.deps.crm.captureLead(tenant, {
				submissionId: `solution:${saved.id}`,
				kind: "solution-composer",
				pillar: "platform",
				channel: "admin",
				name: contact.name,
				phone: contact.phone,
				email: contact.email,
				subject: name,
				message: [
					`Solution: ${name}`,
					`Industry pack: ${solution.industryPackCode ?? "-"}`,
					`Scale: ${solution.scale}, branches: ${solution.branches}, users: ${solution.users}`,
					`Recommended package: ${solution.recommendedTier}`,
					`Modules (${solution.modules.length}): ${solution.modules.join(", ")}`,
					note,
				]
					.filter(Boolean)
					.join("\n"),
			});
			saved.crmLeadId = lead.id;
			saved.crmCustomerId = lead.customerId;
		}
		this.store.putSolution(saved);
		this.audit(
			tenant,
			options.actorId,
			"solution.saved",
			saved.id,
			this.solutionSnapshot(saved),
		);
		return saved;
	}

	listSolutions(
		tenantId: string,
		query: { search?: unknown; page?: unknown; pageSize?: unknown } = {},
	): PaginatedResult<SavedSolution> {
		const tenant = this.tenant(tenantId);
		const page = parsePageQuery(query);
		const search = typeof query.search === "string" ? query.search : "";
		const matched = this.store
			.listSolutions(tenant)
			.filter(
				(solution) =>
					!search ||
					matchesSearch(
						search,
						solution.name,
						solution.note,
						solution.solution.industryPackCode ?? "",
						solution.solution.recommendedTier,
						solution.solution.modules.join(" "),
					),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			matched.slice(start, start + page.pageSize),
			matched.length,
			page,
		);
	}

	getSolution(tenantId: string, id: string): SavedSolution {
		const tenant = this.tenant(tenantId);
		const found =
			typeof id === "string" && id.length <= 128
				? this.store.getSolution(tenant, id)
				: undefined;
		if (!found)
			throw new ApiError("SOLUTION_NOT_FOUND", "Solution not found", 404);
		return found;
	}

	deleteSolution(
		tenantId: string,
		id: string,
		options: { actorId?: string } = {},
	): { deleted: true; id: string } {
		const tenant = this.tenant(tenantId);
		const found = this.getSolution(tenant, id);
		this.store.deleteSolution(tenant, found.id);
		this.audit(
			tenant,
			options.actorId,
			"solution.deleted",
			found.id,
			{ ...this.solutionSnapshot(found), deleted: true },
			this.solutionSnapshot(found),
		);
		return { deleted: true, id: found.id };
	}
}
