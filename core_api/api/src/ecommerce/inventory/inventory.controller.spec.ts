import { Test, TestingModule } from '@nestjs/testing';
import { InventoryController } from '@ecommerce-inventory/inventory.controller';
import { InventoryService } from '@ecommerce-inventory/inventory.service';
import { CreateInventoryDto } from '@ecommerce-inventory/dto/create-inventory.dto';
import { AdjustStockDto } from '@ecommerce-inventory/dto/update-inventory.dto';

const mockInventoryService = {
  createInitialInventory: jest.fn(),
  findAll: jest.fn(),
  getInventoryForProduct: jest.fn(),
  adjustStock: jest.fn(),
  updateInventoryDetails: jest.fn(),
  // removeInventoryForProduct: jest.fn(), // Nếu có endpoint DELETE
};

describe('InventoryController', () => {
  let controller: InventoryController;

  const mockProductInfo = { id: 'prod-id', name: 'Sample Product', sku: 'SKU123'};
  const mockInventoryItem = {
    id: 'inv-uuid',
    product: mockProductInfo,
    stockQuantity: 100,
    reservedQuantity: 0,
    lastStockUpdatedAt: new Date(),
    createdAt: new Date(),
  };


  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [{ provide: InventoryService, useValue: mockInventoryService }],
    }).compile();

    controller = module.get<InventoryController>(InventoryController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createInitialInventory', () => {
    it('should call service.createInitialInventory with dto', async () => {
      const dto: CreateInventoryDto = { productId: 'prod-uuid', stockQuantity: 50 };
      mockInventoryService.createInitialInventory.mockResolvedValue(mockInventoryItem);
      await controller.createInitialInventory(dto);
      expect(mockInventoryService.createInitialInventory).toHaveBeenCalledWith(dto.productId, dto.stockQuantity, dto.location);
    });
  });

  describe('getInventoryForProduct', () => {
    it('should call service.getInventoryForProduct', async () => {
      const productId = 'prod-uuid';
      mockInventoryService.getInventoryForProduct.mockResolvedValue(mockInventoryItem);
      await controller.getInventoryForProduct(productId, undefined);
      expect(mockInventoryService.getInventoryForProduct).toHaveBeenCalledWith(productId, undefined);
    });
  });

  describe('adjustStock', () => {
    it('should call service.adjustStock', async () => {
      const productId = 'prod-uuid';
      const dto: AdjustStockDto = { adjustment: 10 };
      mockInventoryService.adjustStock.mockResolvedValue(mockInventoryItem);
      await controller.adjustStock(productId, dto, undefined);
      expect(mockInventoryService.adjustStock).toHaveBeenCalledWith(productId, dto, undefined);
    });
  });

  // Thêm tests cho findAll và updateInventoryDetails
});
