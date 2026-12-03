/**
 * Operations group barrel (Notion group F — internal operations).
 *
 * Modules in this group run the internal work: projects, tasks and time
 * tracking, plus the document records and multi-step approval flows that
 * authorise business documents. See
 * packages/backend-modules/README.md for the group taxonomy.
 */
export { ProjectsTasksModule } from './modules/projects-tasks/projects-tasks.module';
export { PROJECTS_TASKS_PERMISSION } from './modules/projects-tasks/presentation/http/permission';
export { ProjectsTasksService } from './modules/projects-tasks/application/projects-tasks.service';
export { InMemoryProjectsTasksStore } from './modules/projects-tasks/application/projects-tasks-store';
export { DocumentsApprovalsModule } from './modules/documents-approvals/documents-approvals.module';
export { DOCUMENTS_APPROVALS_PERMISSION } from './modules/documents-approvals/presentation/http/permission';
export { DocumentsApprovalsService } from './modules/documents-approvals/application/documents-approvals.service';
export { InMemoryDocumentsApprovalsStore } from './modules/documents-approvals/application/documents-approvals-store';
