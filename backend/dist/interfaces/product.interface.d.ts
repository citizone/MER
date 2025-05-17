import { Types } from "mongoose";
export interface ICreateProduct {
    name: string;
    desc: string;
    SKU: string;
    category_id: Types.ObjectId;
    inventory_id: Types.ObjectId;
    discount_id?: Types.ObjectId;
    price: number;
}
export interface IUpdateProduct {
    name?: string;
    desc?: string;
    SKU?: string;
    category_id?: Types.ObjectId;
    discount_id?: Types.ObjectId;
    inventory_id: string;
    price?: number;
    quantity?: number;
}
export interface IGetProductsOptions {
    search?: string;
    created_at?: {
        from?: string;
        to?: string;
    };
    _id?: string;
    name?: string;
    desc?: string;
    SKU?: string;
    category_id?: Types.ObjectId;
    inventory_id?: Types.ObjectId;
    discount_id?: Types.ObjectId;
    price?: string[];
    page?: number;
    limit?: number;
    sortField?: string;
    sortOrder?: "asc" | "desc";
    categoryDetail_name?: string;
    inventoryDetail_quantity?: string;
}
