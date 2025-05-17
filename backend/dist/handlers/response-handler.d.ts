import { Response } from "express";
export declare class ErrorResponse extends Error {
    statusCode: number;
    constructor(message: string, statusCode: number);
}
export declare class BadRequestError extends ErrorResponse {
    constructor(message?: string, statusCode?: number);
}
export declare class AuthFailureError extends ErrorResponse {
    constructor(message?: string, statusCode?: number);
}
export declare class NotFoundError extends ErrorResponse {
    constructor(message?: string, statusCode?: number);
}
export declare class FobbidenError extends ErrorResponse {
    constructor(message?: string, statusCode?: number);
}
declare class SuccessResponse {
    message: string;
    status: number;
    data: any;
    constructor({ message, statusCode, reasonStatusCode, data, }: {
        message: string;
        statusCode: number;
        reasonStatusCode: string;
        data: any;
    });
    send(res: Response, headers?: {}): Response<any, Record<string, any>>;
}
export declare class OK extends SuccessResponse {
    constructor({ message, data }: {
        message: string;
        data: any;
    });
}
export declare class CREATED extends SuccessResponse {
    constructor({ message, data }: {
        message: string;
        data: any;
    });
}
export {};
