import { Test, TestingModule } from '@nestjs/testing';
import { FaqsFaqService } from './faqs-faq.service';

describe('FaqsFaqService', () => {
  let service: FaqsFaqService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FaqsFaqService],
    }).compile();

    service = module.get<FaqsFaqService>(FaqsFaqService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
