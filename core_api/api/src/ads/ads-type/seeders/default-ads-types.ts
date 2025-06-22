import { CreateAdsTypeDto } from '../dto/create-ads-type.dto';

/**
 * @description
 * This file contains the default data for AdsType entities.
 * It is used by the seeder to populate the database with initial values.
 *
 * @see AdsTypeSeederService
 */
export const DEFAULT_ADS_TYPES: CreateAdsTypeDto[] = [
	{ name: 'Banner Ads', key: 'BANNER_ADS', sortOrder: 1, status: true },
	{ name: 'Popup Ads', key: 'POPUP_ADS', sortOrder: 2, status: true },
	{ name: 'Product Ads', key: 'PRODUCT_ADS', sortOrder: 3, status: true },
	{ name: 'Mobile Ads', key: 'MOBILE_ADS', sortOrder: 4, status: false },
];