import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './schemas/user.schema';
import { Document } from 'mongoose';

type UserDocument = User & Document;

@Injectable()
export class UsersService {
	constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {
	}

	async create(createUserDto: CreateUserDto): Promise<User> {
		// Check if a user with the email already exists
		const existingUser = await this.userModel.findOne({ email: createUserDto.email }).exec();
		if (existingUser) {
			throw new ConflictException(`User with email ${createUserDto.email} already exists`);
		}

		// Create new user
		const newUser = new this.userModel(createUserDto);
		return newUser.save();
	}

	async findAll(): Promise<{ data: User[]; meta: { total: number } }> {
		const users = await this.userModel.find().exec();
		return {
			data: users,
			meta: { total: users.length },
		};
	}

	async findOne(id: string): Promise<User> {
		const user = await this.userModel.findOne({ id }).exec();
		if (!user) {
			throw new NotFoundException(`User with id ${id} not found`);
		}
		return user;
	}

	async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
		const updatedUser = await this.userModel
			.findOneAndUpdate({ id }, updateUserDto, { new: true })
			.exec();
		if (!updatedUser) {
			throw new NotFoundException(`User with id ${id} not found`);
		}
		return updatedUser;
	}

	async remove(id: string): Promise<User> {
		const deletedUser = await this.userModel.findOneAndDelete({ id }).exec();
		if (!deletedUser) {
			throw new NotFoundException(`User with id ${id} not found`);
		}
		return deletedUser;
	}
}