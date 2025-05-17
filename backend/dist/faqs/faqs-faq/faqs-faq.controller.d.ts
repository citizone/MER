import { FaqsFaqService } from './faqs-faq.service';
import { CreateFaqsFaqDto } from './dto/create-faqs-faq.dto';
import { UpdateFaqsFaqDto } from './dto/update-faqs-faq.dto';
export declare class FaqsFaqController {
    private readonly faqsFaqService;
    constructor(faqsFaqService: FaqsFaqService);
    create(createFaqsFaqDto: CreateFaqsFaqDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateFaqsFaqDto: UpdateFaqsFaqDto): string;
    remove(id: string): string;
}
