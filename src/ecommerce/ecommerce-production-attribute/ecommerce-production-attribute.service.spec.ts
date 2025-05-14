import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionAttributeService } from './ecommerce-production-attribute.service';

describe('EcommerceProductionAttributeService', () => {
  let service: EcommerceProductionAttributeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionAttributeService],
    }).compile();

    service = module.get<EcommerceProductionAttributeService>(EcommerceProductionAttributeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
