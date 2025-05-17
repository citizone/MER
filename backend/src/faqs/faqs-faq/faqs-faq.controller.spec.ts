import { Test, TestingModule } from '@nestjs/testing';
import { FaqsFaqController } from './faqs-faq.controller';
import { FaqsFaqService } from './faqs-faq.service';

describe('FaqsFaqController', () => {
  let controller: FaqsFaqController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FaqsFaqController],
      providers: [FaqsFaqService],
    }).compile();

    controller = module.get<FaqsFaqController>(FaqsFaqController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
