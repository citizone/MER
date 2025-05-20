import { Module } from '@nestjs/common';
import { SettingsService } from '@settings/settings.service';
import { SettingsController } from '@settings/settings.controller';
import { SettingsSeederService } from '@settings/seeders/settings.seeder'; // Thêm import


@Module({
	controllers: [SettingsController],
	providers: [
		SettingsService,
		SettingsSeederService, // Thêm service seeder vào providers
	],
	exports: [
		SettingsService,
		SettingsSeederService, // Export để script seed.ts có thể sử dụng
	],
})
export class SettingsModule {
}