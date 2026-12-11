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
	/**
	 * Interpolation params for titleKey. A param value that is itself
	 * a locale key (`mer.*`, e.g. an alert's metric label key in v0)
	 * must be translated before interpolation; named params
	 * (metric/metricKey/value/limit/severity/severityKey/ruleName/
	 * ruleNameKey) carry the same data for logic and drill-down.
	 */
	titleParams?: Record<string, string | number>;
	/** Alert items: raw metric key (logic only, never display). */
	metric?: string;
	/** Alert items: locale key of the metric label. */
	metricKey?: string;
	/** Alert items: locale key of the severity label. */
	severityKey?: string;
	ruleName?: string;
	ruleNameKey?: string;
	/**
	 * Alert items collapsed from identical metric+value+limit
	 * instances owned by duplicate rules: how many extra instances
	 * this row represents, and every instance id behind the row.
	 */
	duplicateCount?: number;
	instanceIds?: string[];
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
		/** Locale key of the metric label (render this, not `metric`). */
		metricKey: string;
		severity: string;
		severityKey: string;
		value: number;
		limit: number;
		title: string;
		titleKey: string;
		titleParams: Record<string, string | number>;
		ruleName?: string;
		ruleNameKey?: string;
		/** Extra identical metric+value+limit instances collapsed here. */
		duplicateCount: number;
		instanceIds: string[];
	}[];
}
