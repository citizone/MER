import { Test, TestingModule } from '@nestjs/testing';
import { TagsController } from '@ecommerce-tags/tags.controller';
import { TagsService } from '@ecommerce-tags/tags.service';
import { CreateTagDto } from '@ecommerce-tags/dto/create-tag.dto';
import { UpdateTagDto } from '@ecommerce-tags/dto/update-tag.dto';
import { TagDto } from '@ecommerce-tags/dto/tag.dto';
import { PaginatedTagResponseDto } from '@ecommerce-tags/dto/paginated-tag-response.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';

// Mock TagsService
const mockTagsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('TagsController (Ecommerce)', () => {
	let controller: TagsController;

	const dateNow = new Date();
	const mockTagDto = (partial: Partial<TagDto>): TagDto => {
		return new TagDto({
			id: 'test-ecom-tag-uuid',
			name: 'Thẻ Mẫu Ecommerce',
			slug: 'the-mau-ecommerce',
			createdAt: dateNow,
			updatedAt: dateNow,
			...partial,
		});
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [TagsController],
			providers: [
				{
					provide: TagsService,
					useValue: mockTagsService,
				},
			],
		}).compile();

		controller = module.get<TagsController>(TagsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('POST /ecommerce/tags (create)', () => {
		it('should create a tag and return it', async () => {
			const createDto: CreateTagDto = { name: 'Thẻ Mới Ecommerce', slug: 'the-moi-ecommerce' };
			const expectedResult = mockTagDto({ name: createDto.name, slug: createDto.slug });
			mockTagsService.create.mockResolvedValue(expectedResult);

			const result = await controller.create(createDto);
			expect(mockTagsService.create).toHaveBeenCalledWith(createDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate ConflictException from service', async () => {
			const createDto: CreateTagDto = { name: 'Lỗi Thẻ', slug: 'loi-the' };
			mockTagsService.create.mockRejectedValue(new ConflictException());
			await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('GET /ecommerce/tags (findAll)', () => {
		it('should return a paginated list of tags', async () => {
			const expectedResponse: PaginatedTagResponseDto = {
				data: [mockTagDto({ id: 'uuid1', name: 'Tag 1', slug: 'tag-1' })],
				meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
			};
			mockTagsService.findAll.mockResolvedValue(expectedResponse);

			const result = await controller.findAll(1, 10, undefined);
			expect(mockTagsService.findAll).toHaveBeenCalledWith(1, 10, undefined);
			expect(result).toEqual(expectedResponse);
		});
	});

	describe('GET /ecommerce/tags/:idOrSlug (findOne)', () => {
		const idOrSlug = 'the-mau-ecommerce';
		it('should return a single tag', async () => {
			const expectedResult = mockTagDto({ slug: idOrSlug });
			mockTagsService.findOne.mockResolvedValue(expectedResult);

			const result = await controller.findOne(idOrSlug);
			expect(mockTagsService.findOne).toHaveBeenCalledWith(idOrSlug);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service', async () => {
			mockTagsService.findOne.mockRejectedValue(new NotFoundException());
			await expect(controller.findOne(idOrSlug)).rejects.toThrow(NotFoundException);
		});
	});

	describe('PATCH /ecommerce/tags/:id (update)', () => {
		const tagId = 'test-ecom-tag-uuid-for-update';
		const updateDto: UpdateTagDto = { name: 'Tên Thẻ Đã Cập Nhật' };

		it('should update a tag and return it', async () => {
			const expectedResult = mockTagDto({ id: tagId, name: 'Tên Thẻ Đã Cập Nhật' });
			mockTagsService.update.mockResolvedValue(expectedResult);

			const result = await controller.update(tagId, updateDto);
			expect(mockTagsService.update).toHaveBeenCalledWith(tagId, updateDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service for update', async () => {
			mockTagsService.update.mockRejectedValue(new NotFoundException());
			await expect(controller.update(tagId, updateDto)).rejects.toThrow(NotFoundException);
		});
	});

	describe('DELETE /ecommerce/tags/:id (remove)', () => {
		const tagId = 'test-ecom-tag-uuid-for-delete';
		it('should remove a tag and return status 204', async () => {
			mockTagsService.remove.mockResolvedValue(undefined);
			await expect(controller.remove(tagId)).resolves.toBeUndefined();
			expect(mockTagsService.remove).toHaveBeenCalledWith(tagId);
		});

		it('should propagate NotFoundException from service for remove', async () => {
			mockTagsService.remove.mockRejectedValue(new NotFoundException());
			await expect(controller.remove(tagId)).rejects.toThrow(NotFoundException);
		});
	});
});
