import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	Query, // Still needed for @Query() decorator
	HttpStatus,
	HttpCode,
} from '@nestjs/common';
import { SimpleSlidersService } from './simple-sliders.service';
import { CreateSimpleSliderDto } from './dto/create-simple-slider.dto';
import { UpdateSimpleSliderDto } from './dto/update-simple-slider.dto';
import { FindAllSlidersDto } from './dto/find-all-sliders.dto'; // Import the new DTO
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger'; // Removed ApiQuery as it's handled by DTO

@ApiTags('Simple Sliders')
@Controller('simple-sliders')
export class SimpleSlidersController {
	constructor(private readonly simpleSlidersService: SimpleSlidersService) {
	}

	@Post()
	@HttpCode(HttpStatus.CREATED)
	@ApiOperation({ summary: 'Create a new simple slider' })
	@ApiResponse({ status: HttpStatus.CREATED, description: 'The slider has been successfully created.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data.' })
	create(@Body() createSimpleSliderDto: CreateSimpleSliderDto) {
		return this.simpleSlidersService.create(createSimpleSliderDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get all simple sliders with pagination and search' })
	// @ApiQuery decorators are now replaced by @ApiPropertyOptional in FindAllSlidersDto
	@ApiResponse({ status: HttpStatus.OK, description: 'Successfully retrieved sliders.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid query parameters.' }) // Add this for DTO validation errors
	findAll(
		@Query() queryOptions: FindAllSlidersDto, // Use the DTO to capture all query parameters
	) {
		// The ValidationPipe (configured in main.ts) will automatically
		// transform and validate the incoming query parameters into the FindAllSlidersDto object.
		// The service now expects this DTO directly.
		return this.simpleSlidersService.findAll(queryOptions);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get a simple slider by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'Successfully retrieved slider.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Slider not found.' })
	findOne(@Param('id') id: string) {
		return this.simpleSlidersService.findOne(id);
	}

	@Get('by-key/:key')
	@ApiOperation({ summary: 'Get a simple slider by key' })
	@ApiResponse({ status: HttpStatus.OK, description: 'Successfully retrieved slider.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Slider not found.' })
	findByKey(@Param('key') key: string) {
		return this.simpleSlidersService.findByKey(key);
	}

	@Get('by-name/:name')
	@ApiOperation({ summary: 'Get a simple slider by name' })
	@ApiResponse({ status: HttpStatus.OK, description: 'Successfully retrieved slider.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Slider not found.' })
	findByName(@Param('name') name: string) {
		return this.simpleSlidersService.findByName(name);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update a simple slider by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'The slider has been successfully updated.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Slider not found.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data.' })
	update(@Param('id') id: string, @Body() updateSimpleSliderDto: UpdateSimpleSliderDto) {
		return this.simpleSlidersService.update(id, updateSimpleSliderDto);
	}

	@Delete(':id')
	@HttpCode(HttpStatus.NO_CONTENT) // 204 No Content for successful deletion
	@ApiOperation({ summary: 'Delete a simple slider by ID' })
	@ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'The slider has been successfully deleted.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Slider not found.' })
	remove(@Param('id') id: string) {
		return this.simpleSlidersService.remove(id);
	}
}