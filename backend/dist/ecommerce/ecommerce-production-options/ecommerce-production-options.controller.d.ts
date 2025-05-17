import { EcommerceProductionOptionsService } from './ecommerce-production-options.service';
import { CreateEcommerceProductionOptionDto } from './dto/create-ecommerce-production-option.dto';
import { UpdateEcommerceProductionOptionDto } from './dto/update-ecommerce-production-option.dto';
export declare class EcommerceProductionOptionsController {
    private readonly ecommerceProductionOptionsService;
    constructor(ecommerceProductionOptionsService: EcommerceProductionOptionsService);
    create(createEcommerceProductionOptionDto: CreateEcommerceProductionOptionDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionOptionDto: UpdateEcommerceProductionOptionDto): string;
    remove(id: string): string;
}
