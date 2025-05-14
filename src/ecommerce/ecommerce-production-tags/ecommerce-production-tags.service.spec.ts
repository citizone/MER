import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceProductionTagsService } from './ecommerce-production-tags.service';

describe('EcommerceProductionTagsService', () => {
  let service: EcommerceProductionTagsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceProductionTagsService],
    }).compile();

    service = module.get<EcommerceProductionTagsService>(EcommerceProductionTagsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
