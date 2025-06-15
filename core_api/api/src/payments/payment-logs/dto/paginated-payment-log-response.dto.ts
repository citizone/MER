import { ApiProperty } from '@nestjs/swagger';
import { PaymentLogDto } from '@payments-logs/dto/payment-log.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedPaymentLogResponseDto {
	@ApiProperty({ type: [PaymentLogDto], description: 'Danh sách payment logs trên trang hiện tại' })
	data: PaymentLogDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
