import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceDiscountsService } from './ecommerce-discounts.service';

describe('EcommerceDiscountsService', () => {
  let service: EcommerceDiscountsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceDiscountsService],
    }).compile();

    service = module.get<EcommerceDiscountsService>(EcommerceDiscountsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
