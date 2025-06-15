import {
	BadRequestException,
	ConflictException,
	forwardRef,
	Inject,
	Injectable,
	Logger,
	NotFoundException,
} from '@nestjs/common';
import { CreateCollectionDto } from '@ecommerce-collections/dto/create-collection.dto';
import { UpdateCollectionDto } from '@ecommerce-collections/dto/update-collection.dto';
import { CollectionDto, CollectionProductInfoDto } from '@ecommerce-collections/dto/collection.dto';
import { PaginatedCollectionResponseDto } from '@ecommerce-collections/dto/paginated-collection-response.dto';
import { ProductsService } from '@ecommerce-production/production.service';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

interface Collection {
	id: string;
	name: string;
	slug: string;
	description?: string;
	imageUrl?: string;
	productIds: string[]; // Mảng các Product ID
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class CollectionsService {
	private readonly logger = new Logger(CollectionsService.name);
	private collections: Collection[] = [];

	constructor(
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
	) {
	}

	private generateSlug(name: string): string {
		return slugify(name, { lower: true, strict: true, trim: true, replacement: '-' });
	}

	private async mapCollectionToDto(collection: Collection): Promise<CollectionDto> {
		let productsInfo: CollectionProductInfoDto[] = [];
		if (collection.productIds && collection.productIds.length > 0) {
			const productPromises = collection.productIds.map(async (productId) => {
				try {
					const product = await this.productsService.findOne(productId); // Assuming findOne returns ProductDto or similar
					if (product) {
						return {
							id: product.id,
							name: product.name,
							sku: product.sku,
							// Lấy ảnh đầu tiên của sản phẩm làm ảnh đại diện cho sản phẩm trong collection
							imageUrl: product.images && product.images.length > 0 ? product.images[0].url : undefined,
						};
					}
				} catch (error) {
					this.logger.warn(`Product with ID "${productId}" in collection "${collection.name}" not found during DTO mapping.`);
				}
				return null; // Trả về null nếu không tìm thấy sản phẩm
			});
			productsInfo = (await Promise.all(productPromises)).filter(p => p !== null) as CollectionProductInfoDto[];
		}

		return new CollectionDto({
			...collection,
			productCount: collection.productIds.length,
			products: productsInfo,
		});
	}

	async create(createDto: CreateCollectionDto): Promise<CollectionDto> {
		const { name, productIds } = createDto;
		let slug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(name);

		if (this.collections.find(c => c.slug === slug)) {
			slug = `${slug}-${Math.random().toString(36).substring(2, 7)}`;
		}
		if (this.collections.find(c => c.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Bộ sưu tập với tên "${name}" đã tồn tại.`);
		}

		// Validate productIds
		if (productIds && productIds.length > 0) {
			for (const productId of productIds) {
				const productExists = await this.productsService.findOne(productId).catch(() => null);
				if (!productExists) {
					throw new BadRequestException(`Sản phẩm với ID "${productId}" không tồn tại.`);
				}
			}
		}

		const newCollection: Collection = {
			id: uuidv4(),
			name,
			slug,
			description: createDto.description,
			imageUrl: createDto.imageUrl,
			productIds: productIds || [],
			isActive: createDto.isActive ?? true,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.collections.push(newCollection);
		return this.mapCollectionToDto(newCollection);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		isActive?: boolean,
	): Promise<PaginatedCollectionResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.collections];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(collection =>
				collection.name.toLowerCase().includes(searchTerm) ||
				collection.slug.toLowerCase().includes(searchTerm) ||
				(collection.description && collection.description.toLowerCase().includes(searchTerm)),
			);
		}
		if (isActive !== undefined) {
			filtered = filtered.filter(collection => collection.isActive === isActive);
		}

		filtered.sort((a, b) => a.name.localeCompare(b.name)); // Sắp xếp theo tên

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
		const data = await Promise.all(dataInternal.map(c => this.mapCollectionToDto(c)));

		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrSlug: string): Promise<CollectionDto> {
		const collectionInternal = this.collections.find(c => c.id === idOrSlug || c.slug === idOrSlug);
		if (!collectionInternal) {
			throw new NotFoundException(`Bộ sưu tập với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return this.mapCollectionToDto(collectionInternal);
	}

	async update(id: string, updateDto: UpdateCollectionDto): Promise<CollectionDto> {
		const index = this.collections.findIndex(c => c.id === id);
		if (index === -1) {
			throw new NotFoundException(`Bộ sưu tập với ID "${id}" không tìm thấy.`);
		}

		const collectionToUpdate = { ...this.collections[index] };

		if (updateDto.name && updateDto.name.toLowerCase() !== collectionToUpdate.name.toLowerCase()) {
			if (this.collections.find(c => c.name.toLowerCase() === updateDto.name!.toLowerCase() && c.id !== id)) {
				throw new ConflictException(`Bộ sưu tập với tên "${updateDto.name}" đã tồn tại.`);
			}
			collectionToUpdate.name = updateDto.name;
			if (!updateDto.slug) collectionToUpdate.slug = this.generateSlug(updateDto.name);
		}

		if (updateDto.slug && updateDto.slug !== collectionToUpdate.slug) {
			const newSlug = this.generateSlug(updateDto.slug);
			if (this.collections.find(c => c.slug === newSlug && c.id !== id)) {
				throw new ConflictException(`Bộ sưu tập với slug "${newSlug}" đã tồn tại.`);
			}
			collectionToUpdate.slug = newSlug;
		}

		if (updateDto.description !== undefined) collectionToUpdate.description = updateDto.description;
		if (updateDto.imageUrl !== undefined) collectionToUpdate.imageUrl = updateDto.imageUrl;
		if (updateDto.isActive !== undefined) collectionToUpdate.isActive = updateDto.isActive;

		if (updateDto.productIds !== undefined) {
			if (updateDto.productIds.length > 0) {
				for (const productId of updateDto.productIds) {
					const productExists = await this.productsService.findOne(productId).catch(() => null);
					if (!productExists) {
						throw new BadRequestException(`Sản phẩm với ID "${productId}" trong danh sách cập nhật không tồn tại.`);
					}
				}
			}
			collectionToUpdate.productIds = updateDto.productIds;
		}

		collectionToUpdate.updatedAt = new Date();
		this.collections[index] = collectionToUpdate;
		return this.mapCollectionToDto(collectionToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.collections.findIndex(c => c.id === id);
		if (index === -1) {
			throw new NotFoundException(`Bộ sưu tập với ID "${id}" không tìm thấy.`);
		}
		this.collections.splice(index, 1);
	}

	// (Tùy chọn) Các phương thức quản lý sản phẩm trong bộ sưu tập
	async addProductToCollection(collectionId: string, productId: string): Promise<CollectionDto> {
		const productExists = await this.productsService.findOne(productId).catch(() => null);
		if (!productExists) throw new BadRequestException(`Sản phẩm ID "${productId}" không tồn tại.`);

		const collection = this.collections.find(c => c.id === collectionId);
		if (!collection) throw new NotFoundException(`Bộ sưu tập ID "${collectionId}" không tìm thấy.`);

		if (!collection.productIds.includes(productId)) {
			collection.productIds.push(productId);
			collection.updatedAt = new Date();
		}
		return this.mapCollectionToDto(collection);
	}

	async removeProductFromCollection(collectionId: string, productId: string): Promise<CollectionDto> {
		const collection = this.collections.find(c => c.id === collectionId);
		if (!collection) throw new NotFoundException(`Bộ sưu tập ID "${collectionId}" không tìm thấy.`);

		const productIndex = collection.productIds.indexOf(productId);
		if (productIndex > -1) {
			collection.productIds.splice(productIndex, 1);
			collection.updatedAt = new Date();
		}
		return this.mapCollectionToDto(collection);
	}
}
