import { ApiProperty } from '@nestjs/swagger';
import { TransactionDto } from '@payments-transaction/dto/transaction.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedTransactionResponseDto {
	@ApiProperty({ type: [TransactionDto], description: 'Danh sách giao dịch trên trang hiện tại' })
	data: TransactionDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
