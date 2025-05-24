import { BadRequestException, forwardRef, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreateFlashSaleDto } from '@ecommerce-flash-sales/dto/create-flash-sale.dto';
import { DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';
import { UpdateFlashSaleDto } from '@ecommerce-flash-sales/dto/update-flash-sale.dto';
import { FlashSaleDto } from '@ecommerce-flash-sales/dto/flash-sale.dto';
import { PaginatedFlashSaleResponseDto } from '@ecommerce-flash-sales/dto/paginated-flash-sale-response.dto';
import { ProductsService } from '@ecommerce-production/production.service';
import { ProductDto } from '@ecommerce-production/dto/product.dto'; // To get original price
import { v4 as uuidv4 } from 'uuid';

interface FlashSaleProductStorage {
	productId: string;
	discountType: DiscountType;
	discountValue: number;
	flashSaleStock: number; // Số lượng dành cho flash sale
	maxQuantityPerUser?: number;
	soldQuantity: number; // Số lượng đã bán trong flash sale
}

interface FlashSaleEvent {
	id: string;
	name: string;
	description?: string;
	startDate: Date;
	endDate: Date;
	isActive: boolean;
	products: FlashSaleProductStorage[]; // Lưu trữ thông tin sản phẩm trong flash sale
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class FlashSalesService {
	private readonly logger = new Logger(FlashSalesService.name);
	private flashSales: FlashSaleEvent[] = [];

	constructor(
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
	) {
	}

	private calculateFlashSalePrice(originalPrice: number, discountType: DiscountType, discountValue: number): number {
		switch (discountType) {
			case DiscountType.PERCENTAGE:
				return Math.max(0, originalPrice - (originalPrice * discountValue / 100));
			case DiscountType.FIXED_AMOUNT:
				return Math.max(0, originalPrice - discountValue);
			// Case FIXED_PRICE đã bị loại bỏ khỏi DiscountType import từ Discounts.
			// Nếu bạn có FIXED_PRICE, logic sẽ là: return discountValue;
			default:
				this.logger.warn(`Unknown discount type: ${discountType} for flash sale price calculation.`);
				return originalPrice; // Hoặc ném lỗi
		}
	}

	private async mapFlashSaleToDto(event: FlashSaleEvent): Promise<FlashSaleDto> {
		const productDetailsList: Awaited<{
			productId: string;
			discountType: DiscountType;
			discountValue: number;
			flashSaleStock: number;
			maxQuantityPerUser?: number;
			soldQuantity: number;
			productName: string;
			productSku: string;
			originalPrice: number;
			flashSalePrice: number
		}>[] = await Promise.all(
			event.products.map(async (fsProduct) => {
				let productInfo: ProductDto | null = null;
				try {
					productInfo = await this.productsService.findOne(fsProduct.productId);
				} catch (e) {
					this.logger.warn(`Product with ID "${fsProduct.productId}" in flash sale "${event.name}" not found.`);
				}

				const originalPrice = productInfo?.price || 0; // Lấy giá gốc, hoặc 0 nếu không tìm thấy sản phẩm
				const flashSalePrice = this.calculateFlashSalePrice(originalPrice, fsProduct.discountType, fsProduct.discountValue);

				return {
					...fsProduct,
					productName: productInfo?.name || 'Sản phẩm không xác định',
					productSku: productInfo?.sku || 'N/A',
					originalPrice,
					flashSalePrice,
				};
			}),
		);

		return new FlashSaleDto({
			...event,
			products: productDetailsList,
		});
	}

	async create(createDto: CreateFlashSaleDto): Promise<FlashSaleDto> {
		if (new Date(createDto.startDate) >= new Date(createDto.endDate)) {
			throw new BadRequestException('Ngày kết thúc flash sale phải sau ngày bắt đầu.');
		}

		// (Tùy chọn) Kiểm tra trùng lặp tên flash sale trong khoảng thời gian nhất định
		// const overlappingSale = this.flashSales.find(fs =>
		//     fs.name.toLowerCase() === createDto.name.toLowerCase() &&
		//     // Logic kiểm tra khoảng thời gian chồng chéo
		// );
		// if (overlappingSale) {
		//     throw new ConflictException(`Flash sale với tên "${createDto.name}" đã tồn tại trong khoảng thời gian tương tự.`);
		// }

		const flashSaleProductsStorage: FlashSaleProductStorage[] = [];
		for (const pInput of createDto.products) {
			const product = await this.productsService.findOne(pInput.productId).catch(() => null);
			if (!product) {
				throw new BadRequestException(`Sản phẩm với ID "${pInput.productId}" không tồn tại.`);
			}
			// Kiểm tra logic giá trị giảm giá
			if (pInput.discountType === DiscountType.PERCENTAGE && (pInput.discountValue <= 0 || pInput.discountValue > 100)) {
				throw new BadRequestException(`Giá trị giảm giá phần trăm cho sản phẩm ID "${pInput.productId}" phải nằm trong khoảng (0, 100].`);
			}
			// Removed FIXED_PRICE check as it's not in the shared DiscountType enum
			// if (pInput.discountType === DiscountType.FIXED_PRICE && pInput.discountValue >= product.price) {
			//     this.logger.warn(`Giá flash sale cho sản phẩm ID "${pInput.productId}" (${pInput.discountValue}) cao hơn hoặc bằng giá gốc (${product.price}).`);
			// }
			if (pInput.discountType === DiscountType.FIXED_AMOUNT && pInput.discountValue >= product.price) {
				this.logger.warn(`Số tiền giảm giá cho sản phẩm ID "${pInput.productId}" (${pInput.discountValue}) cao hơn hoặc bằng giá gốc (${product.price}). Giá flash sale sẽ là 0.`);
			}


			flashSaleProductsStorage.push({
				productId: pInput.productId,
				discountType: pInput.discountType,
				discountValue: pInput.discountValue,
				flashSaleStock: pInput.flashSaleStock,
				maxQuantityPerUser: pInput.maxQuantityPerUser,
				soldQuantity: 0, // Ban đầu là 0
			});
		}

		const newFlashSaleEvent: FlashSaleEvent = {
			id: uuidv4(),
			name: createDto.name,
			description: createDto.description,
			startDate: new Date(createDto.startDate),
			endDate: new Date(createDto.endDate),
			isActive: createDto.isActive ?? false,
			products: flashSaleProductsStorage,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.flashSales.push(newFlashSaleEvent);
		return this.mapFlashSaleToDto(newFlashSaleEvent);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		status?: 'upcoming' | 'ongoing' | 'expired' | 'all', // 'all' or undefined to get all regardless of time
		isActive?: boolean,
	): Promise<PaginatedFlashSaleResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.flashSales];
		const now = new Date();

		if (isActive !== undefined) {
			filtered = filtered.filter(fs => fs.isActive === isActive);
		}

		if (status && status !== 'all') {
			filtered = filtered.filter(fs => {
				const start = new Date(fs.startDate);
				const end = new Date(fs.endDate);
				if (status === 'ongoing') return start <= now && end >= now;
				if (status === 'upcoming') return start > now;
				if (status === 'expired') return end < now;
				return false;
			});
		}

		filtered.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()); // Mới nhất lên đầu

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
		const data = await Promise.all(dataInternal.map(fs => this.mapFlashSaleToDto(fs)));

		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(id: string): Promise<FlashSaleDto> {
		const flashSaleInternal = this.flashSales.find(fs => fs.id === id);
		if (!flashSaleInternal) {
			throw new NotFoundException(`Sự kiện flash sale với ID "${id}" không tìm thấy.`);
		}
		return this.mapFlashSaleToDto(flashSaleInternal);
	}

	async update(id: string, updateDto: UpdateFlashSaleDto): Promise<FlashSaleDto> {
		const index = this.flashSales.findIndex(fs => fs.id === id);
		if (index === -1) {
			throw new NotFoundException(`Sự kiện flash sale với ID "${id}" không tìm thấy.`);
		}

		const saleToUpdate = { ...this.flashSales[index] };

		if (updateDto.name !== undefined) saleToUpdate.name = updateDto.name;
		if (updateDto.description !== undefined) saleToUpdate.description = updateDto.description;
		if (updateDto.startDate !== undefined) saleToUpdate.startDate = new Date(updateDto.startDate);
		if (updateDto.endDate !== undefined) saleToUpdate.endDate = new Date(updateDto.endDate);
		if (updateDto.isActive !== undefined) saleToUpdate.isActive = updateDto.isActive;

		if (saleToUpdate.startDate >= saleToUpdate.endDate) {
			throw new BadRequestException('Ngày kết thúc flash sale phải sau ngày bắt đầu.');
		}

		if (updateDto.products !== undefined) {
			const updatedFlashSaleProducts: FlashSaleProductStorage[] = [];
			for (const pInput of updateDto.products) {
				const product = await this.productsService.findOne(pInput.productId).catch(() => null);
				if (!product) {
					throw new BadRequestException(`Sản phẩm với ID "${pInput.productId}" trong danh sách cập nhật không tồn tại.`);
				}
				// Kiểm tra logic giá trị giảm giá (tương tự như create)
				if (pInput.discountType === DiscountType.PERCENTAGE && (pInput.discountValue <= 0 || pInput.discountValue > 100)) {
					throw new BadRequestException(`Giá trị giảm giá phần trăm cho sản phẩm ID "${pInput.productId}" phải nằm trong khoảng (0, 100].`);
				}
				// ... (các kiểm tra giá trị giảm giá khác nếu có) ...

				// Tìm sản phẩm cũ trong flash sale để giữ lại soldQuantity nếu có, hoặc reset
				const oldProductData = saleToUpdate.products.find(op => op.productId === pInput.productId);
				updatedFlashSaleProducts.push({
					productId: pInput.productId,
					discountType: pInput.discountType,
					discountValue: pInput.discountValue,
					flashSaleStock: pInput.flashSaleStock,
					maxQuantityPerUser: pInput.maxQuantityPerUser,
					soldQuantity: oldProductData ? oldProductData.soldQuantity : 0, // Giữ lại soldQuantity hoặc reset
				});
			}
			saleToUpdate.products = updatedFlashSaleProducts;
		}

		saleToUpdate.updatedAt = new Date();
		this.flashSales[index] = saleToUpdate;
		return this.mapFlashSaleToDto(saleToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.flashSales.findIndex(fs => fs.id === id);
		if (index === -1) {
			throw new NotFoundException(`Sự kiện flash sale với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Cân nhắc không cho xóa flash sale đang diễn ra hoặc đã có đơn hàng.
		this.flashSales.splice(index, 1);
	}

	// Các phương thức để quản lý số lượng sản phẩm trong flash sale (ví dụ: khi có đơn hàng)
	async decreaseFlashSaleStock(flashSaleId: string, productId: string, quantity: number): Promise<boolean> {
		const sale = this.flashSales.find(fs => fs.id === flashSaleId);
		if (!sale || !sale.isActive || new Date() < sale.startDate || new Date() > sale.endDate) {
			this.logger.warn(`Flash sale ${flashSaleId} không hoạt động hoặc ngoài thời gian.`);
			return false; // Flash sale không hợp lệ
		}
		const productInSale = sale.products.find(p => p.productId === productId);
		if (!productInSale) {
			this.logger.warn(`Sản phẩm ${productId} không có trong flash sale ${flashSaleId}.`);
			return false;
		}
		if (productInSale.soldQuantity + quantity > productInSale.flashSaleStock) {
			this.logger.warn(`Không đủ số lượng flash sale cho sản phẩm ${productId} trong flash sale ${flashSaleId}. Cần: ${quantity}, còn: ${productInSale.flashSaleStock - productInSale.soldQuantity}`);
			return false; // Vượt quá số lượng tồn kho flash sale
		}
		productInSale.soldQuantity += quantity;
		sale.updatedAt = new Date();
		this.logger.log(`Giảm ${quantity} sản phẩm ${productId} từ flash sale ${flashSaleId}. Đã bán: ${productInSale.soldQuantity}/${productInSale.flashSaleStock}`);
		return true;
	}

	async increaseFlashSaleStock(flashSaleId: string, productId: string, quantity: number): Promise<boolean> {
		// Thường dùng khi hủy đơn hàng có sản phẩm flash sale
		const sale = this.flashSales.find(fs => fs.id === flashSaleId);
		if (!sale) return false;
		const productInSale = sale.products.find(p => p.productId === productId);
		if (!productInSale) return false;

		productInSale.soldQuantity = Math.max(0, productInSale.soldQuantity - quantity);
		sale.updatedAt = new Date();
		this.logger.log(`Tăng ${quantity} sản phẩm ${productId} vào flash sale ${flashSaleId} (hoàn trả). Đã bán: ${productInSale.soldQuantity}/${productInSale.flashSaleStock}`);
		return true;
	}
}
