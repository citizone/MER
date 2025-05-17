import { CreatePaymentTransactionDto } from './dto/create-payment-transaction.dto';
import { UpdatePaymentTransactionDto } from './dto/update-payment-transaction.dto';
export declare class PaymentTransactionsService {
    create(createPaymentTransactionDto: CreatePaymentTransactionDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updatePaymentTransactionDto: UpdatePaymentTransactionDto): string;
    remove(id: number): string;
}
