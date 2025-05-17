import { HttpStatus } from '@nestjs/common';
import { SuccessResponse } from '@common/interfaces/success-response.interface';
export declare class ApiResponseHelper {
    static success(data: any, status?: HttpStatus, meta?: any): SuccessResponse;
}
