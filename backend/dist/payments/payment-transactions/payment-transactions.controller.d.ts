import { PaymentTransactionsService } from './payment-transactions.service';
import { CreatePaymentTransactionDto } from './dto/create-payment-transaction.dto';
import { UpdatePaymentTransactionDto } from './dto/update-payment-transaction.dto';
export declare class PaymentTransactionsController {
    private readonly paymentTransactionsService;
    constructor(paymentTransactionsService: PaymentTransactionsService);
    create(createPaymentTransactionDto: CreatePaymentTransactionDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updatePaymentTransactionDto: UpdatePaymentTransactionDto): string;
    remove(id: string): string;
}
