import { CreateEcommerceProductionCollectionDto } from './dto/create-ecommerce-production-collection.dto';
import { UpdateEcommerceProductionCollectionDto } from './dto/update-ecommerce-production-collection.dto';
export declare class EcommerceProductionCollectionsService {
    create(createEcommerceProductionCollectionDto: CreateEcommerceProductionCollectionDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionCollectionDto: UpdateEcommerceProductionCollectionDto): string;
    remove(id: number): string;
}
