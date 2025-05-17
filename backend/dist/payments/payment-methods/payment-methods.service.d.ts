import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';
import { UpdatePaymentMethodDto } from './dto/update-payment-method.dto';
export declare class PaymentMethodsService {
    create(createPaymentMethodDto: CreatePaymentMethodDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updatePaymentMethodDto: UpdatePaymentMethodDto): string;
    remove(id: number): string;
}
