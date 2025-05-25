import { ApiProperty } from '@nestjs/swagger';

export class RoleDto {
	@ApiProperty()
	key: string;

	@ApiProperty()
	displayName: string;

	@ApiProperty({ required: false })
	description?: string;

	@ApiProperty()
	createdAt: Date;

	@ApiProperty()
	updatedAt: Date;

	constructor(partial: Partial<RoleDto>) {
		Object.assign(this, partial);
	}
}