import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectModel, InjectConnection } from '@nestjs/mongoose';
import { Model, Connection } from 'mongoose';
import * as bcryptjs from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { faker } from '@faker-js/faker';
// import { User } from '@users/entities/user.entity';
import { Gender, UserStatus, UserRole } from '@common/constants/user';
import { SEEDER } from '@common/constants/seeder.constants';
import { UserDocument } from '@users/schemas/user.schema';
import { User } from '@users/schemas/user.schema';

interface CustomUserInput {
	name?: string;
	firstName?: string;
	lastName?: string;
	email?: string;
	password?: string;
	mobilePhone?: string;
	birthYear?: string;
	gender?: Gender;
	status?: UserStatus;
	role?: string;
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

	private generateUser(existingEmails: Set<string>, existingPhones: Set<string>): Partial<User> {
		let email: string;
		let mobilePhone: string;

		do {
			email = faker.internet.email().toLowerCase();
			mobilePhone = this.generateRandomPhoneNumber();
		} while (existingEmails.has(email) || existingPhones.has(mobilePhone));

		existingEmails.add(email);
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
			role: faker.helpers.arrayElement(Object.keys(UserRole)) as keyof typeof UserRole,
			jobTitle: faker.person.jobTitle(),
			telephone: faker.datatype.boolean() ? this.generateRandomPhoneNumber() : undefined,
			licenseNumber: hasLicense ? faker.string.alphanumeric(10).toUpperCase() : undefined,
			licenseState: hasLicense ? faker.location.state({ abbreviated: true }) : undefined,
			zocCode: faker.string.alphanumeric(8).toUpperCase(),
			stripeCustomerId: faker.datatype.boolean() ? `cus_${faker.string.alphanumeric(14)}` : undefined,
			avatar: faker.image.avatar(),
		};
	}

	private generateCustomUser(user: CustomUserInput): Partial<User> {
		const email = (user.email || faker.internet.email()).toLowerCase();
		const mobilePhone = user.mobilePhone || this.generateRandomPhoneNumber();
		const firstName = user.firstName || faker.person.firstName();
		const lastName = user.lastName || faker.person.lastName();

		return {
			id: uuidv4(),
			name: `${firstName} ${lastName}`,
			firstName,
			lastName,
			mobilePhone,
			email,
			password: bcryptjs.hashSync(user.password || faker.internet.password({ length: 12 }), 10),
			birthYear: user.birthYear ? parseInt(user.birthYear, 10) || undefined : new Date().getFullYear() - 25,
			gender: user.gender && Object.values(Gender).includes(user.gender)
				? user.gender.toLowerCase() as Gender
				: Gender.male,
			status: user.status && Object.values(UserStatus).includes(user.status)
				? user.status.toLowerCase() as UserStatus
				: UserStatus.active,
			role: user.role && Object.keys(UserRole).includes(user.role)
				? user.role as keyof typeof UserRole
				: UserRole.customer,
			verified: user.verified ?? faker.datatype.boolean(),
			jobTitle: user.jobTitle || faker.person.jobTitle(),
			telephone: user.telephone || (faker.datatype.boolean() ? this.generateRandomPhoneNumber() : undefined),
			licenseNumber: user.licenseNumber,
			licenseState: user.licenseState,
			zocCode: user.zocCode || faker.string.alphanumeric(8).toUpperCase(),
			stripeCustomerId: user.stripeCustomerId,
			avatar: user.avatar || faker.image.avatar(),
		};
	}

	async seed(count: number = this.config.defaultCount, customUsers: CustomUserInput[] = []): Promise<void> {
		this.logger.log(SEEDER.USER.MESSAGES.SEED_START);
		this.ensureDatabaseConnection();

		if (count < 0) {
			throw new Error('Count must be non-negative');
		}

		const existingEmails = new Set<string>(
			customUsers
				.map(u => u.email?.toLowerCase() as string | undefined)
				.filter((email): email is string => Boolean(email)),
		);
		const existingPhones = new Set<string>(
			customUsers
				.map(u => u.mobilePhone as string | undefined)
				.filter((phone): phone is string => Boolean(phone)),
		);

		const users: Partial<User>[] = [];
		const defaultCustomUsers: CustomUserInput[] = [
			{
				name: 'admin',
				firstName: 'admin',
				lastName: 'Phuc',
				email: 'admin@gmail.com',
				password: 'password123',
				mobilePhone: '0987654321',
				birthYear: '1995',
				gender: 'male',
				status: 'active',
				role: 'admin',
				jobTitle: 'Software Developer',
				telephone: '0218368921',
				zocCode: 'EFX4O867',
				avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/9.jpg',
				verified: true,
			},
			{
				name: 'admin2',
				firstName: 'Admin2',
				lastName: 'Super',
				email: 'admin2@gmail.com',
				password: 'password123',
				mobilePhone: '0987654321',
				birthYear: '1995',
				gender: 'male',
				status: 'active',
				role: 'admin',
				jobTitle: 'Software Developer',
				telephone: '0218368921',
				zocCode: 'EFX4O867',
				avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/9.jpg',
				verified: true,
			},
		];

		// Generate custom users
		for (const user of [...defaultCustomUsers, ...customUsers]) {
			users.push(this.generateCustomUser(user));
		}

		// Generate random users
		for (let i = 0; i < count; i++) {
			users.push(this.generateUser(existingEmails, existingPhones));
		}

		try {
			// Batch insert users
			for (let i = 0; i < users.length; i += this.config.batchSize) {
				const batch = users.slice(i, i + this.config.batchSize);
				// Check for existing emails to avoid unique constraint errors
				const existing = await this.userModel.find({ email: { $in: batch.map(u => u.email) } });
				const existingEmailsInDb = new Set(existing.map(u => u.email));
				const uniqueBatch = batch.filter(u => u.email && !existingEmailsInDb.has(u.email));
				if (uniqueBatch.length > 0) {
					await this.userModel.insertMany(uniqueBatch);
				}
			}

			this.logger.log(SEEDER.USER.MESSAGES.SEED_SUCCESS);
			users.forEach(user => {
				this.logger.log(
					SEEDER.USER.MESSAGES.SEED_USER_CREATED.replace('{{email}}', user.email || 'unknown email'),
				);
			});
		} catch (error) {
			this.logger.error(
				`${SEEDER.USER.MESSAGES.SEED_ERROR}: ${error.message}`,
				error.stack,
			);
			throw error;
		}
	}
}