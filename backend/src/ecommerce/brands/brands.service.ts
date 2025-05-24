import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateBrandDto } from '@ecommerce-brands/dto/create-brand.dto';
import { UpdateBrandDto } from '@ecommerce-brands/dto/update-brand.dto';
import { BrandDto } from '@ecommerce-brands/dto/brand.dto';
import { PaginatedBrandResponseDto } from '@ecommerce-brands/dto/paginated-brand-response.dto';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

interface Brand {
	id: string;
	name: string;
	slug: string;
	description?: string;
	logoUrl?: string;
	websiteUrl?: string;
	countryOfOrigin?: string;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class BrandsService {
	private brands: Brand[] = [];

	private generateSlug(name: string): string {
		return slugify(name, { lower: true, strict: true, trim: true, replacement: '-' });
	}

	async create(createDto: CreateBrandDto): Promise<BrandDto> {
		const { name } = createDto;
		let slug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(name);

		if (this.brands.find(brand => brand.slug === slug)) {
			slug = `${slug}-${Math.random().toString(36).substring(2, 7)}`;
		}
		if (this.brands.find(brand => brand.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Thương hiệu với tên "${name}" đã tồn tại.`);
		}

		const newBrand: Brand = {
			id: uuidv4(),
			name,
			slug,
			description: createDto.description,
			logoUrl: createDto.logoUrl,
			websiteUrl: createDto.websiteUrl,
			countryOfOrigin: createDto.countryOfOrigin,
			isActive: createDto.isActive ?? true,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.brands.push(newBrand);
		return new BrandDto(newBrand);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		isActive?: boolean,
	): Promise<PaginatedBrandResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.brands];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(brand =>
				brand.name.toLowerCase().includes(searchTerm) ||
				brand.slug.toLowerCase().includes(searchTerm) ||
				(brand.description && brand.description.toLowerCase().includes(searchTerm)),
			);
		}
		if (isActive !== undefined) {
			filtered = filtered.filter(brand => brand.isActive === isActive);
		}

		filtered.sort((a, b) => a.name.localeCompare(b.name));

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const data = filtered.slice(skip, skip + sanitizedLimit);

		return {
			data: data.map(brand => new BrandDto(brand)),
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrSlug: string): Promise<BrandDto> {
		const brand = this.brands.find(b => b.id === idOrSlug || b.slug === idOrSlug);
		if (!brand) {
			throw new NotFoundException(`Thương hiệu với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return new BrandDto(brand);
	}

	async checkBrandExists(id: string): Promise<boolean> {
		return !!this.brands.find(b => b.id === id);
	}

	async update(id: string, updateDto: UpdateBrandDto): Promise<BrandDto> {
		const index = this.brands.findIndex(b => b.id === id);
		if (index === -1) {
			throw new NotFoundException(`Thương hiệu với ID "${id}" không tìm thấy.`);
		}

		const brandToUpdate = { ...this.brands[index] };

		if (updateDto.name && updateDto.name.toLowerCase() !== brandToUpdate.name.toLowerCase()) {
			if (this.brands.find(b => b.name.toLowerCase() === updateDto.name!.toLowerCase() && b.id !== id)) {
				throw new ConflictException(`Thương hiệu với tên "${updateDto.name}" đã tồn tại.`);
			}
			brandToUpdate.name = updateDto.name;
			if (!updateDto.slug) brandToUpdate.slug = this.generateSlug(updateDto.name);
		}

		if (updateDto.slug && updateDto.slug !== brandToUpdate.slug) {
			const newSlug = this.generateSlug(updateDto.slug);
			if (this.brands.find(b => b.slug === newSlug && b.id !== id)) {
				throw new ConflictException(`Thương hiệu với slug "${newSlug}" đã tồn tại.`);
			}
			brandToUpdate.slug = newSlug;
		}

		if (updateDto.description !== undefined) brandToUpdate.description = updateDto.description;
		if (updateDto.logoUrl !== undefined) brandToUpdate.logoUrl = updateDto.logoUrl;
		if (updateDto.websiteUrl !== undefined) brandToUpdate.websiteUrl = updateDto.websiteUrl;
		if (updateDto.countryOfOrigin !== undefined) brandToUpdate.countryOfOrigin = updateDto.countryOfOrigin;
		if (updateDto.isActive !== undefined) brandToUpdate.isActive = updateDto.isActive;

		brandToUpdate.updatedAt = new Date();
		this.brands[index] = brandToUpdate;
		return new BrandDto(brandToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.brands.findIndex(b => b.id === id);
		if (index === -1) {
			throw new NotFoundException(`Thương hiệu với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Kiểm tra xem có sản phẩm nào đang sử dụng thương hiệu này không trước khi xóa.
		// Ví dụ: const productsWithBrand = await this.productsService.countProductsByBrandId(id);
		// if (productsWithBrand > 0) {
		// throw new BadRequestException(`Không thể xóa thương hiệu vì có sản phẩm đang sử dụng.`);
		// }
		this.brands.splice(index, 1);
	}
}
