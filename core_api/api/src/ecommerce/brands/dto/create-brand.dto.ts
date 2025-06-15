import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUrl, Length, Matches } from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants'; // Giả sử bạn có file này

const BRAND_PROPS = DTO_API_PROPERTIES.ECOMMERCE_BRAND?.CREATE || {
	NAME_EXAMPLE: 'Apple',
	NAME_DESC: 'Tên của thương hiệu',
	SLUG_EXAMPLE: 'apple',
	SLUG_DESC: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
	DESCRIPTION_EXAMPLE: 'Các sản phẩm công nghệ cao cấp từ Apple.',
	DESCRIPTION_DESC: 'Mô tả chi tiết về thương hiệu',
	LOGO_URL_EXAMPLE: 'https://example.com/logos/apple.png',
	LOGO_URL_DESC: 'URL đến hình ảnh logo của thương hiệu',
	WEBSITE_URL_EXAMPLE: 'https://www.apple.com',
	WEBSITE_URL_DESC: 'URL trang web chính thức của thương hiệu',
	COUNTRY_OF_ORIGIN_EXAMPLE: 'USA',
	COUNTRY_OF_ORIGIN_DESC: 'Quốc gia xuất xứ của thương hiệu',
	IS_ACTIVE_EXAMPLE: true,
	IS_ACTIVE_DESC: 'Trạng thái hiển thị/hoạt động của thương hiệu',
};

export class CreateBrandDto {
	@ApiProperty({ example: BRAND_PROPS.NAME_EXAMPLE, description: BRAND_PROPS.NAME_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(2, 100)
	name: string;

	@ApiPropertyOptional({ example: BRAND_PROPS.SLUG_EXAMPLE, description: BRAND_PROPS.SLUG_DESC })
	@IsString()
	@IsOptional()
	@Length(2, 150)
	@Matches(/^[a-z0-9-]+(?:-[a-z0-9]+)*$/, { // Allow hyphens between words
		message: 'Slug chỉ được chứa chữ thường, số và dấu gạch nối (-), không bắt đầu hoặc kết thúc bằng dấu gạch nối.',
	})
	slug?: string;

	@ApiPropertyOptional({ example: BRAND_PROPS.DESCRIPTION_EXAMPLE, description: BRAND_PROPS.DESCRIPTION_DESC })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: BRAND_PROPS.LOGO_URL_EXAMPLE, description: BRAND_PROPS.LOGO_URL_DESC })
	@IsUrl({}, { message: 'Logo URL phải là một địa chỉ web hợp lệ.'})
	@IsOptional()
	logoUrl?: string;

	@ApiPropertyOptional({ example: BRAND_PROPS.WEBSITE_URL_EXAMPLE, description: BRAND_PROPS.WEBSITE_URL_DESC })
	@IsUrl({}, { message: 'Website URL phải là một địa chỉ web hợp lệ.'})
	@IsOptional()
	websiteUrl?: string;

	@ApiPropertyOptional({ example: BRAND_PROPS.COUNTRY_OF_ORIGIN_EXAMPLE, description: BRAND_PROPS.COUNTRY_OF_ORIGIN_DESC })
	@IsString()
	@IsOptional()
	@Length(2, 50)
	countryOfOrigin?: string;

	@ApiPropertyOptional({ example: BRAND_PROPS.IS_ACTIVE_EXAMPLE, description: BRAND_PROPS.IS_ACTIVE_DESC, default: true })
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = true;
}
