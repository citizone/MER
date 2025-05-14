import { Module } from '@nestjs/common';
import { PaymentLogsService } from './payment-logs.service';
import { PaymentLogsController } from './payment-logs.controller';

@Module({
  controllers: [PaymentLogsController],
  providers: [PaymentLogsService],
})
export class PaymentLogsModule {}
