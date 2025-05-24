import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { CreateTopicCategoryDto } from './dto/create-topic-category.dto';
import { UpdateTopicCategoryDto } from './dto/update-topic-category.dto';
import { TopicCategoryDto } from './dto/topic-category.dto';
import { PaginatedTopicCategoryResponseDto } from './dto/paginated-topic-category-response.dto';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

interface TopicCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentCategoryId?: string | null;
  sortOrder?: number;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class TopicCategoriesService {
  private categories: TopicCategory[] = [];

  private generateSlug(name: string): string {
    return slugify(name, { lower: true, strict: true, trim: true, replacement: '-' });
  }

  async create(createDto: CreateTopicCategoryDto): Promise<TopicCategoryDto> {
    const { name, parentCategoryId } = createDto;
    let slug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(name);

    if (this.categories.find(c => c.slug === slug)) {
      slug = `${slug}-${Math.random().toString(36).substring(2, 7)}`;
    }
    if (this.categories.find(c => c.name.toLowerCase() === name.toLowerCase())) {
      throw new ConflictException(`Danh mục chủ đề với tên "${name}" đã tồn tại.`);
    }

    if (parentCategoryId) {
      const parentExists = this.categories.find(c => c.id === parentCategoryId);
      if (!parentExists) {
        throw new BadRequestException(`Danh mục chủ đề cha với ID "${parentCategoryId}" không tồn tại.`);
      }
    }

    const newCategory: TopicCategory = {
      id: uuidv4(),
      name,
      slug,
      description: createDto.description,
      imageUrl: createDto.imageUrl,
      parentCategoryId: parentCategoryId || null,
      sortOrder: createDto.sortOrder ?? 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.categories.push(newCategory);
    return new TopicCategoryDto(newCategory);
  }

  async findAll(
      page: number = 1,
      limit: number = 10,
      search?: string,
      parentId?: string | 'null', // 'null' để tìm danh mục gốc
  ): Promise<PaginatedTopicCategoryResponseDto> {
    const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
    const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
    let filtered = [...this.categories];

    if (search) {
      const searchTerm = search.toLowerCase();
      filtered = filtered.filter(cat =>
          cat.name.toLowerCase().includes(searchTerm) ||
          cat.slug.toLowerCase().includes(searchTerm) ||
          (cat.description && cat.description.toLowerCase().includes(searchTerm)),
      );
    }

    if (parentId !== undefined) {
      filtered = filtered.filter(cat =>
          parentId === 'null' ? !cat.parentCategoryId : cat.parentCategoryId === parentId
      );
    }

    filtered.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));

    const total = filtered.length;
    const totalPages = Math.ceil(total / sanitizedLimit);
    const skip = (sanitizedPage - 1) * sanitizedLimit;
    const data = filtered.slice(skip, skip + sanitizedLimit);

    return {
      data: data.map(cat => new TopicCategoryDto(cat)),
      meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
    };
  }

  async findOne(idOrSlug: string): Promise<TopicCategoryDto> {
    const category = this.categories.find(c => c.id === idOrSlug || c.slug === idOrSlug);
    if (!category) {
      throw new NotFoundException(`Danh mục chủ đề với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
    }
    return new TopicCategoryDto(category);
  }

  async checkCategoryExists(id: string): Promise<boolean> {
    return !!this.categories.find(c => c.id === id);
  }

  async update(id: string, updateDto: UpdateTopicCategoryDto): Promise<TopicCategoryDto> {
    const index = this.categories.findIndex(c => c.id === id);
    if (index === -1) {
      throw new NotFoundException(`Danh mục chủ đề với ID "${id}" không tìm thấy.`);
    }

    const categoryToUpdate = { ...this.categories[index] };

    if (updateDto.name && updateDto.name.toLowerCase() !== categoryToUpdate.name.toLowerCase()) {
      if (this.categories.find(c => c.name.toLowerCase() === updateDto.name!.toLowerCase() && c.id !== id)) {
        throw new ConflictException(`Danh mục chủ đề với tên "${updateDto.name}" đã tồn tại.`);
      }
      categoryToUpdate.name = updateDto.name;
      if (!updateDto.slug) categoryToUpdate.slug = this.generateSlug(updateDto.name);
    }

    if (updateDto.slug && updateDto.slug !== categoryToUpdate.slug) {
      const newSlug = this.generateSlug(updateDto.slug);
      if (this.categories.find(c => c.slug === newSlug && c.id !== id)) {
        throw new ConflictException(`Danh mục chủ đề với slug "${newSlug}" đã tồn tại.`);
      }
      categoryToUpdate.slug = newSlug;
    }

    if (updateDto.description !== undefined) categoryToUpdate.description = updateDto.description;
    if (updateDto.imageUrl !== undefined) categoryToUpdate.imageUrl = updateDto.imageUrl;
    if (updateDto.sortOrder !== undefined) categoryToUpdate.sortOrder = updateDto.sortOrder;

    if (updateDto.parentCategoryId !== undefined) {
      if (updateDto.parentCategoryId === id) {
        throw new BadRequestException('Danh mục không thể tự làm cha của chính nó.');
      }
      if (updateDto.parentCategoryId === null) {
        categoryToUpdate.parentCategoryId = null;
      } else {
        const parentExists = this.categories.find(c => c.id === updateDto.parentCategoryId);
        if (!parentExists) {
          throw new BadRequestException(`Danh mục cha với ID "${updateDto.parentCategoryId}" không tồn tại.`);
        }
        categoryToUpdate.parentCategoryId = updateDto.parentCategoryId;
      }
    }

    categoryToUpdate.updatedAt = new Date();
    this.categories[index] = categoryToUpdate;
    return new TopicCategoryDto(categoryToUpdate);
  }

  async remove(id: string): Promise<void> {
    const index = this.categories.findIndex(c => c.id === id);
    if (index === -1) {
      throw new NotFoundException(`Danh mục chủ đề với ID "${id}" không tìm thấy.`);
    }
    const hasChildren = this.categories.some(c => c.parentCategoryId === id);
    if (hasChildren) {
      throw new BadRequestException(`Không thể xóa danh mục "${this.categories[index].name}" vì có danh mục con.`);
    }
    // (Nâng cao) Kiểm tra xem có topic items nào đang sử dụng danh mục này không
    this.categories.splice(index, 1);
  }
}
