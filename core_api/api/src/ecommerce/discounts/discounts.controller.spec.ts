import { Test, TestingModule } from '@nestjs/testing';
import { DiscountsController } from './discounts.controller';
import { DiscountsService } from './discounts.service';
import { CreateDiscountDto, DiscountType } from './dto/create-discount.dto';

const mockDiscountsService = {
  create: jest.fn(),
  findAll: jest.fn(),
  findOne: jest.fn(),
  findByCode: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  incrementUsage: jest.fn(),
};

describe('DiscountsController', () => {
  let controller: DiscountsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DiscountsController],
      providers: [{ provide: DiscountsService, useValue: mockDiscountsService }],
    }).compile();

    controller = module.get<DiscountsController>(DiscountsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should call service.create with dto', async () => {
      const dto: CreateDiscountDto = { name: 'New Discount', type: DiscountType.FIXED_AMOUNT, value: 10000, startDate: new Date() };
      const mockResult = { id: '1', ...dto, timesUsed: 0, isActive: true, scope: 'all_products', createdAt: new Date(), updatedAt: new Date()};
      mockDiscountsService.create.mockResolvedValue(mockResult);
      await controller.create(dto);
      expect(mockDiscountsService.create).toHaveBeenCalledWith(dto);
    });
  });
  // Thêm tests khác
});
