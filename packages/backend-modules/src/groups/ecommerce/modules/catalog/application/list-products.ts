import type { Product } from "../domain/product";
export interface ProductReader {
    list(tenantId: string, limit: number): Promise<Product[]>;
}
export class ListProducts {
    constructor(private readonly products: ProductReader) {}
    execute(tenantId: string) {
        return this.products.list(tenantId, 50);
    }
}
