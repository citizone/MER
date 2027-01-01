import { Module } from "@nestjs/common";
import {
	AuditStore,
	MetricsRegistry,
	TraceStore,
	registerPersistentStore,
} from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { GetMetricsSnapshot } from "./application/get-metrics";
import { GetTrace } from "./application/get-trace";
import { ListModules } from "./application/list-modules";
import { ListTraces } from "./application/list-traces";
import { Up26OperationsService } from "./application/up26-operations.service";
import { OperationsController } from "./presentation/http/operations.controller";
import { TracesController } from "./presentation/http/traces.controller";

@Module({
	imports: [AuditActivityModule],
	controllers: [TracesController, OperationsController],
	providers: [
		{
			provide: TraceStore,
			useFactory: () =>
				registerPersistentStore(
					"architecture-operations:TraceStore",
					new TraceStore(),
				),
		},
		{
			provide: MetricsRegistry,
			useFactory: () =>
				registerPersistentStore(
					"architecture-operations:MetricsRegistry",
					new MetricsRegistry(),
				),
		},
		{
			provide: GetTrace,
			inject: [TraceStore],
			useFactory: (traces: TraceStore) => new GetTrace(traces),
		},
		{
			provide: ListTraces,
			inject: [TraceStore],
			useFactory: (traces: TraceStore) => new ListTraces(traces),
		},
		{
			provide: GetMetricsSnapshot,
			inject: [MetricsRegistry],
			useFactory: (metrics: MetricsRegistry) =>
				new GetMetricsSnapshot(metrics),
		},
		{ provide: ListModules, useFactory: () => new ListModules() },
		{
			provide: Up26OperationsService,
			inject: [MetricsRegistry, AuditStore],
			useFactory: (metrics: MetricsRegistry, audit: AuditStore) =>
				registerPersistentStore(
					"architecture-operations:Up26OperationsService",
					new Up26OperationsService(metrics, audit),
				),
		},
	],
	exports: [TraceStore, MetricsRegistry, Up26OperationsService],
})
export class ArchitectureOperationsModule {}
