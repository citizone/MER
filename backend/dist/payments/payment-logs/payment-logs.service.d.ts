import { CreatePaymentLogDto } from './dto/create-payment-log.dto';
import { UpdatePaymentLogDto } from './dto/update-payment-log.dto';
export declare class PaymentLogsService {
    create(createPaymentLogDto: CreatePaymentLogDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updatePaymentLogDto: UpdatePaymentLogDto): string;
    remove(id: number): string;
}
