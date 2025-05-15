import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import * as bcryptjs from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { faker } from '@faker-js/faker';
import { User } from '@users/schemas/user.schema';
import { ERROR_MESSAGES, SEEDER_MESSAGES } from '@common/constants/messages';
import { SEEDER } from '@common/constants/seeder.constants';

interface SeededUser {
	id: string;
	name: string;
	email: string;
	password: string;
}

@Injectable()
export class UserSeeder {
	private readonly logger = new Logger(UserSeeder.name);

	constructor(
		@InjectModel(User.name) private readonly userModel: Model<User>,
		@Inject('NativeConnection') private readonly connection: Connection,
	) {
	}

	private ensureMongoConnection(): void {
		if (this.connection.readyState !== 1) {
			this.logger.error(SEEDER_MESSAGES.USER_SEEDER.MONGO_NOT_CONNECTED);
			throw new Error(ERROR_MESSAGES.MONGO_CONNECTION_FAILED);
		}
	}

	async clear(): Promise<void> {
		this.logger.log(SEEDER.USER.MESSAGES.CLEAR_START);
		this.ensureMongoConnection();

		try {
			await this.userModel.deleteMany({}).exec();
			this.logger.log(SEEDER.USER.MESSAGES.CLEAR_SUCCESS);
		} catch (error) {
			this.logger.error(
				`${SEEDER.USER.MESSAGES.CLEAR_ERROR}: ${error.message}`,
				error.stack,
			);
			throw error;
		}
	}

	private async generateUsers(
		count: number,
		customUsers: Array<{ name: string, email: string, password: string }> = [],
	): Promise<SeededUser[]> {
		const randomUsers = Array.from({ length: count }, async () => {
			let firstName: string, lastName: string;
			let email: string;
			let isDuplicate: boolean;

			do {
				firstName = faker.person.firstName();
				lastName = faker.person.lastName();
				email = faker.internet.email({ firstName, lastName });
				isDuplicate = customUsers.some(u => u.email.toLowerCase() === email.toLowerCase());
			} while (isDuplicate);

			return {
				id: uuidv4(),
				name: `${firstName} ${lastName}`,
				email,
				password: await bcryptjs.hash(faker.internet.password({ length: 12 }), 10),
			};
		});

		const uniqueCustomUsers = customUsers.reduce((acc, user) => {
			const existing = acc.find(u => u.email.toLowerCase() === user.email.toLowerCase());
			if (!existing) {
				acc.push(user);
			} else {
				this.logger.warn(
					SEEDER.USER.MESSAGES.DUPLICATE_EMAIL_WARNING.replace('{{email}}', user.email),
				);
			}
			return acc;
		}, [] as typeof customUsers);

		const customUserPromises = uniqueCustomUsers.map(async user => ({
			id: uuidv4(),
			name: user.name,
			email: user.email,
			password: await bcryptjs.hash(user.password, 10),
		}));

		return await Promise.all([...randomUsers, ...customUserPromises]);
	}

	async seed(count: number = SEEDER.USER.DEFAULT_COUNT): Promise<void> {
		this.logger.log(SEEDER.USER.MESSAGES.SEED_START);
		this.ensureMongoConnection();

		const users = await this.generateUsers(count, [...SEEDER.USER.CUSTOM_USERS]);

		try {
			const result = await this.userModel.bulkWrite(
				users.map(user => ({
					insertOne: { document: user },
				})),
				{ ordered: false },
			);

			users.forEach(user => {
				const wasInserted = Object.values(result.insertedIds).some(
					id => id.toString() === user.id,
				);
				this.logger.log(
					wasInserted
						? SEEDER.USER.MESSAGES.SEED_USER_CREATED.replace('{{email}}', user.email)
						: SEEDER.USER.MESSAGES.SEED_USER_EXISTS.replace('{{email}}', user.email),
				);
			});

			this.logger.log(SEEDER.USER.MESSAGES.SEED_SUCCESS);
		} catch (error) {
			this.logger.error(
				`${SEEDER.USER.MESSAGES.SEED_ERROR}: ${error.message}`,
				error.stack,
			);
			throw error;
		}
	}
}