import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, Matches, IsHexColor, IsBoolean } from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants';

const LABEL_PROPS = DTO_API_PROPERTIES.ECOMMERCE_LABEL?.CREATE || {
	NAME_EXAMPLE: 'Hàng Mới Về',
	NAME_DESC: 'Tên của nhãn (ví dụ: "Hàng Mới Về", "Bán Chạy")',
	SLUG_EXAMPLE: 'hang-moi-ve',
	SLUG_DESC: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
	DESCRIPTION_EXAMPLE: 'Đánh dấu các sản phẩm mới được nhập kho.',
	DESCRIPTION_DESC: 'Mô tả ngắn về nhãn',
	COLOR_EXAMPLE: '#4CAF50',
	COLOR_DESC: 'Mã màu HEX cho nhãn (ví dụ: #FF0000 cho màu đỏ).',
	ICON_EXAMPLE: 'fa-star',
	ICON_DESC: 'Tên class icon (ví dụ: từ FontAwesome) hoặc URL đến hình ảnh icon.',
	IS_ACTIVE_EXAMPLE: true,
	IS_ACTIVE_DESC: 'Trạng thái kích hoạt của nhãn.',
};

export class CreateLabelDto {
	@ApiProperty({ example: LABEL_PROPS.NAME_EXAMPLE, description: LABEL_PROPS.NAME_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(2, 50)
	name: string;

	@ApiPropertyOptional({ example: LABEL_PROPS.SLUG_EXAMPLE, description: LABEL_PROPS.SLUG_DESC })
	@IsString()
	@IsOptional()
	@Length(2, 75)
	@Matches(/^[a-z0-9-]+$/, {
		message: 'Slug chỉ được chứa chữ thường, số và dấu gạch nối (-).',
	})
	slug?: string;

	@ApiPropertyOptional({ example: LABEL_PROPS.DESCRIPTION_EXAMPLE, description: LABEL_PROPS.DESCRIPTION_DESC })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: LABEL_PROPS.COLOR_EXAMPLE, description: LABEL_PROPS.COLOR_DESC })
	@IsHexColor({ message: 'Mã màu phải là một mã HEX hợp lệ (ví dụ: #RRGGBB).' })
	@IsOptional()
	color?: string; // Ví dụ: #FF0000

	@ApiPropertyOptional({ example: LABEL_PROPS.ICON_EXAMPLE, description: LABEL_PROPS.ICON_DESC })
	@IsString()
	@IsOptional()
	icon?: string; // Ví dụ: 'fa-star' hoặc URL

	@ApiPropertyOptional({
		example: LABEL_PROPS.IS_ACTIVE_EXAMPLE,
		description: LABEL_PROPS.IS_ACTIVE_DESC,
		default: true,
	})
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = true;
}
