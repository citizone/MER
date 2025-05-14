import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceBrandsService } from './ecommerce-brands.service';

describe('EcommerceBrandsService', () => {
  let service: EcommerceBrandsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceBrandsService],
    }).compile();

    service = module.get<EcommerceBrandsService>(EcommerceBrandsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
