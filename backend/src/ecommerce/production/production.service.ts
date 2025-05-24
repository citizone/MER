import {
	BadRequestException,
	ConflictException,
	forwardRef,
	Inject,
	Injectable,
	NotFoundException,
} from '@nestjs/common';
import { CreateProductDto } from '@ecommerce-production/dto/create-production.dto';
import { UpdateProductDto } from '@ecommerce-production/dto/update-production.dto';
import { ProductDto } from '@ecommerce-production/dto/product.dto';
import { v4 as uuidv4 } from 'uuid';
import { PaginatedProductResponseDto } from '@ecommerce-production/dto/paginated-product-response.dto';
import { CategoriesService } from '@ecommerce-category/categories.service';
import { AttributesService } from '@ecommerce-attributes/attributes.service'; // <<< IMPORT ATTRIBUTESSERVICE
import { LabelsService as EcommerceLabelsService } from '@ecommerce-labels/labels.service'; // <<< IMPORT LABELSSERVICE
import { LabelDto } from '@ecommerce-labels/dto/label.dto'; // <<< IMPORT LABELDTO
import { TagDto as EcommerceTagDto } from '@ecommerce-tags/dto/tag.dto';
import { TagsService } from '@ecommerce-tags/tags.service';


// Interface nội bộ để định nghĩa cấu trúc Product trong store
interface Product {
	id: string;
	name: string;
	description?: string;
	price: number;
	sku: string;
	stockQuantity?: number;
	categoryId?: string; // Đã đổi từ category: string
	tags?: string[];
	tagIds?: string[];
	labelIds?: string[]; // <<< THÊM LABEL IDS (mảng các ID của Label)
	attributes?: Record<string, any>;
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
		@Inject(forwardRef(() => CategoriesService))
		private readonly categoriesService: CategoriesService,
		@Inject(forwardRef(() => AttributesService))
		private readonly attributesService: AttributesService,
		@Inject(forwardRef(() => TagsService))
		private readonly tagsService: TagsService,
		@Inject(forwardRef(() => EcommerceLabelsService)) // <<< INJECT LABELSSERVICE
		private readonly labelsService: EcommerceLabelsService,
	) {
	}

	private async validateAndProcessAttributes(attributesInput?: Record<string, any>): Promise<Record<string, any> | undefined> {
		if (!attributesInput || Object.keys(attributesInput).length === 0) {
			return undefined;
		}
		const attributeKeys = Object.keys(attributesInput);
		// Loại bỏ các key có giá trị null hoặc undefined trước khi kiểm tra sự tồn tại
		// Nếu bạn muốn null để xóa, logic này cần thay đổi ở phần update
		const validKeysToCheck = attributeKeys.filter(key => attributesInput[key] !== null && attributesInput[key] !== undefined);

		if (validKeysToCheck.length > 0) {
			const keysAreValid = await this.attributesService.checkAttributeKeysExist(validKeysToCheck);
			if (!keysAreValid) {
				const allDefinedAttributeObjects = await this.attributesService.findManyByKeys(validKeysToCheck);
				const definedKeys = allDefinedAttributeObjects.map(attr => attr.key);
				const invalidKeys = validKeysToCheck.filter(key => !definedKeys.includes(key));
				throw new BadRequestException(`Các khóa thuộc tính không hợp lệ: ${invalidKeys.join(', ')}. Vui lòng đảm bảo các khóa thuộc tính đã được định nghĩa.`);
			}
		}
		// Trả về object attributes gốc, logic update sẽ quyết định ghi đè hay merge
		return attributesInput;
	}

	private async mapProductToDto(product: Product): Promise<ProductDto> {
		let categoryDetails: { id: string; name: string; /* slug?: string; */ } | undefined = undefined;

		if (product.categoryId) {
			try {
				const category = await this.categoriesService.findOne(product.categoryId); // Tìm bằng ID
				if (category) {
					categoryDetails = { id: category.id, name: category.name };
				}
			} catch (error) {
				console.warn(`Category with ID "${product.categoryId}" not found for product "${product.name}" (ID: ${product.id}).`);
			}
		}

		// Giả định ProductDto có trường `category: { id: string; name: string; } | undefined`
		// và trường `attributes: Record<string, any> | undefined`
		return new ProductDto({
			...product,
			category: categoryDetails?.id, // Chỉ lấy ID của category
			attributes: product.attributes, // Đảm bảo attributes được truyền vào DTO
		});
	}


	async create(createProductDto: CreateProductDto): Promise<ProductDto> {
		const { sku, categoryId, attributes: inputAttributes } = createProductDto;
		if (this.products.find(p => p.sku.toLowerCase() === sku.toLowerCase())) {
			throw new ConflictException(`Sản phẩm với SKU "${sku}" đã tồn tại.`);
		}

		if (categoryId) {
			const categoryExists = await this.categoriesService.checkCategoryExists(categoryId);
			if (!categoryExists) {
				throw new BadRequestException(`Danh mục với ID "${categoryId}" không tồn tại.`);
			}
		}

		const processedAttributes = await this.validateAndProcessAttributes(inputAttributes);

		const newProductInternal: Product = {
			id: uuidv4(),
			name: createProductDto.name,
			description: createProductDto.description,
			price: createProductDto.price,
			sku: createProductDto.sku,
			categoryId: createProductDto.categoryId,
			attributes: processedAttributes,
			stockQuantity: createProductDto.stockQuantity ?? 0,
			isActive: createProductDto.isActive ?? true,
			tags: createProductDto.tags,
			images: createProductDto.images,
			weight: createProductDto.weight,
			dimensions: createProductDto.dimensions,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.products.push(newProductInternal);
		return this.mapProductToDto(newProductInternal);
	}


	async findAll(
		{ page = 1, limit = 10, search, categoryIdInput, sortBy, labelId = '', sortOrder = 'desc' }: {
			page?: number,
			limit?: number,
			search?: string,
			categoryIdInput?: string,
			labelId?: string | undefined,
			sortBy?: string | undefined,
			sortOrder?: 'asc' | 'desc'
		},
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

		if (categoryIdInput) { // Lọc theo categoryId
			filteredProducts = filteredProducts.filter(product => product.categoryId === categoryIdInput);
		}

		if (sortBy) {
			filteredProducts.sort((a, b) => {
				let valA = a[sortBy];
				let valB = b[sortBy];

				if (typeof valA === 'string') valA = valA.toLowerCase();
				if (typeof valB === 'string') valB = valB.toLowerCase();
				if (valA instanceof Date && valB instanceof Date) {
					return sortOrder === 'asc' ? valA.getTime() - valB.getTime() : valB.getTime() - valA.getTime();
				}
				if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
				if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
				return 0;
			});
		} else {
			filteredProducts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
		}

		const total = filteredProducts.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const paginatedProductsDataInternal = filteredProducts.slice(skip, skip + sanitizedLimit);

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
		if (!productInternal) throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		return this.mapProductToDto(productInternal);
	}

	async findOneBySku(sku: string): Promise<ProductDto | null> {
		const productInternal = this.products.find(p => p.sku.toLowerCase() === sku.toLowerCase());
		return productInternal ? this.mapProductToDto(productInternal) : null;
	}

	async update(id: string, updateProductDto: UpdateProductDto): Promise<ProductDto> {
		const productIndex = this.products.findIndex(p => p.id === id);
		if (productIndex === -1) {
			throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		}

		const productToUpdate = { ...this.products[productIndex] };

		// Cập nhật categoryId
		if (updateProductDto.categoryId !== undefined) {
			if (updateProductDto.categoryId === null) {
				productToUpdate.categoryId = undefined; // Gỡ sản phẩm khỏi danh mục
			} else {
				const categoryExists = await this.categoriesService.checkCategoryExists(updateProductDto.categoryId);
				if (!categoryExists) {
					throw new BadRequestException(`Danh mục với ID "${updateProductDto.categoryId}" không tồn tại.`);
				}
				productToUpdate.categoryId = updateProductDto.categoryId;
			}
		}

		// Cập nhật SKU (nếu có và khác SKU hiện tại)
		if (updateProductDto.sku && updateProductDto.sku.toLowerCase() !== productToUpdate.sku.toLowerCase()) {
			const SkuToUpdate = updateProductDto.sku.toLowerCase();
			if (this.products.find(p => p.sku.toLowerCase() === SkuToUpdate && p.id !== id)) {
				throw new ConflictException(`Một sản phẩm khác với SKU "${updateProductDto.sku}" đã tồn tại.`);
			}
			productToUpdate.sku = updateProductDto.sku;
		}

		// Xử lý cập nhật attributes
		if (updateProductDto.attributes !== undefined) {
			if (updateProductDto.attributes === null) { // Xóa tất cả attributes
				productToUpdate.attributes = undefined;
			} else {
				// Logic hiện tại là ghi đè toàn bộ object attributes.
				// Nếu muốn merge hoặc xóa từng attribute bằng cách gán giá trị null cho key,
				// bạn cần thay đổi logic ở đây và/hoặc trong validateAndProcessAttributes.
				// Ví dụ đơn giản: Ghi đè sau khi validate keys.
				productToUpdate.attributes = await this.validateAndProcessAttributes(updateProductDto.attributes);

				// Ví dụ logic merge (nếu muốn):
				// const currentAttributes = productToUpdate.attributes || {};
				// const validatedUpdateAttributes = await this.validateAndProcessAttributes(updateProductDto.attributes);
				// const mergedAttributes = { ...currentAttributes };
				// for (const key in validatedUpdateAttributes) {
				//    if (validatedUpdateAttributes[key] === null) {
				//        delete mergedAttributes[key]; // Xóa attribute nếu giá trị là null
				//    } else {
				//        mergedAttributes[key] = validatedUpdateAttributes[key];
				//    }
				// }
				// productToUpdate.attributes = Object.keys(mergedAttributes).length > 0 ? mergedAttributes : undefined;
			}
		}


		// Cập nhật các trường khác
		if (updateProductDto.name !== undefined) productToUpdate.name = updateProductDto.name;
		if (updateProductDto.description !== undefined) productToUpdate.description = updateProductDto.description;
		if (updateProductDto.price !== undefined) productToUpdate.price = updateProductDto.price;
		if (updateProductDto.stockQuantity !== undefined) productToUpdate.stockQuantity = updateProductDto.stockQuantity;
		if (updateProductDto.tags !== undefined) productToUpdate.tags = updateProductDto.tags;
		if (updateProductDto.images !== undefined) productToUpdate.images = updateProductDto.images;
		if (updateProductDto.weight !== undefined) productToUpdate.weight = updateProductDto.weight;
		if (updateProductDto.dimensions !== undefined) productToUpdate.dimensions = updateProductDto.dimensions;
		if (updateProductDto.isActive !== undefined) productToUpdate.isActive = updateProductDto.isActive;

		productToUpdate.updatedAt = new Date();
		this.products[productIndex] = productToUpdate;
		return this.mapProductToDto(productToUpdate);
	}

	async remove(id: string): Promise<void> {
		const productIndex = this.products.findIndex(p => p.id === id);
		if (productIndex === -1) {
			throw new NotFoundException(`Sản phẩm với ID "${id}" không tìm thấy.`);
		}
		this.products.splice(productIndex, 1);
	}
}