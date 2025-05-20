import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CreateSettingDto } from '@settings/dto/create-setting.dto';
import { UpdateSettingDto } from '@settings/dto/update-setting.dto';
import { SettingDto } from '@settings/dto/setting.dto'; // Response DTO

// Interface để định nghĩa cấu trúc của một setting trong store
interface Setting {
	key: string;
	value: any;
	description?: string;
	createdAt: Date; // Nếu dùng DB
	updatedAt: Date; // Nếu dùng DB
}

@Injectable()
export class SettingsService {
	// Store settings trong bộ nhớ (thay thế bằng DB trong thực tế)
	private settings: Setting[] = [
		{
			key: 'site_name',
			value: 'My NestJS App',
			description: 'Default site name',
			createdAt: new Date(),
			updatedAt: new Date(),
		},
		{
			key: 'maintenance_mode',
			value: false,
			description: 'Is the site in maintenance?',
			createdAt: new Date(),
			updatedAt: new Date(),
		},
	];

	async create(createSettingDto: CreateSettingDto): Promise<SettingDto> {
		const { key, value, description } = createSettingDto;
		const existingSetting = this.settings.find(s => s.key === key);
		if (existingSetting) {
			throw new ConflictException(`Setting with key "${key}" already exists.`);
		}
		const newSetting: Setting = { key, value, description, createdAt: new Date(), updatedAt: new Date() };
		this.settings.push(newSetting);
		return new SettingDto(newSetting);
	}

	async findAll(): Promise<SettingDto[]> {
		return this.settings.map(s => new SettingDto(s));
	}

	async findOne(key: string): Promise<SettingDto> {
		const setting = this.settings.find(s => s.key === key);
		if (!setting) {
			throw new NotFoundException(`Setting with key "${key}" not found.`);
		}
		return new SettingDto(setting);
	}

	async update(key: string, updateSettingDto: UpdateSettingDto): Promise<SettingDto> {
		const settingIndex = this.settings.findIndex(s => s.key === key);
		if (settingIndex === -1) {
			throw new NotFoundException(`Setting with key "${key}" not found.`);
		}

		// Chỉ cập nhật các trường được cung cấp trong DTO
		const updatedSetting = { ...this.settings[settingIndex] };
		if (updateSettingDto.value !== undefined) {
			updatedSetting.value = updateSettingDto.value;
		}
		if (updateSettingDto.description !== undefined) {
			updatedSetting.description = updateSettingDto.description;
		}
		// updatedSetting.updatedAt = new Date(); // Nếu dùng DB

		this.settings[settingIndex] = updatedSetting;
		return new SettingDto(updatedSetting);
	}

	async remove(key: string): Promise<void> {
		const settingIndex = this.settings.findIndex(s => s.key === key);
		if (settingIndex === -1) {
			throw new NotFoundException(`Setting with key "${key}" not found.`);
		}
		this.settings.splice(settingIndex, 1);
	}
}