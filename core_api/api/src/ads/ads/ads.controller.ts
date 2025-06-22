// ads.controller.ts
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { AdsService } from './ads.service';
import { CreateAdDto } from './dto/create-ad.dto';
import { UpdateAdDto } from './dto/update-ad.dto';
import { AdQueryDto } from './dto/ad-query.dto';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdsLocation } from './schemas/ads.schema';

@ApiTags('Ads')
@Controller('ads')
export class AdsController {
	constructor(private readonly adsService: AdsService) {}

	@Post()
	@ApiOperation({ summary: 'Create a new ad' })
	@ApiResponse({ status: HttpStatus.CREATED, description: 'The ad has been successfully created.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Ad with this name or key already exists.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Ads Type not found.' })
	create(@Body() createAdDto: CreateAdDto) {
		return this.adsService.create(createAdDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get all ads with pagination, search, and meta data' })
	@ApiQuery({ name: 'name', required: false, type: String, description: 'Search by ad name' })
	@ApiQuery({ name: 'key', required: false, type: String, description: 'Search by ad key' })
	@ApiQuery({ name: 'adsTypeId', required: false, type: String, description: 'Filter by Ads Type ID' })
	@ApiQuery({ name: 'location', required: false, enum: AdsLocation, description: 'Filter by ad location' })
	@ApiQuery({ name: 'status', required: false, type: Boolean, description: 'Filter by status (true/false)' })
	@ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number', example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page', example: 10 })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of ads with meta information.' })
	findAll(@Query() query: AdQueryDto) {
		return this.adsService.findAll(query);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get ad by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'The found ad.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Ad not found.' })
	findOne(@Param('id') id: string) {
		return this.adsService.findOne(id);
	}

	@Get('by-identifier/:identifier')
	@ApiOperation({ summary: 'Get ad by name or key' })
	@ApiResponse({ status: HttpStatus.OK, description: 'The found ad.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Ad not found.' })
	findOneByNameOrKey(@Param('identifier') identifier: string) {
		return this.adsService.findOneByNameOrKey(identifier);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update an ad by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'The ad has been successfully updated.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Ad not found.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Ad with this name or key already exists.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'New Ads Type not found.' })
	update(@Param('id') id: string, @Body() updateAdDto: UpdateAdDto) {
		return this.adsService.update(id, updateAdDto);
	}

	@Delete(':id')
	@HttpCode(HttpStatus.NO_CONTENT)
	@ApiOperation({ summary: 'Delete an ad by ID' })
	@ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'The ad has been successfully deleted.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Ad not found.' })
	remove(@Param('id') id: string) {
		return this.adsService.remove(id);
	}
}