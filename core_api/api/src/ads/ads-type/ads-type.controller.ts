// ads-type.controller.ts
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { AdsTypeService } from './ads-type.service';
import { CreateAdsTypeDto } from './dto/create-ads-type.dto';
import { UpdateAdsTypeDto } from './dto/update-ads-type.dto';
import { AdsTypeQueryDto } from './dto/ads-type-query.dto';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger'; // Để tích hợp Swagger

@ApiTags('Ads Types') // Nhóm các API trong Swagger
@Controller('ads-types')
export class AdsTypeController {
	constructor(private readonly adsTypeService: AdsTypeService) {}

	@Post()
	@ApiOperation({ summary: 'Create a new ads type' })
	@ApiResponse({ status: HttpStatus.CREATED, description: 'The ads type has been successfully created.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Ads type with this name or key already exists.' })
	create(@Body() createAdsTypeDto: CreateAdsTypeDto) {
		return this.adsTypeService.create(createAdsTypeDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get all ads types with pagination and search' })
	@ApiQuery({ name: 'name', required: false, type: String, description: 'Search by ads type name' })
	@ApiQuery({ name: 'key', required: false, type: String, description: 'Search by ads type key' })
	@ApiQuery({ name: 'status', required: false, type: Boolean, description: 'Filter by status (true/false)' })
	@ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number', example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page', example: 10 })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of ads types.' })
	findAll(@Query() query: AdsTypeQueryDto) {
		return this.adsTypeService.findAll(query);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get ads type by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'The found ads type.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Ads type not found.' })
	findOne(@Param('id') id: string) {
		return this.adsTypeService.findOne(id);
	}

	@Get('by-identifier/:identifier') // API để tìm kiếm theo tên hoặc key
	@ApiOperation({ summary: 'Get ads type by name or key' })
	@ApiResponse({ status: HttpStatus.OK, description: 'The found ads type.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Ads type not found.' })
	findOneByNameOrKey(@Param('identifier') identifier: string) {
		return this.adsTypeService.findOneByNameOrKey(identifier);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update an ads type by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'The ads type has been successfully updated.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Ads type not found.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Ads type with this name or key already exists.' })
	update(@Param('id') id: string, @Body() updateAdsTypeDto: UpdateAdsTypeDto) {
		return this.adsTypeService.update(id, updateAdsTypeDto);
	}

	@Delete(':id')
	@HttpCode(HttpStatus.NO_CONTENT) // Trả về 204 No Content khi xóa thành công
	@ApiOperation({ summary: 'Delete an ads type by ID' })
	@ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'The ads type has been successfully deleted.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Ads type not found.' })
	remove(@Param('id') id: string) {
		return this.adsTypeService.remove(id);
	}
}