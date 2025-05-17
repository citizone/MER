import { EcommerceProductionLabelsService } from './ecommerce-production-labels.service';
import { CreateEcommerceProductionLabelDto } from './dto/create-ecommerce-production-label.dto';
import { UpdateEcommerceProductionLabelDto } from './dto/update-ecommerce-production-label.dto';
export declare class EcommerceProductionLabelsController {
    private readonly ecommerceProductionLabelsService;
    constructor(ecommerceProductionLabelsService: EcommerceProductionLabelsService);
    create(createEcommerceProductionLabelDto: CreateEcommerceProductionLabelDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionLabelDto: UpdateEcommerceProductionLabelDto): string;
    remove(id: string): string;
}
