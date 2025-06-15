import { Test, TestingModule } from '@nestjs/testing';
import { LabelsService } from '@ecommerce-labels/labels.service';
import { CreateLabelDto } from '@ecommerce-labels/dto/create-label.dto';
import { UpdateLabelDto } from '@ecommerce-labels/dto/update-label.dto';
import { LabelDto } from '@ecommerce-labels/dto/label.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';
import { PaginatedLabelResponseDto } from '@ecommerce-labels/dto/paginated-label-response.dto';

// Mock uuid and slugify
jest.mock('uuid', () => ({
	v4: jest.fn(),
}));
jest.mock('slugify');

interface InternalLabel { // Mirror the internal Label interface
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

describe('LabelsService (Ecommerce)', () => {
	let service: LabelsService;
	let mockLabelsStore: InternalLabel[];
	let mockUuid: string;
	const currentDate = new Date();

	beforeEach(async () => {
		mockUuid = 'test-label-uuid-123';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);
		(slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, ''));


		mockLabelsStore = [
			{
				id: 'uuid-label1',
				name: 'Hàng Mới Về',
				slug: 'hang-moi-ve',
				description: 'Sản phẩm mới',
				color: '#4CAF50',
				isActive: true,
				createdAt: currentDate,
				updatedAt: currentDate,
			},
			{
				id: 'uuid-label2',
				name: 'Bán Chạy',
				slug: 'ban-chay',
				description: 'Sản phẩm bán chạy',
				color: '#FFC107',
				isActive: true,
				createdAt: currentDate,
				updatedAt: currentDate,
			},
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [LabelsService],
		}).compile();

		service = module.get<LabelsService>(LabelsService);
		(service as any).labels = mockLabelsStore; // Inject mock store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new label successfully', async () => {
			const createDto: CreateLabelDto = {
				name: 'Giảm Giá Sốc',
				description: 'Ưu đãi lớn',
				color: '#F44336',
				icon: 'fa-tag',
			};
			const expectedSlug = 'giam-gia-soc';
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedSlug);

			const result = await service.create(createDto);
			expect(result).toBeInstanceOf(LabelDto);
			expect(result.id).toEqual(mockUuid);
			expect(result.name).toEqual(createDto.name);
			expect(result.slug).toEqual(expectedSlug);
			expect(result.color).toEqual(createDto.color);
			expect(mockLabelsStore.find(label => label.slug === expectedSlug)).toBeDefined();
		});

		it('should use provided slug if available and generate it correctly', async () => {
			const createDto: CreateLabelDto = { name: 'Eco Friendly', slug: 'eco-friendly-custom' };
			const expectedSlug = 'eco-friendly-custom'; // slugify will process this
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedSlug);

			const result = await service.create(createDto);
			expect(result.slug).toEqual(expectedSlug);
		});

		it('should handle slug conflict by appending a random string', async () => {
			const dto1: CreateLabelDto = { name: 'Label Name 1' };
			(slugify as unknown as jest.Mock).mockReturnValueOnce('label-name-1');
			await service.create(dto1);

			const dto2: CreateLabelDto = { name: 'Label Name 2' };
			(slugify as unknown as jest.Mock).mockReturnValueOnce('label-name-1'); // Force same generated slug
			const result2 = await service.create(dto2);

			expect(result2.slug).not.toEqual('label-name-1');
			expect(result2.slug).toMatch(/^label-name-1-[a-z0-9]{5,6}$/);
		});

		it('should throw ConflictException if label name already exists', async () => {
			const createDto: CreateLabelDto = { name: 'Hàng Mới Về', slug: 'new-arrival-slug' }; // existing name
			await expect(service.create(createDto)).rejects.toThrow(ConflictException);
		});

		// it('should set isActive to true by default if not provided', async () => {
		// 	const createDto: CreateLabelDto = { name: 'Default Active Label', key: 'default-active' };
		// 	(slugify as unknown as jest.Mock).mockReturnValueOnce('default-active-label');
		// 	const result = await service.create(createDto);
		// 	expect(result.isActive).toBe(true);
		// });
	});

	describe('findAll', () => {
		it('should return paginated labels', async () => {
			const result: PaginatedLabelResponseDto = await service.findAll(1, 1);
			expect(result.data).toHaveLength(1);
			expect(result.meta.total).toEqual(mockLabelsStore.length);
			expect(result.meta.totalPages).toEqual(Math.ceil(mockLabelsStore.length));
			expect(result.data[0]).toBeInstanceOf(LabelDto);
		});

		it('should filter labels by search term (name)', async () => {
			const result = await service.findAll(1, 10, 'Mới');
			expect(result.data).toHaveLength(1);
			expect(result.data[0].name).toEqual('Hàng Mới Về');
		});

		it('should filter labels by isActive status', async () => {
			mockLabelsStore.push({
				id: 'uuid-label3',
				name: 'Inactive Label',
				slug: 'inactive-label',
				isActive: false,
				createdAt: currentDate,
				updatedAt: currentDate,
			});
			const resultActive = await service.findAll(1, 10, undefined, true);
			expect(resultActive.data.every(label => label.isActive === true)).toBe(true);
			expect(resultActive.data.length).toBe(2); // hang-moi-ve, ban-chay

			const resultInactive = await service.findAll(1, 10, undefined, false);
			expect(resultInactive.data.every(label => label.isActive === false)).toBe(true);
			expect(resultInactive.data.length).toBe(1);
		});
	});

	describe('findOne', () => {
		it('should return a label if found by ID', async () => {
			const id = 'uuid-label1';
			const result = await service.findOne(id);
			expect(result).toBeInstanceOf(LabelDto);
			expect(result.id).toEqual(id);
		});

		it('should return a label if found by slug', async () => {
			const slug = 'ban-chay';
			const result = await service.findOne(slug);
			expect(result).toBeInstanceOf(LabelDto);
			expect(result.slug).toEqual(slug);
		});

		it('should throw NotFoundException if label is not found', async () => {
			await expect(service.findOne('non-existent-id-or-slug')).rejects.toThrow(NotFoundException);
		});
	});

	describe('findManyByIds', () => {
		it('should return labels for existing ids', async () => {
			const result = await service.findManyByIds(['uuid-label1', 'uuid-label2']);
			expect(result).toHaveLength(2);
			expect(result.map(l => l.id).sort()).toEqual(['uuid-label1', 'uuid-label2'].sort());
		});
	});

	describe('findManyBySlugs', () => {
		it('should return labels for existing slugs (case-insensitive for search)', async () => {
			const result = await service.findManyBySlugs(['hang-moi-ve', 'BAN-CHAY']);
			expect(result).toHaveLength(2);
			const slugs = result.map(l => l.slug).sort();
			expect(slugs).toContain('ban-chay');
			expect(slugs).toContain('hang-moi-ve');
		});
	});

	describe('update', () => {
		it('should update an existing label', async () => {
			const id = 'uuid-label1'; // Hàng Mới Về
			const updateDto: UpdateLabelDto = { name: 'Hàng Mới Cập Nhật', color: '#0000FF' };
			const expectedNewSlug = 'hang-moi-cap-nhat';
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedNewSlug);

			const result = await service.update(id, updateDto);
			expect(result.name).toEqual('Hàng Mới Cập Nhật');
			expect(result.slug).toEqual(expectedNewSlug);
			expect(result.color).toEqual('#0000FF');
			expect(mockLabelsStore.find(label => label.id === id)?.name).toEqual('Hàng Mới Cập Nhật');
		});

		it('should throw NotFoundException if label to update is not found', async () => {
			await expect(service.update('non-existent-id', { name: 'Test' })).rejects.toThrow(NotFoundException);
		});

		it('should throw ConflictException if updated name already exists for another label', async () => {
			const idToUpdate = 'uuid-label1';
			const updateDto: UpdateLabelDto = { name: 'Bán Chạy' }; // Name of uuid-label2
			await expect(service.update(idToUpdate, updateDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('remove', () => {
		it('should remove a label successfully', async () => {
			const idToRemove = 'uuid-label1';
			await service.remove(idToRemove);
			expect(mockLabelsStore.find(label => label.id === idToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if label to remove is not found', async () => {
			await expect(service.remove('non-existent-id')).rejects.toThrow(NotFoundException);
		});
	});
});
