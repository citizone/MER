import { ApiProperty } from '@nestjs/swagger';
import { AttributeDto } from './attribute.dto';
import { PaginationMetaDto } from '@ecommerce/production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedAttributeResponseDto {
	@ApiProperty({ type: [AttributeDto], description: 'Danh sách thuộc tính trên trang hiện tại' })
	data: AttributeDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
