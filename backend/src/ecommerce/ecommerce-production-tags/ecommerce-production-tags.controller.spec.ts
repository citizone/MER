import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionTagsController } from './ecommerce-production-tags.controller';
import { EcommerceProductionTagsService } from './ecommerce-production-tags.service';

describe('EcommerceProductionTagsController', () => {
  let controller: EcommerceProductionTagsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionTagsController],
      providers: [EcommerceProductionTagsService],
    }).compile();

    controller = module.get<EcommerceProductionTagsController>(EcommerceProductionTagsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
