import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator'; // Để hiển thị thông tin sản phẩm (tùy chọn)

// DTO rút gọn cho sản phẩm trong CollectionDto, nếu không muốn trả về ProductDto đầy đủ
export class CollectionProductInfoDto {
	@ApiProperty() id: string;
	@ApiProperty() name: string;
	@ApiPropertyOptional() imageUrl?: string; // Lấy ảnh đầu tiên của sản phẩm chẳng hạn
}

export class CollectionDto {
	@ApiProperty({ description: 'ID duy nhất của bộ sưu tập', example: 'collection-uuid-12345' })
	id: string;

	@ApiProperty({ example: 'Bộ Sưu Tập Mùa Hè 2025' })
	name: string;

	@ApiProperty({ example: 'bo-suu-tap-mua-he-2025' })
	slug: string;

	@ApiPropertyOptional({ example: 'Những sản phẩm hot nhất cho mùa hè năng động.' })
	description?: string;

	@ApiPropertyOptional({ example: 'https://example.com/collections/summer-2025.jpg' })
	imageUrl?: string;

	@ApiPropertyOptional({
		type: [CollectionProductInfoDto],
		description: 'Danh sách các sản phẩm thuộc bộ sưu tập (thông tin rút gọn)',
	})
	products?: CollectionProductInfoDto[]; // Hoặc có thể là ProductDto[] nếu muốn đầy đủ

	@ApiPropertyOptional({ description: 'Tổng số sản phẩm trong bộ sưu tập' })
	productCount?: number;

	@ApiProperty()
	isActive: boolean;

	@ApiProperty({ description: 'Ngày giờ bộ sưu tập được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ bộ sưu tập được cập nhật lần cuối' })
	updatedAt: Date;

	@IsString({ message: 'productIds' })
	@IsOptional()
	productIds: string;

	constructor(partial: {
		id: string;
		name: string;
		slug: string;
		description?: string;
		imageUrl?: string;
		productIds: string[];
		isActive: boolean;
		createdAt: Date;
		updatedAt: Date;
		productCount: number;
		products: CollectionProductInfoDto[]
	}) {
		Object.assign(this, partial);
	}
}
