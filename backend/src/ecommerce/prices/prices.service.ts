import { BadRequestException, forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreatePriceDto } from '@ecommerce-prices/dto/create-price.dto';
import { UpdatePriceDto } from '@ecommerce-prices/dto/update-price.dto';
import { PriceDto, PriceProductInfoDto } from '@ecommerce-prices/dto/price.dto';
import { PaginatedPriceResponseDto } from '@ecommerce-prices/dto/paginated-price-response.dto';
import { ProductsService } from '@ecommerce-production/production.service';
import { v4 as uuidv4 } from 'uuid';

interface PriceEntry {
  id: string;
  productId: string;
  price: number;
  currency: string;
  priceListName: string;
  startDate?: Date;
  endDate?: Date;
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class PricesService {
  private prices: PriceEntry[] = [];

  constructor(
      @Inject(forwardRef(() => ProductsService))
      private readonly productsService: ProductsService,
  ) {}

  private async mapPriceToDto(priceEntry: PriceEntry): Promise<PriceDto> {
    let productInfo: PriceProductInfoDto | undefined;
    try {
      const product = await this.productsService.findOne(priceEntry.productId);
      if (product) {
        productInfo = { id: product.id, name: product.name, sku: product.sku };
      }
    } catch (error) {
      console.warn(`Product with ID "${priceEntry.productId}" not found for price entry "${priceEntry.id}".`);
    }

    return new PriceDto({
      ...priceEntry,
      product: productInfo || { id: priceEntry.productId, name: 'Sản phẩm không xác định', sku: 'N/A' },
    });
  }

  async create(createDto: CreatePriceDto): Promise<PriceDto> {
    const { productId, priceListName, startDate, endDate } = createDto;

    const productExists = await this.productsService.findOne(productId).catch(() => null);
    if (!productExists) {
      throw new BadRequestException(`Sản phẩm với ID "${productId}" không tồn tại.`);
    }

    // (Tùy chọn) Kiểm tra trùng lặp: một sản phẩm không nên có 2 priceListName giống hệt nhau còn hiệu lực
    const existingPrice = this.prices.find(p =>
            p.productId === productId &&
            p.priceListName.toLowerCase() === priceListName.toLowerCase() &&
            p.isActive // Chỉ kiểm tra với các giá đang active
        // (Thêm kiểm tra khoảng thời gian giao nhau nếu cần)
    );
    if (existingPrice) {
      // throw new ConflictException(`Giá "${priceListName}" cho sản phẩm ID "${productId}" đã tồn tại và đang hoạt động.`);
      // Hoặc có thể cho phép nhiều entry với cùng priceListName nhưng khác date range / priority
    }

    if (endDate && startDate && new Date(startDate) >= new Date(endDate)) {
      throw new BadRequestException('Ngày kết thúc phải sau ngày bắt đầu.');
    }

    const newPriceEntry: PriceEntry = {
      id: uuidv4(),
      ...createDto,
      currency: createDto.currency || 'VND',
      priority: createDto.priority ?? 0,
      isActive: createDto.isActive ?? true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.prices.push(newPriceEntry);
    return this.mapPriceToDto(newPriceEntry);
  }

  async findAll(
      page: number = 1,
      limit: number = 10,
      productId?: string,
      priceListName?: string,
      isActive?: boolean,
  ): Promise<PaginatedPriceResponseDto> {
    const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
    const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
    let filtered = [...this.prices];

    if (productId) {
      filtered = filtered.filter(p => p.productId === productId);
    }
    if (priceListName) {
      const searchTerm = priceListName.toLowerCase();
      filtered = filtered.filter(p => p.priceListName.toLowerCase().includes(searchTerm));
    }
    if (isActive !== undefined) {
      filtered = filtered.filter(p => p.isActive === isActive);
    }

    // Sắp xếp theo productId, rồi priority (ưu tiên cao hơn trước), rồi startDate
    filtered.sort((a, b) => {
      if (a.productId.localeCompare(b.productId) !== 0) return a.productId.localeCompare(b.productId);
      if (a.priority !== b.priority) return a.priority - b.priority;
      return (a.startDate ? new Date(a.startDate).getTime() : 0) - (b.startDate ? new Date(b.startDate).getTime() : 0);
    });

    const total = filtered.length;
    const totalPages = Math.ceil(total / sanitizedLimit);
    const skip = (sanitizedPage - 1) * sanitizedLimit;
    const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
    const data = await Promise.all(dataInternal.map(p => this.mapPriceToDto(p)));

    return {
      data,
      meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
    };
  }

  async findOne(id: string): Promise<PriceDto> {
    const priceEntryInternal = this.prices.find(p => p.id === id);
    if (!priceEntryInternal) {
      throw new NotFoundException(`Bản ghi giá với ID "${id}" không tìm thấy.`);
    }
    return this.mapPriceToDto(priceEntryInternal);
  }

  async update(id: string, updateDto: UpdatePriceDto): Promise<PriceDto> {
    const index = this.prices.findIndex(p => p.id === id);
    if (index === -1) {
      throw new NotFoundException(`Bản ghi giá với ID "${id}" không tìm thấy.`);
    }

    const priceToUpdate = { ...this.prices[index] };

    // Không cho phép thay đổi productId và priceListName qua update này
    if (updateDto.productId && updateDto.productId !== priceToUpdate.productId) {
      throw new BadRequestException('Không thể thay đổi productId của một bản ghi giá.');
    }
    if (updateDto.priceListName && updateDto.priceListName !== priceToUpdate.priceListName) {
      throw new BadRequestException('Không thể thay đổi priceListName. Hãy tạo một bản ghi giá mới.');
    }


    if (updateDto.price !== undefined) priceToUpdate.price = updateDto.price;
    if (updateDto.currency !== undefined) priceToUpdate.currency = updateDto.currency; // Cho phép cập nhật currency
    if (updateDto.startDate !== undefined) priceToUpdate.startDate = updateDto.startDate ? new Date(updateDto.startDate) : undefined;
    if (updateDto.endDate !== undefined) priceToUpdate.endDate = updateDto.endDate ? new Date(updateDto.endDate) : undefined;
    if (updateDto.priority !== undefined) priceToUpdate.priority = updateDto.priority;
    if (updateDto.isActive !== undefined) priceToUpdate.isActive = updateDto.isActive;

    if (priceToUpdate.endDate && priceToUpdate.startDate && new Date(priceToUpdate.startDate) >= new Date(priceToUpdate.endDate)) {
      throw new BadRequestException('Ngày kết thúc phải sau ngày bắt đầu.');
    }

    priceToUpdate.updatedAt = new Date();
    this.prices[index] = priceToUpdate;
    return this.mapPriceToDto(priceToUpdate);
  }

  async remove(id: string): Promise<void> {
    const index = this.prices.findIndex(p => p.id === id);
    if (index === -1) {
      throw new NotFoundException(`Bản ghi giá với ID "${id}" không tìm thấy.`);
    }
    this.prices.splice(index, 1);
  }

  /**
   * Lấy giá hiện tại có hiệu lực cho một sản phẩm.
   * Logic này có thể phức tạp hơn tùy theo yêu cầu (ví dụ: xét customer group).
   */
  async getCurrentEffectivePrice(productId: string, forDate: Date = new Date()): Promise<PriceEntry | null> {
    const productExists = await this.productsService.findOne(productId).catch(() => null);
    if(!productExists) return null; // Sản phẩm không tồn tại thì không có giá

    const applicablePrices = this.prices.filter(p =>
        p.productId === productId &&
        p.isActive &&
        (!p.startDate || new Date(p.startDate) <= forDate) &&
        (!p.endDate || new Date(p.endDate) >= forDate)
    );

    if (applicablePrices.length === 0) {
      return null; // Không có giá đặc biệt nào đang hiệu lực
    }

    // Sắp xếp theo độ ưu tiên (priority nhỏ hơn là cao hơn), rồi theo ngày tạo mới nhất
    applicablePrices.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    return applicablePrices[0]; // Trả về giá có ưu tiên cao nhất
  }
}
