import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PaymentMethodDto {
	@ApiProperty({ description: 'ID duy nhất của phương thức thanh toán', example: 'pm-uuid-12345' })
	id: string;

	@ApiProperty({ example: 'Thẻ Tín Dụng/Ghi Nợ' })
	name: string;

	@ApiProperty({ example: 'CREDIT_CARD' })
	code: string;

	@ApiPropertyOptional({ example: 'Chấp nhận thanh toán qua Visa, Mastercard, JCB.' })
	description?: string;

	@ApiPropertyOptional({ example: 'https://example.com/logos/credit_card.png' })
	logoUrl?: string;

	@ApiPropertyOptional({ example: 'Vui lòng nhập thông tin thẻ của bạn một cách chính xác.' })
	instructions?: string;

	@ApiPropertyOptional({
		type: 'object',
		description: 'Cấu hình (không bao gồm thông tin nhạy cảm)',
		additionalProperties: true,
	})
	configuration?: Record<string, any>; // Chỉ trả về các cấu hình an toàn cho client

	@ApiPropertyOptional()
	sortOrder?: number;

	@ApiProperty()
	isEnabled: boolean;

	@ApiProperty({ description: 'Ngày giờ tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<PaymentMethodDto>) {
		Object.assign(this, partial);
	}
}
