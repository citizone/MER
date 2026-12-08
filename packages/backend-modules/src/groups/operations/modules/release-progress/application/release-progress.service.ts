import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import {
	GATE_TEMPLATES,
	compareSnapshots,
	computeProgress,
	type GateTemplate,
	type Release,
	type ReleaseGate,
	type ReleaseProgress,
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
		const now = Date.now();
		const release: Release = {
			id: randomUUID(),
			tenantId: tenant,
			version: assertNonEmptyString(input.version, "version"),
			title: assertNonEmptyString(input.title, "title"),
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
			version: release.version,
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
			.sort((a, b) => a.createdAt - b.createdAt);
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
		this.audit(tenant, options, "release.updated", updated.id, {
			version: updated.version,
			status: updated.status,
		});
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
			gateKey: assertNonEmptyString(input.gateKey, "gateKey"),
			title: assertNonEmptyString(input.title, "title"),
			required: input.required ?? true,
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
		this.audit(tenant, options, "release.gate-added", gate.id, {
			releaseId: release.id,
			gateKey: gate.gateKey,
		});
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
		const gate = this.store.findGate(tenant, release.id, gateId);
		if (!gate) {
			throw new ApiError("RELEASE_GATE_NOT_FOUND", "Gate not found", 404);
		}
		if (
			input.decision !== "passed" &&
			input.decision !== "failed" &&
			input.decision !== "waived"
		) {
			throw new ApiError(
				"INVALID_GATE_DECISION",
				'decision must be "passed", "failed" or "waived"',
				400,
			);
		}
		if (input.decision === "waived" && !input.deviationNote?.trim()) {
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
		this.audit(tenant, options, "release.gate-signed-off", updated.id, {
			releaseId: release.id,
			gateKey: updated.gateKey,
			decision: input.decision,
			deviationCount: deviations.length,
		});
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

	// ── Internals ──────────────────────────────────────────────────────

	private requireRelease(tenantId: string, releaseId: string): Release {
		const release = this.store.findRelease(tenantId, releaseId);
		if (!release) {
			throw new ApiError("RELEASE_NOT_FOUND", "Release not found", 404);
		}
		return release;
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
			objectType: "release-progress",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
