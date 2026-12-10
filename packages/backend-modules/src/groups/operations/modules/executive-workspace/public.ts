export { ExecutiveWorkspaceModule } from "./executive-workspace.module";
export { ExecutiveWorkspaceService } from "./application/executive-workspace.service";
export type {
	CallOptions,
	ExecutiveWorkspaceServiceDeps,
} from "./application/executive-workspace.service";
export { InMemoryExecutiveWorkspaceStore } from "./application/executive-workspace-store";
export type { ExecutiveWorkspaceStore } from "./application/executive-workspace-store";
export type {
	ActionItem,
	ApprovalInboxItem,
	ExecutiveBriefing,
	ExecutiveOverview,
	WorkspaceConfig,
} from "./domain/executive-workspace";
export { EXECUTIVE_WORKSPACE_PERMISSION } from "./presentation/http/permission";
export type {
	CeoDashboard,
	CeoDashboardQuery,
} from "./domain/ceo-dashboard";
