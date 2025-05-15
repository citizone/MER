import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import * as bcryptjs from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { faker } from '@faker-js/faker';
import { User } from '@users/schemas/user.schema';
import { ERROR_MESSAGES, SEEDER_MESSAGES } from '@common/constants/messages';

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
	 * @param customUsers
	 * @returns Array of user objects with id, name, email, and hashed password.
	 */
	private async generateUsers(
		count: number,
		customUsers: Array<{name: string, email: string, password: string}> = []
	): Promise<SeededUser[]> {
		// Tạo các user ngẫu nhiên (tránh trùng với custom users)
		const randomUsers = Array.from({ length: count }, async () => {
			let firstName: string, lastName: string;
			let email: string;
			let isDuplicate: boolean;

			// Lặp cho đến khi tạo được email không trùng
			do {
				firstName = faker.person.firstName();
				lastName = faker.person.lastName();
				email = faker.internet.email({ firstName, lastName });

				// Kiểm tra trùng email với custom users
				isDuplicate = customUsers.some(u => u.email.toLowerCase() === email.toLowerCase());
			} while (isDuplicate);

			return {
				id: uuidv4(),
				name: `${firstName} ${lastName}`,
				email,
				password: await bcryptjs.hash(faker.internet.password({ length: 12 }), 10),
			};
		});

		// Tạo các user tùy chỉnh (đảm bảo không trùng email)
		const uniqueCustomUsers = customUsers.reduce((acc, user) => {
			const existing = acc.find(u => u.email.toLowerCase() === user.email.toLowerCase());
			if (!existing) {
				acc.push(user);
			} else {
				console.warn(`Bỏ qua user trùng email: ${user.email}`);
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

	/**
	 * Seeds the database with random users.
	 * @param count - Number of users to seed (default: 10).
	 */
	async seed(count: number = 10): Promise<void> {
		this.logger.log(SEEDER_MESSAGES.USER_SEEDER.SEED_START);
		this.ensureMongoConnection();

		const users = await this.generateUsers(count, [
			{
				name: "Phuc",
				email: "phuc.pham.dev@gmail.com",
				password: "password123"
			},
			{
				name: "Phuc2",
				email: "phuc2@gmail.com",
				password: "password123"
			}
		]);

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