/**
 * Operations group barrel (Notion group F — internal operations).
 *
 * Modules in this group run the internal work: projects, tasks and time
 * tracking, plus the document records and multi-step approval flows that
 * authorise business documents. See
 * docs/modules/backend-modules.md for the group taxonomy.
 */
export { ProjectsTasksModule } from "./modules/projects-tasks/projects-tasks.module";
export { PROJECTS_TASKS_PERMISSION } from "./modules/projects-tasks/presentation/http/permission";
export { ProjectsTasksService } from "./modules/projects-tasks/application/projects-tasks.service";
export { InMemoryProjectsTasksStore } from "./modules/projects-tasks/application/projects-tasks-store";
export { DocumentsApprovalsModule } from "./modules/documents-approvals/documents-approvals.module";
export { DOCUMENTS_APPROVALS_PERMISSION } from "./modules/documents-approvals/presentation/http/permission";
export { DocumentsApprovalsService } from "./modules/documents-approvals/application/documents-approvals.service";
export { InMemoryDocumentsApprovalsStore } from "./modules/documents-approvals/application/documents-approvals-store";
export { SupportWarrantyModule } from "./modules/support-warranty/support-warranty.module";
export { SUPPORT_WARRANTY_PERMISSION } from "./modules/support-warranty/presentation/http/permission";
export { SupportWarrantyService } from "./modules/support-warranty/application/support-warranty.service";
export { InMemorySupportWarrantyStore } from "./modules/support-warranty/application/support-warranty-store";
export { ReportingAlertsModule } from "./modules/reporting-alerts/reporting-alerts.module";
export { REPORTING_ALERTS_PERMISSION } from "./modules/reporting-alerts/presentation/http/permission";
export { ReportingAlertsService } from "./modules/reporting-alerts/application/reporting-alerts.service";
export { InMemoryReportingAlertsStore } from "./modules/reporting-alerts/application/reporting-alerts-store";
export { BiBudgetingModule } from "./modules/bi-budgeting/bi-budgeting.module";
export { BI_BUDGETING_PERMISSION } from "./modules/bi-budgeting/presentation/http/permission";
export { BiBudgetingService } from "./modules/bi-budgeting/application/bi-budgeting.service";
export { InMemoryBiBudgetingStore } from "./modules/bi-budgeting/application/bi-budgeting-store";
export { StrategyOkrModule } from "./modules/strategy-okr/strategy-okr.module";
export { STRATEGY_OKR_PERMISSION } from "./modules/strategy-okr/presentation/http/permission";
export { StrategyOkrService } from "./modules/strategy-okr/application/strategy-okr.service";
export { InMemoryStrategyOkrStore } from "./modules/strategy-okr/application/strategy-okr-store";
export { ExecutiveWorkspaceModule } from "./modules/executive-workspace/executive-workspace.module";
export { EXECUTIVE_WORKSPACE_PERMISSION } from "./modules/executive-workspace/presentation/http/permission";
export { ExecutiveWorkspaceService } from "./modules/executive-workspace/application/executive-workspace.service";
export { InMemoryExecutiveWorkspaceStore } from "./modules/executive-workspace/application/executive-workspace-store";
export { ReleaseProgressModule } from "./modules/release-progress/release-progress.module";
export { RELEASE_PROGRESS_PERMISSION } from "./modules/release-progress/presentation/http/permission";
export { ReleaseProgressService } from "./modules/release-progress/application/release-progress.service";
export { InMemoryReleaseProgressStore } from "./modules/release-progress/application/release-progress-store";
