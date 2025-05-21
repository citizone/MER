import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, Length, IsObject, IsInt, Min } from 'class-validator';

export class UpdateProductOptionDto {
	@ApiPropertyOptional({
		example: 'Màu Đỏ Đậm',
		description: 'Tên hiển thị mới cho tùy chọn (nếu khác với giá trị gốc).',
	})
	@IsString()
	@IsOptional()
	@Length(1, 150)
	displayName?: string;

	@ApiPropertyOptional({
		type: 'object',
		example: { hex_code: '#CC0000', additional_info: 'Best seller' },
		description: 'Cập nhật dữ liệu meta bổ sung cho tùy chọn. Các trường không có trong body sẽ không thay đổi, các trường có giá trị null có thể được dùng để xóa meta field đó (tùy logic service).',
		additionalProperties: { type: 'string' },
	})

	@IsObject()
	@IsOptional()
	meta?: Record<string, any | null>;

	@ApiPropertyOptional({
		example: 0,
		description: 'Thứ tự sắp xếp mới của tùy chọn trong nhóm thuộc tính của nó.',
	})
	@IsInt({ message: 'Thứ tự sắp xếp phải là một số nguyên.' })
	@Min(0, { message: 'Thứ tự sắp xếp phải lớn hơn hoặc bằng 0.' })
	@IsOptional()
	sortOrder?: number;

	// Lưu ý:
	// - attributeKey: Thường không được phép thay đổi sau khi tạo để đảm bảo tính toàn vẹn
	//   của mối quan hệ với Attribute. Nếu cần thay đổi, nên tạo một option mới.
	// - value: Tương tự, giá trị của option thường là định danh. Thay đổi nó có thể
	//   ảnh hưởng đến các sản phẩm đang sử dụng giá trị này.
	// Nếu bạn thực sự cần cho phép cập nhật chúng, hãy thêm các trường đó vào đây
	// với các decorator validation phù hợp và cân nhắc kỹ logic nghiệp vụ trong service.
}
