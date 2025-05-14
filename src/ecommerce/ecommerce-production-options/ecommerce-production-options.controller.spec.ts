import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionOptionsController } from './ecommerce-production-options.controller';
import { EcommerceProductionOptionsService } from './ecommerce-production-options.service';

describe('EcommerceProductionOptionsController', () => {
  let controller: EcommerceProductionOptionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionOptionsController],
      providers: [EcommerceProductionOptionsService],
    }).compile();

    controller = module.get<EcommerceProductionOptionsController>(EcommerceProductionOptionsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
