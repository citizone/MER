import { ICreateAddress } from "./address.interface";
export interface ICreateCompany {
    name: string;
    bussiness_specialty: string;
    website_url: string;
    email: string;
    phone: string;
    fax: string;
    business_address?: ICreateAddress;
    billing_address?: ICreateAddress;
    shipping_address?: ICreateAddress;
    owner_id: string;
    zoc_code: string;
    parent_company_id?: string;
}
export interface IGetCompaniesOptions {
    search?: string;
    created_at?: {
        from?: string;
        to?: string;
    };
    _id?: string;
    name?: string;
    bussiness_specialty?: string;
    type?: string;
    website_url?: string;
    email?: string;
    phone?: string;
    fax?: string;
    status?: string;
    page?: number;
    limit?: number;
    sortField?: string;
    sortOrder?: "asc" | "desc";
}
