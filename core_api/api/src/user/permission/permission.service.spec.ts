import { Test, TestingModule } from '@nestjs/testing';
import { PermissionsService } from '@users-mer/permission/permission.service';
import { CreatePermissionDto } from '@users-mer/permission/dto/create-permission.dto';
import { ConflictException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

describe('PermissionsService', () => {
	let service: PermissionsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-perm-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [PermissionsService],
		}).compile();

		service = module.get<PermissionsService>(PermissionsService);
		(service as any).permissions = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a permission', async () => {
			const dto: CreatePermissionDto = { name: 'Create User', key: 'user:create' };
			const result = await service.create(dto);
			expect(result.name).toEqual(dto.name);
			expect(result.key).toEqual(dto.key.toLowerCase());
			expect(result.id).toEqual(mockUuid);
			expect((service as any).permissions).toHaveLength(1);
		});

		it('should throw ConflictException if key exists', async () => {
			await service.create({ name: 'Create User', key: 'user:create' });
			await expect(service.create({
				name: 'Create User Again',
				key: 'user:create',
			})).rejects.toThrow(ConflictException);
		});
	});
	// Thêm các test khác cho findAll, findOne, findManyByKeys, checkPermissionKeysExist, update, remove...
	describe('checkPermissionKeysExist', () => {
		it('should return true if all keys exist', async () => {
			await service.create({ name: 'P1', key: 'p:1' });
			await service.create({ name: 'P2', key: 'p:2' });
			const check = await service.checkPermissionKeysExist(['p:1', 'p:2']);
			expect(check.allExist).toBe(true);
			expect(check.missingKeys).toEqual([]);
		});
		it('should return false and missing keys if some keys do not exist', async () => {
			await service.create({ name: 'P1', key: 'p:1' });
			const check = await service.checkPermissionKeysExist(['p:1', 'p:3', 'p:4']);
			expect(check.allExist).toBe(false);
			expect(check.missingKeys.sort()).toEqual(['p:3', 'p:4'].sort());
		});
	});
});
