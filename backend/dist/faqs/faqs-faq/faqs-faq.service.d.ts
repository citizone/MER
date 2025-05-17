import { CreateFaqsFaqDto } from './dto/create-faqs-faq.dto';
import { UpdateFaqsFaqDto } from './dto/update-faqs-faq.dto';
export declare class FaqsFaqService {
    create(createFaqsFaqDto: CreateFaqsFaqDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateFaqsFaqDto: UpdateFaqsFaqDto): string;
    remove(id: number): string;
}
