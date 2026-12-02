import { Module } from '@nestjs/common';
import { TraceStore } from '@mer/backend-platform';
import { GetTrace } from './application/get-trace';
import { TracesController } from './presentation/http/traces.controller';

@Module({
  controllers: [TracesController],
  providers: [
    { provide: TraceStore, useFactory: () => new TraceStore() },
    { provide: GetTrace, inject: [TraceStore], useFactory: (traces: TraceStore) => new GetTrace(traces) },
  ],
  exports: [TraceStore],
})
export class ArchitectureOperationsModule {}
