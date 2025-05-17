export interface ICreateOrder {
    user_id: string;
    total: number;
    payment_id: string;
    shipping_address_id: string;
    status: string;
}
export interface IUpdateOrder {
    total: number;
    payment_id: string;
    shipping_address_id: string;
    status: string;
}
export interface GetOrdersOptions {
    search?: string;
    created_at?: {
        from?: string;
        to?: string;
    };
    _id?: string;
    user_id?: string;
    userDetail_first_name?: string;
    userDetail_last_name?: string;
    userDetail_email?: string;
    method?: string;
    total?: string[];
    shipping_address?: string;
    paymentDetail_provider?: string;
    paymentDetail_status?: string;
    payment_id?: string;
    status?: string;
    page?: number;
    limit?: number;
    sortField?: string;
    sortOrder?: "asc" | "desc";
}
