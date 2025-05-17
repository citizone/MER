import { EcommerceBrandsService } from './ecommerce-brands.service';
import { CreateEcommerceBrandDto } from './dto/create-ecommerce-brand.dto';
import { UpdateEcommerceBrandDto } from './dto/update-ecommerce-brand.dto';
export declare class EcommerceBrandsController {
    private readonly ecommerceBrandsService;
    constructor(ecommerceBrandsService: EcommerceBrandsService);
    create(createEcommerceBrandDto: CreateEcommerceBrandDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceBrandDto: UpdateEcommerceBrandDto): string;
    remove(id: string): string;
}
