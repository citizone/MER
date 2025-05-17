import { EcommerceReviewsService } from './ecommerce-reviews.service';
import { CreateEcommerceReviewDto } from './dto/create-ecommerce-review.dto';
import { UpdateEcommerceReviewDto } from './dto/update-ecommerce-review.dto';
export declare class EcommerceReviewsController {
    private readonly ecommerceReviewsService;
    constructor(ecommerceReviewsService: EcommerceReviewsService);
    create(createEcommerceReviewDto: CreateEcommerceReviewDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceReviewDto: UpdateEcommerceReviewDto): string;
    remove(id: string): string;
}
