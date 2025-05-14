import { Injectable, Logger, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Connection } from 'mongoose';
import * as bcryptjs from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { faker } from '@faker-js/faker';
import { User } from '@users/schemas/user.schema';
import { SEEDER_MESSAGES, ERROR_MESSAGES } from '@common/constants/messages';

interface SeededUser {
	id: string;
	name: string;
	email: string;
	password: string;
}

/**
 * Service for seeding and clearing user data in the database.
 */
@Injectable()
export class UserSeeder {
	private readonly logger = new Logger(UserSeeder.name);

	constructor(
		@InjectModel(User.name) private readonly userModel: Model<User>,
		@Inject('NativeConnection') private readonly connection: Connection,
	) {
	}

	/**
	 * Validates MongoDB connection status.
	 * @throws Error if MongoDB is not connected.
	 */
	private ensureMongoConnection(): void {
		if (this.connection.readyState !== 1) {
			this.logger.error(SEEDER_MESSAGES.USER_SEEDER.MONGO_NOT_CONNECTED);
			throw new Error(ERROR_MESSAGES.MONGO_CONNECTION_FAILED);
		}
	}

	/**
	 * Deletes all users from the database.
	 */
	async clear(): Promise<void> {
		this.logger.log(SEEDER_MESSAGES.USER_SEEDER.CLEAR_START);
		this.ensureMongoConnection();

		try {
			await this.userModel.deleteMany({}).exec();
			this.logger.log(SEEDER_MESSAGES.USER_SEEDER.CLEAR_SUCCESS);
		} catch (error) {
			this.logger.error(`${SEEDER_MESSAGES.USER_SEEDER.CLEAR_ERROR}: ${error.message}`, error.stack);
			throw error;
		}
	}

	/**
	 * Generates a list of random users using faker.
	 * @param count - Number of users to generate.
	 * @returns Array of user objects with id, name, email, and hashed password.
	 */
	private async generateUsers(count: number): Promise<SeededUser[]> {
		return Array.from({ length: count }, async () => {
			const firstName = faker.person.firstName();
			const lastName = faker.person.lastName();
			return {
				id: uuidv4(),
				name: `${firstName} ${lastName}`,
				email: faker.internet.email({ firstName, lastName }),
				password: await bcryptjs.hash(faker.internet.password({ length: 12 }), 10),
			};
		}).reduce(async (accPromise, userPromise) => {
			const acc = await accPromise;
			acc.push(await userPromise);
			return acc;
		}, Promise.resolve([] as SeededUser[]));
	}

	/**
	 * Seeds the database with random users.
	 * @param count - Number of users to seed (default: 10).
	 */
	async seed(count: number = 10): Promise<void> {
		this.logger.log(SEEDER_MESSAGES.USER_SEEDER.SEED_START);
		this.ensureMongoConnection();

		const users = await this.generateUsers(count);

		try {
			const bulkOps = users.map((user) => ({
				insertOne: {
					document: user,
				},
			}));

			const result = await this.userModel.bulkWrite(bulkOps, { ordered: false });

			users.forEach((user) => {
				const wasInserted = Object.values(result.insertedIds).some((id) => id.toString() === user.id);
				this.logger.log(
					wasInserted
						? SEEDER_MESSAGES.USER_SEEDER.SEED_USER_CREATED.replace('{{email}}', user.email)
						: SEEDER_MESSAGES.USER_SEEDER.SEED_USER_EXISTS.replace('{{email}}', user.email),
				);
			});

			this.logger.log(SEEDER_MESSAGES.USER_SEEDER.SEED_SUCCESS);
		} catch (error) {
			this.logger.error(`Failed to seed users: ${error.message}`, error.stack);
			throw error;
		}
	}
}