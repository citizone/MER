import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Length, Matches } from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/user'; // Giả sử bạn có file này

const PERM_PROPS = DTO_API_PROPERTIES.PERMISSION?.CREATE || {
	NAME_EXAMPLE: 'Tạo Sản Phẩm',
	NAME_DESC: 'Tên hiển thị của quyền, dễ hiểu cho người dùng/admin.',
	KEY_EXAMPLE: 'product:create',
	KEY_DESC: 'Khóa (key) duy nhất của quyền, dùng trong code để kiểm tra (ví dụ: resource:action). Chỉ chữ thường, số, dấu hai chấm, dấu gạch dưới.',
	DESCRIPTION_EXAMPLE: 'Cho phép người dùng tạo sản phẩm mới trong hệ thống ecommerce.',
	DESCRIPTION_DESC: 'Mô tả chi tiết về quyền này.',
	GROUP_EXAMPLE: 'Quản Lý Sản Phẩm',
	GROUP_DESC: 'Nhóm quyền để dễ quản lý và hiển thị trong UI (ví dụ: "Quản Lý Người Dùng", "Quản Lý Bài Viết").',
};

export class CreatePermissionDto {
	@ApiProperty({ example: PERM_PROPS.NAME_EXAMPLE, description: PERM_PROPS.NAME_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(3, 150)
	name: string;

	@ApiProperty({ example: PERM_PROPS.KEY_EXAMPLE, description: PERM_PROPS.KEY_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(3, 100)
	@Matches(/^[a-z0-9_:]+$/, {
		message: 'Khóa quyền chỉ được chứa chữ thường, số, dấu gạch dưới (_) và dấu hai chấm (:).',
	})
	key: string; // e.g., "product:create", "user:read", "blog_post:delete"

	@ApiPropertyOptional({ example: PERM_PROPS.DESCRIPTION_EXAMPLE, description: PERM_PROPS.DESCRIPTION_DESC })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: PERM_PROPS.GROUP_EXAMPLE, description: PERM_PROPS.GROUP_DESC })
	@IsString()
	@IsOptional()
	@Length(3, 100)
	group?: string; // e.g., "Product Management", "User Access"
}
