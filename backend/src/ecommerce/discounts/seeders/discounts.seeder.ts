import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { DiscountsService } from '@ecommerce-discounts/discounts.service';
import { defaultDiscountsData } from '@ecommerce-discounts/data/default-discounts.data';
import { ProductsService } from '@ecommerce-production/production.service';
import { CategoriesService as EcommerceCategoriesService } from '@ecommerce-category/categories.service';
import { CreateDiscountDto } from '@ecommerce-discounts/dto/create-discount.dto';

@Injectable()
export class DiscountsSeederService {
	private readonly logger = new Logger(DiscountsSeederService.name);

	constructor(
		private readonly discountsService: DiscountsService,
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
		@Inject(forwardRef(() => EcommerceCategoriesService))
		private readonly categoriesService: EcommerceCategoriesService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding chương trình giảm giá...');
		if (!this.productsService || !this.categoriesService) {
			this.logger.error('ProductsService hoặc CategoriesService chưa được inject. Bỏ qua seeding giảm giá.');
			return;
		}

		for (const discountSeed of defaultDiscountsData) {
			try {
				if (discountSeed.code) {
					const existingDiscount = await this.discountsService.findByCode(discountSeed.code)
						.catch(() => null);
					if (existingDiscount && existingDiscount.name === discountSeed.name) { // Kiểm tra thêm tên để tránh trùng lặp nếu code được tái sử dụng cho event khác
						this.logger.log(`Chương trình giảm giá với mã "${discountSeed.code}" và tên "${discountSeed.name}" đã tồn tại. Bỏ qua.`);
						continue;
					}
				} else {
					// Nếu không có code, có thể kiểm tra trùng lặp dựa trên name và scope/type/value
					// Để đơn giản, ở đây sẽ tạo nếu không có code
				}


				let actualProductIds: string[] | undefined = undefined;
				if (discountSeed.scope === 'specific_products' && discountSeed.productSkus && discountSeed.productSkus.length > 0) {
					const foundProducts = await Promise.all(
						discountSeed.productSkus.map(sku => this.productsService.findOneBySku(sku).catch(() => null)),
					);
					actualProductIds = foundProducts.filter(p => p !== null).map(p => p!.id);
					if (actualProductIds.length !== discountSeed.productSkus.length) {
						this.logger.warn(`Một vài SKU sản phẩm không tìm thấy cho giảm giá "${discountSeed.name}".`);
					}
				}

				let actualCategoryIds: string[] | undefined = undefined;
				if (discountSeed.scope === 'specific_categories' && discountSeed.categorySlugs && discountSeed.categorySlugs.length > 0) {
					const foundCategories = await Promise.all(
						discountSeed.categorySlugs.map(slug => this.categoriesService.findOne(slug).catch(() => null)),
					);
					actualCategoryIds = foundCategories.filter(c => c !== null).map(c => c!.id);
					if (actualCategoryIds.length !== discountSeed.categorySlugs.length) {
						this.logger.warn(`Một vài slug danh mục không tìm thấy cho giảm giá "${discountSeed.name}".`);
					}
				}

				const discountToCreate: CreateDiscountDto = {
					name: discountSeed.name,
					description: discountSeed.description,
					type: discountSeed.type,
					value: discountSeed.value,
					maxDiscountAmount: discountSeed.maxDiscountAmount,
					code: discountSeed.code,
					startDate: discountSeed.startDate,
					endDate: discountSeed.endDate,
					usageLimit: discountSeed.usageLimit,
					minimumOrderValue: discountSeed.minimumOrderValue,
					scope: discountSeed.scope,
					productIds: actualProductIds,
					categoryIds: actualCategoryIds,
					isActive: discountSeed.isActive,
				};

				await this.discountsService.create(discountToCreate);
				this.logger.log(`Đã seed thành công giảm giá: ${discountToCreate.name}${discountToCreate.code ? ` (Code: ${discountToCreate.code})` : ''}.`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding giảm giá "${discountSeed.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding chương trình giảm giá đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả chương trình giảm giá...');
		const result = await this.discountsService.findAll(1, 10000);
		for (const discount of result.data) {
			try {
				await this.discountsService.remove(discount.id);
				this.logger.log(`Đã xóa giảm giá "${discount.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa giảm giá ID "${discount.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả chương trình giảm giá.');
	}
}
