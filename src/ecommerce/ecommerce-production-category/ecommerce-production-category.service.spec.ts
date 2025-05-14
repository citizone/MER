import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionCategoryService } from './ecommerce-production-category.service';

describe('EcommerceProductionCategoryService', () => {
  let service: EcommerceProductionCategoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionCategoryService],
    }).compile();

    service = module.get<EcommerceProductionCategoryService>(EcommerceProductionCategoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
