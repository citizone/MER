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
		title: "Gate bảo mật tenant và RBAC",
		card: "REL-01",
		required: true,
	},
	{
		gateKey: "e2e-transactions",
		title: "Gate giao dịch end-to-end",
		card: "REL-02",
		required: true,
	},
	{
		gateKey: "backup-migration-rollback",
		title: "Gate backup, migration và rollback",
		card: "REL-03",
		required: true,
	},
	{
		gateKey: "data-import",
		title: "Gate import dữ liệu",
		card: "REL-04",
		required: true,
	},
	{
		gateKey: "kpi-baseline-pilot",
		title: "Baseline KPI và chạy pilot có kiểm soát",
		card: "REL-05",
		required: true,
	},
	{
		gateKey: "invoice-connector",
		title: "Gate phát hành connector hóa đơn",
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
