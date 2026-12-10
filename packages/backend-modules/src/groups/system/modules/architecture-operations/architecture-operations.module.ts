import { Module } from "@nestjs/common";
import {
	MetricsRegistry,
	TraceStore,
	registerPersistentStore,
} from "@mer/backend-platform";
import { GetMetricsSnapshot } from "./application/get-metrics";
import { GetTrace } from "./application/get-trace";
import { ListModules } from "./application/list-modules";
import { ListTraces } from "./application/list-traces";
import { OperationsController } from "./presentation/http/operations.controller";
import { TracesController } from "./presentation/http/traces.controller";

@Module({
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
	],
	exports: [TraceStore, MetricsRegistry],
})
export class ArchitectureOperationsModule {}
