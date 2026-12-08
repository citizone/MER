import { randomUUID } from "node:crypto";
import { ApiError, assertNonEmptyString } from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import type { FinanceReceivablesService } from "../../../../finance/modules/finance-receivables/application/finance-receivables.service";
import type { ApprovalWorkflow } from "../../documents-approvals/domain/documents-approvals";
import type { DocumentsApprovalsService } from "../../documents-approvals/application/documents-approvals.service";
import type { ReportingAlertsService } from "../../reporting-alerts/application/reporting-alerts.service";
import type { StrategyOkrService } from "../../strategy-okr/application/strategy-okr.service";
import type {
	ActionItem,
	ApprovalInboxItem,
	ExecutiveBriefing,
	ExecutiveOverview,
	WorkspaceConfig,
} from "../domain/executive-workspace";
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
		if (this.store.findWorkspaceByRole(tenant, role)) {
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
			{
				role: workspace.role,
			},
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
			.sort((a, b) => a.createdAt - b.createdAt);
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
			{ role: updated.role },
		);
		return updated;
	}

	// ── Overview (WS-03) ───────────────────────────────────────────────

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
		const workflow = this.deps.documents.decide(tenant, workflowId, input, {
			actorId: options.actorId,
			correlationId: options.correlationId,
		});
		this.audit(tenant, options, "executive.approval-decided", workflowId, {
			decision: input.decision,
			delegatedTo: "documents-approvals",
		});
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
			for (const instance of this.openAlertInstances(tenant)) {
				if (
					filter.actorId !== undefined &&
					instance.assigneeId !== undefined &&
					instance.assigneeId !== filter.actorId
				)
					continue;
				const key = `reporting-alerts:${instance.id}`;
				if (items.has(key)) continue;
				items.set(key, {
					key,
					kind: "alert",
					title: `${instance.metric} = ${instance.value} (limit ${instance.limit})`,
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
			? this.openAlertInstances(tenant).map((instance) => ({
					instanceId: instance.id,
					metric: instance.metric,
					severity: instance.severity,
					value: instance.value,
					limit: instance.limit,
				}))
			: [];
		const lines: string[] = [
			`Doanh thu (30 ngày): ${overview.revenue.value} — nguồn ${overview.revenue.source}`,
			`Đơn hàng (30 ngày): ${overview.orders.value} — nguồn ${overview.orders.source}`,
			`Công nợ phải thu: ${overview.receivables.total}, trong đó quá hạn ${overview.receivables.overdue} — nguồn ${overview.receivables.source}`,
			`Tồn kho: ${overview.inventoryAlerts.lowStockCount} mặt hàng sắp hết, ${overview.inventoryAlerts.openAlertInstances} cảnh báo đang mở`,
			`Phê duyệt đang chờ: ${overview.pendingApprovals}`,
		];
		if (overview.okrProgress) {
			lines.push(
				`Tiến độ OKR ${overview.okrProgress.cycleId}: ${Math.round(overview.okrProgress.progress * 10000) / 100}%`,
			);
		}
		for (const alert of openAlerts.slice(0, 3)) {
			lines.push(
				`Cần chú ý: ${alert.metric} = ${alert.value} (ngưỡng ${alert.limit}, mức ${alert.severity})`,
			);
		}
		return {
			generatedAt: overview.asOf,
			cycleId: input.cycleId,
			lines,
			overview,
			openAlerts,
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

	private openAlertInstances(tenantId: string) {
		if (!this.deps.reporting) return [];
		const page = this.deps.reporting.listInstances(
			tenantId,
			{},
			{ page: 1, pageSize: 100 },
		);
		return page.items.filter((instance) => instance.status !== "resolved");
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
			objectType: "executive-workspace",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
