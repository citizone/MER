import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceInvoicesController } from './ecommerce-invoices.controller';
import { EcommerceInvoicesService } from './ecommerce-invoices.service';

describe('EcommerceInvoicesController', () => {
  let controller: EcommerceInvoicesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceInvoicesController],
      providers: [EcommerceInvoicesService],
    }).compile();

    controller = module.get<EcommerceInvoicesController>(EcommerceInvoicesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
