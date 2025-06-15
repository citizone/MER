import { Test, TestingModule } from '@nestjs/testing';
import { SettingsService } from '@settings/settings.service';
import { CreateSettingDto } from '@settings/dto/create-setting.dto';
import { UpdateSettingDto } from '@settings/dto/update-setting.dto';
import { SettingDto } from '@settings/dto/setting.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';

// Interface này mô phỏng cấu trúc dữ liệu nội bộ của service
// (Trong service gốc, nó là interface Setting không được export)
interface InternalSetting {
	key: string;
	value: any;
	description?: string;
}

describe('SettingsService', () => {
	let service: SettingsService;
	let mockSettingsStore: InternalSetting[]; // Giả lập store nội bộ của service

	beforeEach(async () => {
		// Khởi tạo store giả lập cho mỗi test
		mockSettingsStore = [
			{ key: 'site_name', value: 'My NestJS App', description: 'Default site name' },
			{ key: 'maintenance_mode', value: false, description: 'Is the site in maintenance?' },
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [SettingsService],
		}).compile();

		service = module.get<SettingsService>(SettingsService);

		// Ghi đè store nội bộ của service bằng store giả lập cho mục đích test
		// Điều này hơi "hack" một chút vì `settings` là private.
		// Trong thực tế, nếu test phức tạp hơn, bạn có thể cần cấu trúc lại service
		// để dễ dàng tiêm (inject) store hoặc mock nó.
		// Một cách khác là không truy cập private member mà chỉ test qua public API.
		(service as any).settings = mockSettingsStore;
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new setting successfully', async () => {
			const createSettingDto: CreateSettingDto = {
				key: 'new_feature_flag',
				value: true,
				description: 'A new feature',
			};
			const result = await service.create(createSettingDto);
			expect(result).toEqual(expect.objectContaining(createSettingDto));
			expect(mockSettingsStore).toContainEqual(expect.objectContaining(createSettingDto));
		});

		it('should throw ConflictException if setting key already exists', async () => {
			const createSettingDto: CreateSettingDto = {
				key: 'site_name', // Key đã tồn tại
				value: 'Another Name',
			};
			await expect(service.create(createSettingDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('findAll', () => {
		it('should return all settings', async () => {
			const result = await service.findAll();
			expect(result).toHaveLength(mockSettingsStore.length);
			expect(result[0]).toBeInstanceOf(SettingDto);
			expect(result[0].key).toEqual(mockSettingsStore[0].key);
		});

		it('should return an empty array if no settings exist', async () => {
			(service as any).settings = []; // Làm rỗng store
			const result = await service.findAll();
			expect(result).toHaveLength(0);
		});
	});

	describe('findOne', () => {
		it('should return a setting if found', async () => {
			const key = 'site_name';
			const result = await service.findOne(key);
			expect(result).toBeInstanceOf(SettingDto);
			expect(result.key).toEqual(key);
			expect(result.value).toEqual(mockSettingsStore.find(s => s.key === key)?.value);
		});

		it('should throw NotFoundException if setting is not found', async () => {
			const key = 'non_existent_key';
			await expect(service.findOne(key)).rejects.toThrow(NotFoundException);
		});
	});

	describe('update', () => {
		it('should update an existing setting successfully', async () => {
			const key = 'site_name';
			const updateSettingDto: UpdateSettingDto = {
				value: 'Updated Site Name',
				description: 'Updated description',
			};
			const result = await service.update(key, updateSettingDto);
			expect(result.value).toEqual(updateSettingDto.value);
			expect(result.description).toEqual(updateSettingDto.description);
			expect(mockSettingsStore.find(s => s.key === key)?.value).toEqual(updateSettingDto.value);
		});

		it('should only update provided fields', async () => {
			const key = 'maintenance_mode';
			const originalSetting = mockSettingsStore.find(s => s.key === key);
			const updateSettingDto: UpdateSettingDto = {
				value: true,
				// description không được cung cấp
			};
			const result = await service.update(key, updateSettingDto);
			expect(result.value).toEqual(true);
			expect(result.description).toEqual(originalSetting?.description); // Description giữ nguyên
		});


		it('should throw NotFoundException if setting to update is not found', async () => {
			const key = 'non_existent_key';
			const updateSettingDto: UpdateSettingDto = { value: 'any value' };
			await expect(service.update(key, updateSettingDto)).rejects.toThrow(NotFoundException);
		});
	});

	describe('remove', () => {
		it('should remove a setting successfully', async () => {
			const keyToRemove = 'maintenance_mode';
			const initialLength = mockSettingsStore.length;
			await service.remove(keyToRemove);
			expect(mockSettingsStore.length).toBe(initialLength - 1);
			expect(mockSettingsStore.find(s => s.key === keyToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if setting to remove is not found', async () => {
			const key = 'non_existent_key';
			await expect(service.remove(key)).rejects.toThrow(NotFoundException);
		});
	});
});