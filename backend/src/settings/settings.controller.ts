import {
	Controller,
	Get,
	Post,
	Body,
	Patch, // Hoặc Put
	Param,
	Delete,
	HttpCode,
	HttpStatus,
} from '@nestjs/common';
import { SettingsService } from '@settings/settings.service';
import { CreateSettingDto } from '@settings/dto/create-setting.dto';
import { UpdateSettingDto } from '@settings/dto/update-setting.dto';
import {
	ApiTags,
	ApiOperation,
	ApiResponse,
	ApiParam,
	ApiBody,
	ApiBearerAuth, // Nếu cần xác thực
} from '@nestjs/swagger';
import { SettingDto } from '@settings/dto/setting.dto';

@ApiTags('settings') // Nhóm các API này dưới tag 'settings' trên Swagger
// @ApiBearerAuth() // Áp dụng cho tất cả các route trong controller nếu cần
@Controller('settings')
export class SettingsController {
	constructor(private readonly settingsService: SettingsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Create a new setting' })
	@ApiBody({ type: CreateSettingDto })
	@ApiResponse({
		status: HttpStatus.CREATED,
		description: 'The setting has been successfully created.',
		type: SettingDto,
	})
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Setting key already exists.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data.' })
	async create(@Body() createSettingDto: CreateSettingDto): Promise<SettingDto> {
		return this.settingsService.create(createSettingDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get all settings' })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of all settings.', type: [SettingDto] })
	async findAll(): Promise<SettingDto[]> {
		return this.settingsService.findAll();
	}

	@Get(':key')
	@ApiOperation({ summary: 'Get a specific setting by key' })
	@ApiParam({ name: 'key', description: 'The key of the setting', type: String })
	@ApiResponse({ status: HttpStatus.OK, description: 'The found setting.', type: SettingDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Setting not found.' })
	async findOne(@Param('key') key: string): Promise<SettingDto> {
		return this.settingsService.findOne(key);
	}

	@Patch(':key') // Hoặc @Put(':key')
	@ApiOperation({ summary: 'Update an existing setting' })
	@ApiParam({ name: 'key', description: 'The key of the setting to update', type: String })
	@ApiBody({ type: UpdateSettingDto })
	@ApiResponse({ status: HttpStatus.OK, description: 'The setting has been successfully updated.', type: SettingDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Setting not found.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data.' })
	async update(
		@Param('key') key: string,
		@Body() updateSettingDto: UpdateSettingDto,
	): Promise<SettingDto> {
		return this.settingsService.update(key, updateSettingDto);
	}

	@Delete(':key')
	@ApiOperation({ summary: 'Delete a setting' })
	@ApiParam({ name: 'key', description: 'The key of the setting to delete', type: String })
	@ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'The setting has been successfully deleted.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Setting not found.' })
	@HttpCode(HttpStatus.NO_CONTENT) // Trả về 204 No Content khi thành công
	async remove(@Param('key') key: string): Promise<void> {
		return this.settingsService.remove(key);
	}
}