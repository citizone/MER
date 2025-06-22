import { Injectable, Logger } from '@nestjs/common';
import { RolesService } from '@users-mer/roles/roles.service';
import { defaultRolesData } from '@users-mer/roles/data/default-roles.data';

@Injectable()
export class RolesSeederService {
	private readonly logger = new Logger(RolesSeederService.name);

	constructor(private readonly rolesService: RolesService) {
	}

	async seed() {
		this.logger.log('Starting roles seeding process...');
		for (const roleData of defaultRolesData) {
			try {
				const existingRole = await this.rolesService.findOne(roleData.key)
					.catch(() => null);
				if (existingRole) {
					this.logger.log(`Role with key "${roleData.key}" already exists. Skipping.`);
				} else {
					await this.rolesService.create(roleData);
					this.logger.log(`Successfully seeded "${roleData.key}".`);
				}
			} catch (error) {
				this.logger.error(`Error seeding role "${roleData.key}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Roles seeding process finished.');
	}

	async clear() {
		this.logger.log('Clearing all roles...');
		const roles = await this.rolesService.findItemAll();
		for (const role of roles) {
			try {
				await this.rolesService.remove(role.key);
				this.logger.log(`Removed role "${role.key}".`);
			} catch (error) {
				this.logger.error(`Error removing role "${role.key}": ${error.message}`);
			}
		}
		this.logger.log('Finished clearing roles.');
	}
}