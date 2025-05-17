export interface ICreateAddress {
    user_id?: string;
    company_id?: string;
    address_line1: string;
    address_line2: string;
    city: string;
    zip_code: string;
    state: string;
    country: string;
    telephone: string;
    mobile: string;
    type?: string;
    is_default?: boolean;
    geocode?: IGeoCode;
}
export interface IUpdateAddress {
    user_id?: string;
    company_id?: string;
    address_line1?: string;
    address_line2?: string;
    city?: string;
    zip_code?: string;
    state?: string;
    country?: string;
    telephone?: string;
    mobile?: string;
    type?: string;
    is_default?: boolean;
    geocode?: IGeoCode;
}
export interface IGeoCode {
    latitude: number;
    longitude: number;
}
export interface IGetAddressesOptions {
    user_id?: string;
    company_id?: string;
    search?: string;
    created_at?: {
        from?: string;
        to?: string;
    };
    address_line1?: string;
    address_line2?: string;
    city?: string;
    zip_code?: string;
    state?: string;
    country?: string;
    type?: string;
    page?: number;
    limit?: number;
    sortField?: string;
    sortOrder?: "asc" | "desc";
}
