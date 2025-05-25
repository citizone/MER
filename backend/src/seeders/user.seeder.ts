import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import * as bcryptjs from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { faker } from '@faker-js/faker';
import { Gender, UserRole, UserStatus } from '@common/constants/user'; // Adjust path
import { SEEDER } from '@common/constants/seeder.constants'; // Adjust path
import { User, UserDocument } from '@users-mer/users/schemas/user.schema'; // Adjust path
import { defaultCustomUsersData } from '@seeders/data/default-users.data'; // Adjust path to the new data file

// It's good practice to have interfaces in their own files, e.g., 'user-seeder.interface.ts'
export interface CustomUserInput {
	name?: string; // Kept for flexibility, though derived in generateCustomUser
	firstName?: string;
	lastName?: string;
	email?: string;
	password?: string;
	mobilePhone?: string;
	birthYear?: string;
	gender?: Gender;
	status?: UserStatus;
	role?: string; // Trường cũ, có thể bỏ hoặc giữ để tương thích tạm thời
	roles?: string[]; // <--- THÊM MỚI: Mảng các role keys
	jobTitle?: string;
	telephone?: string;
	licenseNumber?: string;
	licenseState?: string;
	zocCode?: string;
	stripeCustomerId?: string;
	avatar?: string;
	verified?: boolean;
}

interface SeederConfig {
	batchSize: number;
	defaultCount: number;
}

@Injectable()
export class UserSeeder {
	private readonly logger = new Logger(UserSeeder.name);
	private readonly config: SeederConfig = {
		batchSize: 100,
		defaultCount: SEEDER.USER.DEFAULT_COUNT || 10,
	};

	constructor(
		@InjectModel(User.name)
		private readonly userModel: Model<UserDocument>,
		@InjectConnection()
		private readonly connection: Connection,
	) {
	}

	private ensureDatabaseConnection(): void {
		if (!this.connection.readyState) {
			this.logger.error(SEEDER.USER.MESSAGES.DATABASE_NOT_CONNECTED);
			throw new Error('Database connection failed');
		}
	}

	async clear(): Promise<void> {
		this.logger.log(SEEDER.USER.MESSAGES.CLEAR_START);
		this.ensureDatabaseConnection();

		try {
			await this.userModel.deleteMany({});
			this.logger.log(SEEDER.USER.MESSAGES.CLEAR_SUCCESS);
		} catch (error) {
			this.logger.error(
				`${SEEDER.USER.MESSAGES.CLEAR_ERROR}: ${error.message}`,
				error.stack,
			);
			throw error;
		}
	}

	private generateRandomPhoneNumber(): string {
		return `0${faker.string.numeric(9)}`;
	}

	private generateUser(
		existingEmails: Set<string>,
		existingPhones: Set<string>,
	): Partial<User> {
		let email: string;
		let mobilePhone: string;

		do {
			email = faker.internet.email().toLowerCase();
		} while (existingEmails.has(email));
		existingEmails.add(email);

		do {
			mobilePhone = this.generateRandomPhoneNumber();
		} while (existingPhones.has(mobilePhone));
		existingPhones.add(mobilePhone);

		const firstName = faker.person.firstName();
		const lastName = faker.person.lastName();
		const hasLicense = faker.datatype.boolean();
		const currentYear = new Date().getFullYear();

		return {
			id: uuidv4(),
			name: `${firstName} ${lastName}`,
			firstName,
			lastName,
			mobilePhone,
			email,
			password: bcryptjs.hashSync(faker.internet.password({ length: 12 }), 10),
			birthYear: currentYear - faker.number.int({ min: 18, max: 65 }),
			gender: faker.helpers.arrayElement(Object.values(Gender)).toLowerCase() as Gender,
			status: faker.helpers.arrayElement(Object.values(UserStatus)) as UserStatus,
			verified: faker.datatype.boolean(),
			role: faker.helpers.arrayElement(Object.values(UserRole)) as UserRole, // Assuming UserRole enum values are the roles
			jobTitle: faker.person.jobTitle(),
			telephone: faker.datatype.boolean() ? this.generateRandomPhoneNumber() : undefined,
			licenseNumber: hasLicense ? faker.string.alphanumeric(10).toUpperCase() : undefined,
			licenseState: hasLicense ? faker.location.state({ abbreviated: true }) : undefined,
			zocCode: faker.string.alphanumeric(8).toUpperCase(),
			stripeCustomerId: faker.datatype.boolean() ? `cus_${faker.string.alphanumeric(14)}` : undefined,
			avatar: faker.image.avatar(),
		};
	}

	private generateCustomUser(userInput: CustomUserInput): Partial<User> {
		const firstName = userInput.firstName || faker.person.firstName();
		const lastName = userInput.lastName || faker.person.lastName();
		const email = (userInput.email || faker.internet.email()).toLowerCase();
		// For custom users, we assume provided phone is intended, uniqueness handled in `seed`
		const mobilePhone = userInput.mobilePhone || this.generateRandomPhoneNumber();
		const currentYear = new Date().getFullYear();

		return {
			id: uuidv4(),
			name: userInput.name || `${firstName} ${lastName}`,
			firstName,
			lastName,
			mobilePhone,
			email,
			password: bcryptjs.hashSync(userInput.password || faker.internet.password({ length: 12 }), 10),
			birthYear: userInput.birthYear
				? Number(userInput.birthYear) // Convert input to number if provided
				: currentYear - faker.number.int({ min: 18, max: 65 }),
			gender: (userInput.gender && Object.values(Gender).includes(userInput.gender)
				? userInput.gender
				: faker.helpers.arrayElement(Object.values(Gender))).toLowerCase() as Gender,
			status: (userInput.status && Object.values(UserStatus).includes(userInput.status)
				? userInput.status
				: faker.helpers.arrayElement(Object.values(UserStatus))) as UserStatus,
			role: (userInput.role && Object.values(UserRole).map(r => r.toString()).includes(userInput.role)
				? userInput.role
				: faker.helpers.arrayElement(Object.values(UserRole))) as UserRole,
			verified: userInput.verified ?? faker.datatype.boolean(),
			jobTitle: userInput.jobTitle || faker.person.jobTitle(),
			telephone: userInput.telephone || (faker.datatype.boolean() ? this.generateRandomPhoneNumber() : undefined),
			licenseNumber: userInput.licenseNumber,
			licenseState: userInput.licenseState,
			zocCode: userInput.zocCode || faker.string.alphanumeric(8).toUpperCase(),
			stripeCustomerId: userInput.stripeCustomerId,
			avatar: userInput.avatar || faker.image.avatar(),
		};
	}

	async seed(count: number = this.config.defaultCount, customUsersInput: CustomUserInput[] = []): Promise<void> {
		this.logger.log(SEEDER.USER.MESSAGES.SEED_START);
		this.ensureDatabaseConnection();

		if (count < 0) {
			this.logger.error('Count must be non-negative.');
			throw new Error('Count must be non-negative');
		}

		const usersToInsert: Partial<User>[] = [];

		try {
			// 1. Fetch all existing emails and phone numbers from the database once
			const existingDbUsers = await this.userModel.find({}, 'email mobilePhone').lean();
			const allKnownEmails = new Set<string>(existingDbUsers.map(u => u.email?.toLowerCase()).filter(Boolean));
			const allKnownPhones = new Set<string>(existingDbUsers.map(u => u.mobilePhone).filter(Boolean));

			// 2. Process default and then provided custom users
			const combinedCustomUsers = [...defaultCustomUsersData, ...customUsersInput];

			for (const customUserInput of combinedCustomUsers) {
				const email = customUserInput.email?.toLowerCase();
				const phone = customUserInput.mobilePhone;

				if (email && allKnownEmails.has(email)) {
					this.logger.warn(`Custom user with email "${email}" already exists. Skipping.`);
					continue;
				}
				if (phone && allKnownPhones.has(phone)) {
					this.logger.warn(`Custom user with mobile phone "${phone}" already exists. Skipping.`);
					continue;
				}

				const user = this.generateCustomUser(customUserInput);
				usersToInsert.push(user);
				if (user.email) allKnownEmails.add(user.email); // email is already lowercased in generateCustomUser
				if (user.mobilePhone) allKnownPhones.add(user.mobilePhone);
			}

			// 3. Generate additional random users if needed
			const numberOfRandomUsersToGenerate = count; // Generate 'count' random users in addition to custom ones
			this.logger.log(`Generating ${numberOfRandomUsersToGenerate} random users.`);

			for (let i = 0; i < numberOfRandomUsersToGenerate; i++) {
				const randomUser = this.generateUser(allKnownEmails, allKnownPhones); // Sets are updated within generateUser
				usersToInsert.push(randomUser);
			}

			// 4. Batch insert all collected users
			if (usersToInsert.length > 0) {
				this.logger.log(`Attempting to insert ${usersToInsert.length} users in batches of ${this.config.batchSize}.`);
				for (let i = 0; i < usersToInsert.length; i += this.config.batchSize) {
					const batch = usersToInsert.slice(i, i + this.config.batchSize);
					if (batch.length > 0) {
						try {
							await this.userModel.insertMany(batch, { ordered: false });
						} catch (error) {
							if (error.code === 11000 || (error.writeErrors && error.writeErrors.some(e => e.err.code === 11000))) {
								this.logger.warn(
									`Batch insertion encountered duplicate key errors. Some users in the batch may not have been inserted. Details: ${error.message}`,
								);
								// Log which users failed if possible, error object might contain details
								if (error.writeErrors) {
									error.writeErrors.forEach(writeError => {
										if (writeError.err.code === 11000) {
											this.logger.warn(`Failed to insert user due to duplicate key: ${JSON.stringify(writeError.err.op)}`);
										}
									});
								}
							} else {
								// For other errors, rethrow
								this.logger.error(
									`${SEEDER.USER.MESSAGES.SEED_ERROR} during batch insert: ${error.message}`,
									error.stack,
								);
								throw error;
							}
						}
					}
				}
			}

			this.logger.log(SEEDER.USER.MESSAGES.SEED_SUCCESS);
			// Log created users based on what was attempted, actual count might differ due to {ordered: false}
			usersToInsert.forEach(user => {
				if (user.email) { // Only log if email exists
					this.logger.log(
						SEEDER.USER.MESSAGES.SEED_USER_CREATED.replace('{{email}}', user.email),
					);
				}
			});
			this.logger.log(`Total users processed for insertion: ${usersToInsert.length}. Check logs for any individual errors.`);

		} catch (error) {
			// Catch errors from initial DB query or other unhandled issues
			this.logger.error(
				`${SEEDER.USER.MESSAGES.SEED_ERROR}: ${error.message}`,
				error.stack,
			);
			throw error;
		}
	}
}