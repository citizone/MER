import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionOptionsService } from './ecommerce-production-options.service';

describe('EcommerceProductionOptionsService', () => {
  let service: EcommerceProductionOptionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionOptionsService],
    }).compile();

    service = module.get<EcommerceProductionOptionsService>(EcommerceProductionOptionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
