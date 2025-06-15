import { ApiProperty } from '@nestjs/swagger';
import { LabelDto } from '@ecommerce-labels/dto/label.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedLabelResponseDto {
	@ApiProperty({ type: [LabelDto], description: 'Danh sách nhãn trên trang hiện tại' })
	data: LabelDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
