import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { CollectionsService } from '@ecommerce-collections/collections.service';
import { defaultEcommerceCollectionsData } from '@ecommerce-collections/data/default-collections.data';
import { ProductsService } from '@ecommerce-production/production.service';
import { CreateCollectionDto } from '@ecommerce-collections/dto/create-collection.dto';

@Injectable()
export class CollectionsSeederService {
	private readonly logger = new Logger(CollectionsSeederService.name);

	constructor(
		private readonly collectionsService: CollectionsService,
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding bộ sưu tập (ecommerce)...');
		if (!this.productsService) {
			this.logger.error('ProductsService chưa được inject. Bỏ qua seeding bộ sưu tập.');
			return;
		}

		for (const collectionSeed of defaultEcommerceCollectionsData) {
			try {
				const existingCollection = await this.collectionsService.findOne(collectionSeed.slug || this.collectionsService['generateSlug'](collectionSeed.name))
					.catch(() => null);
				if (existingCollection) {
					this.logger.log(`Bộ sưu tập "${collectionSeed.name}" (slug: ${existingCollection.slug}) đã tồn tại. Bỏ qua.`);
					continue;
				}

				let actualProductIds: string[] = [];
				if (collectionSeed.productSkus && collectionSeed.productSkus.length > 0) {
					const foundProducts = await Promise.all(
						collectionSeed.productSkus.map(sku => this.productsService.findOneBySku(sku).catch(() => null)),
					);
					actualProductIds = foundProducts.filter(p => p !== null).map(p => p!.id);
					if (actualProductIds.length !== collectionSeed.productSkus.length) {
						this.logger.warn(`Một vài SKU sản phẩm không tìm thấy cho bộ sưu tập "${collectionSeed.name}".`);
					}
				}

				const collectionToCreate: CreateCollectionDto = {
					name: collectionSeed.name,
					slug: collectionSeed.slug,
					description: collectionSeed.description,
					imageUrl: collectionSeed.imageUrl,
					productIds: actualProductIds,
					isActive: collectionSeed.isActive,
				};

				await this.collectionsService.create(collectionToCreate);
				this.logger.log(`Đã seed thành công bộ sưu tập: ${collectionToCreate.name}.`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding bộ sưu tập "${collectionSeed.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding bộ sưu tập (ecommerce) đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả bộ sưu tập (ecommerce)...');
		const result = await this.collectionsService.findAll(1, 10000);
		for (const collection of result.data) {
			try {
				await this.collectionsService.remove(collection.id);
				this.logger.log(`Đã xóa bộ sưu tập "${collection.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa bộ sưu tập ID "${collection.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả bộ sưu tập (ecommerce).');
	}
}
