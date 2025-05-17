import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionLabelsController } from './ecommerce-production-labels.controller';
import { EcommerceProductionLabelsService } from './ecommerce-production-labels.service';

describe('EcommerceProductionLabelsController', () => {
  let controller: EcommerceProductionLabelsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionLabelsController],
      providers: [EcommerceProductionLabelsService],
    }).compile();

    controller = module.get<EcommerceProductionLabelsController>(EcommerceProductionLabelsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
