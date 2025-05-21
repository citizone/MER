import { Test, TestingModule } from '@nestjs/testing';
import { AttributesController } from '@ecommerce-attributes/attributes.controller';
import { AttributesService } from '@ecommerce-attributes/attributes.service';
import { CreateAttributeDto } from '@ecommerce-attributes/dto/create-attribute.dto';
import { UpdateAttributeDto } from '@ecommerce-attributes/dto/update-attribute.dto';
import { AttributeDto } from '@ecommerce-attributes/dto/attribute.dto';
import { PaginatedAttributeResponseDto } from '@ecommerce-attributes/dto/paginated-attribute-response.dto';
import { ConflictException, NotFoundException, HttpStatus, ParseUUIDPipe } from '@nestjs/common';

// Mock AttributesService
const mockAttributesService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('AttributesController', () => {
	let controller: AttributesController;
	// let service: AttributesService; // Không cần thiết vì đã có mockAttributesService

	const dateNow = new Date();
	const mockAttributeDto = (partial: Partial<AttributeDto>): AttributeDto => {
		return new AttributeDto({
			id: 'test-attr-uuid',
			name: 'Thuộc tính mẫu',
			key: 'thuoc_tinh_mau',
			createdAt: dateNow,
			updatedAt: dateNow,
			...partial,
		});
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [AttributesController],
			providers: [
				{
					provide: AttributesService,
					useValue: mockAttributesService,
				},
			],
		}).compile();

		controller = module.get<AttributesController>(AttributesController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('POST /ecommerce/attributes (create)', () => {
		it('should create an attribute and return it', async () => {
			const createDto: CreateAttributeDto = { name: 'Thuộc tính mới', key: 'thuoc_tinh_moi' };
			const expectedResult = mockAttributeDto({ name: createDto.name, key: createDto.key });
			mockAttributesService.create.mockResolvedValue(expectedResult);

			const result = await controller.create(createDto);
			expect(mockAttributesService.create).toHaveBeenCalledWith(createDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate ConflictException from service', async () => {
			const createDto: CreateAttributeDto = { name: 'Lỗi TT', key: 'loi_tt' };
			mockAttributesService.create.mockRejectedValue(new ConflictException());
			await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('GET /ecommerce/attributes (findAll)', () => {
		it('should return a paginated list of attributes', async () => {
			const expectedResponse: PaginatedAttributeResponseDto = {
				data: [mockAttributeDto({ id: 'uuid1', name: 'TT 1', key: 'tt_1' })],
				meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
			};
			mockAttributesService.findAll.mockResolvedValue(expectedResponse);

			const result = await controller.findAll(1, 10, undefined);
			expect(mockAttributesService.findAll).toHaveBeenCalledWith(1, 10, undefined);
			expect(result).toEqual(expectedResponse);
		});
	});

	describe('GET /ecommerce/attributes/:idOrKey (findOne)', () => {
		const idOrKey = 'thuoc_tinh_mau';
		it('should return a single attribute', async () => {
			const expectedResult = mockAttributeDto({ key: idOrKey });
			mockAttributesService.findOne.mockResolvedValue(expectedResult);

			const result = await controller.findOne(idOrKey);
			expect(mockAttributesService.findOne).toHaveBeenCalledWith(idOrKey);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service', async () => {
			mockAttributesService.findOne.mockRejectedValue(new NotFoundException());
			await expect(controller.findOne(idOrKey)).rejects.toThrow(NotFoundException);
		});
	});

	describe('PATCH /ecommerce/attributes/:id (update)', () => {
		const attributeId = 'test-attr-uuid-for-update';
		const updateDto: UpdateAttributeDto = { name: 'Tên TT đã cập nhật' };

		it('should update an attribute and return it', async () => {
			const expectedResult = mockAttributeDto({ id: attributeId, name: 'Tên TT đã cập nhật' });
			mockAttributesService.update.mockResolvedValue(expectedResult);

			const result = await controller.update(attributeId, updateDto);
			expect(mockAttributesService.update).toHaveBeenCalledWith(attributeId, updateDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service for update', async () => {
			mockAttributesService.update.mockRejectedValue(new NotFoundException());
			await expect(controller.update(attributeId, updateDto)).rejects.toThrow(NotFoundException);
		});
	});

	describe('DELETE /ecommerce/attributes/:id (remove)', () => {
		const attributeId = 'test-attr-uuid-for-delete';
		it('should remove an attribute and return status 204', async () => {
			mockAttributesService.remove.mockResolvedValue(undefined);
			await expect(controller.remove(attributeId)).resolves.toBeUndefined();
			expect(mockAttributesService.remove).toHaveBeenCalledWith(attributeId);
		});

		it('should propagate NotFoundException from service for remove', async () => {
			mockAttributesService.remove.mockRejectedValue(new NotFoundException());
			await expect(controller.remove(attributeId)).rejects.toThrow(NotFoundException);
		});
	});
});
