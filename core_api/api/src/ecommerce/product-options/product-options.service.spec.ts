import { Test, TestingModule } from '@nestjs/testing';
import { ProductOptionsService } from './product-options.service';
import { AttributesService } from '@ecommerce-attributes/attributes.service';
import { CreateProductOptionDto } from '@ecommerce-product-options/dto/create-product-option.dto';
import { UpdateProductOptionDto } from '@ecommerce-product-options/dto/update-product-option.dto';
import { ProductOptionDto } from './dto/product-option.dto';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

// Mock AttributesService
const mockAttributesService = {
  findOne: jest.fn(), // Sẽ được dùng để kiểm tra attributeKey tồn tại
  // Thêm các mock khác nếu ProductOptionsService gọi chúng
};

interface InternalProductOption {
  id: string;
  attributeKey: string;
  value: string;
  displayName?: string;
  meta?: Record<string, any>;
  sortOrder?: number;
  createdAt: Date;
  updatedAt: Date;
}

describe('ProductOptionsService', () => {
  let service: ProductOptionsService;
  let attributesService: AttributesService;
  let mockProductOptionsStore: InternalProductOption[];
  let mockUuid: string;
  const currentDate = new Date();

  beforeEach(async () => {
    mockUuid = 'test-option-uuid-123';
    (uuidv4 as jest.Mock).mockReturnValue(mockUuid);

    mockProductOptionsStore = [
      { id: 'uuid-opt1', attributeKey: 'mau_sac', value: 'Đỏ', displayName: 'Màu Đỏ', createdAt: currentDate, updatedAt: currentDate, sortOrder: 1 },
      { id: 'uuid-opt2', attributeKey: 'mau_sac', value: 'Xanh', displayName: 'Màu Xanh', createdAt: currentDate, updatedAt: currentDate, sortOrder: 2 },
      { id: 'uuid-opt3', attributeKey: 'kich_thuoc', value: 'L', displayName: 'Size L', createdAt: currentDate, updatedAt: currentDate, sortOrder: 1 },
    ];

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductOptionsService,
        { provide: AttributesService, useValue: mockAttributesService },
      ],
    }).compile();

    service = module.get<ProductOptionsService>(ProductOptionsService);
    attributesService = module.get<AttributesService>(AttributesService);
    (service as any).productOptions = mockProductOptionsStore; // Inject mock store
    jest.clearAllMocks(); // Xóa mock calls giữa các test
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const attributeKey = 'mau_sac';
    const mockExistingAttribute = { id: 'attr-uuid-mau', key: attributeKey, name: 'Màu sắc', createdAt: new Date(), updatedAt: new Date() };

    it('should create a new product option successfully', async () => {
      mockAttributesService.findOne.mockResolvedValue(mockExistingAttribute); // Giả lập attributeKey tồn tại
      const createDto: CreateProductOptionDto = { attributeKey, value: 'Vàng', displayName: 'Màu Vàng Chanh' };
      const result = await service.create(createDto);

      expect(result).toBeInstanceOf(ProductOptionDto);
      expect(result.id).toEqual(mockUuid);
      expect(result.attributeKey).toEqual(attributeKey.toLowerCase());
      expect(result.value).toEqual(createDto.value);
      expect(mockAttributesService.findOne).toHaveBeenCalledWith(attributeKey);
      expect(mockProductOptionsStore.find(opt => opt.value === 'Vàng')).toBeDefined();
    });

    it('should throw BadRequestException if attributeKey does not exist', async () => {
      mockAttributesService.findOne.mockRejectedValue(new NotFoundException()); // Giả lập attributeKey không tồn tại
      const createDto: CreateProductOptionDto = { attributeKey: 'khong_ton_tai', value: 'Test' };
      await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if option value already exists for the attributeKey', async () => {
      mockAttributesService.findOne.mockResolvedValue(mockExistingAttribute);
      const createDto: CreateProductOptionDto = { attributeKey, value: 'Đỏ' }; // "Đỏ" đã tồn tại cho "mau_sac"
      await expect(service.create(createDto)).rejects.toThrow(ConflictException);
    });

    it('should use value as displayName if displayName is not provided', async () => {
      mockAttributesService.findOne.mockResolvedValue(mockExistingAttribute);
      const createDto: CreateProductOptionDto = { attributeKey, value: 'Tím' };
      const result = await service.create(createDto);
      expect(result.displayName).toEqual('Tím');
    });
  });

  describe('findAll', () => {
    it('should return paginated product options', async () => {
      const result = await service.findAll(1, 2);
      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toEqual(3);
      expect(result.meta.totalPages).toEqual(2);
    });

    it('should filter by attributeKey', async () => {
      const result = await service.findAll(1, 10, 'mau_sac');
      expect(result.data).toHaveLength(2);
      result.data.forEach(opt => expect(opt.attributeKey).toEqual('mau_sac'));
    });

    it('should filter by searchValue (value)', async () => {
      const result = await service.findAll(1, 10, undefined, 'Đỏ');
      expect(result.data).toHaveLength(1);
      expect(result.data[0].value).toEqual('Đỏ');
    });
  });

  describe('findOne', () => {
    it('should return a product option if found by ID', async () => {
      const id = 'uuid-opt1';
      const result = await service.findOne(id);
      expect(result).toBeInstanceOf(ProductOptionDto);
      expect(result.id).toEqual(id);
    });

    it('should throw NotFoundException if option ID is not found', async () => {
      await expect(service.findOne('non-existent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOneByAttributeKeyValue', () => {
    it('should return an option if found by attributeKey and value', async () => {
      const result = await service.findOneByAttributeKeyValue('mau_sac', 'Đỏ');
      expect(result).not.toBeNull();
      expect(result?.value).toEqual('Đỏ');
    });
    it('should return null if not found', async () => {
      const result = await service.findOneByAttributeKeyValue('mau_sac', 'Không tồn tại');
      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update an existing product option', async () => {
      const id = 'uuid-opt1'; // mau_sac, Đỏ
      const updateDto: UpdateProductOptionDto = { displayName: 'Màu Đỏ Thẫm', sortOrder: 0 };
      const result = await service.update(id, updateDto);
      expect(result.displayName).toEqual('Màu Đỏ Thẫm');
      expect(result.sortOrder).toEqual(0);
      expect(mockProductOptionsStore.find(opt => opt.id === id)?.displayName).toEqual('Màu Đỏ Thẫm');
    });

    it('should throw NotFoundException if option to update is not found', async () => {
      await expect(service.update('non-existent-id', { displayName: 'Test' })).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should remove a product option successfully', async () => {
      const idToRemove = 'uuid-opt1';
      await service.remove(idToRemove);
      expect(mockProductOptionsStore.find(opt => opt.id === idToRemove)).toBeUndefined();
    });

    it('should throw NotFoundException if option to remove is not found', async () => {
      await expect(service.remove('non-existent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('validateAttributeOptions', () => {
    it('should return true if all attribute options are valid', async () => {
      mockAttributesService.findOne.mockResolvedValue({ key: 'mau_sac' }); // Giả lập attributeKey 'mau_sac' tồn tại
      // findOneByAttributeKeyValue đã được test, ở đây giả lập nó trả về option
      jest.spyOn(service, 'findOneByAttributeKeyValue')
          .mockResolvedValueOnce(new ProductOptionDto({ attributeKey: 'mau_sac', value: 'Đỏ' }));

      const result = await service.validateAttributeOptions({ mau_sac: 'Đỏ' });
      expect(result).toBe(true);
    });

    it('should throw BadRequestException if an option value is invalid for an attributeKey', async () => {
      mockAttributesService.findOne.mockResolvedValue({ key: 'mau_sac' });
      jest.spyOn(service, 'findOneByAttributeKeyValue').mockResolvedValueOnce(null); // Giả lập option không tồn tại

      await expect(service.validateAttributeOptions({ mau_sac: 'KhôngTồnTại' })).rejects.toThrow(BadRequestException);
    });

    it('should return true for empty attributes object', async () => {
      const result = await service.validateAttributeOptions({});
      expect(result).toBe(true);
    });
  });
});
