import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { ProductsService } from '@ecommerce-production/production.service';
import { defaultProductsData } from '@ecommerce-production/data/default-products.data';
import { CreateProductDto } from '@ecommerce-production/dto/create-production.dto';
import { CategoriesService } from '@ecommerce-category/categories.service';
import { AttributesService } from '@ecommerce-attributes/attributes.service';
import { TagsService } from '@ecommerce-tags/tags.service';
import { LabelsService } from '@ecommerce-labels/labels.service';

@Injectable()
export class ProductsSeederService {
	private readonly logger = new Logger(ProductsSeederService.name);


	constructor(
		private readonly productsService: ProductsService,
		@Inject(forwardRef(() => CategoriesService))
		private readonly categoriesService: CategoriesService,
		@Inject(forwardRef(() => AttributesService))
		private readonly attributesService: AttributesService,
		@Inject(forwardRef(() => TagsService))
		private readonly tagsService: TagsService,
		@Inject(forwardRef(() => LabelsService)) // <<< INJECT LABELSSERVICE
		private readonly labelsService: LabelsService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding sản phẩm...');

		for (const productSeedData of defaultProductsData) {
			try {
				// Kiểm tra sản phẩm bằng SKU để tránh trùng lặp
				const existingProduct = await this.productsService.findOneBySku(productSeedData.sku);
				if (existingProduct) {
					this.logger.log(`Sản phẩm với SKU "${productSeedData.sku}" đã tồn tại. Bỏ qua.`);
					continue; // Chuyển sang sản phẩm tiếp theo
				}

				// Lấy categoryId thực tế từ slug
				let actualCategoryId: string | undefined = undefined;
				if (productSeedData.categoryId) { // categoryId trong defaultProductsData bây giờ là slug
					const categorySlug = productSeedData.categoryId;
					try {
						const foundCategory = await this.categoriesService.findOne(categorySlug); // Tìm bằng slug
						if (foundCategory) {
							actualCategoryId = foundCategory.id; // Lấy ID UUID thực tế
						} else {
							this.logger.warn(`Không tìm thấy danh mục với slug "${categorySlug}" cho sản phẩm "${productSeedData.name}". Sản phẩm sẽ được tạo không có categoryId.`);
						}
					} catch (error) {
						// Lỗi có thể xảy ra nếu findOne ném NotFoundException, nhưng chúng ta đã bắt ở trên
						this.logger.warn(`Lỗi khi tìm danh mục với slug "${categorySlug}" cho sản phẩm "${productSeedData.name}": ${error.message}. Sản phẩm sẽ được tạo không có categoryId.`);
					}
				}

				// Tạo đối tượng CreateProductDto cuối cùng với actualCategoryId
				const productToCreate: CreateProductDto = {
					...productSeedData, // Lấy tất cả các trường từ dữ liệu seed
					categoryId: actualCategoryId, // Ghi đè categoryId bằng ID UUID thực tế (hoặc undefined)
				};

				await this.productsService.create(productToCreate);
				this.logger.log(`Đã seed thành công sản phẩm: ${productToCreate.name} (SKU: ${productToCreate.sku})${actualCategoryId ? ` với categoryId: ${actualCategoryId}` : ''}.`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding sản phẩm "${productSeedData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding sản phẩm đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả sản phẩm...');
		const products = (await this.productsService.findAll({})).data;
		for (const product of products) {
			try {
				await this.productsService.remove(product.id);
				this.logger.log(`Đã xóa sản phẩm "${product.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa sản phẩm ID "${product.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả sản phẩm.');
	}
}
