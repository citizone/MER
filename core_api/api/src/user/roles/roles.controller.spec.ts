import { Test, TestingModule } from '@nestjs/testing';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { RoleDto } from './dto/role.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';

// Mock RolesService
const mockRolesService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
	// findManyByKeys không được gọi trực tiếp bởi controller này, nên không cần mock ở đây
};

describe('RolesController', () => {
	let controller: RolesController;
	let service: RolesService; // Thực ra đây sẽ là mockRolesService

	const dateNow = new Date();
	const mockRoleDto = (key: string, displayName: string, description?: string): RoleDto => {
		return new RoleDto({ key, displayName, description, createdAt: dateNow, updatedAt: dateNow });
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [RolesController],
			providers: [
				{
					provide: RolesService,
					useValue: mockRolesService, // Sử dụng mock service
				},
			],
		}).compile();

		controller = module.get<RolesController>(RolesController);
		service = module.get<RolesService>(RolesService);

		// Reset mocks cho mỗi test
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('POST /roles (create)', () => {
		it('should create a role and return it with status 201', async () => {
			const createDto: CreateRoleDto = {
				key: 'moderator',
				displayName: 'Moderator',
				description: 'Manages forum posts',
			};
			const expectedResult = mockRoleDto(createDto.key, createDto.displayName, createDto.description);
			mockRolesService.create.mockResolvedValue(expectedResult);

			const result = await controller.create(createDto);

			expect(mockRolesService.create).toHaveBeenCalledWith(createDto);
			expect(result).toEqual(expectedResult);
			// Status code được kiểm tra bởi e2e test, unit test tập trung vào logic gọi service
		});

		it('should propagate ConflictException from service if role key already exists', async () => {
			const createDto: CreateRoleDto = { key: 'admin', displayName: 'Admin' };
			mockRolesService.create.mockRejectedValue(new ConflictException('Role key already exists'));

			await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
			expect(mockRolesService.create).toHaveBeenCalledWith(createDto);
		});
	});

	describe('GET /roles (findAll)', () => {
		it('should return an array of roles with status 200', async () => {
			const expectedResultArray = [
				mockRoleDto('admin', 'Administrator'),
				mockRoleDto('editor', 'Content Editor'),
			];
			mockRolesService.findAll.mockResolvedValue(expectedResultArray);

			const result = await controller.findAll(1,100);

			expect(mockRolesService.findAll).toHaveBeenCalled();
			expect(result).toEqual(expectedResultArray);
		});
	});

	// describe('GET /roles/:key (findOne)', () => {
	// 	it('should return a single role by key with status 200', async () => {
	// 		const key = 'editor';
	// 		const expectedResult = mockRoleDto(key, 'Content Editor');
	// 		mockRolesService.findOne.mockResolvedValue(expectedResult);
	//
	// 		const result = await controller.findOne(key);
	//
	// 		expect(mockRolesService.findOne).toHaveBeenCalledWith(key);
	// 		expect(result).toEqual(expectedResult);
	// 	});
	//
	// 	it('should propagate NotFoundException from service if key not found', async () => {
	// 		const key = 'nonExistentKey';
	// 		mockRolesService.findOne.mockRejectedValue(new NotFoundException(`Role with key "${key}" not found.`));
	//
	// 		await expect(controller.findOne(key)).rejects.toThrow(NotFoundException);
	// 		expect(mockRolesService.findOne).toHaveBeenCalledWith(key);
	// 	});
	// });

	describe('PATCH /roles/:key (update)', () => {
		it('should update a role and return the updated role with status 200', async () => {
			const key = 'editor';
			const updateDto: UpdateRoleDto = { displayName: 'Senior Editor' };
			const expectedResult = mockRoleDto(key, updateDto.displayName!);
			mockRolesService.update.mockResolvedValue(expectedResult);

			const result = await controller.update(key, updateDto);

			expect(mockRolesService.update).toHaveBeenCalledWith(key, updateDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service if key to update not found', async () => {
			const key = 'nonExistentKey';
			const updateDto: UpdateRoleDto = { displayName: 'New Name' };
			mockRolesService.update.mockRejectedValue(new NotFoundException(`Role with key "${key}" not found.`));

			await expect(controller.update(key, updateDto)).rejects.toThrow(NotFoundException);
			expect(mockRolesService.update).toHaveBeenCalledWith(key, updateDto);
		});
	});

	describe('DELETE /roles/:key (remove)', () => {
		it('should remove a role and return status 204 (No Content)', async () => {
			const key = 'editor';
			mockRolesService.remove.mockResolvedValue(undefined); // remove service method trả về Promise<void>

			// Controller method được đánh dấu @HttpCode(HttpStatus.NO_CONTENT)
			// và trả về Promise<void>, nên kết quả thực tế sẽ là undefined.
			// Việc kiểm tra status code 204 thường được thực hiện tốt hơn ở e2e test.
			await expect(controller.remove(key)).resolves.toBeUndefined();
			expect(mockRolesService.remove).toHaveBeenCalledWith(key);
		});

		it('should propagate NotFoundException from service if key to remove not found', async () => {
			const key = 'nonExistentKey';
			mockRolesService.remove.mockRejectedValue(new NotFoundException(`Role with key "${key}" not found.`));

			await expect(controller.remove(key)).rejects.toThrow(NotFoundException);
			expect(mockRolesService.remove).toHaveBeenCalledWith(key);
		});
	});
});