import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, SortOrder } from 'mongoose';
import { v4 as uuidv4, validate as isValidUUID } from 'uuid';
import * as bcryptjs from 'bcryptjs';
import { CreateUserDto } from '@users-mer/users/dto/create-user.dto';
import { UpdateUserDto } from '@users-mer/users/dto/update-user.dto';
import { SearchUserDto } from '@users-mer/users/dto/search-user.dto';
import { User, UserDocument } from '@users-mer/users/schemas/user.schema';
import { USER_ERRORS } from '@common/errors/error.constants';

@Injectable()
export class UsersService {
	constructor(
		@InjectModel(User.name) private userModel: Model<UserDocument>,
	) {}

	private async checkUserExists(criteria: {
		email?: string;
		id?: string;
	}): Promise<boolean> {
		if (!criteria.email && !criteria.id) return true;
		const query = {
			$or: [
				...(criteria.email ? [{ email: criteria.email }] : []),
				...(criteria.id ? [{ id: criteria.id }] : []),
			],
		};
		const user = await this.userModel.findOne(query).lean();
		return !user;
	}

	private async checkEmailAvailability(
		email: string,
		excludeId: string,
	): Promise<void> {
		const user = await this.userModel
			.findOne({ email, id: { $ne: excludeId } })
			.lean();
		if (user) throw new ConflictException(USER_ERRORS.EMAIL_EXISTS(email));
	}

	async create(createUserDto: CreateUserDto): Promise<User> {
		try {
			const [isAvailable, hashedPassword] = await Promise.all([
				this.checkUserExists({ email: createUserDto.email }),
				bcryptjs.hash(createUserDto.password, 10),
			]);

			if (!isAvailable)
				throw new ConflictException(
					USER_ERRORS.EMAIL_EXISTS(createUserDto.email),
				);

			const newUser = new this.userModel({
				...createUserDto,
				id: uuidv4(),
				password: hashedPassword,
				createdAt: new Date(),
				updatedAt: new Date(),
			});

			return await newUser.save();
		} catch (error) {
			if (error.name === 'ValidationError') {
				throw new BadRequestException({
					status: 'error',
					error: {
						code: 400,
						message: 'Validation failed',
						details: Object.values(error.errors).map(
							(err: any) => ({
								property: err.path,
								message: err.message,
							}),
						),
					},
				});
			}
			throw error;
		}
	}

	async getAll(): Promise<{ data: User[]; meta: { total: number } }> {
		const [users, total] = await Promise.all([
			this.userModel.find().lean().select('-__v -password'),
			this.userModel.countDocuments(),
		]);
		return { data: users, meta: { total } };
	}

	async getUserPageLimit(
		page = 1,
		limit = 10,
		condition?: string,
	): Promise<{
		data: User[];
		meta: {
			total: number;
			page: number;
			limit: number;
			totalPages: number;
		};
	}> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(
			1,
			Math.min(100, Math.floor(Number(limit)) || 10),
		);
		const filter = condition
			? {
					$or: [
						{ name: { $regex: condition, $options: 'i' } },
						{
							email: {
								$regex: condition,
								$options: 'i',
							},
						},
					],
				}
			: {};
		const skip = (sanitizedPage - 1) * sanitizedLimit;

		const [users, total] = await Promise.all([
			this.userModel
				.find(filter)
				.skip(skip)
				.limit(sanitizedLimit)
				.lean()
				.select('-__v -password'),
			this.userModel.countDocuments(filter),
		]);

		return {
			data: users,
			meta: {
				total,
				page: sanitizedPage,
				limit: sanitizedLimit,
				totalPages: Math.ceil(total / sanitizedLimit),
			},
		};
	}

	async searchUsers(query: SearchUserDto): Promise<{
		data: User[];
		meta: { total: number; page: number; limit: number };
	}> {
		const {
			name,
			email,
			sortBy,
			sortOrder = 'asc',
			page = 1,
			limit = 10,
		} = query;
		const filter: any = {};
		if (name) filter.name = { $regex: name, $options: 'i' };
		if (email) filter.email = { $regex: email, $options: 'i' };

		const validSortFields = ['name', 'email'];
		const sortField = validSortFields.includes(sortBy ?? '')
			? sortBy!
			: 'name';
		const sortDirection: SortOrder = sortOrder === 'desc' ? 'desc' : 'asc';

		const [users, total] = await Promise.all([
			this.userModel
				.find(filter)
				.sort([[sortField, sortDirection]])
				.skip((page - 1) * limit)
				.limit(limit)
				.lean()
				.select('-__v'),
			this.userModel.countDocuments(filter),
		]);

		return {
			data: users,
			meta: { total, page, limit },
		};
	}

	async findOne(id: string): Promise<User> {
		if (!isValidUUID(id))
			throw new NotFoundException(USER_ERRORS.INVALID_ID);
		const user = await this.userModel.findOne({ id }).lean();
		if (!user) throw new NotFoundException(USER_ERRORS.NOT_FOUND(id));
		return user;
	}

	async findByNameAndPassword(
		email: string,
		password: string,
	): Promise<User> {
		const [user] = await Promise.all([
			this.userModel.findOne({
				email: new RegExp(`^${email.trim()}$`, 'i'),
			}),
		]);
		if (
			!user ||
			!(await bcryptjs.compare(password.trim(), user.password))
		) {
			throw new NotFoundException(
				`Invalid credentials for user "${email}".`,
			);
		}
		return user;
	}

	async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
		if (!isValidUUID(id))
			throw new NotFoundException(USER_ERRORS.INVALID_ID);
		if (await this.checkUserExists({ id }))
			throw new NotFoundException(USER_ERRORS.NOT_FOUND(id));

		if (updateUserDto.email)
			await this.checkEmailAvailability(updateUserDto.email, id);

		const updatedUser = await this.userModel
			.findOneAndUpdate({ id }, updateUserDto, { new: true })
			.select('-__v');

		if (!updatedUser)
			throw new NotFoundException(USER_ERRORS.NOT_FOUND(id));
		return updatedUser;
	}

	async remove(id: string): Promise<User> {
		if (!isValidUUID(id))
			throw new NotFoundException(USER_ERRORS.INVALID_ID);
		const deletedUser = await this.userModel
			.findOneAndDelete({ id })
			.select('-__v');
		if (!deletedUser)
			throw new NotFoundException(USER_ERRORS.NOT_FOUND(id));
		return deletedUser;
	}
}
