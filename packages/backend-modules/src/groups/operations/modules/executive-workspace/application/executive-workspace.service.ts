import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import type { FinanceReceivablesService } from "../../../../finance/modules/finance-receivables/application/finance-receivables.service";
import type { ApprovalWorkflow } from "../../documents-approvals/domain/documents-approvals";
import type { DocumentsApprovalsService } from "../../documents-approvals/application/documents-approvals.service";
import type { ReportingAlertsService } from "../../reporting-alerts/application/reporting-alerts.service";
import {
	dedupeAlertInstances,
	describeAlertInstance,
	metricLabelEn,
	metricLabelKey,
	severityLabelEn,
	severityLabelKey,
	type AlertInstanceView,
} from "../../reporting-alerts/domain/reporting-alerts";
import type { StrategyOkrService } from "../../strategy-okr/application/strategy-okr.service";
import type {
	ActionItem,
	ApprovalInboxItem,
	BriefingLine,
	ExecutiveBriefing,
	ExecutiveOverview,
	WorkspaceConfig,
} from "../domain/executive-workspace";
import type { CeoDashboard, CeoDashboardQuery } from "../domain/ceo-dashboard";
import { buildCeoDashboard } from "./ceo-dashboard";
import type { CeoDashboardDeps } from "./ceo-dashboard";
import type { ExecutiveWorkspaceStore } from "./executive-workspace-store";

export interface ExecutiveWorkspaceServiceDeps {
	audit?: AuditStore;
	/** Metric snapshots + alert instances via reporting-alerts (DATA). */
	reporting?: ReportingAlertsService;
	/** Receivables aging via finance-receivables. */
	finance?: FinanceReceivablesService;
	/** Approval workflows via documents-approvals — the only decider. */
	documents?: DocumentsApprovalsService;
	/** Cycle scorecard via strategy-okr. */
	okr?: StrategyOkrService;
	/** Order sources for the CEO dashboard aggregate (pos/omni/b2b). */
	ceoDashboard?: CeoDashboardDeps;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

/** Locale key for a briefing source slug (reporting-alerts:sales.total). */
function sourceLabelKey(source: string): string {
	const head = source.split(":")[0]?.replace(/-/g, "_") ?? "";
	return `mer.system.source.${head}`;
}

function normalizeTenant(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function assertStringList(value: unknown, field: string): string[] {
	if (value === undefined) return [];
	if (
		!Array.isArray(value) ||
		value.some((entry) => typeof entry !== "string" || !entry.trim())
	) {
		throw new ApiError(
			"INVALID_STRING_LIST",
			`${field} must be an array of non-empty strings`,
			400,
		);
	}
	return [...value];
}

/**
 * Executive workspace application service (WS). A pure composition
 * layer: the overview and the briefing are composed live from the
 * owning modules' services (reporting metrics, finance aging,
 * reporting alert instances, OKR scorecard, documents-approvals
 * workflows), and approval decisions are delegated to
 * documents-approvals — this module keeps no copy of any figure or
 * decision state. The only owned state is the role workspace
 * registry (WS-01/WS-02).
 */
export class ExecutiveWorkspaceService {
	constructor(
		private readonly store: ExecutiveWorkspaceStore,
		private readonly deps: ExecutiveWorkspaceServiceDeps = {},
	) {}

	// ── Workspace registry (WS-01/WS-02) ───────────────────────────────

	createWorkspace(
		tenantId: string,
		input: {
			role: string;
			title: string;
			widgetKeys?: string[];
			menuRoutes?: string[];
			actions?: string[];
		},
		options: CallOptions = {},
	): WorkspaceConfig {
		const tenant = normalizeTenant(tenantId);
		const role = assertNonEmptyString(input.role, "role");
		const existingWorkspace = this.store.findWorkspaceByRole(tenant, role);
		if (existingWorkspace) {
			this.audit(
				tenant,
				options,
				"executive.workspace-created",
				existingWorkspace.id,
				{
					role,
					title: input.title,
					reasonCode: "WORKSPACE_ROLE_TAKEN",
				},
				this.workspaceSnapshot(existingWorkspace),
				"denied",
			);
			throw new ApiError(
				"WORKSPACE_ROLE_TAKEN",
				`A workspace is already registered for role ${role}`,
				409,
			);
		}
		const now = Date.now();
		const workspace: WorkspaceConfig = {
			id: randomUUID(),
			tenantId: tenant,
			role,
			title: assertNonEmptyString(input.title, "title"),
			widgetKeys: assertStringList(input.widgetKeys, "widgetKeys"),
			menuRoutes: assertStringList(input.menuRoutes, "menuRoutes"),
			actions: assertStringList(input.actions, "actions"),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertWorkspace(workspace);
		this.audit(
			tenant,
			options,
			"executive.workspace-created",
			workspace.id,
			this.workspaceSnapshot(workspace),
		);
		return workspace;
	}

	listWorkspaces(
		tenantId: string,
		filter: { role?: string } = {},
	): WorkspaceConfig[] {
		return this.store
			.listWorkspaces(tenantId)
			.filter(
				(workspace) =>
					filter.role === undefined || workspace.role === filter.role,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getWorkspace(tenantId: string, workspaceId: string): WorkspaceConfig {
		const workspace = this.store.findWorkspace(
			normalizeTenant(tenantId),
			workspaceId,
		);
		if (!workspace) {
			throw new ApiError(
				"WORKSPACE_NOT_FOUND",
				"Workspace not found",
				404,
			);
		}
		return workspace;
	}

	updateWorkspace(
		tenantId: string,
		workspaceId: string,
		patch: {
			title?: string;
			widgetKeys?: string[];
			menuRoutes?: string[];
			actions?: string[];
		},
		options: CallOptions = {},
	): WorkspaceConfig {
		const workspace = this.getWorkspace(tenantId, workspaceId);
		const updated: WorkspaceConfig = { ...workspace };
		if (patch.title !== undefined)
			updated.title = assertNonEmptyString(patch.title, "title");
		if (patch.widgetKeys !== undefined)
			updated.widgetKeys = assertStringList(
				patch.widgetKeys,
				"widgetKeys",
			);
		if (patch.menuRoutes !== undefined)
			updated.menuRoutes = assertStringList(
				patch.menuRoutes,
				"menuRoutes",
			);
		if (patch.actions !== undefined)
			updated.actions = assertStringList(patch.actions, "actions");
		updated.updatedAt = Date.now();
		this.store.updateWorkspace(updated);
		this.audit(
			normalizeTenant(tenantId),
			options,
			"executive.workspace-updated",
			updated.id,
			this.workspaceSnapshot(updated),
			this.workspaceSnapshot(workspace),
		);
		return updated;
	}

	// ── Overview (WS-03) ───────────────────────────────────────────────

	/**
	 * CEO dashboard aggregate over ALL of the tenant's POS,
	 * omnichannel and B2B orders in range (formulas in
	 * domain/ceo-dashboard.ts). Missing order sources read as empty,
	 * so an empty tenant yields zeros, never a 500.
	 */
	getCeoDashboard(tenantId: string, query: CeoDashboardQuery): CeoDashboard {
		return buildCeoDashboard(
			this.deps.ceoDashboard ?? {},
			normalizeTenant(tenantId),
			query,
		);
	}

	/**
	 * One aggregated read for the executive cockpit. Every figure
	 * names its source module; a figure whose owning service is not
	 * wired is omitted rather than invented (WS-03 acceptance: never
	 * show a KPI that has no module/data behind it).
	 */
	getOverview(
		tenantId: string,
		input: { cycleId?: string } = {},
	): ExecutiveOverview {
		const tenant = normalizeTenant(tenantId);
		const overview: ExecutiveOverview = {
			asOf: Date.now(),
			revenue: { value: 0, source: "reporting-alerts:sales.total" },
			orders: { value: 0, source: "reporting-alerts:sales.orders" },
			receivables: {
				total: 0,
				overdue: 0,
				source: "finance-receivables:aging",
			},
			inventoryAlerts: {
				lowStockCount: 0,
				openAlertInstances: 0,
				source: "reporting-alerts:inventory.lowStockCount",
			},
			pendingApprovals: 0,
		};
		if (this.deps.reporting) {
			const snapshots = this.deps.reporting.getMetrics(tenant, {});
			for (const snapshot of snapshots) {
				if (snapshot.metric === "sales.total")
					overview.revenue.value = snapshot.value;
				if (snapshot.metric === "sales.orders")
					overview.orders.value = snapshot.value;
				if (snapshot.metric === "inventory.lowStockCount")
					overview.inventoryAlerts.lowStockCount = snapshot.value;
			}
			overview.inventoryAlerts.openAlertInstances =
				this.openAlertInstances(tenant).length;
		}
		if (this.deps.finance) {
			const aging = this.deps.finance.getAging(tenant, {});
			overview.receivables.total = aging.receivables.total;
			overview.receivables.overdue =
				aging.receivables.total - aging.receivables.current;
		}
		if (this.deps.documents) {
			overview.pendingApprovals = this.pendingWorkflows(tenant).length;
		}
		if (input.cycleId && this.deps.okr) {
			const scorecard = this.deps.okr.getCycleScorecard(
				tenant,
				input.cycleId,
			);
			overview.okrProgress = {
				cycleId: input.cycleId,
				progress: scorecard.progress,
				source: "strategy-okr:scorecard",
			};
		}
		return overview;
	}

	// ── Approval inbox (WS-05) ─────────────────────────────────────────

	/**
	 * Pending approval items aggregated from documents-approvals.
	 * Reading the inbox never mutates the source workflows (WS-05:
	 * read/ack in the workspace does not change the document state).
	 */
	listApprovals(
		tenantId: string,
		filter: { approverId?: string; role?: string } = {},
	): ApprovalInboxItem[] {
		const tenant = normalizeTenant(tenantId);
		if (!this.deps.documents) return [];
		return this.pendingWorkflows(tenant)
			.map((workflow) => this.inboxItem(tenant, workflow))
			.filter((item) => {
				// A step named for a person matches only that person; a
				// step named for a role matches when the caller asks for
				// that role (or for nobody in particular).
				if (
					filter.approverId !== undefined &&
					item.approverId !== undefined &&
					item.approverId !== filter.approverId
				)
					return false;
				if (filter.role !== undefined && item.role !== filter.role)
					return false;
				return true;
			});
	}

	/**
	 * Decides a pending approval by delegating to
	 * documents-approvals — the workflow, the document status and
	 * the signature record all change in the owning module; the
	 * workspace stores nothing about the decision.
	 */
	decideApproval(
		tenantId: string,
		workflowId: string,
		input: { decision: "approved" | "rejected"; note?: string },
		options: CallOptions = {},
	): ApprovalWorkflow {
		const tenant = normalizeTenant(tenantId);
		if (!this.deps.documents) {
			throw new ApiError(
				"DOCUMENTS_NOT_WIRED",
				"documents-approvals is not wired into the executive workspace",
				500,
			);
		}
		const beforeWorkflows = this.pendingWorkflows(tenant)
			.filter((item) => item.id === workflowId)
			.map((item) => ({ id: item.id, status: item.status }));
		let workflow;
		try {
			workflow = this.deps.documents.decide(tenant, workflowId, input, {
				actorId: options.actorId,
				correlationId: options.correlationId,
			});
		} catch (error) {
			this.audit(
				tenant,
				options,
				"executive.approval-decided",
				workflowId,
				{
					decision: input.decision,
					delegatedTo: "documents-approvals",
					reasonCode:
						error instanceof ApiError
							? error.code
							: "DECIDE_FAILED",
				},
				{ workflows: beforeWorkflows },
				"denied",
			);
			throw error;
		}
		this.audit(
			tenant,
			options,
			"executive.approval-decided",
			workflowId,
			{
				decision: input.decision,
				delegatedTo: "documents-approvals",
				status: workflow.status,
			},
			{ workflows: beforeWorkflows },
		);
		return workflow;
	}

	// ── Action items (WS-04/WS-05) ─────────────────────────────────────

	/**
	 * The cross-module work inbox: pending approvals and open alert
	 * instances for one person/role, deduplicated by source object —
	 * the same task never appears twice (WS-04).
	 */
	listActionItems(
		tenantId: string,
		filter: { actorId?: string; role?: string } = {},
	): ActionItem[] {
		const tenant = normalizeTenant(tenantId);
		const items = new Map<string, ActionItem>();
		for (const approval of this.listApprovals(tenant, {
			approverId: filter.actorId,
			role: filter.role,
		})) {
			items.set(`documents-approvals:${approval.workflowId}`, {
				key: `documents-approvals:${approval.workflowId}`,
				kind: "approval",
				title: approval.documentTitle,
				sourceType: "approval-workflow",
				sourceId: approval.workflowId,
				deeplink: approval.deeplink,
				assigneeId: approval.approverId,
				createdAt: 0,
			});
		}
		if (this.deps.reporting) {
			// Identical metric+value+limit breaches from duplicate rules
			// collapse into one queue row (duplicateCount/instanceIds
			// keep the rest reachable); the title descriptor is derived
			// from the stored metric/value/limit, so legacy instances
			// render localised without a reseed.
			for (const { instance, duplicates } of this.dedupedOpenAlerts(
				tenant,
			)) {
				if (
					filter.actorId !== undefined &&
					instance.assigneeId !== undefined &&
					instance.assigneeId !== filter.actorId
				)
					continue;
				const key = `reporting-alerts:${instance.id}`;
				if (items.has(key)) continue;
				const descriptor = describeAlertInstance(
					instance,
					instance.ruleName
						? {
								name: instance.ruleName,
								nameKey: instance.ruleNameKey,
							}
						: undefined,
				);
				items.set(key, {
					key,
					kind: "alert",
					title: descriptor.title,
					titleKey: descriptor.titleKey,
					titleParams: descriptor.titleParams,
					metric: instance.metric,
					metricKey: descriptor.metricKey,
					severityKey: descriptor.severityKey,
					ruleName: instance.ruleName,
					ruleNameKey: instance.ruleNameKey,
					duplicateCount: duplicates.length,
					instanceIds: [
						instance.id,
						...duplicates.map((entry) => entry.id),
					],
					sourceType: "alert-instance",
					sourceId: instance.id,
					deeplink: `/orgs/${tenant}/reporting/alerts/instances/${instance.id}`,
					assigneeId: instance.assigneeId,
					severity: instance.severity,
					createdAt: instance.firstSeenAt,
				});
			}
		}
		return [...items.values()].sort((a, b) => a.createdAt - b.createdAt);
	}

	// ── Briefing ───────────────────────────────────────────────────────

	/**
	 * Deterministic daily digest composed from the overview figures
	 * plus the open alerts — the same inputs always render the same
	 * lines (template composition, no model-generated prose).
	 */
	getBriefing(
		tenantId: string,
		input: { cycleId?: string } = {},
	): ExecutiveBriefing {
		const tenant = normalizeTenant(tenantId);
		const overview = this.getOverview(tenant, input);
		const openAlerts = this.deps.reporting
			? this.dedupedOpenAlerts(tenant).map(({ instance, duplicates }) => {
					const descriptor = describeAlertInstance(
						instance,
						instance.ruleName
							? {
									name: instance.ruleName,
									nameKey: instance.ruleNameKey,
								}
							: undefined,
					);
					return {
						instanceId: instance.id,
						metric: instance.metric,
						metricKey: descriptor.metricKey,
						severity: instance.severity,
						severityKey: descriptor.severityKey,
						value: instance.value,
						limit: instance.limit,
						title: descriptor.title,
						titleKey: descriptor.titleKey,
						titleParams: descriptor.titleParams,
						ruleName: instance.ruleName,
						ruleNameKey: instance.ruleNameKey,
						duplicateCount: duplicates.length,
						instanceIds: [
							instance.id,
							...duplicates.map((entry) => entry.id),
						],
					};
				})
			: [];
		// Each line carries a locale key + params (mer.system.briefing.*)
		// so clients render it in the selected language; `text` keeps the
		// legacy verbatim rendering for backward compatibility.
		const lineItems: BriefingLine[] = [
			{
				key: "mer.system.briefing.revenue30d",
				params: {
					v0: overview.revenue.value,
					v1: sourceLabelKey(overview.revenue.source),
				},
				text: `Doanh thu (30 days): ${overview.revenue.value} — source ${overview.revenue.source}`,
			},
			{
				key: "mer.system.briefing.orders30d",
				params: {
					v0: overview.orders.value,
					v1: sourceLabelKey(overview.orders.source),
				},
				text: `Orders (30 days): ${overview.orders.value} — source ${overview.orders.source}`,
			},
			{
				key: "mer.system.briefing.receivables",
				params: {
					v0: overview.receivables.total,
					v1: overview.receivables.overdue,
					v2: sourceLabelKey(overview.receivables.source),
				},
				text: `Receivables: ${overview.receivables.total}, of which overdue ${overview.receivables.overdue} — source ${overview.receivables.source}`,
			},
			{
				key: "mer.system.briefing.inventory",
				params: {
					v0: overview.inventoryAlerts.lowStockCount,
					v1: overview.inventoryAlerts.openAlertInstances,
				},
				text: `Inventory: ${overview.inventoryAlerts.lowStockCount} items low on stock, ${overview.inventoryAlerts.openAlertInstances} open alerts`,
			},
			{
				key: "mer.system.briefing.pendingApprovals",
				params: { v0: overview.pendingApprovals },
				text: `Approval is pending: ${overview.pendingApprovals}`,
			},
		];
		if (overview.okrProgress) {
			const pct = Math.round(overview.okrProgress.progress * 10000) / 100;
			lineItems.push({
				key: "mer.system.briefing.okrProgress",
				params: { v0: overview.okrProgress.cycleId, v1: pct },
				text: `OKR progress ${overview.okrProgress.cycleId}: ${pct}%`,
			});
		}
		for (const alert of openAlerts.slice(0, 3)) {
			lineItems.push({
				key: "mer.system.briefing.alertAttention",
				// v0/v3 are label locale keys, never raw metric/severity.
				params: {
					v0: metricLabelKey(alert.metric),
					v1: alert.value,
					v2: alert.limit,
					v3: severityLabelKey(alert.severity),
					metric: alert.metric,
					metricKey: alert.metricKey,
					value: alert.value,
					limit: alert.limit,
					severity: alert.severity,
					severityKey: alert.severityKey,
				},
				text: `Attention required: ${metricLabelEn(alert.metric)}: ${alert.value} — threshold ${alert.limit}, severity ${severityLabelEn(alert.severity)}`,
			});
		}
		return {
			generatedAt: overview.asOf,
			cycleId: input.cycleId,
			lines: lineItems.map((line) => line.text),
			lineItems,
			overview,
			openAlerts,
		};
	}

	// ── WS-UP26-P1 ─────────────────────────────────────────────────────

	/** Money-impact priority inbox: largest overdue receivables first. */
	prioritizedInbox(
		tenantId: string,
		filter: { actorId?: string; role?: string } = {},
	) {
		const tenant = normalizeTenant(tenantId);
		const items: {
			key: string;
			kind: string;
			title: string;
			titleKey?: string;
			titleParams?: Record<string, string | number>;
			metric?: string;
			metricKey?: string;
			severityKey?: string;
			ruleName?: string;
			ruleNameKey?: string;
			duplicateCount?: number;
			instanceIds?: string[];
			moneyImpact: number;
			deeplink: string;
			severity?: string;
		}[] = [];
		if (this.deps.finance) {
			const aging = this.deps.finance.getAging(tenant, {});
			for (const doc of aging.documents) {
				if (doc.direction !== "receivable" || doc.bucket === "current")
					continue;
				items.push({
					key: `finance-receivables:${doc.documentId}`,
					kind: "overdue-receivable",
					title: `Overdue receivables ${doc.bucket} days: ${doc.outstanding} VND`,
					titleKey: "mer.system.inbox.overdueReceivable",
					titleParams: { v0: doc.bucket, v1: doc.outstanding },
					moneyImpact: doc.outstanding,
					deeplink: `/orgs/${tenant}/finance/receivables/${doc.documentId}`,
					severity: doc.bucket === "90+" ? "critical" : "warning",
				});
			}
		}
		for (const item of this.listActionItems(tenant, filter))
			items.push({
				key: item.key,
				kind: item.kind,
				title: item.title,
				titleKey: item.titleKey,
				titleParams: item.titleParams,
				metric: item.metric,
				metricKey: item.metricKey,
				severityKey: item.severityKey,
				ruleName: item.ruleName,
				ruleNameKey: item.ruleNameKey,
				duplicateCount: item.duplicateCount,
				instanceIds: item.instanceIds,
				moneyImpact: 0,
				deeplink: item.deeplink,
				severity: item.severity,
			});
		return {
			generatedAt: Date.now(),
			totalMoneyImpact: items.reduce((a, i) => a + i.moneyImpact, 0),
			items: items.sort((a, b) => b.moneyImpact - a.moneyImpact),
		};
	}

	/** One-screen executive digest: briefing + largest money items. */
	getExecutiveDigest(tenantId: string, input: { cycleId?: string } = {}) {
		const briefing = this.getBriefing(tenantId, input);
		const inbox = this.prioritizedInbox(tenantId);
		return {
			generatedAt: briefing.generatedAt,
			lines: briefing.lines,
			lineItems: briefing.lineItems,
			overview: briefing.overview,
			openAlerts: briefing.openAlerts,
			topMoneyItems: inbox.items.slice(0, 5),
			totalMoneyImpact: inbox.totalMoneyImpact,
		};
	}

	/** Ask metrics in Vietnamese, drilling down to source documents. */
	askMetrics(
		tenantId: string,
		input: { question: string; cycleId?: string },
	): {
		question: string;
		intent: string;
		answer: string;
		answerKey: string;
		answerParams: Record<string, string | number>;
		source: string;
		drilldown: unknown[];
	} {
		const tenant = normalizeTenant(tenantId);
		const question = assertNonEmptyString(input.question, "question");
		const norm = normalizeSearchText(question);
		const overview = this.getOverview(tenant, { cycleId: input.cycleId });
		const has = (...words: string[]) => words.some((w) => norm.includes(w));
		if (has("cong no", "qua han", "phai thu")) {
			const documents = this.deps.finance
				? this.deps.finance
						.getAging(tenant, {})
						.documents.filter((d) => d.direction === "receivable")
						.sort((a, b) => b.outstanding - a.outstanding)
						.slice(0, 10)
						.map((d) => ({
							...d,
							deeplink: `/orgs/${tenant}/finance/receivables/${d.documentId}`,
						}))
				: [];
			return {
				question,
				intent: "receivables",
				answer: `Receivables ${overview.receivables.total} VND, overdue ${overview.receivables.overdue} VND.`,
				answerKey: "mer.system.ask.receivables",
				answerParams: {
					v0: overview.receivables.total,
					v1: overview.receivables.overdue,
				},
				source: overview.receivables.source,
				drilldown: documents,
			};
		}
		if (has("doanh thu"))
			return {
				question,
				intent: "revenue",
				answer: `Doanh thu 30 days: ${overview.revenue.value} VND.`,
				answerKey: "mer.system.ask.revenue",
				answerParams: { v0: overview.revenue.value },
				source: overview.revenue.source,
				drilldown: [
					{
						deeplink: `/orgs/${tenant}/reporting/metrics/sales.total`,
					},
				],
			};
		if (has("don hang", "so don"))
			return {
				question,
				intent: "orders",
				answer: `Orders in 30 days: ${overview.orders.value}.`,
				answerKey: "mer.system.ask.orders",
				answerParams: { v0: overview.orders.value },
				source: overview.orders.source,
				drilldown: [
					{
						deeplink: `/orgs/${tenant}/reporting/metrics/sales.orders`,
					},
				],
			};
		if (has("ton kho", "canh bao", "sap het")) {
			const alerts = this.deps.reporting
				? this.openAlertInstances(tenant).map((a) => ({
						instanceId: a.id,
						metric: a.metric,
						metricKey: metricLabelKey(a.metric),
						value: a.value,
						limit: a.limit,
						severity: a.severity,
						severityKey: severityLabelKey(a.severity),
						title: a.title,
						titleKey: a.titleKey,
						titleParams: a.titleParams,
						deeplink: `/orgs/${tenant}/reporting/alerts/instances/${a.id}`,
					}))
				: [];
			return {
				question,
				intent: "inventory-alerts",
				answer: `${overview.inventoryAlerts.lowStockCount} items low on stock, ${overview.inventoryAlerts.openAlertInstances} open alerts.`,
				answerKey: "mer.system.ask.inventoryAlerts",
				answerParams: {
					v0: overview.inventoryAlerts.lowStockCount,
					v1: overview.inventoryAlerts.openAlertInstances,
				},
				source: overview.inventoryAlerts.source,
				drilldown: alerts,
			};
		}
		if (has("phe duyet", "duyet"))
			return {
				question,
				intent: "approvals",
				answer: `${overview.pendingApprovals} approval is pending.`,
				answerKey: "mer.system.ask.approvals",
				answerParams: { v0: overview.pendingApprovals },
				source: "documents-approvals:workflows",
				drilldown: this.listApprovals(tenant),
			};
		if (has("okr", "muc tieu"))
			return {
				question,
				intent: "okr",
				answer: overview.okrProgress
					? `OKR progress ${overview.okrProgress.cycleId}: ${Math.round(overview.okrProgress.progress * 10000) / 100}%.`
					: "No OKR cycle selected (pass cycleId).",
				answerKey: overview.okrProgress
					? "mer.system.ask.okr"
					: "mer.system.ask.okrNoCycle",
				answerParams: overview.okrProgress
					? {
							v0: overview.okrProgress.cycleId,
							v1:
								Math.round(
									overview.okrProgress.progress * 10000,
								) / 100,
						}
					: {},
				source: "strategy-okr:scorecard",
				drilldown: [],
			};
		return {
			question,
			intent: "unknown",
			answer: "I did not understand the question. Ask about revenue, orders, overdue receivables, inventory/alerts, approvals or OKR.",
			answerKey: "mer.system.ask.unknown",
			answerParams: {},
			source: "executive-workspace",
			drilldown: [],
		};
	}

	// ── Internals ──────────────────────────────────────────────────────

	private pendingWorkflows(tenantId: string): ApprovalWorkflow[] {
		if (!this.deps.documents) return [];
		return this.deps.documents
			.listWorkflows(tenantId)
			.filter((workflow) => workflow.status === "in-progress");
	}

	private inboxItem(
		tenantId: string,
		workflow: ApprovalWorkflow,
	): ApprovalInboxItem {
		const step = workflow.steps.find(
			(entry) => entry.stepOrder === workflow.currentStep,
		);
		let documentTitle = workflow.documentId;
		let documentType = "document";
		let sourceType: string | undefined;
		let sourceId: string | undefined;
		if (this.deps.documents) {
			try {
				const document = this.deps.documents.getDocument(
					tenantId,
					workflow.documentId,
				);
				documentTitle = document.title;
				documentType = document.documentType;
				sourceType = document.sourceType;
				sourceId = document.sourceId;
			} catch {
				// The workflow stays listed even if its document read fails.
			}
		}
		return {
			workflowId: workflow.id,
			documentId: workflow.documentId,
			documentTitle,
			documentType,
			sourceType,
			sourceId,
			currentStep: workflow.currentStep,
			stepCount: workflow.steps.length,
			approverId: step?.approverId,
			role: step?.role,
			deeplink: `/orgs/${tenantId}/documents/${workflow.documentId}`,
		};
	}

	/**
	 * Open alert instances with identical metric+value+limit rows
	 * (duplicate rules watching the same threshold) collapsed to one
	 * representative each, so the queue, briefing and open-alert
	 * count never multiply the same breach.
	 */
	private dedupedOpenAlerts(tenantId: string): {
		instance: AlertInstanceView;
		duplicates: AlertInstanceView[];
	}[] {
		if (!this.deps.reporting) return [];
		const page = this.deps.reporting.listInstances(
			tenantId,
			{},
			{ page: 1, pageSize: 100 },
		);
		return dedupeAlertInstances(
			page.items.filter((instance) => instance.status !== "resolved"),
		);
	}

	private openAlertInstances(tenantId: string): AlertInstanceView[] {
		return this.dedupedOpenAlerts(tenantId).map((entry) => entry.instance);
	}

	private workspaceSnapshot(workspace: WorkspaceConfig) {
		return {
			role: workspace.role,
			title: workspace.title,
			widgetKeys: workspace.widgetKeys,
			menuRoutes: workspace.menuRoutes,
			actions: workspace.actions,
		};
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
			objectType: "executive-workspace",
			objectId,
			module: "executive-workspace",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
