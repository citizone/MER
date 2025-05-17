import {
	Controller,
	Get,
	Post,
	Patch,
	Delete,
	Param,
	Body,
	HttpStatus,
	UsePipes,
	ValidationPipe,
	ParseUUIDPipe,
} from '@nestjs/common';
import { SetMetadata } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { TopicsTopicService } from './topics-topic.service';
import { CreateTopicDto } from '@topics-topic/dto/create-topics-topic.dto';
import { UpdateTopicDto } from '@topics-topic/dto/update-topics-topic.dto';
import { GetTopicPageLimitDto } from '@topics-topic/dto/get-topic-page-limit.dto';
import { SearchTopicDto } from '@topics-topic/dto/search-topic.dto';
import { ApiResponseHelper } from '@common/helpers/api-response.helper';
import { SuccessResponse } from '@common/interfaces/success-response.interface';
import { TopicResponseDto } from '@topics-topic/dto/topic-response.dto';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

@ApiTags('TopicsTopic')
@Controller('topics-topic')
export class TopicsTopicController {
	constructor(private readonly topicsTopicService: TopicsTopicService) {
	}

	@Public()
	@Post('/create')
	@ApiOperation({ summary: 'Create a new topic' })
	@ApiResponse({ status: HttpStatus.CREATED, description: 'Topic successfully created', type: TopicResponseDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Topic already exists' })
	@UsePipes(new ValidationPipe({ transform: true }))
	async create(@Body() createTopicDto: CreateTopicDto): Promise<SuccessResponse> {
		const topic = await this.topicsTopicService.create(createTopicDto);
		return ApiResponseHelper.success(topic, HttpStatus.CREATED);
	}

	@Get('/getAll')
	@ApiOperation({ summary: 'Get all topics with pagination' })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of topics retrieved', type: [TopicResponseDto] })
	async findAll(): Promise<SuccessResponse> {
		const result = await this.topicsTopicService.getAll();
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Post('/limit')
	@ApiOperation({ summary: 'Get topics with pagination and keyword filtering' })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of topics retrieved', type: [TopicResponseDto] })
	@ApiBody({ type: GetTopicPageLimitDto })
	@UsePipes(new ValidationPipe({ transform: true }))
	async getPageLimit(@Body() body: GetTopicPageLimitDto): Promise<SuccessResponse> {
		const { page, limit, condition } = body;
		const result = await this.topicsTopicService.getTopicPageLimit(page, limit, condition);
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get a topic by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'Topic found', type: TopicResponseDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Topic not found' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<SuccessResponse> {
		const topic = await this.topicsTopicService.findOne(id);
		return ApiResponseHelper.success(topic);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update a topic by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'Topic updated successfully', type: TopicResponseDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Topic not found' })
	@UsePipes(new ValidationPipe({ transform: true }))
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateTopicDto: UpdateTopicDto,
	): Promise<SuccessResponse> {
		const topic = await this.topicsTopicService.update(id, updateTopicDto);
		return ApiResponseHelper.success(topic);
	}

	@Post('/search')
	@ApiOperation({ summary: 'Search topics by title and/or category with sorting and pagination' })
	@ApiBody({ type: SearchTopicDto })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of matching topics', type: [TopicResponseDto] })
	@UsePipes(new ValidationPipe({ transform: true }))
	async searchTopics(@Body() searchQuery: SearchTopicDto): Promise<SuccessResponse> {
		const result = await this.topicsTopicService.searchTopics(searchQuery);
		return ApiResponseHelper.success(result.data, HttpStatus.OK, result.meta);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Delete a topic by ID' })
	@ApiResponse({ status: HttpStatus.OK, description: 'Topic deleted successfully' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Topic not found' })
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<SuccessResponse> {
		const topic = await this.topicsTopicService.remove(id);
		return ApiResponseHelper.success(topic);
	}
}