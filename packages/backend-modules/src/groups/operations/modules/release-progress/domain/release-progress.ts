/**
 * Release progress domain model (REL). A release is a versioned
 * delivery unit decided by a set of quality gates; each gate is a
 * checklist item with an explicit sign-off (REL-01..REL-06 are the
 * standard gate templates). A gate is signed off with evidence and,
 * for data gates, an expected-vs-actual snapshot: any field that
 * differs is a deviation, is stored on the gate (REL-02-T2) and
 * blocks a "passed" sign-off until it is explained or fixed.
 *
 * Progress is a deterministic rollup of gate states — no hidden
 * workflow engine: passed and waived gates count as complete,
 * required gates decide readiness.
 */

export type ReleaseStatus = "planning" | "in-gates" | "released" | "postponed";

export interface Release {
	id: string;
	tenantId: string;
	/** Release version label, e.g. "2026.12" or "v2.4.0". */
	version: string;
	title: string;
	status: ReleaseStatus;
	/** Planned release date (epoch ms), when scheduled. */
	targetDate?: number;
	createdAt: number;
	updatedAt: number;
}

export type GateStatus = "pending" | "passed" | "failed" | "waived";

export interface GateDeviation {
	field: string;
	expected: number;
	actual: number;
}

export interface ReleaseGate {
	id: string;
	tenantId: string;
	releaseId: string;
	/** Template key (see GATE_TEMPLATES) or a custom key. */
	gateKey: string;
	title: string;
	required: boolean;
	status: GateStatus;
	/** Link or reference to the evidence behind the sign-off. */
	evidenceRef?: string;
	/** Free-text deviation note recorded at sign-off. */
	deviationNote?: string;
	/** Field-level expected-vs-actual mismatches (REL-02-T2). */
	deviations: GateDeviation[];
	signedOffBy?: string;
	signedOffAt?: number;
	createdAt: number;
	updatedAt: number;
}

export interface GateTemplate {
	gateKey: string;
	title: string;
	/** Notion card the template implements (REL-01..REL-06). */
	card: string;
	required: boolean;
}

/** The six standard release gates of the MER delivery process. */
export const GATE_TEMPLATES: readonly GateTemplate[] = [
	{
		gateKey: "security-tenant-rbac",
		title: "Tenant security and RBAC gate",
		card: "REL-01",
		required: true,
	},
	{
		gateKey: "e2e-transactions",
		title: "End-to-end transaction gate",
		card: "REL-02",
		required: true,
	},
	{
		gateKey: "backup-migration-rollback",
		title: "Backup, migration and rollback gate",
		card: "REL-03",
		required: true,
	},
	{
		gateKey: "data-import",
		title: "Data import gate",
		card: "REL-04",
		required: true,
	},
	{
		gateKey: "kpi-baseline-pilot",
		title: "KPI baseline and controlled pilot",
		card: "REL-05",
		required: true,
	},
	{
		gateKey: "invoice-connector",
		title: "Invoice connector release gate",
		card: "REL-06",
		required: true,
	},
];

export interface ReleaseProgress {
	releaseId: string;
	totalGates: number;
	passed: number;
	failed: number;
	waived: number;
	pending: number;
	requiredTotal: number;
	requiredPassed: number;
	/** (passed + waived) / totalGates, 0 when the release has no gates. */
	progressPct: number;
	/** True when every required gate is passed or waived. */
	readyToRelease: boolean;
}

export function computeProgress(
	releaseId: string,
	gates: readonly ReleaseGate[],
): ReleaseProgress {
	const passed = gates.filter((gate) => gate.status === "passed").length;
	const waived = gates.filter((gate) => gate.status === "waived").length;
	const failed = gates.filter((gate) => gate.status === "failed").length;
	const pending = gates.filter((gate) => gate.status === "pending").length;
	const required = gates.filter((gate) => gate.required);
	const requiredPassed = required.filter(
		(gate) => gate.status === "passed" || gate.status === "waived",
	).length;
	return {
		releaseId,
		totalGates: gates.length,
		passed,
		failed,
		waived,
		pending,
		requiredTotal: required.length,
		requiredPassed,
		progressPct:
			gates.length === 0
				? 0
				: Math.round(((passed + waived) / gates.length) * 10000) / 100,
		readyToRelease:
			required.length > 0 && requiredPassed === required.length,
	};
}

/** Field-level comparison of an expected snapshot against actuals. */
export function compareSnapshots(
	expected: Record<string, number>,
	actual: Record<string, number>,
): GateDeviation[] {
	const deviations: GateDeviation[] = [];
	for (const field of Object.keys(expected).sort()) {
		const actualValue = actual[field];
		const expectedValue = expected[field];
		if (expectedValue === undefined) continue;
		if (actualValue === undefined || actualValue !== expectedValue) {
			deviations.push({
				field,
				expected: expectedValue,
				actual: actualValue ?? Number.NaN,
			});
		}
	}
	return deviations;
}

// ── REL-UP26: gate auto-scoring, canary rollout, per-module changelog ──

export type ReleaseChangeKind = "feature" | "fix" | "improvement" | "breaking";

/** One customer-facing (or internal) change shipped in a release. */
export interface ReleaseChange {
	id: string;
	tenantId: string;
	releaseId: string;
	/** Module the change belongs to, e.g. "pos-sales", "customer-crm". */
	moduleKey: string;
	kind: ReleaseChangeKind;
	title: string;
	description?: string;
	/** Only customer-visible changes appear in the generated changelog. */
	customerVisible: boolean;
	createdAt: number;
}

export type CanaryStatus = "active" | "promoted" | "rolled-back";

/**
 * Canary rollout of one release to one target tenant. Rollback is a
 * single state flip back to `previousVersion` (one-touch, idempotent);
 * actually redeploying that version is the deploy pipeline's job and
 * is driven off this record / audit trail.
 */
export interface CanaryRollout {
	id: string;
	tenantId: string;
	releaseId: string;
	/** Tenant receiving the canary build. */
	targetTenantId: string;
	/** Share of the target tenant's traffic/users on the canary, 1-100. */
	percent: number;
	status: CanaryStatus;
	/** Version the target tenant returns to on rollback, when known. */
	previousVersion?: string;
	startedBy: string;
	startedAt: number;
	endedAt?: number;
	endedBy?: string;
	rollbackReason?: string;
}

export interface GateScoreCheck {
	key: "verdict" | "evidence" | "sign-off" | "deviations";
	label: string;
	/** Locale key (mer.system.release.*) for `label`. */
	labelKey?: string;
	passed: boolean;
	points: number;
	maxPoints: number;
	detail: string;
	/** Locale key (mer.system.release.*) for `detail`; raw gate status
	 *  travels as detailStatusKey for client translation. */
	detailKey?: string;
	detailParams?: Record<string, string | number>;
	detailStatusKey?: string;
}

/** One localisable blocker line (mer.system.release.*). */
export interface ReleaseBlocker {
	text: string;
	key: string;
	params?: Record<string, string | number>;
}

export interface GateScore {
	gateId: string;
	gateKey: string;
	title: string;
	required: boolean;
	status: GateStatus;
	/** 0-100, deterministic from the evidence already on the gate. */
	score: number;
	checks: GateScoreCheck[];
	blockers: string[];
	/** Same blockers as locale key + params, in the same order. */
	blockerItems: ReleaseBlocker[];
}

export type ReleaseScoreVerdict = "ready" | "blocked" | "in-progress";

export interface ReleaseScorecard {
	releaseId: string;
	version: string;
	/** Weighted mean of gate scores (required gates count double). */
	score: number;
	verdict: ReleaseScoreVerdict;
	readyToRelease: boolean;
	gates: GateScore[];
	/** Every reason the release is not ready yet, in gate order. */
	blockers: string[];
	/** Same blockers as locale key + params, in the same order. */
	blockerItems: ReleaseBlocker[];
	computedAt: number;
}

/**
 * Scores one gate purely from evidence already recorded on it —
 * verdict (50), evidence reference (20), named sign-off (15) and a
 * clean deviation list (15). It never signs a gate off by itself:
 * a high score on a pending gate still needs a human verdict.
 */
export function scoreGate(gate: ReleaseGate): GateScore {
	const verdictPassed = gate.status === "passed" || gate.status === "waived";
	const hasEvidence = Boolean(gate.evidenceRef?.trim());
	const hasSignOff = Boolean(gate.signedOffBy && gate.signedOffAt);
	const cleanDeviations = gate.deviations.length === 0;
	const checks: GateScoreCheck[] = [
		{
			key: "verdict",
			label: "Gate conclusion",
			labelKey: "mer.system.release.checkVerdict",
			passed: verdictPassed,
			points: verdictPassed ? 50 : 0,
			maxPoints: 50,
			detail: `status=${gate.status}`,
			detailKey: "mer.system.release.detailGateStatus",
			detailStatusKey: `mer.system.release.gateStatus.${gate.status}`,
		},
		{
			key: "evidence",
			label: "Attached evidence",
			labelKey: "mer.system.release.checkEvidence",
			passed: hasEvidence,
			points: hasEvidence ? 20 : 0,
			maxPoints: 20,
			detail: hasEvidence ? gate.evidenceRef! : "no evidenceRef",
			...(hasEvidence
				? {}
				: { detailKey: "mer.system.release.detailNoEvidence" }),
		},
		{
			key: "sign-off",
			label: "Approver",
			labelKey: "mer.system.release.checkSignOff",
			passed: hasSignOff,
			points: hasSignOff ? 15 : 0,
			maxPoints: 15,
			detail: hasSignOff
				? `${gate.signedOffBy} @ ${gate.signedOffAt}`
				: "has no signer",
		},
		{
			key: "deviations",
			label: "No data deviation",
			labelKey: "mer.system.release.checkDeviations",
			passed: cleanDeviations,
			points: cleanDeviations ? 15 : 0,
			maxPoints: 15,
			detail: cleanDeviations
				? "does not have deviation"
				: `${gate.deviations.length} deviation: ${gate.deviations.map((d) => d.field).join(", ")}`,
		},
	];
	const blockerItems: ReleaseBlocker[] = [];
	if (gate.required && gate.status === "failed")
		blockerItems.push({
			text: `Required gate "${gate.title}" has failed`,
			key: "mer.system.release.blockerGateFailed",
			params: { v0: gate.title },
		});
	if (gate.required && gate.status === "pending")
		blockerItems.push({
			text: `Required gate "${gate.title}" has not been signed off`,
			key: "mer.system.release.blockerGateNotSignedOff",
			params: { v0: gate.title },
		});
	if (!cleanDeviations)
		blockerItems.push({
			text: `Gate "${gate.title}" still has ${gate.deviations.length} unresolved deviations`,
			key: "mer.system.release.blockerGateDeviations",
			params: { v0: gate.title, v1: gate.deviations.length },
		});
	if (gate.status === "waived" && !gate.deviationNote?.trim())
		blockerItems.push({
			text: `Gate "${gate.title}" was waived but is missing a reason`,
			key: "mer.system.release.blockerGateWaivedNoReason",
			params: { v0: gate.title },
		});
	const blockers = blockerItems.map((item) => item.text);
	return {
		gateId: gate.id,
		gateKey: gate.gateKey,
		title: gate.title,
		required: gate.required,
		status: gate.status,
		score: checks.reduce((sum, check) => sum + check.points, 0),
		checks,
		blockers,
		blockerItems,
	};
}

/** Deterministic scorecard for a release from its gates' evidence. */
export function computeScorecard(
	release: Release,
	gates: readonly ReleaseGate[],
	now: number = Date.now(),
): ReleaseScorecard {
	const scored = gates.map(scoreGate);
	const progress = computeProgress(release.id, gates);
	const weightOf = (gate: GateScore) => (gate.required ? 2 : 1);
	const totalWeight = scored.reduce((sum, gate) => sum + weightOf(gate), 0);
	const score =
		totalWeight === 0
			? 0
			: Math.round(
					(scored.reduce(
						(sum, gate) => sum + gate.score * weightOf(gate),
						0,
					) /
						totalWeight) *
						100,
				) / 100;
	const blockerItems = scored.flatMap((gate) => gate.blockerItems);
	if (gates.length === 0)
		blockerItems.push({
			text: "Release has no gates",
			key: "mer.system.release.blockerNoGates",
		});
	const blockers = blockerItems.map((item) => item.text);
	const hardBlocked = gates.some(
		(gate) =>
			(gate.required && gate.status === "failed") ||
			gate.deviations.length > 0,
	);
	return {
		releaseId: release.id,
		version: release.version,
		score,
		verdict: hardBlocked
			? "blocked"
			: progress.readyToRelease && blockers.length === 0
				? "ready"
				: "in-progress",
		readyToRelease: progress.readyToRelease,
		gates: scored,
		blockers,
		blockerItems,
		computedAt: now,
	};
}

export interface ReleaseChangelog {
	releaseId: string;
	version: string;
	/** Modules the changelog was filtered to (empty input = all present). */
	moduleKeys: string[];
	groups: { moduleKey: string; changes: ReleaseChange[] }[];
	/** Deterministic markdown rendering of the same groups. */
	markdown: string;
	generatedAt: number;
}
