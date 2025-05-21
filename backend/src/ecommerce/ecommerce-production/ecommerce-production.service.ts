import {
	Injectable,
	NotFoundException,
	ConflictException,
	forwardRef,
	Inject,
	BadRequestException,
} from '@nestjs/common';
import { CreateProductDto } from '@ecommerce-production/dto/create-ecommerce-production.dto';
import { UpdateProductDto } from '@ecommerce-production/dto/update-ecommerce-production.dto';
import { ProductDto } from '@ecommerce-production/dto/ecommerce-product.dto';
import { v4 as uuidv4 } from 'uuid';
import { PaginatedProductResponseDto } from '@ecommerce-production/dto/paginated-product-response.dto';
import { CategoriesService } from '@ecommerce-category/categories.service';


// Interface nội bộ để định nghĩa cấu trúc Product trong store
interface Product {
	id: string;
	name: string;
	description?: string;
	price: number;
	sku: string;
	stockQuantity?: number;
	// category?: string; // Trường cũ, bỏ đi
	categoryId?: string; // TRƯỜNG MỚI để lưu ID của category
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

	constructor(
		// Inject CategoriesService. forwardRef is used to handle potential circular dependencies.
		@Inject(forwardRef(() => CategoriesService))
		private readonly categoriesService: CategoriesService,
	) {
	}

	// Hàm helper để map Product (dữ liệu nội bộ) sang ProductDto (dữ liệu trả về)
	// và lấy thông tin category
	private async mapProductToDto(product: Product): Promise<ProductDto> {
		let categoryInfo: { id: string; name: string; /* slug?: string; */ } | undefined = undefined;

		if (product.categoryId) {
			try {
				// Giả sử CategoriesService.findOne có thể tìm bằng ID
				const category = await this.categoriesService.findOne(product.categoryId);
				if (category) {
					// Bạn có thể chọn chỉ lấy id và name, hoặc toàn bộ CategoryDto
					categoryInfo = { id: category.id, name: category.name };
				}
			} catch (error) {
				// Ghi log cảnh báo nếu không tìm thấy category, nhưng vẫn trả về sản phẩm
				console.warn(`Category with ID "${product.categoryId}" not found for product "${product.name}" (ID: ${product.id}).`);
			}
		}

		// Giả sử ProductDto của bạn đã được cập nhật để có trường 'category' (object)
		// hoặc 'categoryName' (string)
		const productDto = new ProductDto({
			...product, // Spread các thuộc tính của product (dữ liệu nội bộ)
			// categoryId: product.categoryId, // Vẫn giữ categoryId nếu ProductDto có
			category: categoryInfo?.name, // Lấy tên danh mục dưới dạng chuỗi (string | undefined)
			// categoryName: categoryInfo?.name, // Nếu ProductDto chỉ có categoryName là string
		});
		return productDto;
	}


	async create(createProductDto: CreateProductDto): Promise<ProductDto> {
		const { sku, categoryId } = createProductDto; // Lấy categoryId từ DTO
		const existingProductBySku = this.products.find(p => p.sku.toLowerCase() === sku.toLowerCase());
		if (existingProductBySku) {
			throw new ConflictException(`Sản phẩm với SKU "${sku}" đã tồn tại.`);
		}

		// Kiểm tra categoryId có hợp lệ không (nếu được cung cấp)
		if (categoryId) {
			const categoryExists = await this.categoriesService.checkCategoryExists(categoryId);
			if (!categoryExists) {
				throw new BadRequestException(`Danh mục với ID "${categoryId}" không tồn tại.`);
			}
		}

		const newProductInternal: Product = { // Tạo đối tượng Product nội bộ
			id: uuidv4(),
			name: createProductDto.name,
			description: createProductDto.description,
			price: createProductDto.price,
			sku: createProductDto.sku,
			stockQuantity: createProductDto.stockQuantity ?? 0,
			categoryId: createProductDto.categoryId, // Lưu categoryId
			tags: createProductDto.tags,
			images: createProductDto.images,
			weight: createProductDto.weight,
			dimensions: createProductDto.dimensions,
			isActive: createProductDto.isActive ?? true,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.products.push(newProductInternal);
		return this.mapProductToDto(newProductInternal); // Map sang DTO trước khi trả về
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		categoryId?: string, // Thay 'category' bằng 'categoryId'
		sortBy?: string,
		sortOrder: 'asc' | 'desc' = 'desc',
	): Promise<PaginatedProductResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));

		let filteredProducts = [...this.products];

		if (search) {
			const searchTerm = search.toLowerCase();
			filteredProducts = filteredProducts.filter(product =>
				product.name.toLowerCase().includes(searchTerm) ||
				product.sku.toLowerCase().includes(searchTerm) ||
				(product.description && product.description.toLowerCase().includes(searchTerm)) ||
				(product.tags && product.tags.some(tag => tag.toLowerCase().includes(searchTerm))),
			);
		}

		// Lọc theo categoryId
		if (categoryId) {
			filteredProducts = filteredProducts.filter(product => product.categoryId === categoryId);
		}

		// Sắp xếp sản phẩm
		if (sortBy) {
			filteredProducts.sort((a, b) => {
				let valA = a[sortBy];
				let valB = b[sortBy];

				if (typeof valA === 'string') valA = valA.toLowerCase();
				if (typeof valB === 'string') valB = valB.toLowerCase();
				// Thêm xử lý cho kiểu Date nếu cần
				if (valA instanceof Date && valB instanceof Date) {
					return sortOrder === 'asc' ? valA.getTime() - valB.getTime() : valB.getTime() - valA.getTime();
				}


				if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
				if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
				return 0;
			});
		} else {
			// Mặc định sắp xếp theo ngày tạo mới nhất nếu không có sortBy
			filteredProducts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
		}

		const total = filteredProducts.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;

		const paginatedProductsDataInternal = filteredProducts.slice(skip, skip + sanitizedLimit);

		// Map từng sản phẩm sang DTO có thông tin category
		const productDtos = await Promise.all(
			paginatedProductsDataInternal.map(p => this.mapProductToDto(p)),
		);

		return {
			data: productDtos,
			meta: {
				total,
				page: sanitizedPage,
				limit: sanitizedLimit,
				totalPages,
			},
		};
	}

	async findOne(id: string): Promise<ProductDto> {
		const productInternal = this.products.find(p => p.id === id);
		if (!productInternal) {
			throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		}
		return this.mapProductToDto(productInternal); // Map sang DTO
	}

	async findOneBySku(sku: string): Promise<ProductDto | null> {
		const productInternal = this.products.find(p => p.sku.toLowerCase() === sku.toLowerCase());
		return productInternal ? this.mapProductToDto(productInternal) : null; // Map sang DTO
	}

	async update(id: string, updateProductDto: UpdateProductDto): Promise<ProductDto> { // Sửa kiểu trả về
		const productIndex = this.products.findIndex(p => p.id === id);
		if (productIndex === -1) {
			throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		}

		// Kiểm tra categoryId mới (nếu có)
		if (updateProductDto.categoryId !== undefined) { // Cho phép gỡ categoryId bằng cách truyền null
			if (updateProductDto.categoryId !== null) {
				const categoryExists = await this.categoriesService.checkCategoryExists(updateProductDto.categoryId);
				if (!categoryExists) {
					throw new BadRequestException(`Danh mục với ID "${updateProductDto.categoryId}" không tồn tại.`);
				}
			}
		}

		if (updateProductDto.sku) {
			const SkuToUpdate = updateProductDto.sku.toLowerCase();
			const existingProductWithNewSku = this.products.find(
				p => p.sku.toLowerCase() === SkuToUpdate && p.id !== id,
			);
			if (existingProductWithNewSku) {
				throw new ConflictException(`Một sản phẩm khác với SKU "${updateProductDto.sku}" đã tồn tại.`);
			}
		}

		const updatedProductDataInternal = { ...this.products[productIndex] };

		Object.keys(updateProductDto).forEach(key => {
			if (updateProductDto[key] !== undefined) {
				updatedProductDataInternal[key] = updateProductDto[key];
			}
		});
		updatedProductDataInternal.updatedAt = new Date();

		this.products[productIndex] = updatedProductDataInternal;
		return this.mapProductToDto(this.products[productIndex]); // Map sang DTO
	}

	async remove(id: string): Promise<void> {
		const productIndex = this.products.findIndex(p => p.id === id);
		if (productIndex === -1) {
			throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		}
		this.products.splice(productIndex, 1);
	}
}
