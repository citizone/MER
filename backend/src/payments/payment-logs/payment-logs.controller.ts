import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { PaymentLogsService } from './payment-logs.service';
import { CreatePaymentLogDto } from './dto/create-payment-log.dto';
import { UpdatePaymentLogDto } from './dto/update-payment-log.dto';

@Controller('payment-logs')
export class PaymentLogsController {
  constructor(private readonly paymentLogsService: PaymentLogsService) {}

  @Post()
  create(@Body() createPaymentLogDto: CreatePaymentLogDto) {
    return this.paymentLogsService.create(createPaymentLogDto);
  }

  @Get()
  findAll() {
    return this.paymentLogsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.paymentLogsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updatePaymentLogDto: UpdatePaymentLogDto) {
    return this.paymentLogsService.update(+id, updatePaymentLogDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.paymentLogsService.remove(+id);
  }
}
