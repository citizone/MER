import { PartialType } from '@nestjs/mapped-types';
import { CreatePaymentMethodDto } from '@payments-method/dto/create-payment-method.dto';

// `code` của phương thức thanh toán thường không nên thay đổi sau khi tạo.
// Nếu cần thay đổi, có thể xem xét việc tạo mới và vô hiệu hóa cái cũ.
export class UpdatePaymentMethodDto extends PartialType(CreatePaymentMethodDto) {
}
