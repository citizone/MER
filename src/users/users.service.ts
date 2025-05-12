import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, SortOrder } from 'mongoose';
import { validate as isValidUUID } from 'uuid';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './schemas/user.schema';
import { USER_ERRORS } from '@common/errors/error.constants';

type UserDocument = User & Document;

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

	/**
	 * Creates a new user.
	 * @param createUserDto - Data to create a user.
	 * @returns Created user.
	 */
	async create(createUserDto: CreateUserDto): Promise<User> {
		const isAvailable = await this.checkUserExists({
			email: createUserDto.email,
			id: createUserDto.id,
		});
		if (!isAvailable) {
			throw new ConflictException(
				USER_ERRORS.EMAIL_OR_ID_EXISTS(createUserDto.email, createUserDto.id),
			);
		}
		const newUser = new this.userModel(createUserDto);
		return newUser.save();
	}

	/**
	 * Retrieves all users with pagination metadata.
	 * @returns List of users and metadata.
	 */
	async findAll(page = 1, limit = 10): Promise<{
		data: User[];
		meta: { total: number; page: number; limit: number };
	}> {
		const skip = (page - 1) * limit;
		const [users, total] = await Promise.all([
			this.userModel.find().skip(skip).limit(limit).lean().select('-__v').exec(),
			this.userModel.countDocuments().exec(),
		]);
		return {
			data: users,
			meta: { total, page, limit },
		};
	}

	/**
	 * Advanced search for users by name and/or email with sorting and pagination.
	 * @param query - Search criteria (name, email, sortBy, sortOrder, page, limit).
	 * @returns List of matching users and metadata.
	 */
	async searchUsers(query: {
		name?: string;
		email?: string;
		sortBy?: 'asc' | 'desc'; // Field to sort by (e.g., 'name', 'email')
		sortOrder?: 'asc' | 'desc'; // Sort direction
		page?: number; // Pagination page
		limit?: number; // Number of results per page
	}): Promise<{ data: User[]; meta: { total: number; page: number; limit: number } }> {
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