import {
	Controller,
	Get,
	Post,
	Patch,
	Delete,
	Param,
	Body,
	HttpStatus,
	ValidationPipe,
	ParseUUIDPipe,
} from '@nestjs/common';
import { SetMetadata, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ApiResponseHelper } from '@common/helpers/api-response.helper';
import { SuccessResponse } from '@common/interfaces/success-response.interface';
import { SearchUserDto } from './dto/search-user.dto';
import { User } from './schemas/user.schema';
import { GetUserPageLimitDto } from '@users/dto/get-user-page-limit.dto';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

@ApiTags('Users')
@Controller('users')

export class UsersController {
	constructor(private readonly usersService: UsersService) {
	}

	@Public()
	@Post('/create')
	@ApiOperation({ summary: 'Register a new user' })
	@ApiResponse({ status: HttpStatus.CREATED, description: 'User successfully registered' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'User already exists' })
	async register(@Body() createUserDto: CreateUserDto): Promise<SuccessResponse> {
		const user = await this.usersService.create(createUserDto);
		return ApiResponseHelper.success(user, HttpStatus.CREATED);
	}

	@Get('/getAll')
	@ApiOperation({ summary: 'Get all users with pagination' })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of users retrieved' })
	async findAll(): Promise<SuccessResponse> {
		const result = await this.usersService.getAll();
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Post('/limit')
	@ApiOperation({ summary: 'Get users with pagination and keyword filtering' })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of users retrieved' })
	async getPageLimit(
		@Body(ValidationPipe) body: GetUserPageLimitDto,
	): Promise<SuccessResponse> {
		const result = await this.usersService.getUserPageLimit(
			body.page,
			body.limit,
			body.condition,
		);
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get a user by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'Get a user by ID' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
	async findOne(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<SuccessResponse> {
		const user = await this.usersService.findOne(id);
		return ApiResponseHelper.success(user);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update a user by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'User updated successfully' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateUserDto: UpdateUserDto,
	): Promise<SuccessResponse> {
		const user = await this.usersService.update(id, updateUserDto);
		return ApiResponseHelper.success(user);
	}

	@Post('/search')
	@ApiOperation({ summary: 'Search users by name and/or email with sorting and pagination' })
	@ApiBody({ type: SearchUserDto }) // Document the request body
	@ApiResponse({
		status: HttpStatus.OK,
		description: 'List of matching users',
		type: [User], // Array of User for response
	})
	async searchUsers(@Body() searchQuery: SearchUserDto): Promise<SuccessResponse> {
		const result = await this.usersService.searchUsers(searchQuery);
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Delete a user by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'User deleted successfully' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
	async remove(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<SuccessResponse> {
		const user = await this.usersService.remove(id);
		return ApiResponseHelper.success(user);
	}
}