import { Controller, Get, Inject, Param, ParseUUIDPipe, SetMetadata } from '@nestjs/common';
import { GetTrace } from '../../application/get-trace';
import { TRACE_READ_PERMISSION } from './permission';

@Controller({ path: 'orgs/:orgId/traces', version: '1' })
export class TracesController {
  constructor(@Inject(GetTrace) private readonly traces: GetTrace) {}
  @Get(':correlationId')
  @SetMetadata(TRACE_READ_PERMISSION, 'architecture-operations.trace.read')
  async get(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('correlationId', new ParseUUIDPipe()) correlationId: string,
  ) {
    return { data: this.traces.execute(orgId, correlationId) };
  }
}
