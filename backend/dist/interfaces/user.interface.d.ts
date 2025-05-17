import { ICreateAddress } from "./address.interface";
export interface ISignUp {
    first_name: string;
    last_name: string;
    job_title?: string;
    email: string;
    password: string;
    license_number?: string;
    license_state?: string;
    mobile_phone?: string;
    telephone?: string;
    birth_year?: string;
    role: string;
    address: ICreateAddress;
    gender?: string;
}
export interface ICreateUser extends ISignUp {
    zoc_code: string;
    verified: boolean;
}
export interface IGetUsersOptions {
    search?: string;
    created_at?: {
        from?: string;
        to?: string;
    };
    _id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    mobile_phone?: string;
    telephone?: string;
    zip_code?: string;
    state?: string;
    role?: string;
    status?: string;
    page?: number;
    limit?: number;
    sortField?: string;
    sortOrder?: "asc" | "desc";
}
