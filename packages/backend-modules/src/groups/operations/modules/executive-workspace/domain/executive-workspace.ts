/**
 * Executive workspace domain model (WS). The workspace is a read
 * and delegation layer, never a second source of truth: figures come
 * live from reporting-alerts (metrics + alert instances),
 * finance-receivables (aging), documents-approvals (pending
 * decisions) and strategy-okr (cycle scorecard). The only state this
 * module owns is the workspace registry — which widgets, menu routes
 * and actions a role sees (WS-01/WS-02) — so a role's cockpit can be
 * configured without touching the modules that own the data.
 */

export interface WorkspaceConfig {
	id: string;
	tenantId: string;
	/** Role the layout applies to (platform role name or custom label). */
	role: string;
	title: string;
	/** Widget keys rendered on the workspace, in display order. */
	widgetKeys: string[];
	/** Menu routes visible to the role, in display order. */
	menuRoutes: string[];
	/** Action keys the role may trigger from the workspace. */
	actions: string[];
	createdAt: number;
	updatedAt: number;
}

export interface ExecutiveOverview {
	/** Epoch ms the overview was composed at (as-of for every figure). */
	asOf: number;
	revenue: { value: number; source: string };
	orders: { value: number; source: string };
	receivables: {
		total: number;
		overdue: number;
		source: string;
	};
	inventoryAlerts: {
		lowStockCount: number;
		openAlertInstances: number;
		source: string;
	};
	okrProgress?: {
		cycleId: string;
		progress: number;
		source: string;
	};
	pendingApprovals: number;
}

export interface ApprovalInboxItem {
	workflowId: string;
	documentId: string;
	documentTitle: string;
	documentType: string;
	sourceType?: string;
	sourceId?: string;
	currentStep: number;
	stepCount: number;
	/** Approver named on the current step, when the step names one. */
	approverId?: string;
	/** Role named on the current step, when the step names a role. */
	role?: string;
	/** Deep link to the owning module's object (WS-05). */
	deeplink: string;
}

export interface ActionItem {
	/** Dedupe identity: source module + source object id. */
	key: string;
	kind: "approval" | "alert";
	title: string;
	/**
	 * Locale key (mer.system.*) for system-composed titles, with
	 * {{v0}}.. params. Absent for user-entered titles (document
	 * titles), which always render verbatim.
	 */
	titleKey?: string;
	titleParams?: Record<string, string | number>;
	sourceType: string;
	sourceId: string;
	deeplink: string;
	assigneeId?: string;
	severity?: string;
	createdAt: number;
}

/** One system-composed briefing line: locale key + params + legacy text. */
export interface BriefingLine {
	/** Locale key (mer.system.briefing.*) rendered via en/vi resources. */
	key: string;
	/** Interpolation values for {{v0}}.. placeholders, in order. */
	params: Record<string, string | number>;
	/** Legacy verbatim rendering, kept for backward compatibility. */
	text: string;
}

export interface ExecutiveBriefing {
	/** Epoch ms the briefing was composed at. */
	generatedAt: number;
	cycleId?: string;
	/** Deterministic digest lines, composed from the overview figures. */
	lines: string[];
	/** Same lines as locale keys + params so clients render en or vi. */
	lineItems: BriefingLine[];
	overview: ExecutiveOverview;
	openAlerts: {
		instanceId: string;
		metric: string;
		severity: string;
		value: number;
		limit: number;
	}[];
}
