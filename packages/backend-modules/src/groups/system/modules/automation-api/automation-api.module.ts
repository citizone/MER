import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { ProjectsTasksModule } from "../../../operations/modules/projects-tasks/projects-tasks.module";
import { ProjectsTasksService } from "../../../operations/modules/projects-tasks/application/projects-tasks.service";
import { InMemoryAutomationApiStore } from "./application/automation-api-store";
import { AutomationApiService } from "./application/automation-api.service";
import { AutomationApiController } from "./presentation/http/automation-api.controller";
import { Up26AutomationService } from "./application/up26-automation.service";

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
			useFactory: () =>
				registerPersistentStore(
					"automation-api:InMemoryAutomationApiStore",
					new InMemoryAutomationApiStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"automation-api:OutboxStore",
					new OutboxStore(),
				),
		},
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
		{
			provide: Up26AutomationService,
			inject: [AutomationApiService],
			useFactory: (automation: AutomationApiService) =>
				registerPersistentStore(
					"automation-api:Up26AutomationService",
					new Up26AutomationService(automation),
				),
		},
	],
	exports: [
		AutomationApiService,
		InMemoryAutomationApiStore,
		Up26AutomationService,
	],
})
export class AutomationApiModule {}
