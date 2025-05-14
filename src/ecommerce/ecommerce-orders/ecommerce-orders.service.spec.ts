import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceOrdersService } from './ecommerce-orders.service';

describe('EcommerceOrdersService', () => {
  let service: EcommerceOrdersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceOrdersService],
    }).compile();

    service = module.get<EcommerceOrdersService>(EcommerceOrdersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
