import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceInvoicesService } from './ecommerce-invoices.service';

describe('EcommerceInvoicesService', () => {
  let service: EcommerceInvoicesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceInvoicesService],
    }).compile();

    service = module.get<EcommerceInvoicesService>(EcommerceInvoicesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
