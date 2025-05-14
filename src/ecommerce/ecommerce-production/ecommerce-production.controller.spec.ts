import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionController } from './ecommerce-production.controller';
import { EcommerceProductionService } from './ecommerce-production.service';

describe('EcommerceProductionController', () => {
  let controller: EcommerceProductionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionController],
      providers: [EcommerceProductionService],
    }).compile();

    controller = module.get<EcommerceProductionController>(EcommerceProductionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
