import { Test, TestingModule } from '@nestjs/testing';
import { ProductOptionsController } from '@ecommerce-product-options/product-options.controller';
import { ProductOptionsService } from '@ecommerce-product-options/product-options.service';
import { CreateProductOptionDto } from '@ecommerce-product-options/dto/create-product-option.dto';
import { UpdateProductOptionDto } from '@ecommerce-product-options/dto/update-product-option.dto';
import { ProductOptionDto } from '@ecommerce-product-options/dto/product-option.dto';
// Assuming PaginatedProductOptionResponseDto is in the same DTOs folder and path alias is preferred
import { PaginatedProductOptionResponseDto } from '@ecommerce-product-options/dto/paginated-product-option-response.dto';
import { ConflictException, NotFoundException, HttpStatus, BadRequestException } from '@nestjs/common';

// Define or import the DTO for the findAll body
// If this DTO is defined elsewhere (e.g., in the dto folder), import it instead.
class FindAllProductOptionsBodyDto {
  page?: number;
  limit?: number;
  attributeKey?: string;
  searchValue?: string;
}

const mockProductOptionsService = {
  create: jest.fn(),
  findAll: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
};

describe('ProductOptionsController', () => {
  let controller: ProductOptionsController;

  const dateNow = new Date();
  const mockOptionDto = (partial: Partial<ProductOptionDto>): ProductOptionDto => {
    return new ProductOptionDto({
      id: 'test-opt-uuid',
      attributeKey: 'mau_sac',
      value: 'Xanh',
      displayName: 'Màu Xanh Lam',
      createdAt: dateNow,
      updatedAt: dateNow,
      ...partial,
    });
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductOptionsController],
      providers: [
        {
          provide: ProductOptionsService,
          useValue: mockProductOptionsService,
        },
      ],
    }).compile();

    controller = module.get<ProductOptionsController>(ProductOptionsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /ecommerce/product-options (create)', () => {
    it('should create a product option and return it', async () => {
      const createDto: CreateProductOptionDto = { attributeKey: 'kich_thuoc', value: 'M', displayName: 'Size M' };
      const expectedResult = mockOptionDto({ ...createDto }); // Ensure mockOptionDto populates all expected fields from createDto
      mockProductOptionsService.create.mockResolvedValue(expectedResult);

      const result = await controller.create(createDto);
      expect(mockProductOptionsService.create).toHaveBeenCalledWith(createDto);
      expect(result).toEqual(expectedResult);
    });

    it('should propagate ConflictException from service', async () => {
      const createDto: CreateProductOptionDto = { attributeKey: 'mau_sac', value: 'Đỏ' };
      mockProductOptionsService.create.mockRejectedValue(new ConflictException());
      await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
    });
    it('should propagate BadRequestException from service if attributeKey is invalid', async () => {
      const createDto: CreateProductOptionDto = { attributeKey: 'invalid_key', value: 'Test' };
      mockProductOptionsService.create.mockRejectedValue(new BadRequestException());
      await expect(controller.create(createDto)).rejects.toThrow(BadRequestException);
    });
  });

  describe('GET /ecommerce/product-options (findAll)', () => {
    it('should return a paginated list of product options when controller takes body DTO', async () => {
      const findAllDto: FindAllProductOptionsBodyDto = {
        page: 1,
        limit: 10,
        attributeKey: 'mau_sac',
        searchValue: 'Đỏ',
      };
      const expectedResponseData: PaginatedProductOptionResponseDto = {
        data: [mockOptionDto({ id: 'uuid1', value: 'Đỏ', attributeKey: 'mau_sac' })],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      };
      mockProductOptionsService.findAll.mockResolvedValue(expectedResponseData);

      // Call controller's findAll with the DTO
      const result = await controller.findAll(findAllDto);

      // The controller will extract values from findAllDto and call the service.
      // The service mock should still expect individual parameters if the service itself
      // hasn't changed to accept a DTO.
      // The controller's internal logic would handle default values and safeLimit.
      // Assuming controller defaults page to 1, limit to 10 if not in DTO,
      // and applies safeLimit (e.g., Math.min(dtoLimit || 10, 100)).
      // For this specific call, page is 1, limit is 10. safeLimit will be 10.
      expect(mockProductOptionsService.findAll).toHaveBeenCalledWith(
          findAllDto.page, // 1
          findAllDto.limit, // 10 (assuming safeLimit logic in controller results in 10)
          findAllDto.attributeKey, // 'mau_sac'
          findAllDto.searchValue, // 'Đỏ'
      );
      expect(result).toEqual(expectedResponseData);
    });
  });

  describe('GET /ecommerce/product-options/:id (findOne)', () => {
    const optionId = 'test-opt-uuid-1';
    it('should return a single product option', async () => {
      const expectedResult = mockOptionDto({ id: optionId });
      mockProductOptionsService.findOne.mockResolvedValue(expectedResult);

      const result = await controller.findOne(optionId);
      expect(mockProductOptionsService.findOne).toHaveBeenCalledWith(optionId);
      expect(result).toEqual(expectedResult);
    });

    it('should propagate NotFoundException from service', async () => {
      mockProductOptionsService.findOne.mockRejectedValue(new NotFoundException());
      await expect(controller.findOne(optionId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('PATCH /ecommerce/product-options/:id (update)', () => {
    const optionId = 'test-opt-uuid-for-update';
    const updateDto: UpdateProductOptionDto = { displayName: 'Tên tùy chọn đã cập nhật' };

    it('should update a product option and return it', async () => {
      const expectedResult = mockOptionDto({ id: optionId, displayName: 'Tên tùy chọn đã cập nhật' });
      mockProductOptionsService.update.mockResolvedValue(expectedResult);

      const result = await controller.update(optionId, updateDto);
      expect(mockProductOptionsService.update).toHaveBeenCalledWith(optionId, updateDto);
      expect(result).toEqual(expectedResult);
    });

    it('should propagate NotFoundException from service for update', async () => {
      mockProductOptionsService.update.mockRejectedValue(new NotFoundException());
      await expect(controller.update(optionId, updateDto)).rejects.toThrow(NotFoundException);
    });
  });

  describe('DELETE /ecommerce/product-options/:id (remove)', () => {
    const optionId = 'test-opt-uuid-for-delete';
    it('should remove a product option and return status 204', async () => {
      mockProductOptionsService.remove.mockResolvedValue(undefined);
      await expect(controller.remove(optionId)).resolves.toBeUndefined();
      expect(mockProductOptionsService.remove).toHaveBeenCalledWith(optionId);
    });

    it('should propagate NotFoundException from service for remove', async () => {
      mockProductOptionsService.remove.mockRejectedValue(new NotFoundException());
      await expect(controller.remove(optionId)).rejects.toThrow(NotFoundException);
    });
  });
});
