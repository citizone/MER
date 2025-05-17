import { CreateEcommerceReviewDto } from './dto/create-ecommerce-review.dto';
import { UpdateEcommerceReviewDto } from './dto/update-ecommerce-review.dto';
export declare class EcommerceReviewsService {
    create(createEcommerceReviewDto: CreateEcommerceReviewDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceReviewDto: UpdateEcommerceReviewDto): string;
    remove(id: number): string;
}
