import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceFlashSalesController } from './ecommerce-flash-sales.controller';
import { EcommerceFlashSalesService } from './ecommerce-flash-sales.service';

describe('EcommerceFlashSalesController', () => {
  let controller: EcommerceFlashSalesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceFlashSalesController],
      providers: [EcommerceFlashSalesService],
    }).compile();

    controller = module.get<EcommerceFlashSalesController>(EcommerceFlashSalesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
