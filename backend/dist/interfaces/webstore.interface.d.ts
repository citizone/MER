import { Types } from "mongoose";
export interface IWebstoreProductData {
    product_id: string | Types.ObjectId;
    product_quantity: number;
    product_price: number;
}
export interface IWebstoreConfigData {
    logo_image?: string;
    main_image?: string;
    image?: string;
    title?: string;
    main_content?: string;
    content?: string;
    store_name?: string;
    store_description?: string;
    store_address?: string;
    store_phone?: string;
    webstore_url?: string;
    theme_color?: string;
    is_active?: boolean;
}
