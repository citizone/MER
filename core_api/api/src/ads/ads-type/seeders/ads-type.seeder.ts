import { Injectable, Logger } from '@nestjs/common';
import { AdsTypeService } from '../ads-type.service';
import { DEFAULT_ADS_TYPES } from './default-ads-types';
// Make sure to import the ISeeder interface if you want strict type checking within this file
// import { ISeeder } from '@src/bootstrap-tasks'; // Optional, but good practice

@Injectable()
export class AdsTypeSeederService /* implements ISeeder */ { // You can add "implements ISeeder" for better type safety
	private readonly logger = new Logger(AdsTypeSeederService.name);

	constructor(private readonly adsTypeService: AdsTypeService) {
	}

	/**
	 * Seeds the database with default ad types.
	 * The method now returns Promise<void> to conform to the ISeeder interface.
	 */
	async seed(): Promise<void> { // Changed return type to Promise<void>
		this.logger.log('Starting the AdsType seeding process...');

		// 1. Get all existing keys with a single query.
		const existingAdsTypes = await this.adsTypeService.findAll({ limit: '9999' });
		const existingKeys = new Set(existingAdsTypes.data.map((type) => type.key));

		// 2. Filter out ad types that do not yet exist.
		const adsTypesToCreate = DEFAULT_ADS_TYPES.filter(
			(adsTypeData) => !existingKeys.has(adsTypeData.key),
		);

		if (adsTypesToCreate.length === 0) {
			this.logger.log('All default ad types already exist. Skipping.');
			this.logger.log('AdsType seeding process completed.');
			return; // Return early, which resolves the Promise<void>
		}

		this.logger.log(`Found ${adsTypesToCreate.length} new ad types to seed.`);

		// 3. Create new records in parallel to improve performance.
		const creationPromises = adsTypesToCreate.map((adsTypeData) =>
			this.adsTypeService.create(adsTypeData),
		);

		const results = await Promise.allSettled(creationPromises);

		results.forEach((result, index) => {
			const adsTypeData = adsTypesToCreate[index];
			if (result.status === 'fulfilled') {
				this.logger.log(
					`Successfully seeded ad type: ${result.value.name} (Key: ${result.value.key})`,
				);
			} else {
				this.logger.error(
					`Error seeding ad type "${adsTypeData.name}": ${result.reason.message}`,
					result.reason.stack,
				);
			}
		});

		this.logger.log('AdsType seeding process completed.');
		// REMOVED: Do not return any value here to match Promise<void>
		// const finalResult = await this.adsTypeService.findAll({ limit: '9999' });
		// return finalResult.data;
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả loại quảng cáo (AdsType)...');
		const allAdsTypes = await this.adsTypeService.findAll({ limit: '999' }).then(result => result.data);

		if (allAdsTypes.length === 0) {
			this.logger.log('Không có loại quảng cáo nào để xóa.');
			return;
		}

		for (const adsType of allAdsTypes) {
			try {
				await this.adsTypeService.remove(adsType._id.toString()); // Use _id.toString() for Mongoose ID
				this.logger.log(`Đã xóa loại quảng cáo "${adsType.name}" (ID: ${adsType._id}).`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa loại quảng cáo ID "${adsType._id}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả loại quảng cáo.');
	}
}