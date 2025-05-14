import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceReviewsController } from './ecommerce-reviews.controller';
import { EcommerceReviewsService } from './ecommerce-reviews.service';

describe('EcommerceReviewsController', () => {
  let controller: EcommerceReviewsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceReviewsController],
      providers: [EcommerceReviewsService],
    }).compile();

    controller = module.get<EcommerceReviewsController>(EcommerceReviewsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
