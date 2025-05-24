import { Test, TestingModule } from '@nestjs/testing';
import { LabelsController } from '@ecommerce-labels/labels.controller';
import { LabelsService } from '@ecommerce-labels/labels.service';
import { CreateLabelDto } from '@ecommerce-labels/dto/create-label.dto';
import { UpdateLabelDto } from '@ecommerce-labels/dto/update-label.dto';
import { LabelDto } from '@ecommerce-labels/dto/label.dto';
import { PaginatedLabelResponseDto } from '@ecommerce-labels/dto/paginated-label-response.dto';
import { ConflictException, NotFoundException, HttpStatus } from '@nestjs/common';

// Mock LabelsService
const mockLabelsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('LabelsController (Ecommerce)', () => {
	let controller: LabelsController;

	const dateNow = new Date();
	const mockLabelDto = (partial: Partial<LabelDto>): LabelDto => {
		return new LabelDto({
			id: 'test-ecom-label-uuid',
			name: 'Nhãn Mẫu Ecommerce',
			slug: 'nhan-mau-ecommerce',
			isActive: true,
			createdAt: dateNow,
			updatedAt: dateNow,
			...partial,
		});
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [LabelsController],
			providers: [
				{
					provide: LabelsService,
					useValue: mockLabelsService,
				},
			],
		}).compile();

		controller = module.get<LabelsController>(LabelsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('POST /ecommerce/labels (create)', () => {
		it('should create a label and return it', async () => {
			const createDto: CreateLabelDto = { name: 'Nhãn Mới Ecommerce', slug: 'nhan-moi-ecommerce' };
			const expectedResult = mockLabelDto({ name: createDto.name, slug: createDto.slug });
			mockLabelsService.create.mockResolvedValue(expectedResult);

			const result = await controller.create(createDto);
			expect(mockLabelsService.create).toHaveBeenCalledWith(createDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate ConflictException from service', async () => {
			const createDto: CreateLabelDto = { name: 'Lỗi Nhãn', slug: 'loi-nhan' };
			mockLabelsService.create.mockRejectedValue(new ConflictException());
			await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('GET /ecommerce/labels (findAll)', () => {
		it('should return a paginated list of labels', async () => {
			const expectedResponse: PaginatedLabelResponseDto = {
				data: [mockLabelDto({ id: 'uuid1', name: 'Label 1', slug: 'label-1' })],
				meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
			};
			mockLabelsService.findAll.mockResolvedValue(expectedResponse);

			const result = await controller.findAll(1, 10, undefined, undefined);
			expect(mockLabelsService.findAll).toHaveBeenCalledWith(1, 10, undefined, undefined);
			expect(result).toEqual(expectedResponse);
		});
	});

	describe('GET /ecommerce/labels/:idOrSlug (findOne)', () => {
		const idOrSlug = 'nhan-mau-ecommerce';
		it('should return a single label', async () => {
			const expectedResult = mockLabelDto({ slug: idOrSlug });
			mockLabelsService.findOne.mockResolvedValue(expectedResult);

			const result = await controller.findOne(idOrSlug);
			expect(mockLabelsService.findOne).toHaveBeenCalledWith(idOrSlug);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service', async () => {
			mockLabelsService.findOne.mockRejectedValue(new NotFoundException());
			await expect(controller.findOne(idOrSlug)).rejects.toThrow(NotFoundException);
		});
	});

	describe('PATCH /ecommerce/labels/:id (update)', () => {
		const labelId = 'test-ecom-label-uuid-for-update';
		const updateDto: UpdateLabelDto = { name: 'Tên Nhãn Đã Cập Nhật' };

		it('should update a label and return it', async () => {
			const expectedResult = mockLabelDto({ id: labelId, name: 'Tên Nhãn Đã Cập Nhật' });
			mockLabelsService.update.mockResolvedValue(expectedResult);

			const result = await controller.update(labelId, updateDto);
			expect(mockLabelsService.update).toHaveBeenCalledWith(labelId, updateDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service for update', async () => {
			mockLabelsService.update.mockRejectedValue(new NotFoundException());
			await expect(controller.update(labelId, updateDto)).rejects.toThrow(NotFoundException);
		});
	});

	describe('DELETE /ecommerce/labels/:id (remove)', () => {
		const labelId = 'test-ecom-label-uuid-for-delete';
		it('should remove a label and return status 204', async () => {
			mockLabelsService.remove.mockResolvedValue(undefined);
			await expect(controller.remove(labelId)).resolves.toBeUndefined();
			expect(mockLabelsService.remove).toHaveBeenCalledWith(labelId);
		});

		it('should propagate NotFoundException from service for remove', async () => {
			mockLabelsService.remove.mockRejectedValue(new NotFoundException());
			await expect(controller.remove(labelId)).rejects.toThrow(NotFoundException);
		});
	});
});
