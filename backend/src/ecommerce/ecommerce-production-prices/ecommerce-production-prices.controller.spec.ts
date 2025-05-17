import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionPricesController } from './ecommerce-production-prices.controller';
import { EcommerceProductionPricesService } from './ecommerce-production-prices.service';

describe('EcommerceProductionPricesController', () => {
  let controller: EcommerceProductionPricesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionPricesController],
      providers: [EcommerceProductionPricesService],
    }).compile();

    controller = module.get<EcommerceProductionPricesController>(EcommerceProductionPricesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
