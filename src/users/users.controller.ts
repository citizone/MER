import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	NotFoundException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Controller('users')
export class UsersController {
	constructor(private readonly usersService: UsersService) {}

	@Post('register')
	createUser(@Body() createUserDto: CreateUserDto) {
		return this.usersService.create(createUserDto);
	}

	@Post()
	async create(@Body() createUserDto: CreateUserDto) {
		const user = await this.usersService.create(createUserDto);
		return {
			status: 'success',
			data: user,
		};
	}

	@Get('/all')
	async findAll() {
		const result = await this.usersService.findAll();
		return {
			status: 'success',
			data: result.data,
			meta: result.meta,
		};
	}

	@Get(':id')
	async findOne(@Param('id') id: string) {
		try {
			const user = await this.usersService.findOne(id);
			return {
				status: 'success',
				data: user,
			};
		} catch (error) {
			return {
				status: 'error',
				error: {
					code: error.status || 500,
					message: error.message || 'Internal server error',
				},
			};
		}
	}

	@Patch(':id')
	async update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
		try {
			const user = await this.usersService.update(id, updateUserDto);
			return {
				status: 'success',
				data: user,
			};
		} catch (error) {
			return {
				status: 'error',
				error: {
					code: error.status || 500,
					message: error.message || 'Internal server error',
				},
			};
		}
	}

	@Delete(':id')
	async remove(@Param('id') id: string) {
		try {
			const user = await this.usersService.remove(id);
			return {
				status: 'success',
				data: user,
			};
		} catch (error) {
			return {
				status: 'error',
				error: {
					code: error.status || 500,
					message: error.message || 'Internal server error',
				},
			};
		}
	}
}