import { Injectable, NotFoundException, ConflictException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { CreateProductOptionDto } from '@ecommerce-product-options/dto/create-product-option.dto';
import { UpdateProductOptionDto } from '@ecommerce-product-options/dto/update-product-option.dto';
import { ProductOptionDto } from '@ecommerce-product-options/dto/product-option.dto';
import { PaginatedProductOptionResponseDto } from '@ecommerce-product-options/dto/paginated-product-option-response.dto';
import { AttributesService } from '@ecommerce-attributes/attributes.service'; // Import AttributesService
import { v4 as uuidv4 } from 'uuid';

interface ProductOption {
    id: string;
    attributeKey: string; // Khóa của Attribute mà option này thuộc về
    value: string;        // Giá trị của option, ví dụ: "Đỏ", "XL"
    displayName?: string; // Tên hiển thị, ví dụ: "Màu Đỏ Tươi"
    meta?: Record<string, any>;
    sortOrder?: number;
    createdAt: Date;
    updatedAt: Date;
}

@Injectable()
export class ProductOptionsService {
    private productOptions: ProductOption[] = []; // Store product options trong bộ nhớ

    constructor(
        // Inject AttributesService để xác thực attributeKey
        @Inject(forwardRef(() => AttributesService))
        private readonly attributesService: AttributesService,
    ) {}

    async create(createProductOptionDto: CreateProductOptionDto): Promise<ProductOptionDto> {
        const { attributeKey, value, displayName } = createProductOptionDto;

        // 1. Xác thực attributeKey có tồn tại không
        try {
            await this.attributesService.findOne(attributeKey); // Tìm bằng key
        } catch (error) {
            if (error instanceof NotFoundException) {
                throw new BadRequestException(`Thuộc tính với khóa (key) "${attributeKey}" không tồn tại. Vui lòng tạo thuộc tính trước.`);
            }
            throw error; // Ném lại các lỗi khác
        }

        // 2. Kiểm tra sự duy nhất của value trong cùng một attributeKey
        const existingOption = this.productOptions.find(
            opt => opt.attributeKey.toLowerCase() === attributeKey.toLowerCase() && opt.value.toLowerCase() === value.toLowerCase(),
        );
        if (existingOption) {
            throw new ConflictException(`Tùy chọn với giá trị "${value}" đã tồn tại cho thuộc tính "${attributeKey}".`);
        }

        const newOption: ProductOption = {
            id: uuidv4(),
            attributeKey: attributeKey.toLowerCase(), // Chuẩn hóa key
            value,
            displayName: displayName || value, // Nếu không có displayName, dùng value
            meta: createProductOptionDto.meta,
            sortOrder: createProductOptionDto.sortOrder ?? 0,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        this.productOptions.push(newOption);
        return new ProductOptionDto(newOption);
    }

    async findAll(
        page: number = 1,
        limit: number = 10,
        attributeKey?: string, // Lọc theo attributeKey
        searchValue?: string,   // Tìm kiếm theo value hoặc displayName
    ): Promise<PaginatedProductOptionResponseDto> {
        const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
        const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));

        let filteredOptions = [...this.productOptions];

        if (attributeKey) {
            const lowerAttributeKey = attributeKey.toLowerCase();
            filteredOptions = filteredOptions.filter(opt => opt.attributeKey.toLowerCase() === lowerAttributeKey);
        }

        if (searchValue) {
            const searchTerm = searchValue.toLowerCase();
            filteredOptions = filteredOptions.filter(opt =>
                opt.value.toLowerCase().includes(searchTerm) ||
                (opt.displayName && opt.displayName.toLowerCase().includes(searchTerm)),
            );
        }

        // Sắp xếp theo attributeKey, sau đó theo sortOrder, rồi theo value
        filteredOptions.sort((a, b) => {
            if (a.attributeKey.localeCompare(b.attributeKey) !== 0) {
                return a.attributeKey.localeCompare(b.attributeKey);
            }
            if ((a.sortOrder ?? Infinity) !== (b.sortOrder ?? Infinity)) {
                return (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity);
            }
            return a.value.localeCompare(b.value);
        });

        const total = filteredOptions.length;
        const totalPages = Math.ceil(total / sanitizedLimit);
        const skip = (sanitizedPage - 1) * sanitizedLimit;
        const paginatedData = filteredOptions.slice(skip, skip + sanitizedLimit);

        return {
            data: paginatedData.map(opt => new ProductOptionDto(opt)),
            meta: {
                total,
                page: sanitizedPage,
                limit: sanitizedLimit,
                totalPages,
            },
        };
    }

    async findOne(id: string): Promise<ProductOptionDto> {
        const option = this.productOptions.find(opt => opt.id === id);
        if (!option) {
            throw new NotFoundException(`Tùy chọn sản phẩm với ID "${id}" không tìm thấy.`);
        }
        return new ProductOptionDto(option);
    }

    // Tìm một tùy chọn cụ thể bằng attributeKey và value
    async findOneByAttributeKeyValue(attributeKey: string, value: string): Promise<ProductOptionDto | null> {
        const lowerAttributeKey = attributeKey.toLowerCase();
        const lowerValue = value.toLowerCase();
        const option = this.productOptions.find(
            opt => opt.attributeKey.toLowerCase() === lowerAttributeKey && opt.value.toLowerCase() === lowerValue,
        );
        return option ? new ProductOptionDto(option) : null;
    }

    async update(id: string, updateProductOptionDto: UpdateProductOptionDto): Promise<ProductOptionDto> {
        const optionIndex = this.productOptions.findIndex(opt => opt.id === id);
        if (optionIndex === -1) {
            throw new NotFoundException(`Tùy chọn sản phẩm với ID "${id}" không tìm thấy.`);
        }

        const optionToUpdate = { ...this.productOptions[optionIndex] };

        if (updateProductOptionDto.displayName !== undefined) {
            optionToUpdate.displayName = updateProductOptionDto.displayName;
        }
        if (updateProductOptionDto.meta !== undefined) {
            optionToUpdate.meta = updateProductOptionDto.meta;
        }
        if (updateProductOptionDto.sortOrder !== undefined) {
            optionToUpdate.sortOrder = updateProductOptionDto.sortOrder;
        }

        optionToUpdate.updatedAt = new Date();
        this.productOptions[optionIndex] = optionToUpdate;
        return new ProductOptionDto(optionToUpdate);
    }

    async remove(id: string): Promise<void> {
        const optionIndex = this.productOptions.findIndex(opt => opt.id === id);
        if (optionIndex === -1) {
            throw new NotFoundException(`Tùy chọn sản phẩm với ID "${id}" không tìm thấy.`);
        }
        // (Nâng cao) Kiểm tra xem tùy chọn này có đang được sử dụng bởi biến thể sản phẩm nào không trước khi xóa.
        this.productOptions.splice(optionIndex, 1);
    }

    // Dùng cho ProductsService khi validate thuộc tính của sản phẩm
    // Kiểm tra xem một tập các cặp { attributeKey, value } có hợp lệ không
    async validateAttributeOptions(attributes: Record<string, string>): Promise<boolean> {
        if (!attributes || Object.keys(attributes).length === 0) return true;

        for (const attrKey in attributes) {
            const attrValue = attributes[attrKey];
            const option = await this.findOneByAttributeKeyValue(attrKey, attrValue);
            if (!option) {
                throw new BadRequestException(`Giá trị tùy chọn "${attrValue}" không hợp lệ cho thuộc tính "${attrKey}".`);
            }
        }
        return true;
    }
}
