import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryStrategyOkrStore } from "./application/strategy-okr-store";
import { StrategyOkrService } from "./application/strategy-okr.service";
import { StrategyOkrController } from "./presentation/http/strategy-okr.controller";

/**
 * Strategy & OKR (STR). Owns objectives, key results, check-ins,
 * initiatives and the decision log; the figures behind a key result
 * stay with the modules that own them and are referenced by metric
 * key or evidenced at check-in. Imports only the audit module for
 * the shared AuditStore.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [StrategyOkrController],
	providers: [
		{
			provide: InMemoryStrategyOkrStore,
			useFactory: () =>
				registerPersistentStore(
					"strategy-okr:InMemoryStrategyOkrStore",
					new InMemoryStrategyOkrStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"strategy-okr:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: StrategyOkrService,
			inject: [InMemoryStrategyOkrStore, AuditStore, OutboxStore],
			useFactory: (
				store: InMemoryStrategyOkrStore,
				audit: AuditStore,
				outbox: OutboxStore,
			) => new StrategyOkrService(store, { audit, outbox }),
		},
	],
	exports: [StrategyOkrService, InMemoryStrategyOkrStore],
})
export class StrategyOkrModule {}
