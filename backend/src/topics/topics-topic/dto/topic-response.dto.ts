import { ApiProperty } from '@nestjs/swagger';

export class TopicResponseDto {
	@ApiProperty()
	id: string;

	@ApiProperty()
	title: string;

	@ApiProperty()
	description: string;

	@ApiProperty()
	category: string;

	@ApiProperty()
	status: string;

	@ApiProperty()
	createdBy: string;

	@ApiProperty()
	createdAt: Date;

	@ApiProperty()
	updatedAt: Date;
}