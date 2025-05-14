import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionService } from './ecommerce-production.service';

describe('EcommerceProductionService', () => {
  let service: EcommerceProductionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionService],
    }).compile();

    service = module.get<EcommerceProductionService>(EcommerceProductionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
