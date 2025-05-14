import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceCustomersController } from './ecommerce-customers.controller';
import { EcommerceCustomersService } from './ecommerce-customers.service';

describe('EcommerceCustomersController', () => {
  let controller: EcommerceCustomersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceCustomersController],
      providers: [EcommerceCustomersService],
    }).compile();

    controller = module.get<EcommerceCustomersController>(EcommerceCustomersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
