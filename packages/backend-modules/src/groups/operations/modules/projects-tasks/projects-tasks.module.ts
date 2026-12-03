import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { HrmPayrollModule } from "../../../people/modules/hrm-payroll/hrm-payroll.module";
import { HrmPayrollService } from "../../../people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryProjectsTasksStore } from "./application/projects-tasks-store";
import { ProjectsTasksService } from "./application/projects-tasks.service";
import { ProjectsTasksController } from "./presentation/http/projects-tasks.controller";

/**
 * Projects & tasks (PRJ). Imports HRM so employee assignees and time
 * log workers validate against the employee master data, and the audit
 * module so project actions land in the shared AuditStore.
 * `prj.task-completed` / `prj.project-completed` are appended to this
 * module's OutboxStore (batch-1/2 pattern).
 */
@Module({
    imports: [AuditActivityModule, HrmPayrollModule],
    controllers: [ProjectsTasksController],
    providers: [
        {
            provide: InMemoryProjectsTasksStore,
            useFactory: () => new InMemoryProjectsTasksStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: ProjectsTasksService,
            inject: [
                InMemoryProjectsTasksStore,
                AuditStore,
                OutboxStore,
                HrmPayrollService,
            ],
            useFactory: (
                store: InMemoryProjectsTasksStore,
                audit: AuditStore,
                outbox: OutboxStore,
                hrm: HrmPayrollService,
            ) => new ProjectsTasksService(store, { audit, outbox, hrm }),
        },
    ],
    exports: [ProjectsTasksService, InMemoryProjectsTasksStore],
})
export class ProjectsTasksModule {}
