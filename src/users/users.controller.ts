import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	NotFoundException, ConflictException, HttpStatus,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Controller('users')
export class UsersController {
	constructor(private readonly usersService: UsersService) {
	}

	@Post('/register')
	async register(@Body() createUserDto: CreateUserDto) {
		try {
			const user = await this.usersService.create(createUserDto);
			return {
				status: 'success',
				data: user,
			};
		} catch (error) {
			if (error instanceof ConflictException) {
				return {
					status: 'error',
					error: {
						message: error.message,
						code: HttpStatus.CONFLICT, // 409
					},
				};
			}
			// Handle other errors
			return {
				status: 'error',
				error: {
					message: error.message || 'Internal server error',
					code: HttpStatus.INTERNAL_SERVER_ERROR, // 500
				},
			};
		}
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