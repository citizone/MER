import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceDiscountsController } from './ecommerce-discounts.controller';
import { EcommerceDiscountsService } from './ecommerce-discounts.service';

describe('EcommerceDiscountsController', () => {
  let controller: EcommerceDiscountsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceDiscountsController],
      providers: [EcommerceDiscountsService],
    }).compile();

    controller = module.get<EcommerceDiscountsController>(EcommerceDiscountsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
