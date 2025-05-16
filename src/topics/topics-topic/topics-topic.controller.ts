import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { TopicsService } from '@topics-topic/topics-topic.service';
import { CreateTopicDto } from '@topics-topic/dto/create-topics-topic.dto';
import { UpdateTopicDto } from '@topics-topic/dto/update-topics-topic.dto';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/jwt-auth.guard';
import { Topic } from '@topics-topic/schemas/topics.schema';


@ApiTags('topics')
@Controller('topics')
export class TopicsController {
	constructor(private readonly topicsService: TopicsService) {
	}

	@Post()
	@UseGuards(JwtAuthGuard)
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Create a new topic' })
	@ApiResponse({ status: 201, description: 'Topic created successfully', type: Topic })
	async create(@Body() createTopicDto: CreateTopicDto): Promise<Topic> {
		return this.topicsService.create(createTopicDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get all topics' })
	@ApiResponse({ status: 200, description: 'List of topics', type: [Topic] })
	async findAll(): Promise<Topic[]> {
		return this.topicsService.findAll();
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get a topic by ID' })
	@ApiResponse({ status: 200, description: 'Topic details', type: Topic })
	@ApiResponse({ status: 404, description: 'Topic not found' })
	async findOne(@Param('id') id: string): Promise<Topic> {
		return this.topicsService.findOne(id);
	}

	@Put(':id')
	@UseGuards(JwtAuthGuard)
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Update a topic by ID' })
	@ApiResponse({ status: 200, description: 'Topic updated successfully', type: Topic })
	@ApiResponse({ status: 404, description: 'Topic not found' })
	async update(@Param('id') id: string, @Body() updateTopicDto: UpdateTopicDto): Promise<Topic> {
		return this.topicsService.update(id, updateTopicDto);
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard)
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Delete a topic by ID' })
	@ApiResponse({ status: 204, description: 'Topic deleted successfully' })
	@ApiResponse({ status: 404, description: 'Topic not found' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id') id: string): Promise<void> {
		return this.topicsService.remove(id);
	}
}