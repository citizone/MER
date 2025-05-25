import {
	Body,
	Controller,
	Delete,
	Get,
	HttpStatus,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	SetMetadata,
	UsePipes,
	ValidationPipe,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UsersService } from '@users-mer/users/users.service';
import { CreateUserDto } from '@users-mer/users/dto/create-user.dto';
import { UpdateUserDto } from '@users-mer/users/dto/update-user.dto';
import { GetUserPageLimitDto } from '@users-mer/users/dto/get-user-page-limit.dto';
import { SearchUserDto } from '@users-mer/users/dto/search-user.dto';
import { ApiResponseHelper } from '@common/helpers/api-response.helper';
import { SuccessResponse } from '@common/interfaces/success-response.interface';
import { UserResponseDto } from '@users-mer/users/dto/user-response.dto';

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
	@ApiResponse({ status: HttpStatus.CREATED, description: 'User successfully registered', type: UserResponseDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'User already exists' })
	@UsePipes(new ValidationPipe({ transform: true }))
	async register(@Body() createUserDto: CreateUserDto): Promise<SuccessResponse> {
		const user = await this.usersService.create(createUserDto);
		return ApiResponseHelper.success(user, HttpStatus.CREATED);
	}

	@Get('/getAll')
	@ApiOperation({ summary: 'Get all users with pagination' })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of users retrieved', type: [UserResponseDto] })
	async findAll(): Promise<SuccessResponse> {
		const result = await this.usersService.getAll();
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Post('/limit')
	@ApiOperation({ summary: 'Get users with pagination and keyword filtering' })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of users retrieved', type: [UserResponseDto] })
	@ApiBody({ type: GetUserPageLimitDto })
	@UsePipes(new ValidationPipe({ transform: true }))
	async getPageLimit(@Body() body: GetUserPageLimitDto): Promise<SuccessResponse> {
		const { page, limit, condition } = body;
		const result = await this.usersService.getUserPageLimit(page, limit, condition);
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get a user by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'User found', type: UserResponseDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<SuccessResponse> {
		const user = await this.usersService.findOne(id);
		return ApiResponseHelper.success(user);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update a user by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'User updated successfully', type: UserResponseDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
	@UsePipes(new ValidationPipe({ transform: true }))
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateUserDto: UpdateUserDto,
	): Promise<SuccessResponse> {
		const user = await this.usersService.update(id, updateUserDto);
		return ApiResponseHelper.success(user);
	}

	@Post('/search')
	@ApiOperation({ summary: 'Search users by name and/or email with sorting and pagination' })
	@ApiBody({ type: SearchUserDto })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of matching users', type: [UserResponseDto] })
	@UsePipes(new ValidationPipe({ transform: true }))
	async searchUsers(@Body() searchQuery: SearchUserDto): Promise<SuccessResponse> {
		const result = await this.usersService.searchUsers(searchQuery);
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Delete a user by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'User deleted successfully' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<SuccessResponse> {
		const user = await this.usersService.remove(id);
		return ApiResponseHelper.success(user);
	}
}
