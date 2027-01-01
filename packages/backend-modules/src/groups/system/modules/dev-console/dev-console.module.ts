import { Module, OnModuleInit } from "@nestjs/common";
import {
	AuditStore,
	DevConsoleDatabase,
	subscribeRequestTraces,
} from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { DevConsoleService } from "./application/dev-console.service";
import { DevConsoleController } from "./presentation/http/dev-console.controller";

/**
 * Dev Console — one packaged module: REST status/routes/requests/
 * insights, WebSocket live stream (apps/api), and its own database
 * for persisted traces. Platform-operator surface only.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [DevConsoleController],
	providers: [
		DevConsoleDatabase,
		{
			provide: DevConsoleService,
			inject: [DevConsoleDatabase, { token: AuditStore, optional: true }],
			useFactory: (database: DevConsoleDatabase, auditStore?: AuditStore) =>
				new DevConsoleService(database, auditStore),
		},
	],
	exports: [DevConsoleService, DevConsoleDatabase],
})
export class DevConsoleModule implements OnModuleInit {
	constructor(private readonly database: DevConsoleDatabase) {}

	onModuleInit(): void {
		// Persist every traced request into the module's own database.
		subscribeRequestTraces((entry) => {
			void this.database.persist(entry);
		});
	}
}
