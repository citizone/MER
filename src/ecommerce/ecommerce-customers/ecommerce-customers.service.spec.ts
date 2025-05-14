import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceCustomersService } from './ecommerce-customers.service';

describe('EcommerceCustomersService', () => {
  let service: EcommerceCustomersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceCustomersService],
    }).compile();

    service = module.get<EcommerceCustomersService>(EcommerceCustomersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
