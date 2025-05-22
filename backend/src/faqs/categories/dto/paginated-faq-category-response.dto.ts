import { ApiProperty } from '@nestjs/swagger';
import { FaqCategoryDto } from '@faqs-categories/dto/faq-category.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto';

export class PaginatedFaqCategoryResponseDto {
	@ApiProperty({ type: [FaqCategoryDto], description: 'Danh sách danh mục FAQ trên trang hiện tại' })
	data: FaqCategoryDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
