import { BadRequestException, forwardRef, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AdjustStockDto, UpdateInventoryDetailsDto } from './dto/update-inventory.dto';
import { InventoryDto, InventoryProductInfoDto } from './dto/inventory.dto';
import { PaginatedInventoryResponseDto } from './dto/paginated-inventory-response.dto';
import { ProductsService } from '@ecommerce-production/production.service';
import { v4 as uuidv4 } from 'uuid';

interface InventoryItem {
	id: string;
	productId: string;
	stockQuantity: number;
	reservedQuantity: number;
	safetyStock?: number;
	location?: string;
	lastStockUpdatedAt: Date;
	createdAt: Date;
}

@Injectable()
export class InventoryService {
	private inventoryItems: InventoryItem[] = [];

	constructor(
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
	) {
	}

	private async mapInventoryToDto(item: InventoryItem): Promise<InventoryDto> {
		let productInfo: InventoryProductInfoDto | undefined;
		try {
			const product = await this.productsService.findOne(item.productId); // Tìm sản phẩm bằng ID
			if (product) {
				productInfo = { id: product.id, name: product.name, sku: product.sku };
			}
		} catch (error) {
			console.warn(`Product with ID "${item.productId}" not found for inventory item "${item.id}".`);
		}

		return new InventoryDto({
			...item,
			product: productInfo || { id: item.productId, name: 'Sản phẩm không xác định', sku: 'N/A' },
			lastStockUpdatedAt: item.lastStockUpdatedAt,
			createdAt: item.createdAt,
		});
	}

	async createInitialInventory(productId: string, initialStock: number = 0, location?: string): Promise<InventoryDto> {
		// Kiểm tra xem đã có inventory cho productId này chưa
		const existingInventory = this.inventoryItems.find(inv => inv.productId === productId && inv.location === (location || undefined));
		if (existingInventory) {
			// Có thể cập nhật hoặc báo lỗi tùy logic. Ở đây giả sử không tạo mới nếu đã có.
			this.logger.warn(`Inventory for product ID "${productId}" at location "${location || 'default'}" already exists. Skipping creation.`);
			return this.mapInventoryToDto(existingInventory);
			// throw new ConflictException(`Inventory for product ID "${productId}" at location "${location || 'default'}" already exists.`);
		}

		const productExists = await this.productsService.findOne(productId).catch(() => null);
		if (!productExists) {
			throw new BadRequestException(`Sản phẩm với ID "${productId}" không tồn tại.`);
		}

		const newInventoryItem: InventoryItem = {
			id: uuidv4(),
			productId,
			stockQuantity: initialStock,
			reservedQuantity: 0,
			location,
			lastStockUpdatedAt: new Date(),
			createdAt: new Date(),
		};
		this.inventoryItems.push(newInventoryItem);
		return this.mapInventoryToDto(newInventoryItem);
	}

	// Logger instance
	private readonly logger = new Logger(InventoryService.name);


	async adjustStock(productId: string, adjustStockDto: AdjustStockDto, location?: string): Promise<InventoryDto> {
		const inventoryIndex = this.inventoryItems.findIndex(
			inv => inv.productId === productId && inv.location === (location || undefined), // Tìm theo location nếu có
		);

		if (inventoryIndex === -1) {
			// Nếu không tìm thấy, có thể tạo mới với số lượng điều chỉnh (nếu là số dương)
			if (adjustStockDto.adjustment > 0) {
				this.logger.log(`Inventory for product "${productId}" at location "${location || 'default'}" not found. Creating new entry with stock ${adjustStockDto.adjustment}.`);
				return this.createInitialInventory(productId, adjustStockDto.adjustment, location);
			}
			throw new NotFoundException(`Không tìm thấy bản ghi tồn kho cho sản phẩm ID "${productId}" tại vị trí "${location || 'mặc định'}".`);
		}

		const itemToUpdate = { ...this.inventoryItems[inventoryIndex] };
		const newStock = itemToUpdate.stockQuantity + adjustStockDto.adjustment;

		if (newStock < 0) {
			throw new BadRequestException(`Không đủ tồn kho. Tồn kho hiện tại: ${itemToUpdate.stockQuantity}, cần giảm: ${Math.abs(adjustStockDto.adjustment)}.`);
		}

		itemToUpdate.stockQuantity = newStock;
		itemToUpdate.lastStockUpdatedAt = new Date();
		this.inventoryItems[inventoryIndex] = itemToUpdate;

		this.logger.log(`Stock for product "${productId}" at "${location || 'default'}" adjusted by ${adjustStockDto.adjustment}. New stock: ${newStock}. Notes: ${adjustStockDto.notes || 'N/A'}`);
		return this.mapInventoryToDto(itemToUpdate);
	}

	async updateInventoryDetails(productId: string, updateDetailsDto: UpdateInventoryDetailsDto, location?: string): Promise<InventoryDto> {
		const inventoryIndex = this.inventoryItems.findIndex(
			inv => inv.productId === productId && inv.location === (location || undefined),
		);
		if (inventoryIndex === -1) {
			throw new NotFoundException(`Không tìm thấy bản ghi tồn kho cho sản phẩm ID "${productId}" tại vị trí "${location || 'mặc định'}".`);
		}

		const itemToUpdate = { ...this.inventoryItems[inventoryIndex] };
		if (updateDetailsDto.safetyStock !== undefined) itemToUpdate.safetyStock = updateDetailsDto.safetyStock;
		if (updateDetailsDto.location !== undefined) itemToUpdate.location = updateDetailsDto.location; // Cẩn thận khi thay đổi location

		itemToUpdate.lastStockUpdatedAt = new Date(); // Coi như là một lần cập nhật
		this.inventoryItems[inventoryIndex] = itemToUpdate;
		return this.mapInventoryToDto(itemToUpdate);
	}


	async getInventoryForProduct(productId: string, location?: string): Promise<InventoryDto | null> {
		const item = this.inventoryItems.find(
			inv => inv.productId === productId && inv.location === (location || undefined),
		);
		if (!item) {
			// Trả về null hoặc một bản ghi tồn kho mặc định (ví dụ: stock 0) thay vì NotFoundException
			// để ProductsService có thể xử lý mượt mà hơn khi hiển thị sản phẩm.
			// Hoặc, ProductsService sẽ phải try-catch khi gọi hàm này.
			// For now, let's return null if not found.
			return null;
		}
		return this.mapInventoryToDto(item);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		productId?: string,
		location?: string,
		lowStock?: boolean, // Thêm cờ để lọc sản phẩm sắp hết hàng
	): Promise<PaginatedInventoryResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.inventoryItems];

		if (productId) {
			filtered = filtered.filter(item => item.productId === productId);
		}
		if (location) {
			filtered = filtered.filter(item => item.location === location);
		}
		if (lowStock === true) {
			filtered = filtered.filter(item => item.stockQuantity <= (item.safetyStock ?? 0));
		}

		// Sắp xếp (ví dụ: theo productId, rồi location)
		filtered.sort((a, b) => {
			if (a.productId.localeCompare(b.productId) !== 0) {
				return a.productId.localeCompare(b.productId);
			}
			return (a.location || '').localeCompare(b.location || '');
		});

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
		const data = await Promise.all(dataInternal.map(item => this.mapInventoryToDto(item)));

		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	// Xóa bản ghi tồn kho (ít dùng, thường là khi xóa sản phẩm)
	async removeInventoryForProduct(productId: string, location?: string): Promise<void> {
		const initialLength = this.inventoryItems.length;
		this.inventoryItems = this.inventoryItems.filter(
			item => !(item.productId === productId && item.location === (location || undefined)),
		);
		if (this.inventoryItems.length === initialLength) {
			throw new NotFoundException(`Không tìm thấy bản ghi tồn kho để xóa cho sản phẩm ID "${productId}" tại vị trí "${location || 'mặc định'}".`);
		}
	}
}
