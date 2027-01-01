import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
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
	imports: [SharedOutboxModule, AuditActivityModule, ProjectsTasksModule],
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
			) => {
				const service = new AutomationApiService(store, {
					audit,
					outbox,
					projects,
				});
				// BUGFIX-2112: without this the webhook/rule fan-out never
				// subscribed to the shared outbox, so no real module event
				// ever produced a delivery (only manual /events/handle did).
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
		{
			provide: Up26AutomationService,
			inject: [AutomationApiService, AuditStore],
			useFactory: (automation: AutomationApiService, audit: AuditStore) =>
				registerPersistentStore(
					"automation-api:Up26AutomationService",
					new Up26AutomationService(automation, audit),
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
