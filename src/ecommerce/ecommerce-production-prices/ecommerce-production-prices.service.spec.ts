import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionPricesService } from './ecommerce-production-prices.service';

describe('EcommerceProductionPricesService', () => {
  let service: EcommerceProductionPricesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionPricesService],
    }).compile();

    service = module.get<EcommerceProductionPricesService>(EcommerceProductionPricesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
