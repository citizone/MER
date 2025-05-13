import { Injectable, Logger, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Connection } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { User } from '@users/schemas/user.schema';

@Injectable()
export class UserSeeder {
	clear() {
		this.logger.log('🚀 Method not implemented.');
	}

	private readonly logger = new Logger(UserSeeder.name);

	constructor(
		@InjectModel(User.name) private readonly userModel: Model<User>,
		@Inject('NativeConnection') private readonly connection: Connection, // Inject using token
	) {
	}

	async seed() {
		this.logger.log('🚀 Starting seeding process...');

		if (this.connection.readyState !== 1) {
			this.logger.error('MongoDB is not connected!');
			throw new Error('MongoDB connection failed');
		}

		const users = [
			{
				name: 'John Doe',
				email: 'john@example.com',
				password: await bcrypt.hash('password123', 10),
			},
			{
				name: 'Jane Smith',
				email: 'jane@example.com',
				password: await bcrypt.hash('password123', 10),
			},
		];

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