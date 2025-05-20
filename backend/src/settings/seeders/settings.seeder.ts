import { Injectable, Logger } from '@nestjs/common';
import { SettingsService } from '@settings/settings.service'; // Service bạn đã tạo
import { CreateSettingDto } from '@settings/dto/create-setting.dto';
import { defaultSettingsData } from '@settings/data/default-settings.data';

@Injectable()
export class SettingsSeederService {
	private readonly logger = new Logger(SettingsSeederService.name);

	constructor(private readonly settingsService: SettingsService) {
	}

	async seed() {
		this.logger.log('Starting settings seeding process...');

		for (const settingData of defaultSettingsData) {
			try {
				// Kiểm tra xem setting đã tồn tại chưa
				const existingSetting = await this.settingsService.findOne(settingData.key)
					.catch(() => null); // findOne có thể ném lỗi nếu không tìm thấy

				if (existingSetting) {
					this.logger.log(`Setting with key "${settingData.key}" already exists. Skipping.`);
				} else {
					await this.settingsService.create(settingData);
					this.logger.log(`Successfully seeded setting with key "${settingData.key}".`);
				}
			} catch (error) {
				this.logger.error(`Error seeding setting "${settingData.key}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Settings seeding process finished.');
	}

	/**
	 * Xóa tất cả các settings. Cẩn thận khi sử dụng!
	 */
	async clear() {
		this.logger.log('Starting settings clearing process...');
		try {
			const allSettings = await this.settingsService.findAll();
			for (const setting of allSettings) {
				await this.settingsService.remove(setting.key);
				this.logger.log(`Removed setting with key "${setting.key}".`);
			}
			this.logger.log('Settings clearing process finished.');
		} catch (error) {
			this.logger.error(`Error clearing settings: ${error.message}`, error.stack);
		}
	}
}