import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionCollectionsService } from './ecommerce-production-collections.service';

describe('EcommerceProductionCollectionsService', () => {
  let service: EcommerceProductionCollectionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionCollectionsService],
    }).compile();

    service = module.get<EcommerceProductionCollectionsService>(EcommerceProductionCollectionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
