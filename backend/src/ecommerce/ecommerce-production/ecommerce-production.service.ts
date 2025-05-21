import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CreateProductDto } from '@ecommerce-production/dto/create-ecommerce-production.dto';
import { UpdateProductDto } from '@ecommerce-production/dto/update-ecommerce-production.dto';
import { ProductDto } from '@ecommerce-production/dto/ecommerce-product.dto';
import { v4 as uuidv4 } from 'uuid';
import { PaginatedProductResponseDto } from '@ecommerce-production/dto/paginated-product-response.dto';

// Interface nội bộ để định nghĩa cấu trúc Product trong store
interface Product {
	id: string;
	name: string;
	description?: string;
	price: number;
	sku: string;
	stockQuantity?: number;
	category?: string;
	tags?: string[];
	images?: { url: string; altText?: string }[];
	weight?: number;
	dimensions?: { length?: number; width?: number; height?: number };
	isActive?: boolean;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class ProductsService {
	private products: Product[] = []; // Store products trong bộ nhớ

	async create(createProductDto: CreateProductDto): Promise<ProductDto> {
		const { sku } = createProductDto;
		const existingProductBySku = this.products.find(p => p.sku.toLowerCase() === sku.toLowerCase());
		if (existingProductBySku) {
			throw new ConflictException(`Sản phẩm với SKU "${sku}" đã tồn tại.`);
		}

		const newProduct: Product = {
			id: uuidv4(),
			...createProductDto,
			stockQuantity: createProductDto.stockQuantity ?? 0,
			isActive: createProductDto.isActive ?? true,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.products.push(newProduct);
		return new ProductDto(newProduct);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		category?: string,
	): Promise<PaginatedProductResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));

		let filteredProducts = [...this.products];

		// Logic lọc theo search và category (như đã triển khai trước đó)
		if (search) {
			const searchTerm = search.toLowerCase();
			filteredProducts = filteredProducts.filter(product =>
				product.name.toLowerCase().includes(searchTerm) ||
				product.sku.toLowerCase().includes(searchTerm) ||
				(product.description && product.description.toLowerCase().includes(searchTerm)) ||
				(product.tags && product.tags.some(tag => tag.toLowerCase().includes(searchTerm))),
			);
		}
		if (category) {
			const categoryTerm = category.toLowerCase();
			filteredProducts = filteredProducts.filter(product =>
				product.category && product.category.toLowerCase() === categoryTerm,
			);
		}

		const total = filteredProducts.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;

		const paginatedProductsData = filteredProducts.slice(skip, skip + sanitizedLimit);

		// QUAN TRỌNG: Đảm bảo trả về đúng cấu trúc
		return {
			data: paginatedProductsData.map(p => new ProductDto(p)), // Chuyển đổi sang ProductDto
			meta: { // <-- Xây dựng đối tượng meta ở đây
				total,
				page: sanitizedPage,
				limit: sanitizedLimit,
				totalPages,
			},
		};
	}

	async findOne(id: string): Promise<ProductDto> {
		const product = this.products.find(p => p.id === id);
		if (!product) {
			throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		}
		return new ProductDto(product);
	}

	async findOneBySku(sku: string): Promise<ProductDto | null> {
		const product = this.products.find(p => p.sku.toLowerCase() === sku.toLowerCase());
		return product ? new ProductDto(product) : null;
	}

	async update(id: string, updateProductDto: UpdateProductDto): Promise<UpdateProductDto> {
		const productIndex = this.products.findIndex(p => p.id === id);
		if (productIndex === -1) {
			throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		}

		// Nếu SKU được cập nhật, kiểm tra tính duy nhất (trừ chính nó)
		if (updateProductDto.sku) {
			const SkuToUpdate = updateProductDto.sku.toLowerCase();
			const existingProductWithNewSku = this.products.find(
				p => p.sku.toLowerCase() === SkuToUpdate && p.id !== id,
			);
			if (existingProductWithNewSku) {
				throw new ConflictException(`Một sản phẩm khác với SKU "${updateProductDto.sku}" đã tồn
                tại.`);
			}
		}

		const updatedProductData = { ...this.products[productIndex] };

		// Cập nhật từng trường nếu có trong DTO
		Object.keys(updateProductDto).forEach(key => {
			if (updateProductDto[key] !== undefined) {
				updatedProductData[key] = updateProductDto[key];
			}
		});
		updatedProductData.updatedAt = new Date();

		this.products[productIndex] = updatedProductData;
		return new ProductDto(this.products[productIndex]);
	}

	async remove(id: string): Promise<void> {
		const productIndex = this.products.findIndex(p => p.id === id);
		if (productIndex === -1) {
			throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		}
		this.products.splice(productIndex, 1);
	}
}
