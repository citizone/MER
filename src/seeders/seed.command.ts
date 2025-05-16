import { Command } from 'nestjs-command';
import { Injectable } from '@nestjs/common';
import { UserSeeder } from './user.seeder';
import { SEEDER } from '@common/constants/seeder.constants';

@Injectable()
export class SeedCommand {
	constructor(private readonly userSeeder: UserSeeder) {
	}

	@Command({
		command: SEEDER.COMMANDS.USER.CLEAR.COMMAND,
		describe: SEEDER.COMMANDS.USER.CLEAR.DESCRIPTION,
	})

	@Command({
		command: SEEDER.COMMANDS.USER.SEED.COMMAND,
		describe: SEEDER.COMMANDS.USER.SEED.DESCRIPTION,
	})
	async seed() {
		await this.userSeeder.seed();
		console.log(SEEDER.COMMANDS.USER.SEED.SUCCESS);
	}

	@Command({
		command: SEEDER.COMMANDS.USER.CLEAR.COMMAND,
		describe: SEEDER.COMMANDS.USER.CLEAR.DESCRIPTION,
	})

	async clear() {
		await this.userSeeder.clear();
		console.log(SEEDER.COMMANDS.USER.CLEAR.SUCCESS);
	}
}