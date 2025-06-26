import { Injectable, Logger } from '@nestjs/common';
import { SimpleSlidersService } from '@src/simple-sliders/simple-sliders.service';
import { DEFAULT_SIMPLE_SLIDERS } from './default-simple-sliders.data';
// Optional: If you have a global seeder interface, you can import it here
// import { ISeeder } from '@src/bootstrap-tasks';

@Injectable()
export class SimpleSlidersSeederService /* implements ISeeder */ {
	private readonly logger = new Logger(SimpleSlidersSeederService.name);

	constructor(private readonly simpleSlidersService: SimpleSlidersService) {}

	/**
	 * Seeds the database with default simple sliders.
	 * This method ensures that only new sliders (identified by their 'key') are created,
	 * avoiding duplicates on subsequent runs.
	 */
	async seed(): Promise<void> {
		this.logger.log('Starting the Simple Sliders seeding process...');

		// 1. Fetch all existing slider keys with a single query.
		// Assuming findAll service method can fetch all records without specific pagination if limit is large
		const existingSliders = await this.simpleSlidersService.findAll({});
		const existingKeys = new Set(existingSliders.data.map((slider) => slider.key));

		// 2. Filter out sliders that already exist in the database.
		const slidersToCreate = DEFAULT_SIMPLE_SLIDERS.filter(
			(sliderData) => !existingKeys.has(sliderData.key),
		);

		if (slidersToCreate.length === 0) {
			this.logger.log('All default simple sliders already exist. Skipping.');
			this.logger.log('Simple Sliders seeding process completed.');
			return;
		}

		this.logger.log(`Found ${slidersToCreate.length} new simple sliders to seed.`);

		// 3. Create new records in parallel for better performance.
		const creationPromises = slidersToCreate.map((sliderData) =>
			this.simpleSlidersService.create(sliderData),
		);

		const results = await Promise.allSettled(creationPromises);

		results.forEach((result, index) => {
			const sliderData = slidersToCreate[index];
			if (result.status === 'fulfilled') {
				this.logger.log(
					`Successfully seeded simple slider: "${result.value.name}" (Key: ${result.value.key})`,
				);
			} else {
				this.logger.error(
					`Error seeding simple slider "${sliderData.name}" (Key: ${sliderData.key}): ${result.reason.message}`,
					result.reason.stack,
				);
			}
		});

		this.logger.log('Simple Sliders seeding process completed.');
	}

	/**
	 * Clears all existing simple slider data from the database.
	 * This method is useful for resetting the data before re-seeding.
	 */
	async clear(): Promise<void> {
		this.logger.log('Starting to clear all Simple Sliders data...');

		try {
			// Use deleteMany directly on the model for a more efficient full clear
			const deleteResult = await this.simpleSlidersService['simpleSliderModel'].deleteMany({});
			this.logger.log(`Successfully deleted ${deleteResult.deletedCount} simple sliders.`);
		} catch (error) {
			this.logger.error(
				`Error clearing simple sliders data: ${error.message}`,
				error.stack,
			);
		}

		this.logger.log('Simple Sliders data clear process completed.');
	}
}