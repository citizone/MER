import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
	createCorrelationId,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import {
	GATE_TEMPLATES,
	compareSnapshots,
	computeProgress,
	computeScorecard,
	type CanaryRollout,
	type GateTemplate,
	type Release,
	type ReleaseChange,
	type ReleaseChangeKind,
	type ReleaseChangelog,
	type ReleaseGate,
	type ReleaseProgress,
	type ReleaseScorecard,
	type ReleaseStatus,
} from "../domain/release-progress";
import type { ReleaseProgressStore } from "./release-progress-store";

export interface ReleaseProgressServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

function normalizeTenant(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/**
 * Release progress application service (REL). Releases carry the
 * standard gate checklist (REL-01..REL-06 templates or custom
 * gates); a gate sign-off records who signed, when, the evidence
 * reference and — for data gates — the expected-vs-actual snapshot
 * comparison. A snapshot mismatch is stored as field-level
 * deviations (REL-02-T2) and blocks a "passed" verdict, so a gate
 * can never silently pass on wrong numbers. Passing a gate emits
 * `release.gate-passed` through the outbox backbone.
 */
export class ReleaseProgressService {
	constructor(
		private readonly store: ReleaseProgressStore,
		private readonly deps: ReleaseProgressServiceDeps = {},
	) {}

	listGateTemplates(): readonly GateTemplate[] {
		return GATE_TEMPLATES;
	}

	// ── Releases ───────────────────────────────────────────────────────

	createRelease(
		tenantId: string,
		input: {
			version: string;
			title: string;
			targetDate?: number;
			/** Seed the checklist from the standard gate templates. */
			withStandardGates?: boolean;
		},
		options: CallOptions = {},
	): Release {
		const tenant = normalizeTenant(tenantId);
		const version = assertString(input?.version, "version", {
			maxLength: 64,
		});
		const existingRelease = this.store
			.listReleases(tenant)
			.find((entry) => entry.version === version);
		if (existingRelease) {
			this.audit(
				tenant,
				options,
				"release.created",
				existingRelease.id,
				{
					version,
					title: input?.title,
					reasonCode: "RELEASE_VERSION_TAKEN",
				},
				this.snapshot(existingRelease),
				"denied",
			);
			throw new ApiError(
				"RELEASE_VERSION_TAKEN",
				`Release version already exists: ${version}`,
				409,
			);
		}
		if (
			input?.targetDate !== undefined &&
			(typeof input.targetDate !== "number" ||
				!Number.isFinite(input.targetDate))
		)
			throw new ApiError(
				"VALIDATION_FAILED",
				"targetDate must be epoch ms",
				400,
			);
		const now = Date.now();
		const release: Release = {
			id: randomUUID(),
			tenantId: tenant,
			version,
			title: assertString(input?.title, "title", { maxLength: 300 }),
			status: "planning",
			targetDate: input.targetDate,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertRelease(release);
		if (input.withStandardGates) {
			for (const template of GATE_TEMPLATES) {
				this.store.insertGate({
					id: randomUUID(),
					tenantId: tenant,
					releaseId: release.id,
					gateKey: template.gateKey,
					title: template.title,
					required: template.required,
					status: "pending",
					deviations: [],
					createdAt: now,
					updatedAt: now,
				});
			}
		}
		this.audit(tenant, options, "release.created", release.id, {
			...this.snapshot(release),
			standardGates: input.withStandardGates === true,
		});
		return release;
	}

	listReleases(
		tenantId: string,
		filter: { status?: ReleaseStatus } = {},
	): Release[] {
		return this.store
			.listReleases(tenantId)
			.filter(
				(release) =>
					filter.status === undefined ||
					release.status === filter.status,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getRelease(tenantId: string, releaseId: string): Release {
		return this.requireRelease(normalizeTenant(tenantId), releaseId);
	}

	updateRelease(
		tenantId: string,
		releaseId: string,
		patch: {
			title?: string;
			status?: ReleaseStatus;
			targetDate?: number;
		},
		options: CallOptions = {},
	): Release {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		patch = patch ?? {};
		if (patch.status !== undefined)
			assertEnum(patch.status, "status", [
				"planning",
				"in-gates",
				"released",
				"postponed",
			] as const);
		if (
			patch.targetDate !== undefined &&
			(typeof patch.targetDate !== "number" ||
				!Number.isFinite(patch.targetDate))
		)
			throw new ApiError(
				"VALIDATION_FAILED",
				"targetDate must be epoch ms",
				400,
			);
		const updated: Release = { ...release };
		if (patch.title !== undefined)
			updated.title = assertNonEmptyString(patch.title, "title");
		if (patch.targetDate !== undefined)
			updated.targetDate = patch.targetDate;
		if (patch.status !== undefined) {
			// A release may only be marked released once every required
			// gate has been signed off (passed or waived).
			if (patch.status === "released") {
				const progress = computeProgress(
					release.id,
					this.store.listGates(tenant, release.id),
				);
				if (!progress.readyToRelease) {
					this.audit(
						tenant,
						options,
						"release.updated",
						release.id,
						{
							...this.snapshot(release),
							status: "released",
							reasonCode: "RELEASE_GATES_OPEN",
							requiredPassed: progress.requiredPassed,
							requiredTotal: progress.requiredTotal,
						},
						this.snapshot(release),
						"denied",
					);
					throw new ApiError(
						"RELEASE_GATES_OPEN",
						"Required release gates are still open",
						409,
						{
							requiredPassed: progress.requiredPassed,
							requiredTotal: progress.requiredTotal,
						},
					);
				}
			}
			updated.status = patch.status;
		}
		updated.updatedAt = Date.now();
		this.store.updateRelease(updated);
		this.audit(
			tenant,
			options,
			"release.updated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(release),
		);
		return updated;
	}

	// ── Gates ──────────────────────────────────────────────────────────

	addGate(
		tenantId: string,
		releaseId: string,
		input: { gateKey: string; title: string; required?: boolean },
		options: CallOptions = {},
	): ReleaseGate {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		const now = Date.now();
		const gate: ReleaseGate = {
			id: randomUUID(),
			tenantId: tenant,
			releaseId: release.id,
			gateKey: assertString(input?.gateKey, "gateKey", {
				maxLength: 100,
			}),
			title: assertString(input?.title, "title", { maxLength: 300 }),
			required: input?.required ?? true,
			status: "pending",
			deviations: [],
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertGate(gate);
		if (release.status === "planning") {
			this.store.updateRelease({
				...release,
				status: "in-gates",
				updatedAt: now,
			});
		}
		this.audit(
			tenant,
			options,
			"release.gate-added",
			gate.id,
			this.snapshot(gate),
			this.snapshot(release),
		);
		return gate;
	}

	listGates(tenantId: string, releaseId: string): ReleaseGate[] {
		const release = this.requireRelease(
			normalizeTenant(tenantId),
			releaseId,
		);
		return this.store
			.listGates(tenantId, release.id)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	/**
	 * Signs off a gate. With an expected/actual snapshot pair the
	 * comparison runs first: mismatches are stored as deviations and
	 * a "passed" verdict is refused (409) naming the differing fields
	 * (REL-02-T2) — the gate must be re-run or signed off as failed.
	 */
	signOffGate(
		tenantId: string,
		releaseId: string,
		gateId: string,
		input: {
			decision: "passed" | "failed" | "waived";
			evidenceRef?: string;
			deviationNote?: string;
			expectedSnapshot?: Record<string, number>;
			actualSnapshot?: Record<string, number>;
		},
		options: CallOptions = {},
	): ReleaseGate {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		input = input ?? ({} as typeof input);
		const gate = this.store.findGate(tenant, release.id, gateId);
		if (!gate) {
			throw new ApiError("RELEASE_GATE_NOT_FOUND", "Gate not found", 404);
		}
		if (
			input?.decision !== "passed" &&
			input.decision !== "failed" &&
			input.decision !== "waived"
		) {
			throw new ApiError(
				"INVALID_GATE_DECISION",
				'decision must be "passed", "failed" or "waived"',
				400,
			);
		}
		if (
			input.decision === "waived" &&
			!(
				typeof input.deviationNote === "string" &&
				input.deviationNote.trim()
			)
		) {
			throw new ApiError(
				"GATE_WAIVER_REASON_REQUIRED",
				"Waiving a gate requires the reason in deviationNote",
				400,
			);
		}
		let deviations = gate.deviations;
		if (input.expectedSnapshot && input.actualSnapshot) {
			deviations = compareSnapshots(
				input.expectedSnapshot,
				input.actualSnapshot,
			);
			if (input.decision === "passed" && deviations.length > 0) {
				this.store.updateGate({
					...gate,
					deviations,
					updatedAt: Date.now(),
				});
				this.audit(
					tenant,
					options,
					"release.gate-signed-off",
					gate.id,
					{
						...this.snapshot(gate),
						deviations,
						decision: input.decision,
						reasonCode: "GATE_SNAPSHOT_DEVIATION",
					},
					this.snapshot(gate),
					"denied",
				);
				throw new ApiError(
					"GATE_SNAPSHOT_DEVIATION",
					"Gate evidence deviates from the expected snapshot",
					409,
					{
						fields: deviations.map((deviation) => deviation.field),
						deviations,
					},
				);
			}
		}
		const now = Date.now();
		const updated: ReleaseGate = {
			...gate,
			status: input.decision,
			evidenceRef: input.evidenceRef ?? gate.evidenceRef,
			deviationNote: input.deviationNote ?? gate.deviationNote,
			deviations,
			signedOffBy: options.actorId ?? "system",
			signedOffAt: now,
			updatedAt: now,
		};
		this.store.updateGate(updated);
		if (release.status === "planning") {
			this.store.updateRelease({
				...release,
				status: "in-gates",
				updatedAt: now,
			});
		}
		this.audit(
			tenant,
			options,
			"release.gate-signed-off",
			updated.id,
			{
				...this.snapshot(updated),
				decision: input.decision,
				deviationCount: deviations.length,
			},
			this.snapshot(gate),
		);
		if (input.decision === "passed" && options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `release.gate-passed:${updated.id}:${now}`,
				type: "release.gate-passed",
				tenantId: tenant,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					releaseId: release.id,
					gateId: updated.id,
					gateKey: updated.gateKey,
					version: release.version,
					signedOffBy: updated.signedOffBy ?? "system",
				},
			});
		}
		return updated;
	}

	// ── Progress & notes ───────────────────────────────────────────────

	getProgress(tenantId: string, releaseId: string): ReleaseProgress {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		return computeProgress(
			release.id,
			this.store.listGates(tenant, release.id),
		);
	}

	/**
	 * Deterministic release notes generated from the gate checklist:
	 * the same release state always renders the same text (template
	 * only, no model-generated prose).
	 */
	getReleaseNotes(
		tenantId: string,
		releaseId: string,
	): { releaseId: string; version: string; notes: string } {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		const gates = this.store
			.listGates(tenant, release.id)
			.sort((a, b) => a.createdAt - b.createdAt);
		const progress = computeProgress(release.id, gates);
		const lines: string[] = [
			`# Release ${release.version} — ${release.title}`,
			`Status: ${release.status}`,
			`Gate progress: ${progress.passed + progress.waived}/${progress.totalGates} complete (${progress.progressPct}%), required ${progress.requiredPassed}/${progress.requiredTotal}`,
			"",
			"## Gates",
		];
		for (const gate of gates) {
			const suffix = gate.signedOffBy
				? ` — signed off by ${gate.signedOffBy}`
				: "";
			lines.push(
				`- [${gate.status}] ${gate.title} (${gate.gateKey})${suffix}`,
			);
			if (gate.deviations.length > 0) {
				for (const deviation of gate.deviations) {
					lines.push(
						`  - deviation ${deviation.field}: expected ${deviation.expected}, actual ${deviation.actual}`,
					);
				}
			}
			if (gate.deviationNote)
				lines.push(`  - note: ${gate.deviationNote}`);
		}
		lines.push(
			"",
			progress.readyToRelease
				? "All required gates are signed off: ready to release."
				: "Required gates are still open: not ready to release.",
		);
		return {
			releaseId: release.id,
			version: release.version,
			notes: lines.join("\n"),
		};
	}

	// ── REL-UP26: auto-score, canary, changelog ────────────────────────

	/**
	 * Auto-scores every gate from evidence already recorded on it
	 * (verdict, evidenceRef, sign-off, deviations). Read-only: scoring
	 * never signs a gate off, it only explains readiness/blockers.
	 */
	getGateScorecard(tenantId: string, releaseId: string): ReleaseScorecard {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		const gates = this.store
			.listGates(tenant, release.id)
			.sort((a, b) => a.createdAt - b.createdAt);
		return computeScorecard(release, gates);
	}

	addReleaseChange(
		tenantId: string,
		releaseId: string,
		input: {
			moduleKey: string;
			title: string;
			kind?: ReleaseChangeKind;
			description?: string;
			customerVisible?: boolean;
		},
		options: CallOptions = {},
	): ReleaseChange {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		const change: ReleaseChange = {
			id: randomUUID(),
			tenantId: tenant,
			releaseId: release.id,
			moduleKey: assertString(input?.moduleKey, "moduleKey", {
				maxLength: 100,
			}).toLowerCase(),
			kind:
				input?.kind === undefined
					? "feature"
					: assertEnum(input?.kind, "kind", [
							"feature",
							"fix",
							"improvement",
							"breaking",
						] as const),
			title: assertString(input?.title, "title", { maxLength: 300 }),
			description:
				typeof input?.description === "string"
					? input.description.trim() || undefined
					: undefined,
			customerVisible: input?.customerVisible ?? true,
			createdAt: Date.now(),
		};
		this.store.insertChange(change);
		this.audit(
			tenant,
			options,
			"release.change-added",
			change.id,
			this.snapshot(change),
			this.snapshot(release),
		);
		return change;
	}

	listReleaseChanges(
		tenantId: string,
		releaseId: string,
		filter: { moduleKey?: string; customerVisible?: boolean } = {},
	): ReleaseChange[] {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		return this.store
			.listChanges(tenant, release.id)
			.filter(
				(change) =>
					(filter.moduleKey === undefined ||
						change.moduleKey ===
							filter.moduleKey.trim().toLowerCase()) &&
					(filter.customerVisible === undefined ||
						change.customerVisible === filter.customerVisible),
			)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	/**
	 * Changelog for one customer: only customer-visible changes in the
	 * modules that customer actually uses (`moduleKeys`); an empty
	 * list means every module present in the release.
	 */
	getChangelog(
		tenantId: string,
		releaseId: string,
		input: { moduleKeys?: string[] } = {},
	): ReleaseChangelog {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		const requested = [
			...new Set(
				(input.moduleKeys ?? [])
					.map((key) => key.trim().toLowerCase())
					.filter(Boolean),
			),
		];
		const visible = this.listReleaseChanges(tenant, release.id, {
			customerVisible: true,
		}).filter(
			(change) =>
				requested.length === 0 || requested.includes(change.moduleKey),
		);
		const moduleKeys =
			requested.length > 0
				? requested
				: [
						...new Set(visible.map((change) => change.moduleKey)),
					].sort();
		const groups = moduleKeys
			.map((moduleKey) => ({
				moduleKey,
				changes: visible.filter(
					(change) => change.moduleKey === moduleKey,
				),
			}))
			.filter((group) => group.changes.length > 0);
		const kindLabel: Record<ReleaseChangeKind, string> = {
			feature: "New feature",
			fix: "Bug fix",
			improvement: "Improvement",
			breaking: "Breaking change",
		};
		const lines = [
			`# Digest changes ${release.version} — ${release.title}`,
		];
		if (groups.length === 0) {
			lines.push("", "No changes for the modules in use.");
		}
		for (const group of groups) {
			lines.push("", `## ${group.moduleKey}`);
			for (const change of group.changes) {
				lines.push(
					`- [${kindLabel[change.kind]}] ${change.title}` +
						(change.description ? ` — ${change.description}` : ""),
				);
			}
		}
		return {
			releaseId: release.id,
			version: release.version,
			moduleKeys,
			groups,
			markdown: lines.join("\n"),
			generatedAt: Date.now(),
		};
	}

	/**
	 * Starts a canary of this release for one target tenant. The
	 * release must already be gate-ready (or released); one active
	 * canary per target tenant per release.
	 */
	startCanary(
		tenantId: string,
		releaseId: string,
		input: {
			targetTenantId: string;
			percent?: number;
			previousVersion?: string;
		},
		options: CallOptions = {},
	): CanaryRollout {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		const targetTenantId = assertString(
			input?.targetTenantId,
			"targetTenantId",
			{ maxLength: 200 },
		).toLowerCase();
		const percent =
			input?.percent === undefined
				? 100
				: assertNumber(input?.percent, "percent", {
						min: 1,
						max: 100,
						integer: true,
					});
		const progress = computeProgress(
			release.id,
			this.store.listGates(tenant, release.id),
		);
		if (release.status !== "released" && !progress.readyToRelease) {
			this.audit(
				tenant,
				options,
				"release.canary-started",
				release.id,
				{ targetTenantId, percent, reasonCode: "RELEASE_GATES_OPEN" },
				this.snapshot(release),
				"denied",
			);
			throw new ApiError(
				"RELEASE_GATES_OPEN",
				"Canary requires every required gate to be signed off first",
				409,
				{
					requiredPassed: progress.requiredPassed,
					requiredTotal: progress.requiredTotal,
				},
			);
		}
		const duplicate = this.store
			.listCanaries(tenant, release.id)
			.find(
				(canary) =>
					canary.targetTenantId === targetTenantId &&
					canary.status === "active",
			);
		if (duplicate) {
			this.audit(
				tenant,
				options,
				"release.canary-started",
				duplicate.id,
				{
					targetTenantId,
					percent,
					reasonCode: "CANARY_ALREADY_ACTIVE",
				},
				this.snapshot(duplicate),
				"denied",
			);
			throw new ApiError(
				"CANARY_ALREADY_ACTIVE",
				`Tenant ${targetTenantId} already has an active canary for this release`,
				409,
				{ canaryId: duplicate.id },
			);
		}
		const previousVersion =
			(typeof input?.previousVersion === "string"
				? input.previousVersion.trim()
				: "") ||
			this.store
				.listReleases(tenant)
				.filter(
					(entry) =>
						entry.id !== release.id && entry.status === "released",
				)
				.sort((a, b) => b.updatedAt - a.updatedAt)[0]?.version;
		const canary: CanaryRollout = {
			id: randomUUID(),
			tenantId: tenant,
			releaseId: release.id,
			targetTenantId,
			percent,
			status: "active",
			previousVersion,
			startedBy: options.actorId ?? "system",
			startedAt: Date.now(),
		};
		this.store.insertCanary(canary);
		this.audit(
			tenant,
			options,
			"release.canary-started",
			canary.id,
			{
				...this.snapshot(canary),
				version: release.version,
			},
			this.snapshot(release),
		);
		return canary;
	}

	listCanaries(tenantId: string, releaseId: string): CanaryRollout[] {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		return this.store
			.listCanaries(tenant, release.id)
			.sort((a, b) => a.startedAt - b.startedAt);
	}

	/**
	 * One-touch rollback: flips an active canary back to
	 * `previousVersion`. Idempotent — rolling back an already
	 * rolled-back canary returns it unchanged, so a double tap or a
	 * retried request is safe. A promoted canary can no longer roll
	 * back through this path.
	 */
	rollbackCanary(
		tenantId: string,
		releaseId: string,
		canaryId: string,
		input: { reason?: string } = {},
		options: CallOptions = {},
	): CanaryRollout {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		const canary = this.store.findCanary(tenant, release.id, canaryId);
		if (!canary)
			throw new ApiError("CANARY_NOT_FOUND", "Canary not found", 404);
		if (canary.status === "rolled-back") return canary;
		if (canary.status === "promoted") {
			this.audit(
				tenant,
				options,
				"release.canary-rolled-back",
				canary.id,
				{
					...this.snapshot(canary),
					reasonCode: "CANARY_ALREADY_PROMOTED",
				},
				this.snapshot(canary),
				"denied",
			);
			throw new ApiError(
				"CANARY_ALREADY_PROMOTED",
				"A promoted canary can no longer be rolled back",
				409,
			);
		}
		const rolledBack: CanaryRollout = {
			...canary,
			status: "rolled-back",
			endedAt: Date.now(),
			endedBy: options.actorId ?? "system",
			rollbackReason:
				typeof input?.reason === "string"
					? input.reason.trim() || undefined
					: undefined,
		};
		this.store.updateCanary(rolledBack);
		this.audit(
			tenant,
			options,
			"release.canary-rolled-back",
			canary.id,
			{
				...this.snapshot(rolledBack),
				version: release.version,
				reason: rolledBack.rollbackReason,
			},
			this.snapshot(canary),
		);
		return rolledBack;
	}

	/** Promotes an active canary to the target tenant's full version. */
	promoteCanary(
		tenantId: string,
		releaseId: string,
		canaryId: string,
		options: CallOptions = {},
	): CanaryRollout {
		const tenant = normalizeTenant(tenantId);
		const release = this.requireRelease(tenant, releaseId);
		const canary = this.store.findCanary(tenant, release.id, canaryId);
		if (!canary)
			throw new ApiError("CANARY_NOT_FOUND", "Canary not found", 404);
		if (canary.status === "promoted") return canary;
		if (canary.status === "rolled-back") {
			this.audit(
				tenant,
				options,
				"release.canary-promoted",
				canary.id,
				{ ...this.snapshot(canary), reasonCode: "CANARY_ROLLED_BACK" },
				this.snapshot(canary),
				"denied",
			);
			throw new ApiError(
				"CANARY_ROLLED_BACK",
				"A rolled-back canary cannot be promoted; start a new canary",
				409,
			);
		}
		const promoted: CanaryRollout = {
			...canary,
			status: "promoted",
			percent: 100,
			endedAt: Date.now(),
			endedBy: options.actorId ?? "system",
		};
		this.store.updateCanary(promoted);
		this.audit(
			tenant,
			options,
			"release.canary-promoted",
			canary.id,
			{
				...this.snapshot(promoted),
				version: release.version,
			},
			this.snapshot(canary),
		);
		return promoted;
	}

	// ── Internals ──────────────────────────────────────────────────────

	private requireRelease(tenantId: string, releaseId: string): Release {
		const release = this.store.findRelease(tenantId, releaseId);
		if (!release) {
			throw new ApiError("RELEASE_NOT_FOUND", "Release not found", 404);
		}
		return release;
	}

	private snapshot(entity: object): Record<string, unknown> {
		const {
			tenantId: _t,
			createdAt: _c,
			updatedAt: _u,
			...rest
		} = entity as Record<string, unknown>;
		return rest;
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "release-progress",
			objectId,
			module: "release-progress",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
