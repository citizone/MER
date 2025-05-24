import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CreateLabelDto } from '@ecommerce-labels/dto/create-label.dto';
import { UpdateLabelDto } from '@ecommerce-labels/dto/update-label.dto';
import { LabelDto } from '@ecommerce-labels/dto/label.dto';
import { PaginatedLabelResponseDto } from '@ecommerce-labels/dto/paginated-label-response.dto';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

interface Label {
	id: string;
	name: string;
	slug: string;
	description?: string;
	color?: string;
	icon?: string;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class LabelsService {
	private labels: Label[] = [];

	private generateSlug(name: string): string {
		return slugify(name, { lower: true, strict: true, trim: true, replacement: '-' });
	}

	async create(createDto: CreateLabelDto): Promise<LabelDto> {
		const { name } = createDto;
		let slug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(name);

		if (this.labels.find(label => label.slug === slug)) {
			slug = `${slug}-${Math.random().toString(36).substring(2, 7)}`;
		}
		if (this.labels.find(label => label.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Nhãn với tên "${name}" đã tồn tại.`);
		}

		const newLabel: Label = {
			id: uuidv4(),
			name,
			slug,
			description: createDto.description,
			color: createDto.color,
			icon: createDto.icon,
			isActive: createDto.isActive ?? true,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.labels.push(newLabel);
		return new LabelDto(newLabel);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		isActive?: boolean,
	): Promise<PaginatedLabelResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.labels];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(label =>
				label.name.toLowerCase().includes(searchTerm) ||
				label.slug.toLowerCase().includes(searchTerm) ||
				(label.description && label.description.toLowerCase().includes(searchTerm)),
			);
		}
		if (isActive !== undefined) {
			filtered = filtered.filter(label => label.isActive === isActive);
		}

		filtered.sort((a, b) => a.name.localeCompare(b.name));

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const data = filtered.slice(skip, skip + sanitizedLimit);

		return {
			data: data.map(label => new LabelDto(label)),
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrSlug: string): Promise<LabelDto> {
		const label = this.labels.find(l => l.id === idOrSlug || l.slug === idOrSlug);
		if (!label) {
			throw new NotFoundException(`Nhãn với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return new LabelDto(label);
	}

	async findManyByIds(ids: string[]): Promise<LabelDto[]> {
		if (!ids || ids.length === 0) return [];
		return this.labels
			.filter(label => ids.includes(label.id))
			.map(label => new LabelDto(label));
	}

	async findManyBySlugs(slugs: string[]): Promise<LabelDto[]> {
		if (!slugs || slugs.length === 0) return [];
		const lowerCaseSlugs = slugs.map(s => s.toLowerCase().trim());
		return this.labels
			.filter(label => lowerCaseSlugs.includes(label.slug.toLowerCase()))
			.map(label => new LabelDto(label));
	}

	async update(id: string, updateDto: UpdateLabelDto): Promise<LabelDto> {
		const index = this.labels.findIndex(l => l.id === id);
		if (index === -1) {
			throw new NotFoundException(`Nhãn với ID "${id}" không tìm thấy.`);
		}

		const labelToUpdate = { ...this.labels[index] };

		if (updateDto.name && updateDto.name.toLowerCase() !== labelToUpdate.name.toLowerCase()) {
			if (this.labels.find(l => l.name.toLowerCase() === updateDto.name!.toLowerCase() && l.id !== id)) {
				throw new ConflictException(`Nhãn với tên "${updateDto.name}" đã tồn tại.`);
			}
			labelToUpdate.name = updateDto.name;
			if (!updateDto.slug) labelToUpdate.slug = this.generateSlug(updateDto.name);
		}

		if (updateDto.slug && updateDto.slug !== labelToUpdate.slug) {
			const newSlug = this.generateSlug(updateDto.slug);
			if (this.labels.find(l => l.slug === newSlug && l.id !== id)) {
				throw new ConflictException(`Nhãn với slug "${newSlug}" đã tồn tại.`);
			}
			labelToUpdate.slug = newSlug;
		}

		if (updateDto.description !== undefined) labelToUpdate.description = updateDto.description;
		if (updateDto.color !== undefined) labelToUpdate.color = updateDto.color;
		if (updateDto.icon !== undefined) labelToUpdate.icon = updateDto.icon;
		if (updateDto.isActive !== undefined) labelToUpdate.isActive = updateDto.isActive;

		labelToUpdate.updatedAt = new Date();
		this.labels[index] = labelToUpdate;
		return new LabelDto(labelToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.labels.findIndex(l => l.id === id);
		if (index === -1) {
			throw new NotFoundException(`Nhãn với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Kiểm tra xem có sản phẩm nào đang sử dụng nhãn này không trước khi xóa.
		this.labels.splice(index, 1);
	}
}
