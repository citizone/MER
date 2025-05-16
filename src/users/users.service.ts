import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, SortOrder } from 'mongoose';
import { validate as isValidUUID } from 'uuid';
import { CreateUserDto } from '@users/dto/create-user.dto';
import { UpdateUserDto } from '@users/dto/update-user.dto';
import { User, UserDocument } from '@users/schemas/user.schema';
import { USER_ERRORS } from '@common/errors/error.constants';
import { SearchUserDto } from '@users/dto/search-user.dto';
import { GetUserPageLimitDto } from '@users/dto/get-user-page-limit.dto';
import * as bcryptjs from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';


/**
 * Service for handling user-related operations.
 */
@Injectable()
export class UsersService {
	constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {
	}

	/**
	 * Checks if a user exists by email or ID.
	 * @param criteria - Search criteria (email or id).
	 * @throws NotFoundException if user not found (for ID).
	 * @throws ConflictException if user exists (for email).
	 */
	private async checkUserExists(criteria: { email?: string; id?: string }): Promise<boolean> {
		const { email, id } = criteria;
		if (!email && !id) {
			return true; // No criteria provided, consider it available
		}

		const query = {
			$or: [...(email ? [{ email }] : []), ...(id ? [{ id }] : [])],
		};

		const user = await this.userModel.findOne(query).lean().exec();
		return !user;
	}

	/**
	 * Checks if the email is available for a user other than the one with the given ID.
	 * @param email - Email to check.
	 * @param excludeId - ID of the user to exclude from the check.
	 * @throws ConflictException if email is used by another user.
	 */
	private async checkEmailAvailability(email: string, excludeId: string): Promise<void> {
		const user = await this.userModel.findOne({ email, id: { $ne: excludeId } }).lean().exec();
		if (user) {
			throw new ConflictException(USER_ERRORS.EMAIL_EXISTS(email));
		}
	}

	async create(createUserDto: CreateUserDto): Promise<User> {
		try {
			const generatedId = uuidv4();

			const [isAvailable, hashedPassword] = await Promise.all([
				this.checkUserExists({
					email: createUserDto.email,
				}),
				bcryptjs.hash(createUserDto.password, 10),
			]);

			if (!isAvailable) {
				throw new ConflictException(
					USER_ERRORS.EMAIL_EXISTS(createUserDto.email),
				);
			}

			const newUser = new this.userModel({
				...createUserDto,
				id: generatedId,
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
						details: Object.values(error.errors).map((err: any) => ({
							property: err.path,
							message: err.message,
						})),
					},
				});
			}
			throw error;
		}
	}

	/**
	 * Retrieves all users without pagination.
	 * @returns List of all users and metadata with total count.
	 */
	async getAll(): Promise<{
		data: User[];
		meta: { total: number };
	}> {
		const [users, total] = await Promise.all([
			this.userModel.find().lean().select('-__v -password').exec(),
			this.userModel.countDocuments().exec(),
		]);
		return {
			data: users,
			meta: {
				total,
			},
		};
	}

	/**
	 * Retrieves users with validated pagination and keyword filtering.
	 * @param page - The page number (default: 1, minimum: 1).
	 * @param limit - The number of users per page (default: 10, minimum: 1, maximum: 100).
	 * @param condition - Keyword to filter name and email (case-insensitive).
	 * @returns List of users and pagination metadata including total pages.
	 */
	async getUserPageLimit(
		page: number = 1,
		limit: number = 10,
		condition?: string,
	): Promise<{
		data: User[];
		meta: { total: number; page: number; limit: number; totalPages: number };
	}> {
		// Validate and sanitize inputs
		const sanitizedPage = Math.max(1, Math.floor(Number(page) || 1)); // Ensure page >= 1
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit) || 10))); // Ensure 1 <= limit <= 100

		// Build filter from condition
		const filter: any = condition
			? {
				$or: [
					{ name: { $regex: condition, $options: 'i' } },
					{ email: { $regex: condition, $options: 'i' } },
				],
			}
			: {};

		// Calculate skip value for pagination
		const skip = (sanitizedPage - 1) * sanitizedLimit;

		// Execute queries in parallel
		const [users, total] = await Promise.all([
			this.userModel
				.find(filter)
				.skip(skip)
				.limit(sanitizedLimit)
				.lean()
				.select('-__v -password') // Exclude __v and password
				.exec(),
			this.userModel.countDocuments(filter).exec(),
		]);

		// Calculate total pages
		const totalPages = Math.ceil(total / sanitizedLimit);

		return {
			data: users,
			meta: {
				total,
				page: sanitizedPage,
				limit: sanitizedLimit,
				totalPages,
			},
		};
	}

	/**
	 * Advanced search for users by name and/or email with sorting and pagination.
	 * @param query - Search criteria (name, email, sortBy, sortOrder, page, limit).
	 * @returns List of matching users and metadata.
	 */
	async searchUsers(query: SearchUserDto): Promise<{
		data: User[];
		meta: { total: number; page: number; limit: number };
	}> {
		const { name, email, sortBy, sortOrder = 'asc', page = 1, limit = 10 } = query;

		// Build the filter for name and email (case-insensitive partial matches)
		const filter: any = {};
		if (name) filter.name = { $regex: name, $options: 'i' };
		if (email) filter.email = { $regex: email, $options: 'i' };

		// Validate sortBy field (restrict to allowed fields to prevent injection)
		const validSortFields = ['name', 'email'];
		const sortField = validSortFields.includes(sortBy ?? '') ? sortBy! : 'name'; // Default to 'name' if invalid
		const sortDirection = sortOrder === 'desc' ? -1 : 1;
		const sortOptions: [string, SortOrder][] = [[sortField, sortDirection === -1 ? 'desc' : 'asc']];

		// Calculate pagination
		const skip = (page - 1) * limit;

		// Execute query with filtering, sorting, and pagination
		const [users, total] = await Promise.all([
			this.userModel
				.find(filter)
				.sort(sortOptions)
				.skip(skip)
				.limit(limit)
				.lean()
				.select('-__v')
				.exec(),
			this.userModel.countDocuments(filter).exec(),
		]);

		return {
			data: users,
			meta: { total, page, limit },
		};
	}

	/**
	 * Retrieves a user by ID.
	 * @param id - User ID.
	 * @returns Found user.
	 * @throws NotFoundException if user not found.
	 */
	async findOne(id: string): Promise<User> {
		if (!isValidUUID(id)) {
			throw new NotFoundException(USER_ERRORS.INVALID_ID);
		}
		const user = await this.userModel.findOne({ id }).lean().exec();
		if (!user) {
			throw new NotFoundException(USER_ERRORS.NOT_FOUND(id));
		}
		return user;
	}

	/**
	 * Retrieves a user by name and password.
	 * @param name - User name.
	 * @param password - User password.
	 * @returns Found user.
	 * @throws NotFoundException if user not found or password is invalid.
	 */
	async findByNameAndPassword(name: string, password: string): Promise<User> {
		const cleanedName = name.trim();
		const cleanedPassword = password.trim();
		console.log('Searching for user:', cleanedName);

		try {
			const user = await this.userModel
				.findOne({
					name: new RegExp(`^${cleanedName}$`, 'i'),
				})
				.exec();

			console.log('User found:', user);

			if (!user) {
				throw new NotFoundException(`User with name "${name}" not found.`);
			}

			const isMatch = await bcryptjs.compare(cleanedPassword, user.password);
			if (!isMatch) {
				throw new NotFoundException(`Invalid password for user "${name}".`);
			}

			return user;
		} catch (err) {
			console.error('Error in findByNameAndPassword:', err);
			throw err;
		}
	}

	/**
	 * Updates a user by ID.
	 * @param id - User ID.
	 * @param updateUserDto - Data to update.
	 * @returns Updated user.
	 * @throws NotFoundException if user not found.
	 * @throws ConflictException if email is used by another user.
	 */
	async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
		if (!isValidUUID(id)) {
			throw new NotFoundException(USER_ERRORS.INVALID_ID);
		}
		const isIdAvailable = await this.checkUserExists({ id });
		if (isIdAvailable) {
			throw new NotFoundException(USER_ERRORS.NOT_FOUND(id));
		}

		// Check if the new email (if provided) is available for another user
		if (updateUserDto.email) {
			await this.checkEmailAvailability(updateUserDto.email, id);
		}

		const updatedUser = await this.userModel
			.findOneAndUpdate({ id }, updateUserDto, { new: true })
			.select('-__v')
			.exec();

		if (!updatedUser) {
			throw new NotFoundException(USER_ERRORS.NOT_FOUND(id));
		}
		return updatedUser;
	}

	/**
	 * Deletes a user by ID.
	 * @param id - User ID.
	 * @returns Deleted user.
	 * @throws NotFoundException if user not found.
	 */
	async remove(id: string): Promise<User> {
		if (!isValidUUID(id)) {
			throw new NotFoundException(USER_ERRORS.INVALID_ID);
		}
		await this.checkUserExists({ id });
		const deletedUser = await this.userModel.findOneAndDelete({ id }).select('-__v').exec();
		if (!deletedUser) {
			throw new NotFoundException(USER_ERRORS.NOT_FOUND(id));
		}
		return deletedUser;
	}
}