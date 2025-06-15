import { Test, TestingModule } from '@nestjs/testing';
import { AttributesService } from '@ecommerce-attributes/attributes.service';
import { CreateAttributeDto } from '@ecommerce-attributes/dto/create-attribute.dto';
import { UpdateAttributeDto } from '@ecommerce-attributes/dto/update-attribute.dto';
import { AttributeDto } from '@ecommerce-attributes/dto/attribute.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { PaginatedAttributeResponseDto } from '@ecommerce-attributes/dto/paginated-attribute-response.dto';

// Mock uuid
jest.mock('uuid', () => ({
	v4: jest.fn(),
}));

interface InternalAttributeDefinition { // Mirror the internal AttributeDefinition interface
	id: string;
	name: string;
	key: string;
	description?: string;
	createdAt: Date;
	updatedAt: Date;
}

describe('AttributesService', () => {
	let service: AttributesService;
	let mockAttributesStore: InternalAttributeDefinition[];
	let mockUuid: string;
	const currentDate = new Date();

	beforeEach(async () => {
		mockUuid = 'test-attribute-uuid-123';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		mockAttributesStore = [
			{
				id: 'uuid-attr1',
				name: 'Màu sắc',
				key: 'mau_sac',
				description: 'Màu của sản phẩm',
				createdAt: currentDate,
				updatedAt: currentDate,
			},
			{
				id: 'uuid-attr2',
				name: 'Kích thước',
				key: 'kich_thuoc',
				description: 'Kích cỡ sản phẩm',
				createdAt: currentDate,
				updatedAt: currentDate,
			},
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [AttributesService],
		}).compile();

		service = module.get<AttributesService>(AttributesService);
		(service as any).attributes = mockAttributesStore; // Inject mock store
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new attribute successfully', async () => {
			const createDto: CreateAttributeDto = {
				name: 'Chất liệu',
				key: 'chat_lieu',
				description: 'Chất liệu làm ra sản phẩm',
			};
			const result = await service.create(createDto);
			expect(result).toBeInstanceOf(AttributeDto);
			expect(result.id).toEqual(mockUuid);
			expect(result.name).toEqual(createDto.name);
			expect(result.key).toEqual(createDto.key.toLowerCase());
			expect(mockAttributesStore.find(attr => attr.key === createDto.key.toLowerCase())).toBeDefined();
		});

		it('should throw ConflictException if attribute key already exists', async () => {
			const createDto: CreateAttributeDto = { name: 'Màu Mới', key: 'mau_sac' }; // existing key
			await expect(service.create(createDto)).rejects.toThrow(ConflictException);
		});

		it('should throw ConflictException if attribute name already exists', async () => {
			const createDto: CreateAttributeDto = { name: 'Màu sắc', key: 'mau_moi' }; // existing name
			await expect(service.create(createDto)).rejects.toThrow(ConflictException);
		});

		it('should convert key to lowercase on creation', async () => {
			const createDto: CreateAttributeDto = { name: 'Thương Hiệu', key: 'THUONG_HIEU' };
			const result = await service.create(createDto);
			expect(result.key).toEqual('thuong_hieu');
		});
	});

	describe('findAll', () => {
		it('should return paginated attributes', async () => {
			const result: PaginatedAttributeResponseDto = await service.findAll(1, 1);
			expect(result.data).toHaveLength(1);
			expect(result.meta.total).toEqual(mockAttributesStore.length);
			expect(result.meta.totalPages).toEqual(Math.ceil(mockAttributesStore.length / 1));
			expect(result.data[0]).toBeInstanceOf(AttributeDto);
		});

		it('should filter attributes by search term (name)', async () => {
			const result = await service.findAll(1, 10, 'Màu');
			expect(result.data).toHaveLength(1);
			expect(result.data[0].name).toEqual('Màu sắc');
		});

		it('should filter attributes by search term (key)', async () => {
			const result = await service.findAll(1, 10, 'kich_t');
			expect(result.data).toHaveLength(1);
			expect(result.data[0].key).toEqual('kich_thuoc');
		});

		it('should return empty if no attributes exist', async () => {
			(service as any).attributes = [];
			const result = await service.findAll();
			expect(result.data).toHaveLength(0);
			expect(result.meta.total).toEqual(0);
		});
	});

	describe('findOne', () => {
		it('should return an attribute if found by ID', async () => {
			const id = 'uuid-attr1';
			const result = await service.findOne(id);
			expect(result).toBeInstanceOf(AttributeDto);
			expect(result.id).toEqual(id);
		});

		it('should return an attribute if found by key (case-insensitive)', async () => {
			const key = 'MAU_SAC';
			const result = await service.findOne(key);
			expect(result).toBeInstanceOf(AttributeDto);
			expect(result.key).toEqual('mau_sac');
		});

		it('should throw NotFoundException if attribute is not found', async () => {
			await expect(service.findOne('non-existent-id-or-key')).rejects.toThrow(NotFoundException);
		});
	});

	describe('findManyByKeys', () => {
		it('should return attributes for existing keys (case-insensitive)', async () => {
			const keys = ['mau_sac', 'KICH_THUOC'];
			const result = await service.findManyByKeys(keys);
			expect(result).toHaveLength(2);
			const resultKeys = result.map(r => r.key).sort();
			expect(resultKeys).toEqual(['kich_thuoc', 'mau_sac']);
		});

		it('should return only existing attributes if some keys are not found', async () => {
			const keys = ['mau_sac', 'non_existent_key'];
			const result = await service.findManyByKeys(keys);
			expect(result).toHaveLength(1);
			expect(result[0].key).toEqual('mau_sac');
		});
	});

	describe('checkAttributeKeysExist', () => {
		it('should return true if all keys exist', async () => {
			const result = await service.checkAttributeKeysExist(['mau_sac', 'kich_thuoc']);
			expect(result).toBe(true);
		});

		it('should return false if any key does not exist', async () => {
			const result = await service.checkAttributeKeysExist(['mau_sac', 'non_existent_key']);
			expect(result).toBe(false);
		});

		it('should return true for an empty array of keys', async () => {
			const result = await service.checkAttributeKeysExist([]);
			expect(result).toBe(true);
		});
	});

	describe('update', () => {
		it('should update an existing attribute', async () => {
			const id = 'uuid-attr1'; // Màu sắc
			const updateDto: UpdateAttributeDto = { name: 'Màu Sắc Sản Phẩm', description: 'Mô tả màu mới' };
			const result = await service.update(id, updateDto);
			expect(result.name).toEqual('Màu Sắc Sản Phẩm');
			expect(result.description).toEqual('Mô tả màu mới');
			expect(mockAttributesStore.find(attr => attr.id === id)?.name).toEqual('Màu Sắc Sản Phẩm');
		});

		it('should throw NotFoundException if attribute to update is not found', async () => {
			const updateDto: UpdateAttributeDto = { name: 'Không tìm thấy' };
			await expect(service.update('non-existent-id', updateDto)).rejects.toThrow(NotFoundException);
		});

		it('should throw ConflictException if updated name already exists for another attribute', async () => {
			const idToUpdate = 'uuid-attr1';
			const updateDto: UpdateAttributeDto = { name: 'Kích thước' }; // Name of uuid-attr2
			await expect(service.update(idToUpdate, updateDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('remove', () => {
		it('should remove an attribute successfully', async () => {
			const idToRemove = 'uuid-attr1';
			const initialLength = mockAttributesStore.length;
			await service.remove(idToRemove);
			expect(mockAttributesStore.length).toBe(initialLength - 1);
			expect(mockAttributesStore.find(attr => attr.id === idToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if attribute to remove is not found', async () => {
			await expect(service.remove('non-existent-id')).rejects.toThrow(NotFoundException);
		});
	});
});
