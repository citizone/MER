import {
	Injectable,
	NotFoundException,
	ConflictException,
	BadRequestException,
	Inject,
	forwardRef,
} from '@nestjs/common';
import { CreateDiscountDto, DiscountType, DiscountScope } from '@ecommerce-discounts/dto/create-discount.dto';
import { UpdateDiscountDto } from '@ecommerce-discounts/dto/update-discount.dto';
import { DiscountDto, DiscountProductInfoDto, DiscountCategoryInfoDto } from '@ecommerce-discounts/dto/discount.dto';
import { PaginatedDiscountResponseDto } from '@ecommerce-discounts/dto/paginated-discount-response.dto';
import { ProductsService } from '@ecommerce-production/production.service';
import { CategoriesService as EcommerceCategoriesService } from '@ecommerce-category/categories.service';
import { v4 as uuidv4 } from 'uuid';

interface Discount {
	id: string;
	name: string;
	description?: string;
	type: DiscountType;
	value: number;
	maxDiscountAmount?: number;
	code?: string;
	startDate: Date;
	endDate?: Date;
	usageLimit?: number;
	timesUsed: number; // Theo dõi số lần đã sử dụng
	minimumOrderValue?: number;
	scope: DiscountScope;
	productIds?: string[]; // Lưu ID của sản phẩm
	categoryIds?: string[]; // Lưu ID của danh mục
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class DiscountsService {
	private discounts: Discount[] = [];

	constructor(
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
		@Inject(forwardRef(() => EcommerceCategoriesService))
		private readonly categoriesService: EcommerceCategoriesService,
	) {
	}

	private async mapDiscountToDto(discount: Discount): Promise<DiscountDto> {
		let appliedProducts: DiscountProductInfoDto[] | undefined = undefined;
		if (discount.scope === DiscountScope.SPECIFIC_PRODUCTS && discount.productIds && discount.productIds.length > 0) {
			const products = await Promise.all(
				discount.productIds.map(id => this.productsService.findOne(id).catch(() => null)),
			);
			appliedProducts = products.filter(p => p !== null).map(p => ({ id: p!.id, name: p!.name, sku: p!.sku }));
		}

		let appliedCategories: DiscountCategoryInfoDto[] | undefined = undefined;
		if (discount.scope === DiscountScope.SPECIFIC_CATEGORIES && discount.categoryIds && discount.categoryIds.length > 0) {
			const categories = await Promise.all(
				discount.categoryIds.map(id => this.categoriesService.findOne(id).catch(() => null)),
			);
			appliedCategories = categories.filter(c => c !== null).map(c => ({
				id: c!.id,
				name: c!.name,
				slug: c!.slug,
			}));
		}

		return new DiscountDto({
			...discount,
			appliedProducts,
			appliedCategories,
		});
	}

	async create(createDto: CreateDiscountDto): Promise<DiscountDto> {
		if (createDto.code) {
			const existingByCode = this.discounts.find(d => d.code?.toLowerCase() === createDto.code!.toLowerCase());
			if (existingByCode) {
				throw new ConflictException(`Mã giảm giá "${createDto.code}" đã tồn tại.`);
			}
		}
		if (createDto.type === DiscountType.PERCENTAGE && createDto.value > 100) {
			throw new BadRequestException('Giá trị giảm giá theo phần trăm không được vượt quá 100.');
		}
		if (createDto.endDate && new Date(createDto.startDate) >= new Date(createDto.endDate)) {
			throw new BadRequestException('Ngày kết thúc phải sau ngày bắt đầu.');
		}

		// Validate productIds/categoryIds if scope requires them
		if (createDto.scope === DiscountScope.SPECIFIC_PRODUCTS) {
			if (!createDto.productIds || createDto.productIds.length === 0) {
				throw new BadRequestException('Cần cung cấp productIds khi phạm vi là specific_products.');
			}
			for (const pId of createDto.productIds) {
				try {
					await this.productsService.findOne(pId);
				} catch (e) {
					throw new BadRequestException(`Sản phẩm với ID "${pId}" không tồn tại.`);
				}
			}
		}
		if (createDto.scope === DiscountScope.SPECIFIC_CATEGORIES) {
			if (!createDto.categoryIds || createDto.categoryIds.length === 0) {
				throw new BadRequestException('Cần cung cấp categoryIds khi phạm vi là specific_categories.');
			}
			for (const cId of createDto.categoryIds) {
				try {
					await this.categoriesService.findOne(cId);
				} catch (e) {
					throw new BadRequestException(`Danh mục với ID "${cId}" không tồn tại.`);
				}
			}
		}


		const newDiscount: Discount = {
			id: uuidv4(),
			...createDto,
			productIds: createDto.scope === DiscountScope.SPECIFIC_PRODUCTS ? createDto.productIds : undefined,
			categoryIds: createDto.scope === DiscountScope.SPECIFIC_CATEGORIES ? createDto.categoryIds : undefined,
			timesUsed: 0,
			isActive: createDto.isActive ?? true,
			scope: createDto.scope ?? DiscountScope.ALL_PRODUCTS,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.discounts.push(newDiscount);
		return this.mapDiscountToDto(newDiscount);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		isActive?: boolean,
		code?: string,
		type?: DiscountType,
	): Promise<PaginatedDiscountResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.discounts];

		if (isActive !== undefined) {
			filtered = filtered.filter(d => d.isActive === isActive);
		}
		if (code) {
			filtered = filtered.filter(d => d.code?.toLowerCase().includes(code.toLowerCase()));
		}
		if (type) {
			filtered = filtered.filter(d => d.type === type);
		}

		// Sắp xếp theo ngày tạo mới nhất
		filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
		const data = await Promise.all(dataInternal.map(d => this.mapDiscountToDto(d)));


		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(id: string): Promise<DiscountDto> {
		const discountInternal = this.discounts.find(d => d.id === id);
		if (!discountInternal) {
			throw new NotFoundException(`Chương trình giảm giá với ID "${id}" không tìm thấy.`);
		}
		return this.mapDiscountToDto(discountInternal);
	}

	async findByCode(code: string): Promise<DiscountDto | null> {
		const discountInternal = this.discounts.find(d => d.code?.toLowerCase() === code.toLowerCase() && d.isActive);
		if (!discountInternal) return null;
		// (Nâng cao) Kiểm tra thêm endDate, usageLimit
		if (discountInternal.endDate && new Date(discountInternal.endDate) < new Date()) return null; // Hết hạn
		if (discountInternal.usageLimit && discountInternal.timesUsed >= discountInternal.usageLimit) return null; // Hết lượt dùng

		return this.mapDiscountToDto(discountInternal);
	}

	async update(id: string, updateDto: UpdateDiscountDto): Promise<DiscountDto> {
		const index = this.discounts.findIndex(d => d.id === id);
		if (index === -1) {
			throw new NotFoundException(`Chương trình giảm giá với ID "${id}" không tìm thấy.`);
		}

		const discountToUpdate = { ...this.discounts[index] };

		// Không cho phép thay đổi type, value, code sau khi tạo để đơn giản
		if (updateDto.name !== undefined) discountToUpdate.name = updateDto.name;
		if (updateDto.description !== undefined) discountToUpdate.description = updateDto.description;
		if (updateDto.startDate !== undefined) discountToUpdate.startDate = new Date(updateDto.startDate);
		if (updateDto.endDate !== undefined) discountToUpdate.endDate = updateDto.endDate ? new Date(updateDto.endDate) : undefined;
		if (updateDto.maxDiscountAmount !== undefined) discountToUpdate.maxDiscountAmount = updateDto.maxDiscountAmount;
		if (updateDto.usageLimit !== undefined) discountToUpdate.usageLimit = updateDto.usageLimit;
		if (updateDto.minimumOrderValue !== undefined) discountToUpdate.minimumOrderValue = updateDto.minimumOrderValue;
		if (updateDto.isActive !== undefined) discountToUpdate.isActive = updateDto.isActive;

		if (updateDto.scope !== undefined) {
			discountToUpdate.scope = updateDto.scope;
			// Reset productIds/categoryIds nếu scope thay đổi
			if (updateDto.scope !== DiscountScope.SPECIFIC_PRODUCTS) discountToUpdate.productIds = undefined;
			if (updateDto.scope !== DiscountScope.SPECIFIC_CATEGORIES) discountToUpdate.categoryIds = undefined;
		}

		if (updateDto.scope === DiscountScope.SPECIFIC_PRODUCTS || (discountToUpdate.scope === DiscountScope.SPECIFIC_PRODUCTS && updateDto.productIds !== undefined)) {
			if (!updateDto.productIds || updateDto.productIds.length === 0) {
				if (updateDto.scope === DiscountScope.SPECIFIC_PRODUCTS) throw new BadRequestException('Cần cung cấp productIds khi phạm vi là specific_products.');
				discountToUpdate.productIds = []; // Xóa nếu gửi mảng rỗng
			} else {
				for (const pId of updateDto.productIds) {
					try {
						await this.productsService.findOne(pId);
					} catch (e) {
						throw new BadRequestException(`Sản phẩm với ID "${pId}" không tồn tại.`);
					}
				}
				discountToUpdate.productIds = updateDto.productIds;
			}
		}
		if (updateDto.scope === DiscountScope.SPECIFIC_CATEGORIES || (discountToUpdate.scope === DiscountScope.SPECIFIC_CATEGORIES && updateDto.categoryIds !== undefined)) {
			if (!updateDto.categoryIds || updateDto.categoryIds.length === 0) {
				if (updateDto.scope === DiscountScope.SPECIFIC_CATEGORIES) throw new BadRequestException('Cần cung cấp categoryIds khi phạm vi là specific_categories.');
				discountToUpdate.categoryIds = []; // Xóa nếu gửi mảng rỗng
			} else {
				for (const cId of updateDto.categoryIds) {
					try {
						await this.categoriesService.findOne(cId);
					} catch (e) {
						throw new BadRequestException(`Danh mục với ID "${cId}" không tồn tại.`);
					}
				}
				discountToUpdate.categoryIds = updateDto.categoryIds;
			}
		}


		discountToUpdate.updatedAt = new Date();
		this.discounts[index] = discountToUpdate;
		return this.mapDiscountToDto(discountToUpdate);
	}

	async incrementUsage(id: string): Promise<void> {
		const index = this.discounts.findIndex(d => d.id === id);
		if (index !== -1) {
			this.discounts[index].timesUsed += 1;
			this.discounts[index].updatedAt = new Date();
		}
	}

	async remove(id: string): Promise<void> {
		const index = this.discounts.findIndex(d => d.id === id);
		if (index === -1) {
			throw new NotFoundException(`Chương trình giảm giá với ID "${id}" không tìm thấy.`);
		}
		this.discounts.splice(index, 1);
	}

	// Phương thức để kiểm tra và áp dụng giảm giá cho một sản phẩm cụ thể / giỏ hàng
	// Sẽ phức tạp hơn và cần thông tin giỏ hàng, sản phẩm
	// async applyDiscountToProduct(productId: string, discountCode?: string): Promise<{ discountedPrice: number, discountApplied: DiscountDto | null }> {
	//     // ... logic ...
	// }
}
