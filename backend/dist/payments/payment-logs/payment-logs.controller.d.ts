import { PaymentLogsService } from './payment-logs.service';
import { CreatePaymentLogDto } from './dto/create-payment-log.dto';
import { UpdatePaymentLogDto } from './dto/update-payment-log.dto';
export declare class PaymentLogsController {
    private readonly paymentLogsService;
    constructor(paymentLogsService: PaymentLogsService);
    create(createPaymentLogDto: CreatePaymentLogDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updatePaymentLogDto: UpdatePaymentLogDto): string;
    remove(id: string): string;
}
