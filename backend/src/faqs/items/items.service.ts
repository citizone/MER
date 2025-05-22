import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { CreateFaqItemDto } from '@faqs-items/dto/create-faq-item.dto';
import { UpdateFaqItemDto } from '@faqs-items/dto/update-faq-item.dto';
import { FaqItemDto } from '@faqs-items/dto/faq-item.dto';
import { PaginatedFaqItemResponseDto } from '@faqs-items/dto/paginated-faq-item-response.dto';
import { FaqCategoriesService } from '@faqs-categories/categories.service';
import { FaqCategoryDto } from '@faqs-categories/dto/faq-category.dto'; // Import để dùng làm kiểu
import { v4 as uuidv4 } from 'uuid';

interface FaqItem {
	id: string;
	question: string;
	answer: string;
	faqCategoryId: string;
	isActive?: boolean;
	sortOrder?: number;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class FaqItemsService {
	private faqItems: FaqItem[] = [];

	constructor(
		@Inject(forwardRef(() => FaqCategoriesService))
		private readonly categoriesService: FaqCategoriesService,
	) {
	}

	private async mapFaqItemToDto(item: FaqItem): Promise<FaqItemDto> {
		let categoryDto: FaqCategoryDto | undefined = undefined;
		if (item.faqCategoryId) {
			try {
				categoryDto = await this.categoriesService.findOne(item.faqCategoryId);
			} catch (error) {
				console.warn(`FAQ Category with ID "${item.faqCategoryId}" not found for FAQ item "${item.id}".`);
			}
		}
		return new FaqItemDto({
			...item,
			category: categoryDto,
		});
	}

	async create(createDto: CreateFaqItemDto): Promise<FaqItemDto> {
		const { faqCategoryId } = createDto;

		const categoryExists = await this.categoriesService.checkCategoryExists(faqCategoryId);
		if (!categoryExists) {
			throw new BadRequestException(`Danh mục FAQ với ID "${faqCategoryId}" không tồn tại.`);
		}

		// (Tùy chọn) Kiểm tra trùng lặp câu hỏi trong cùng một danh mục
		// const existingItem = this.faqItems.find(
		//    item => item.faqCategoryId === faqCategoryId && item.question.toLowerCase() === createDto.question.toLowerCase()
		// );
		// if (existingItem) {
		//    throw new ConflictException(`Câu hỏi "${createDto.question}" đã tồn tại trong danh mục này.`);
		// }

		const newItemInternal: FaqItem = {
			id: uuidv4(),
			...createDto,
			isActive: createDto.isActive ?? true,
			sortOrder: createDto.sortOrder ?? 0,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.faqItems.push(newItemInternal);
		return this.mapFaqItemToDto(newItemInternal);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		faqCategoryId?: string,
		isActive?: boolean,
	): Promise<PaginatedFaqItemResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.faqItems];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(item =>
				item.question.toLowerCase().includes(searchTerm) ||
				item.answer.toLowerCase().includes(searchTerm),
			);
		}
		if (faqCategoryId) {
			filtered = filtered.filter(item => item.faqCategoryId === faqCategoryId);
		}
		if (isActive !== undefined) {
			filtered = filtered.filter(item => item.isActive === isActive);
		}

		filtered.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.question.localeCompare(b.question));

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
		const data = await Promise.all(dataInternal.map(item => this.mapFaqItemToDto(item)));

		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(id: string): Promise<FaqItemDto> {
		const itemInternal = this.faqItems.find(item => item.id === id);
		if (!itemInternal) {
			throw new NotFoundException(`FAQ item với ID "${id}" không tìm thấy.`);
		}
		return this.mapFaqItemToDto(itemInternal);
	}

	async update(id: string, updateDto: UpdateFaqItemDto): Promise<FaqItemDto> {
		const index = this.faqItems.findIndex(item => item.id === id);
		if (index === -1) {
			throw new NotFoundException(`FAQ item với ID "${id}" không tìm thấy.`);
		}

		const itemToUpdate = { ...this.faqItems[index] };

		if (updateDto.faqCategoryId !== undefined) {
			if (updateDto.faqCategoryId === null) { // Cho phép gỡ khỏi category
				itemToUpdate.faqCategoryId = undefined as any; // Hoặc xử lý khác nếu faqCategoryId là bắt buộc
			} else {
				const categoryExists = await this.categoriesService.checkCategoryExists(updateDto.faqCategoryId);
				if (!categoryExists) {
					throw new BadRequestException(`Danh mục FAQ với ID "${updateDto.faqCategoryId}" không tồn tại.`);
				}
				itemToUpdate.faqCategoryId = updateDto.faqCategoryId;
			}
		}

		if (updateDto.question !== undefined) itemToUpdate.question = updateDto.question;
		if (updateDto.answer !== undefined) itemToUpdate.answer = updateDto.answer;
		if (updateDto.isActive !== undefined) itemToUpdate.isActive = updateDto.isActive;
		if (updateDto.sortOrder !== undefined) itemToUpdate.sortOrder = updateDto.sortOrder;

		itemToUpdate.updatedAt = new Date();
		this.faqItems[index] = itemToUpdate;
		return this.mapFaqItemToDto(itemToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.faqItems.findIndex(item => item.id === id);
		if (index === -1) {
			throw new NotFoundException(`FAQ item với ID "${id}" không tìm thấy.`);
		}
		this.faqItems.splice(index, 1);
	}

	// (Tùy chọn) Dùng cho FaqCategoriesService để kiểm tra trước khi xóa category
	async countItemsByCategoryId(faqCategoryId: string): Promise<number> {
		return this.faqItems.filter(item => item.faqCategoryId === faqCategoryId).length;
	}
}
