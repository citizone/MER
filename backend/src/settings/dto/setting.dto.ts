import { ApiProperty } from '@nestjs/swagger';

export class SettingDto {
	@ApiProperty()
	key: string;

	@ApiProperty({ type: 'object', additionalProperties: true })
	value: any;

	@ApiProperty({ required: false })
	description?: string;

	// Ví dụ nếu có thêm trường:
	@ApiProperty()
	createdAt: Date;

	@ApiProperty()
	updatedAt: Date;

	constructor(partial: Partial<SettingDto>) {
		Object.assign(this, partial);
	}
}