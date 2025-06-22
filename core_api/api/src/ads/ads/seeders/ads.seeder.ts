import { Injectable, Logger } from '@nestjs/common';
import { AdsService } from '../ads.service';
import { AdsTypeService } from '../../ads-type/ads-type.service';
import { getDefaultAds } from './default-ads'; // Import from the new data file
import { AdsTypeDocument } from '../../ads-type/schemas/ads-type.schema';

@Injectable()
export class AdsSeederService {
	private readonly logger = new Logger(AdsSeederService.name);

	constructor(
		private readonly adsService: AdsService,
		private readonly adsTypeService: AdsTypeService,
	) {}

	async seed() {
		this.logger.log('Starting the Ads seeding process...');

		// 1. Fetch all necessary ad types
		const allAdsTypes = await this.adsTypeService.findAll({ limit: '999' }).then(result => result.data);

		if (allAdsTypes.length === 0) {
			this.logger.warn('No AdsType found. Skipping Ads seeding.');
			return;
		}

		// Create a map for easy lookup by key
		const adsTypeMap = allAdsTypes.reduce((map, type) => {
			map[type.key] = type;
			return map;
		}, {} as { [key: string]: AdsTypeDocument });

		// 2. Generate the default ad data using the fetched types
		const defaultAdsData = getDefaultAds(adsTypeMap);

		if (defaultAdsData.length === 0) {
			this.logger.log('No default ad data to seed based on available ad types. Skipping.');
			this.logger.log('Ads seeding process completed.');
			return;
		}

		// 3. Get all existing ad keys with a single query for efficiency
		const existingAds = await this.adsService.findAll({ limit: '9999' });
		const existingKeys = new Set(existingAds.data.map(ad => ad.key));

		// 4. Filter out ads that already exist
		const adsToCreate = defaultAdsData.filter(
			adData => !existingKeys.has(adData.key),
		);

		if (adsToCreate.length === 0) {
			this.logger.log('All default ads already exist. Skipping.');
			this.logger.log('Ads seeding process completed.');
			return;
		}

		this.logger.log(`Found ${adsToCreate.length} new ads to seed.`);

		// 5. Create new records in parallel to improve performance
		const creationPromises = adsToCreate.map(adData =>
			this.adsService.create(adData),
		);

		const results = await Promise.allSettled(creationPromises);

		results.forEach((result, index) => {
			const adData = adsToCreate[index];
			if (result.status === 'fulfilled') {
				this.logger.log(
					`Successfully seeded ad: ${result.value.name} (Key: ${result.value.key})`,
				);
			} else {
				this.logger.error(
					`Error seeding ad "${adData.name}": ${result.reason.message}`,
					result.reason.stack,
				);
			}
		});

		this.logger.log('Ads seeding process completed.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả quảng cáo (Ads)...');
		const allAds = await this.adsService.findAll({ limit: '999' }).then(result => result.data);

		if (allAds.length === 0) {
			this.logger.log('Không có quảng cáo nào để xóa.');
			return;
		}

		for (const ad of allAds) {
			try {
				await this.adsService.remove(ad._id.toString()); // Use _id.toString() for Mongoose ID
				this.logger.log(`Đã xóa quảng cáo "${ad.name}" (ID: ${ad._id}).`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa quảng cáo ID "${ad._id}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả quảng cáo.');
	}
}