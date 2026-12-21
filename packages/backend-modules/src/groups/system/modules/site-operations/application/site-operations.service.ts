import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	isValidEmail,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import type { CustomizationEngineService } from "../../customization-engine/application/customization-engine.service";
import type { SiteBuilderService } from "../../site-builder/application/site-builder.service";
import type {
	ProvisionInput,
	ProvisionReport,
	WebsitePacksService,
} from "../../website-packs/application/website-packs.service";
import {
	freshChecklist,
	handoverLabelKey,
	type SiteOperation,
	type UpgradeWave,
	type UpgradeWaveSite,
} from "../domain/site-operations";
import type {
	SiteOperationsStore,
	TenantOperationsState,
} from "./site-operations-store";

export interface SiteOperationsServiceDeps {
	audit?: AuditStore;
	/** WebsitePacksService used by provisionSite (PACK-06 one-touch). */
	packs?: WebsitePacksService;
	/** SiteBuilderService: site ownership checks + suspend/publish sync. */
	sites?: SiteBuilderService;
	/** CustomizationEngineService: snapshot/merge/verify during upgrades. */
	customization?: CustomizationEngineService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

/**
 * Clone an operation with handover labelKeys derived for checklist
 * items persisted before labelKey existed, so clients always render
 * the checklist in the selected language.
 */
function withChecklistLabelKeys(operation: SiteOperation): SiteOperation {
	const clone = structuredClone(operation);
	for (const item of clone.checklist) {
		item.labelKey ??= handoverLabelKey(item.key);
	}
	return clone;
}

export interface ProvisionSiteInput extends ProvisionInput {
	customerName?: unknown;
	contactEmail?: unknown;
}

export interface UpdateOperationInput {
	/** Keep in sync when the underlying site code is renamed. */
	siteCode?: unknown;
	customerName?: unknown;
	contactEmail?: unknown;
}

export interface ProvisionSiteResult {
	operation: SiteOperation;
	provision: ProvisionReport;
}

export interface CreateUpgradeWaveInput {
	name?: unknown;
	targetVersion?: unknown;
	siteIds?: unknown;
	/** New core field definitions shipped with the target version. */
	coreDefaults?: unknown;
	/** Optional extra defaults per siteId, merged on top of coreDefaults. */
	siteDefaults?: unknown;
}

const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Site Operations service (SOPS-01 + SOPS-05).
 *
 * SOPS-01: provisionSite runs the real one-touch blueprint
 * provisioning (WebsitePacksService.provision) and opens an
 * operations record with the standard handover checklist. The site
 * only goes live when every checklist item is done; suspend/resume
 * keep the underlying site status in sync through SiteBuilderService.
 *
 * SOPS-05: upgrade waves roll a CORE/pack version out to a batch of
 * customer sites. For each site the tenant's customizations are
 * snapshotted before merging the new core defaults and verified
 * intact afterwards (CUST-07); a core default colliding with a
 * customer field marks the site as conflict (customer definition
 * kept), a failure on one site never stops the rest of the wave.
 *
 * Every input is validated at the boundary and ALL field errors are
 * reported together (VALIDATION_FAILED with details.fields), matching
 * the repo validation standard. Records are tenant-isolated: another
 * tenant's operation or wave is simply not found.
 */
export class SiteOperationsService {
	constructor(
		private readonly store: SiteOperationsStore,
		private readonly deps: SiteOperationsServiceDeps = {},
	) {}

	// ── SOPS-01: provisioning + handover ────────────────────────────

	provisionSite(
		tenantId: string,
		input: ProvisionSiteInput,
		options: CallOptions = {},
	): ProvisionSiteResult {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		let customerName: string | undefined;
		if (input?.customerName !== undefined) {
			if (typeof input.customerName !== "string" || !input.customerName.trim()) {
				v.add("customerName", "INVALID_TYPE", "customerName must be a non-empty string");
			} else {
				customerName = input.customerName.trim();
			}
		}
		let contactEmail: string | undefined;
		if (input?.contactEmail !== undefined) {
			if (!isValidEmail(input.contactEmail)) {
				v.add("contactEmail", "INVALID_EMAIL", "contactEmail must be a valid email");
			} else {
				contactEmail = (input.contactEmail as string).trim().toLowerCase();
			}
		}
		v.throwIfInvalid();
		if (!this.deps.packs) {
			throw new ApiError(
				"SITE_OPERATIONS_NOT_WIRED",
				"WebsitePacksService is not wired for site-operations",
				503,
			);
		}
		// Real provisioning: site + modules + CMS types + sample data.
		// Its own validation errors (blueprint, domains, …) propagate.
		const provision = this.deps.packs.provision(tenant, input ?? {}, options);
		const now = Date.now();
		const operation: SiteOperation = {
			id: randomUUID(),
			tenantId: tenant,
			siteId: provision.site.id,
			siteCode: provision.site.code,
			blueprintCode: provision.blueprint.code,
			blueprintVersion: provision.blueprint.version,
			customerName,
			contactEmail,
			status: "provisioning",
			checklist: freshChecklist(),
			createdAt: now,
			updatedAt: now,
		};
		const state = this.store.getState(tenant);
		state.operations.push(operation);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "site-operations.provisioned", operation.id, {
			siteId: operation.siteId,
			siteCode: operation.siteCode,
			blueprintCode: operation.blueprintCode,
			blueprintVersion: operation.blueprintVersion,
		});
		return { operation: withChecklistLabelKeys(operation), provision };
	}

	listOperations(tenantId: string): SiteOperation[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.getState(tenant)
			.operations.slice()
			.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))
			.map((operation) => withChecklistLabelKeys(operation));
	}

	getOperation(tenantId: string, operationId: string): SiteOperation {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return withChecklistLabelKeys(
			this.findOperation(this.store.getState(tenant), operationId),
		);
	}

	/**
	 * Update the operation's identity/contact fields (site code rename
	 * sync, customer name, contact email). Validates every field and
	 * reports all errors together; audited like other transitions.
	 */
	updateOperation(
		tenantId: string,
		operationId: string,
		input: UpdateOperationInput,
		options: CallOptions = {},
	): SiteOperation {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const operation = this.findOperation(state, operationId);
		const v = new FieldValidator();
		let siteCode: string | undefined;
		if (input?.siteCode !== undefined) {
			if (
				typeof input.siteCode !== "string" ||
				!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(input.siteCode.trim())
			) {
				v.add("siteCode", "INVALID_SLUG", "siteCode must be a slug");
			} else {
				siteCode = input.siteCode.trim();
			}
		}
		let customerName: string | undefined;
		if (input?.customerName !== undefined) {
			if (
				typeof input.customerName !== "string" ||
				!input.customerName.trim()
			) {
				v.add("customerName", "REQUIRED", "customerName is required");
			} else {
				customerName = input.customerName.trim();
			}
		}
		let contactEmail: string | undefined;
		if (input?.contactEmail !== undefined) {
			if (!isValidEmail(input.contactEmail)) {
				v.add("contactEmail", "INVALID_EMAIL", "contactEmail must be a valid email");
			} else {
				contactEmail = (input.contactEmail as string).trim().toLowerCase();
			}
		}
		v.throwIfInvalid();
		if (siteCode !== undefined) operation.siteCode = siteCode;
		if (customerName !== undefined) operation.customerName = customerName;
		if (contactEmail !== undefined) operation.contactEmail = contactEmail;
		operation.updatedAt = Date.now();
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "site-operations.updated", operation.id, {
			siteId: operation.siteId,
			siteCode: operation.siteCode,
		});
		return withChecklistLabelKeys(operation);
	}

	completeChecklistItem(
		tenantId: string,
		operationId: string,
		key: string,
		note?: unknown,
		options: CallOptions = {},
	): SiteOperation {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		if (note !== undefined && typeof note !== "string") {
			v.add("note", "INVALID_TYPE", "note must be a string");
		}
		v.throwIfInvalid();
		const state = this.store.getState(tenant);
		const operation = this.findOperation(state, operationId);
		const item = operation.checklist.find((entry) => entry.key === key);
		if (!item) {
			throw new ApiError(
				"CHECKLIST_ITEM_NOT_FOUND",
				`Checklist item ${key} does not exist`,
				404,
				{ key, knownKeys: operation.checklist.map((entry) => entry.key) },
			);
		}
		if (!item.done) {
			item.done = true;
			item.doneAt = Date.now();
			item.doneBy = options.actorId ?? "system";
		}
		if (typeof note === "string" && note.trim()) item.note = note.trim();
		if (
			operation.status === "provisioning" &&
			operation.checklist.every((entry) => entry.done)
		) {
			operation.status = "handover";
		}
		operation.updatedAt = Date.now();
		this.store.saveState(tenant, state);
		this.audit(
			tenant,
			options,
			"site-operations.checklist-completed",
			operation.id,
			{ siteId: operation.siteId, key, status: operation.status },
		);
		return withChecklistLabelKeys(operation);
	}

	goLive(
		tenantId: string,
		operationId: string,
		options: CallOptions = {},
	): SiteOperation {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const operation = this.findOperation(state, operationId);
		const missing = operation.checklist
			.filter((entry) => !entry.done)
			.map((entry) => entry.key);
		if (missing.length > 0) {
			throw new ApiError(
				"HANDOVER_INCOMPLETE",
				`Cannot go live yet; incomplete checklist items: ${missing.join(", ")}`,
				409,
				{ missing },
			);
		}
		if (operation.status === "live") return withChecklistLabelKeys(operation);
		// Publish the underlying site so domain resolution serves it.
		this.deps.sites?.publishSite(tenant, operation.siteId, options);
		operation.status = "live";
		operation.liveAt = Date.now();
		operation.updatedAt = Date.now();
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "site-operations.go-live", operation.id, {
			siteId: operation.siteId,
			siteCode: operation.siteCode,
		});
		return withChecklistLabelKeys(operation);
	}

	suspendOperation(
		tenantId: string,
		operationId: string,
		options: CallOptions = {},
	): SiteOperation {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const operation = this.findOperation(state, operationId);
		this.deps.sites?.suspendSite(tenant, operation.siteId, options);
		operation.status = "suspended";
		operation.updatedAt = Date.now();
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "site-operations.suspended", operation.id, {
			siteId: operation.siteId,
			siteCode: operation.siteCode,
		});
		return withChecklistLabelKeys(operation);
	}

	resumeOperation(
		tenantId: string,
		operationId: string,
		options: CallOptions = {},
	): SiteOperation {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const operation = this.findOperation(state, operationId);
		if (operation.status !== "suspended") {
			throw new ApiError(
				"OPERATION_NOT_SUSPENDED",
				`The site operation is in status ${operation.status}, does not need to be resumed`,
				409,
				{ status: operation.status },
			);
		}
		this.deps.sites?.publishSite(tenant, operation.siteId, options);
		operation.status = operation.liveAt ? "live" : "handover";
		operation.updatedAt = Date.now();
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "site-operations.resumed", operation.id, {
			siteId: operation.siteId,
			siteCode: operation.siteCode,
			status: operation.status,
		});
		return withChecklistLabelKeys(operation);
	}

	// ── SOPS-05: CORE/pack upgrade waves ────────────────────────────

	createUpgradeWave(
		tenantId: string,
		input: CreateUpgradeWaveInput,
		options: CallOptions = {},
	): UpgradeWave {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const name = typeof input?.name === "string" ? input.name.trim() : "";
		if (!name) v.add("name", "REQUIRED", "name is required");
		const targetVersion =
			typeof input?.targetVersion === "string" ? input.targetVersion.trim() : "";
		if (!SEMVER_PATTERN.test(targetVersion)) {
			v.add(
				"targetVersion",
				"INVALID_VERSION",
				"targetVersion must be a semver version (e.g. 2.1.0)",
			);
		}
		const siteIds: string[] = [];
		if (!Array.isArray(input?.siteIds) || input.siteIds.length === 0) {
			v.add("siteIds", "REQUIRED", "siteIds must be a non-empty array");
		} else {
			input.siteIds.forEach((siteId, index) => {
				if (typeof siteId !== "string" || !siteId.trim()) {
					v.add(`siteIds[${index}]`, "INVALID_TYPE", "siteId must be a non-empty string");
				} else if (siteIds.includes(siteId.trim())) {
					v.add(`siteIds[${index}]`, "DUPLICATE", `siteId ${siteId} is declared more than once`);
				} else {
					siteIds.push(siteId.trim());
				}
			});
		}
		let coreDefaults: unknown[] = [];
		if (input?.coreDefaults !== undefined) {
			if (!Array.isArray(input.coreDefaults)) {
				v.add("coreDefaults", "INVALID_TYPE", "coreDefaults must be an array of field definitions");
			} else {
				coreDefaults = input.coreDefaults;
			}
		}
		const siteDefaults: Record<string, unknown[]> = {};
		if (input?.siteDefaults !== undefined) {
			if (!isRecord(input.siteDefaults)) {
				v.add("siteDefaults", "INVALID_TYPE", "siteDefaults must be an object theo siteId");
			} else {
				for (const [siteId, defaults] of Object.entries(input.siteDefaults)) {
					if (!Array.isArray(defaults)) {
						v.add(
							`siteDefaults.${siteId}`,
							"INVALID_TYPE",
							"siteDefaults theo site must be an array of field definitions",
						);
					} else {
						siteDefaults[siteId] = defaults;
					}
				}
			}
		}
		v.throwIfInvalid();

		// Every site in the wave must belong to this tenant.
		const sites: UpgradeWaveSite[] = siteIds.map((siteId) => {
			const site = this.deps.sites?.getSite(tenant, siteId);
			return { siteId, siteCode: site?.code, status: "pending" as const };
		});
		const now = Date.now();
		const wave: UpgradeWave = {
			id: randomUUID(),
			tenantId: tenant,
			name,
			targetVersion,
			status: "planned",
			coreDefaults: structuredClone(coreDefaults),
			siteDefaults: structuredClone(siteDefaults),
			sites,
			createdAt: now,
			updatedAt: now,
		};
		const state = this.store.getState(tenant);
		state.upgradeWaves.push(wave);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "site-operations.upgrade-wave-created", wave.id, {
			name,
			targetVersion,
			siteCount: sites.length,
		});
		return structuredClone(wave);
	}

	listUpgradeWaves(tenantId: string): UpgradeWave[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.getState(tenant)
			.upgradeWaves.slice()
			.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
	}

	getUpgradeWave(tenantId: string, waveId: string): UpgradeWave {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return structuredClone(this.findWave(this.store.getState(tenant), waveId));
	}

	runUpgradeWave(
		tenantId: string,
		waveId: string,
		options: CallOptions = {},
	): UpgradeWave {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const wave = this.findWave(state, waveId);
		if (wave.status !== "planned") {
			throw new ApiError(
				"UPGRADE_WAVE_ALREADY_RUN",
				`Upgrade wave has already run (status ${wave.status}), it cannot be run again`,
				409,
				{ status: wave.status },
			);
		}
		if (!this.deps.customization) {
			throw new ApiError(
				"SITE_OPERATIONS_NOT_WIRED",
				"CustomizationEngineService is not wired for site-operations",
				503,
			);
		}
		const customization = this.deps.customization;
		wave.status = "running";
		for (const site of wave.sites) {
			try {
				// Snapshot customer customizations, merge the new core
				// defaults, then verify nothing of the customer's moved.
				const snapshot = customization.exportCustomizations(tenant);
				const defaults = [
					...wave.coreDefaults,
					...(wave.siteDefaults[site.siteId] ?? []),
				];
				const report = customization.mergeCoreDefaults(tenant, defaults, options);
				const verification = customization.verifyIntact(tenant, snapshot);
				site.addedDefaults = report.added;
				site.conflicts = report.conflicts;
				site.customizationsIntact = verification.intact;
				site.differences = verification.differences;
				if (!verification.intact) {
					site.status = "failed";
					site.detail = `Customer customizations are not intact after the upgrade: ${verification.differences.join("; ")}`;
				} else if (report.conflicts.length > 0) {
					site.status = "conflict";
					site.detail = report.conflicts
						.map(
							(c) =>
								`${c.objectType}.${c.key}: core ${c.coreType} conflicts with customer customization ${c.customerType} (keeping the customer version)`,
						)
						.join("; ");
				} else {
					site.status = "upgraded";
					site.detail = `Upgraded to ${wave.targetVersion}, added ${report.added.length} default fields; customizations intact`;
				}
			} catch (error) {
				// One site failing never stops the rest of the wave.
				site.status = "failed";
				site.detail =
					error instanceof Error ? error.message : "Unknown upgrade error";
			}
		}
		const failed = wave.sites.filter((site) => site.status === "failed").length;
		const conflicts = wave.sites.filter((site) => site.status === "conflict").length;
		wave.status =
			failed === wave.sites.length
				? "failed"
				: conflicts > 0 || failed > 0
					? "completed_with_conflicts"
					: "completed";
		wave.ranAt = Date.now();
		wave.updatedAt = Date.now();
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "site-operations.upgrade-wave-run", wave.id, {
			name: wave.name,
			targetVersion: wave.targetVersion,
			status: wave.status,
			upgraded: wave.sites.filter((site) => site.status === "upgraded").length,
			conflicts,
			failed,
		});
		return structuredClone(wave);
	}

	// ── Internals ───────────────────────────────────────────────────

	private findOperation(
		state: TenantOperationsState,
		operationId: string,
	): SiteOperation {
		const id = assertNonEmptyString(operationId, "operationId");
		const operation = state.operations.find((entry) => entry.id === id);
		if (!operation) {
			// Tenant isolation: another tenant's record is simply absent.
			throw new ApiError(
				"SITE_OPERATION_NOT_FOUND",
				"Site operation record does not exist",
				404,
				{ operationId: id },
			);
		}
		return operation;
	}

	private findWave(state: TenantOperationsState, waveId: string): UpgradeWave {
		const id = assertNonEmptyString(waveId, "waveId");
		const wave = state.upgradeWaves.find((entry) => entry.id === id);
		if (!wave) {
			throw new ApiError(
				"UPGRADE_WAVE_NOT_FOUND",
				"Upgrade wave does not exist",
				404,
				{ waveId: id },
			);
		}
		return wave;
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
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "site-operations",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
