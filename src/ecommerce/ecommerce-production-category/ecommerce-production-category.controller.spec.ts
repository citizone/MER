import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionCategoryController } from './ecommerce-production-category.controller';
import { EcommerceProductionCategoryService } from './ecommerce-production-category.service';

describe('EcommerceProductionCategoryController', () => {
  let controller: EcommerceProductionCategoryController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionCategoryController],
      providers: [EcommerceProductionCategoryService],
    }).compile();

    controller = module.get<EcommerceProductionCategoryController>(EcommerceProductionCategoryController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
