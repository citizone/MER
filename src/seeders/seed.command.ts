import { Command } from 'nestjs-command';
import { Injectable } from '@nestjs/common';
import { UserSeeder } from './user.seeder';

@Injectable()
export class SeedCommand {
	constructor(private readonly userSeeder: UserSeeder) {}

	@Command({
		command: 'seed:users',
		describe: 'Seed users into the database',
	})
	async seed() {
		await this.userSeeder.seed();
	}

	@Command({
		command: 'clear:users',
		describe: 'Clear all users from the database',
	})
	async clear() {
		await this.userSeeder.clear();
	}
}