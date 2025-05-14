import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceFlashSalesService } from './ecommerce-flash-sales.service';

describe('EcommerceFlashSalesService', () => {
  let service: EcommerceFlashSalesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceFlashSalesService],
    }).compile();

    service = module.get<EcommerceFlashSalesService>(EcommerceFlashSalesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
