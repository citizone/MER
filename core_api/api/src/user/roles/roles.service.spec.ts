import { Test, TestingModule } from '@nestjs/testing';
import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { RoleDto } from './dto/role.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';

// Interface này mô phỏng cấu trúc dữ liệu nội bộ của service
interface InternalRole {
	key: string;
	displayName: string;
	description?: string;
	createdAt: Date;
	updatedAt: Date;
}

describe('RolesService', () => {
	let service: RolesService;
	let mockRolesStore: InternalRole[]; // Giả lập store nội bộ của service

	const dateNow = new Date();

	beforeEach(async () => {
		// Khởi tạo store giả lập cho mỗi test
		mockRolesStore = [
			{
				key: 'admin',
				displayName: 'Administrator',
				description: 'Full access',
				createdAt: dateNow,
				updatedAt: dateNow,
			},
			{
				key: 'editor',
				displayName: 'Content Editor',
				description: 'Can edit content',
				createdAt: dateNow,
				updatedAt: dateNow,
			},
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [RolesService],
		}).compile();

		service = module.get<RolesService>(RolesService);

		// Ghi đè store nội bộ của service bằng store giả lập
		(service as any).roles = mockRolesStore;
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new role successfully', async () => {
			const createRoleDto: CreateRoleDto = {
				key: 'viewer',
				displayName: 'Viewer',
				description: 'Can only view data',
			};
			const result = await service.create(createRoleDto);
			expect(result).toBeInstanceOf(RoleDto);
			expect(result.key).toEqual(createRoleDto.key);
			expect(result.displayName).toEqual(createRoleDto.displayName);
			expect(mockRolesStore.find(r => r.key === 'viewer')).toBeDefined();
		});

		it('should throw ConflictException if role key already exists', async () => {
			const createRoleDto: CreateRoleDto = {
				key: 'admin', // Key đã tồn tại
				displayName: 'Another Admin',
			};
			await expect(service.create(createRoleDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('findAll', () => {
		it('should return all roles', async () => {
			const result = await service.findItemAll();
			expect(result).toHaveLength(mockRolesStore.length);
			expect(result[0]).toBeInstanceOf(RoleDto);
			expect(result[0].key).toEqual(mockRolesStore[0].key);
		});

		it('should return an empty array if no roles exist', async () => {
			(service as any).roles = []; // Làm rỗng store
			const result = await service.findItemAll();
			expect(result).toHaveLength(0);
		});
	});

	describe('findOne', () => {
		it('should return a role if found', async () => {
			const key = 'editor';
			const result = await service.findOne(key);
			expect(result).toBeInstanceOf(RoleDto);
			expect(result.key).toEqual(key);
			expect(result.displayName).toEqual(mockRolesStore.find(r => r.key === key)?.displayName);
		});

		it('should throw NotFoundException if role is not found', async () => {
			const key = 'non_existent_key';
			await expect(service.findOne(key)).rejects.toThrow(NotFoundException);
		});
	});

	describe('findManyByKeys', () => {
		it('should return roles for existing keys', async () => {
			const keys = ['admin', 'editor'];
			const result = await service.findManyByKeys(keys);
			expect(result).toHaveLength(2);
			expect(result.map(r => r.key).sort()).toEqual(keys.sort());
		});

		it('should return only existing roles if some keys are not found', async () => {
			const keys = ['admin', 'non_existent_key'];
			const result = await service.findManyByKeys(keys);
			expect(result).toHaveLength(1);
			expect(result[0].key).toEqual('admin');
		});

		it('should return an empty array if no keys match', async () => {
			const keys = ['non_existent_key_1', 'non_existent_key_2'];
			const result = await service.findManyByKeys(keys);
			expect(result).toHaveLength(0);
		});

		it('should return an empty array if an empty array of keys is provided', async () => {
			const keys: string[] = [];
			const result = await service.findManyByKeys(keys);
			expect(result).toHaveLength(0);
		});
	});

	describe('update', () => {
		it('should update an existing role successfully', async () => {
			const key = 'editor';
			const updateRoleDto: UpdateRoleDto = {
				displayName: 'Advanced Editor',
				description: 'Can edit and publish content',
			};
			const result = await service.update(key, updateRoleDto);
			expect(result.displayName).toEqual(updateRoleDto.displayName);
			expect(result.description).toEqual(updateRoleDto.description);
			expect(mockRolesStore.find(r => r.key === key)?.displayName).toEqual(updateRoleDto.displayName);
		});

		it('should only update provided fields in update', async () => {
			const key = 'admin';
			const originalRole = mockRolesStore.find(r => r.key === key);
			const updateRoleDto: UpdateRoleDto = {
				displayName: 'Super Administrator',
				// description không được cung cấp
			};
			const result = await service.update(key, updateRoleDto);
			expect(result.displayName).toEqual(updateRoleDto.displayName);
			expect(result.description).toEqual(originalRole?.description); // Description giữ nguyên
		});

		it('should throw NotFoundException if role to update is not found', async () => {
			const key = 'non_existent_key';
			const updateRoleDto: UpdateRoleDto = { displayName: 'any value' };
			await expect(service.update(key, updateRoleDto)).rejects.toThrow(NotFoundException);
		});
	});

	describe('remove', () => {
		it('should remove a role successfully', async () => {
			const keyToRemove = 'editor';
			const initialLength = mockRolesStore.length;
			await service.remove(keyToRemove);
			expect(mockRolesStore.length).toBe(initialLength - 1);
			expect(mockRolesStore.find(r => r.key === keyToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if role to remove is not found', async () => {
			const key = 'non_existent_key';
			await expect(service.remove(key)).rejects.toThrow(NotFoundException);
		});
	});
});