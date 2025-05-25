import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethodDto } from '@payments-method/dto/payment-method.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedPaymentMethodResponseDto {
	@ApiProperty({ type: [PaymentMethodDto], description: 'Danh sách phương thức thanh toán trên trang hiện tại' })
	data: PaymentMethodDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
