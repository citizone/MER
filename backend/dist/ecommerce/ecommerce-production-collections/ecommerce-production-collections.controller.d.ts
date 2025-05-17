import { EcommerceProductionCollectionsService } from './ecommerce-production-collections.service';
import { CreateEcommerceProductionCollectionDto } from './dto/create-ecommerce-production-collection.dto';
import { UpdateEcommerceProductionCollectionDto } from './dto/update-ecommerce-production-collection.dto';
export declare class EcommerceProductionCollectionsController {
    private readonly ecommerceProductionCollectionsService;
    constructor(ecommerceProductionCollectionsService: EcommerceProductionCollectionsService);
    create(createEcommerceProductionCollectionDto: CreateEcommerceProductionCollectionDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionCollectionDto: UpdateEcommerceProductionCollectionDto): string;
    remove(id: string): string;
}
