import { Test, TestingModule } from '@nestjs/testing';
import { PermissionsController } from '@users-mer/permission/permission.controller';
import { PermissionsService } from '@users-mer/permission/permission.service';
import { CreatePermissionDto } from '@users-mer/permission/dto/create-permission.dto';

const mockPermissionsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('PermissionsController', () => {
	let controller: PermissionsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [PermissionsController],
			providers: [{ provide: PermissionsService, useValue: mockPermissionsService }],
		}).compile();

		controller = module.get<PermissionsController>(PermissionsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreatePermissionDto = { name: 'New Permission', key: 'new:perm' };
			const mockResult = { id: '1', ...dto, createdAt: new Date(), updatedAt: new Date() };
			mockPermissionsService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockPermissionsService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm các test khác
});
