import { HttpStatus } from '@nestjs/common';
import { SuccessResponse } from '@common/interfaces/success-response.interface';

export class ApiResponseHelper {
	static success(
		data: any,
		status: HttpStatus = HttpStatus.OK,
		meta?: any,
	): SuccessResponse {
		return {
			status: 'success',
			data,
			meta,
		};
	}
}

