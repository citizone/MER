import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionInventoryService } from './ecommerce-production-inventory.service';

describe('EcommerceProductionInventoryService', () => {
  let service: EcommerceProductionInventoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionInventoryService],
    }).compile();

    service = module.get<EcommerceProductionInventoryService>(EcommerceProductionInventoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
