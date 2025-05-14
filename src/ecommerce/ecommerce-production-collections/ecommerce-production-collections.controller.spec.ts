import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionCollectionsController } from './ecommerce-production-collections.controller';
import { EcommerceProductionCollectionsService } from './ecommerce-production-collections.service';

describe('EcommerceProductionCollectionsController', () => {
  let controller: EcommerceProductionCollectionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionCollectionsController],
      providers: [EcommerceProductionCollectionsService],
    }).compile();

    controller = module.get<EcommerceProductionCollectionsController>(EcommerceProductionCollectionsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
