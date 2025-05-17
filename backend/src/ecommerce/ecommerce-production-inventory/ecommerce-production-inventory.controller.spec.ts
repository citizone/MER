import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionInventoryController } from './ecommerce-production-inventory.controller';
import { EcommerceProductionInventoryService } from './ecommerce-production-inventory.service';

describe('EcommerceProductionInventoryController', () => {
  let controller: EcommerceProductionInventoryController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionInventoryController],
      providers: [EcommerceProductionInventoryService],
    }).compile();

    controller = module.get<EcommerceProductionInventoryController>(EcommerceProductionInventoryController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
