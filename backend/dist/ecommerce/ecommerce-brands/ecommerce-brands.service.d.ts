import { CreateEcommerceBrandDto } from './dto/create-ecommerce-brand.dto';
import { UpdateEcommerceBrandDto } from './dto/update-ecommerce-brand.dto';
export declare class EcommerceBrandsService {
    create(createEcommerceBrandDto: CreateEcommerceBrandDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceBrandDto: UpdateEcommerceBrandDto): string;
    remove(id: number): string;
}
