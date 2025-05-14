import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionLabelsService } from './ecommerce-production-labels.service';

describe('EcommerceProductionLabelsService', () => {
  let service: EcommerceProductionLabelsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionLabelsService],
    }).compile();

    service = module.get<EcommerceProductionLabelsService>(EcommerceProductionLabelsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
