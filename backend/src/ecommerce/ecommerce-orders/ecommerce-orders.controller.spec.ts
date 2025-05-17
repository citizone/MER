import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceOrdersController } from './ecommerce-orders.controller';
import { EcommerceOrdersService } from './ecommerce-orders.service';

describe('EcommerceOrdersController', () => {
  let controller: EcommerceOrdersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceOrdersController],
      providers: [EcommerceOrdersService],
    }).compile();

    controller = module.get<EcommerceOrdersController>(EcommerceOrdersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
