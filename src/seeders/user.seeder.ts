import { Injectable, Logger, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Connection } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { User } from '@users/schemas/user.schema';

@Injectable()
export class UserSeeder {
	private readonly logger = new Logger(UserSeeder.name);

	constructor(
		@InjectModel(User.name) private readonly userModel: Model<User>,
		@Inject('NativeConnection') private readonly connection: Connection,
	) {}

	/**
	 * Deletes all users from the database.
	 */
	async clear() {
		this.logger.log('🧹 Starting user data clearing process...');

		if (this.connection.readyState !== 1) {
			this.logger.error('MongoDB is not connected!');
			throw new Error('MongoDB connection failed');
		}

		try {
			await this.userModel.deleteMany({}).exec();
			this.logger.log('✅ All user data cleared successfully!');
		} catch (error) {
			this.logger.error('❌ Failed to clear user data:', error);
			throw error;
		}
	}

	// Generate a list of users dynamically
	private async generateUsers(count: number): Promise<Array<{ name: string; email: string; password: string }>> {
		const users: Array<{ name: string; email: string; password: string }> = [];
		for (let i = 1; i <= count; i++) {
			users.push({
				name: `User ${i}`,
				email: `user${i}@gmail.com`,
				password: await bcrypt.hash(`password${i}`, 10), // Unique password for each user
			});
		}
		return users;
	}

	async seed(count: number = 10) { // Default to 10 users, configurable
		this.logger.log('🚀 Starting seeding process...');

		if (this.connection.readyState !== 1) {
			this.logger.error('MongoDB is not connected!');
			throw new Error('MongoDB connection failed');
		}

		// Generate users dynamically
		const users = await this.generateUsers(count);

		await Promise.all(
			users.map(async (user) => {
				const existingUser = await this.userModel.findOne({ email: user.email });
				if (!existingUser) {
					await this.userModel.create(user);
					this.logger.log(`Created user: ${user.email}`);
				} else {
					this.logger.log(`User already exists: ${user.email}`);
				}
			}),
		);

		this.logger.log('✅ Seeding completed successfully!');
	}
}