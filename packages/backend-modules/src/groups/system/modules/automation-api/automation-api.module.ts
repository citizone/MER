import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { ProjectsTasksModule } from "../../../operations/modules/projects-tasks/projects-tasks.module";
import { ProjectsTasksService } from "../../../operations/modules/projects-tasks/application/projects-tasks.service";
import { InMemoryAutomationApiStore } from "./application/automation-api-store";
import { AutomationApiService } from "./application/automation-api.service";
import { AutomationApiController } from "./presentation/http/automation-api.controller";

/**
 * Automation & API (AUT). Webhook delivery and rule execution hang off
 * the shared outbox and audit trail; create-task rule actions write
 * into projects-tasks through its service. Audit comes from the shared
 * AuditStore.
 */
@Module({
    imports: [AuditActivityModule, ProjectsTasksModule],
    controllers: [AutomationApiController],
    providers: [
        {
            provide: InMemoryAutomationApiStore,
            useFactory: () => new InMemoryAutomationApiStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: AutomationApiService,
            inject: [
                InMemoryAutomationApiStore,
                AuditStore,
                OutboxStore,
                ProjectsTasksService,
            ],
            useFactory: (
                store: InMemoryAutomationApiStore,
                audit: AuditStore,
                outbox: OutboxStore,
                projects: ProjectsTasksService,
            ) =>
                new AutomationApiService(store, {
                    audit,
                    outbox,
                    projects,
                }),
        },
    ],
    exports: [AutomationApiService, InMemoryAutomationApiStore],
})
export class AutomationApiModule {}
