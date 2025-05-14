import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionAttributeController } from './ecommerce-production-attribute.controller';
import { EcommerceProductionAttributeService } from './ecommerce-production-attribute.service';

describe('EcommerceProductionAttributeController', () => {
  let controller: EcommerceProductionAttributeController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceProductionAttributeController],
      providers: [EcommerceProductionAttributeService],
    }).compile();

    controller = module.get<EcommerceProductionAttributeController>(EcommerceProductionAttributeController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
