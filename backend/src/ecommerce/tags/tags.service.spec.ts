import { Test, TestingModule } from '@nestjs/testing';
import { TagsService } from '@ecommerce-tags/tags.service';
import { CreateTagDto } from '@ecommerce-tags/dto/create-tag.dto';
import { UpdateTagDto } from '@ecommerce-tags/dto/update-tag.dto';
import { TagDto } from '@ecommerce-tags/dto/tag.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';
import { PaginatedTagResponseDto } from '@ecommerce-tags/dto/paginated-tag-response.dto';

// Mock uuid and slugify
jest.mock('uuid', () => ({
	v4: jest.fn(),
}));
jest.mock('slugify');

interface InternalTag { // Mirror the internal Tag interface
	id: string;
	name: string;
	slug: string;
	description?: string;
	createdAt: Date;
	updatedAt: Date;
}

describe('TagsService (Ecommerce)', () => {
	let service: TagsService;
	let mockTagsStore: InternalTag[];
	let mockUuid: string;
	const currentDate = new Date();

	beforeEach(async () => {
		mockUuid = 'test-tag-uuid-123';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);
		(slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, ''));


		mockTagsStore = [
			{
				id: 'uuid-tag1',
				name: 'Khuyến Mãi',
				slug: 'khuyen-mai',
				description: 'Sản phẩm khuyến mãi',
				createdAt: currentDate,
				updatedAt: currentDate,
			},
			{
				id: 'uuid-tag2',
				name: 'Hàng Mới Về',
				slug: 'hang-moi-ve',
				description: 'Sản phẩm mới',
				createdAt: currentDate,
				updatedAt: currentDate,
			},
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [TagsService],
		}).compile();

		service = module.get<TagsService>(TagsService);
		(service as any).tags = mockTagsStore; // Inject mock store
		jest.clearAllMocks(); // Clear mocks before each test
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new tag successfully', async () => {
			const createDto: CreateTagDto = { name: 'Bán Chạy', description: 'Sản phẩm bán chạy nhất' };
			const expectedSlug = 'ban-chay';
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedSlug);

			const result = await service.create(createDto);
			expect(result).toBeInstanceOf(TagDto);
			expect(result.id).toEqual(mockUuid);
			expect(result.name).toEqual(createDto.name);
			expect(result.slug).toEqual(expectedSlug);
			expect(mockTagsStore.find(tag => tag.slug === expectedSlug)).toBeDefined();
		});

		it('should use provided slug if available and generate it correctly', async () => {
			const createDto: CreateTagDto = { name: 'Giá Tốt', slug: 'gia-tot-custom' };
			const expectedSlug = 'gia-tot-custom'; // slugify will process this
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedSlug);

			const result = await service.create(createDto);
			expect(result.slug).toEqual(expectedSlug);
		});

		it('should handle slug conflict by appending a random string', async () => {
			const dto1: CreateTagDto = { name: 'Tag Name 1' };
			(slugify as unknown as jest.Mock).mockReturnValueOnce('tag-name-1');
			await service.create(dto1); // Creates 'tag-name-1'

			const dto2: CreateTagDto = { name: 'Tag Name 2' }; // Different name
			(slugify as unknown as jest.Mock).mockReturnValueOnce('tag-name-1'); // Force same generated slug
			const result2 = await service.create(dto2);

			expect(result2.slug).not.toEqual('tag-name-1');
			expect(result2.slug).toMatch(/^tag-name-1-[a-z0-9]{5,6}$/);
		});

		it('should throw ConflictException if tag name already exists', async () => {
			const createDto: CreateTagDto = { name: 'Khuyến Mãi', slug: 'khuyen-mai-moi' }; // existing name
			await expect(service.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('findAll', () => {
		it('should return paginated tags', async () => {
			const result: PaginatedTagResponseDto = await service.findAll(1, 1);
			expect(result.data).toHaveLength(1);
			expect(result.meta.total).toEqual(mockTagsStore.length);
			expect(result.meta.totalPages).toEqual(Math.ceil(mockTagsStore.length));
			expect(result.data[0]).toBeInstanceOf(TagDto);
		});

		it('should filter tags by search term (name)', async () => {
			const result = await service.findAll(1, 10, 'Mới');
			expect(result.data).toHaveLength(1);
			expect(result.data[0].name).toEqual('Hàng Mới Về');
		});

		it('should filter tags by search term (slug)', async () => {
			const result = await service.findAll(1, 10, 'khuyen');
			expect(result.data).toHaveLength(1);
			expect(result.data[0].slug).toEqual('khuyen-mai');
		});
	});

	describe('findOne', () => {
		it('should return a tag if found by ID', async () => {
			const id = 'uuid-tag1';
			const result = await service.findOne(id);
			expect(result).toBeInstanceOf(TagDto);
			expect(result.id).toEqual(id);
		});

		it('should return a tag if found by slug (case-insensitive for search, but stored as lowercase)', async () => {
			const slug = 'KHUYEN-MAI';
			const result = await service.findOne(slug);
			expect(result).toBeInstanceOf(TagDto);
			expect(result.slug).toEqual('khuyen-mai');
		});

		it('should throw NotFoundException if tag is not found', async () => {
			await expect(service.findOne('non-existent-id-or-slug')).rejects.toThrow(NotFoundException);
		});
	});

	describe('findManyByIds', () => {
		it('should return tags for existing ids', async () => {
			const result = await service.findManyByIds(['uuid-tag1', 'uuid-tag2']);
			expect(result).toHaveLength(2);
			expect(result.map(t => t.id).sort()).toEqual(['uuid-tag1', 'uuid-tag2'].sort());
		});
		it('should return empty array for non-existing ids', async () => {
			const result = await service.findManyByIds(['non-existent-id']);
			expect(result).toHaveLength(0);
		});
	});

	describe('findManyByNamesOrSlugs', () => {
		it('should return tags for existing names or slugs (case-insensitive)', async () => {
			const result = await service.findManyByNamesOrSlugs(['Khuyến Mãi', 'hang-moi-ve', 'NON_EXISTENT']);
			expect(result).toHaveLength(2);
			const slugs = result.map(t => t.slug).sort();
			expect(slugs).toContain('khuyen-mai');
			expect(slugs).toContain('hang-moi-ve');
		});
	});


	describe('update', () => {
		it('should update an existing tag', async () => {
			const id = 'uuid-tag1'; // Khuyến Mãi
			const updateDto: UpdateTagDto = { name: 'Siêu Khuyến Mãi', description: 'Mô tả mới' };
			const expectedNewSlug = 'sieu-khuyen-mai';
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedNewSlug);

			const result = await service.update(id, updateDto);
			expect(result.name).toEqual('Siêu Khuyến Mãi');
			expect(result.slug).toEqual(expectedNewSlug);
			expect(result.description).toEqual('Mô tả mới');
			expect(mockTagsStore.find(tag => tag.id === id)?.name).toEqual('Siêu Khuyến Mãi');
		});

		it('should update slug if name changes and slug is not provided in DTO', async () => {
			const id = 'uuid-tag1';
			const updateDto: UpdateTagDto = { name: 'Ưu Đãi Đặc Biệt' }; // slug not provided
			const expectedNewSlug = 'uu-dai-dac-biet';
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedNewSlug);

			const result = await service.update(id, updateDto);
			expect(result.slug).toEqual(expectedNewSlug);
		});

		it('should use provided slug if available in DTO', async () => {
			const id = 'uuid-tag1';
			const updateDto: UpdateTagDto = { name: 'Ưu Đãi Đặc Biệt Khác', slug: 'uu-dai-moi-2025' };
			const expectedNewSlug = 'uu-dai-moi-2025'; // slugify will process this
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedNewSlug);

			const result = await service.update(id, updateDto);
			expect(result.slug).toEqual(expectedNewSlug);
		});

		it('should throw NotFoundException if tag to update is not found', async () => {
			const updateDto: UpdateTagDto = { name: 'Không tìm thấy' };
			await expect(service.update('non-existent-id', updateDto)).rejects.toThrow(NotFoundException);
		});

		it('should throw ConflictException if updated name already exists for another tag', async () => {
			const idToUpdate = 'uuid-tag1';
			const updateDto: UpdateTagDto = { name: 'Hàng Mới Về' }; // Name of uuid-tag2
			await expect(service.update(idToUpdate, updateDto)).rejects.toThrow(ConflictException);
		});

		it('should throw ConflictException if updated slug already exists for another tag', async () => {
			const idToUpdate = 'uuid-tag1';
			const updateDto: UpdateTagDto = { slug: 'hang-moi-ve' }; // Slug of uuid-tag2
			(slugify as unknown as jest.Mock).mockReturnValueOnce('hang-moi-ve');
			await expect(service.update(idToUpdate, updateDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('remove', () => {
		it('should remove a tag successfully', async () => {
			const idToRemove = 'uuid-tag1';
			const initialLength = mockTagsStore.length;
			await service.remove(idToRemove);
			expect(mockTagsStore.length).toBe(initialLength - 1);
			expect(mockTagsStore.find(tag => tag.id === idToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if tag to remove is not found', async () => {
			await expect(service.remove('non-existent-id')).rejects.toThrow(NotFoundException);
		});
	});
});
