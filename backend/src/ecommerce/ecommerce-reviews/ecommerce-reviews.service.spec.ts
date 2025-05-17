import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceReviewsService } from './ecommerce-reviews.service';

describe('EcommerceReviewsService', () => {
  let service: EcommerceReviewsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EcommerceReviewsService],
    }).compile();

    service = module.get<EcommerceReviewsService>(EcommerceReviewsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
