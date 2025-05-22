import { Test, TestingModule } from '@nestjs/testing';
import { BlogTagsService } from '@blogs-tags/tags.service';
import { CreateBlogTagDto } from '@blogs-tags/dto/create-blog-tag.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify');

describe('BlogTagsService', () => {
	let service: BlogTagsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-tag-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);
		(slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-'));

		const module: TestingModule = await Test.createTestingModule({
			providers: [BlogTagsService],
		}).compile();

		service = module.get<BlogTagsService>(BlogTagsService);
		(service as any).tags = []; // Reset store cho mỗi test
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a tag', async () => {
			const dto: CreateBlogTagDto = { name: 'Test Tag' };
			const result = await service.create(dto);
			expect(result.name).toEqual(dto.name);
			expect(result.id).toEqual(mockUuid);
			expect(result.slug).toEqual('test-tag');
			expect((service as any).tags).toHaveLength(1);
		});

		it('should throw ConflictException if name exists', async () => {
			await service.create({ name: 'Test Tag' });
			await expect(service.create({ name: 'Test Tag' })).rejects.toThrow(ConflictException);
		});
	});
	// Thêm các test khác cho findAll, findOne, findManyByIds, update, remove...
	describe('findManyByIds', () => {
		it('should return tags for existing ids', async () => {
			const tag1 = await service.create({ name: 'Tag One', slug: 'tag-one' });
			const tag2 = await service.create({ name: 'Tag Two', slug: 'tag-two' });
			const result = await service.findManyByIds([tag1.id, tag2.id]);
			expect(result).toHaveLength(2);
			expect(result.map(t => t.id).sort()).toEqual([tag1.id, tag2.id].sort());
		});
		it('should return empty array for non-existing ids', async () => {
			const result = await service.findManyByIds(['non-existent-id']);
			expect(result).toHaveLength(0);
		});
	});
});
