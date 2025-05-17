import {
	ConflictException,
	Injectable,
	NotFoundException,
	BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, SortOrder } from 'mongoose';
import { validate as isValidUUID } from 'uuid';
import { v4 as uuidv4 } from 'uuid';
import { CreateTopicDto } from '@topics-topic/dto/create-topics-topic.dto';
import { UpdateTopicDto } from '@topics-topic/dto/update-topics-topic.dto';
import { SearchTopicDto } from '@topics-topic/dto/search-topic.dto';
import { Topic, TopicDocument } from '@topics-topic/schemas/topics.schema';
import { TOPIC_ERRORS } from '@common/errors/error.constants';

@Injectable()
export class TopicsTopicService {
	constructor(@InjectModel(Topic.name) private topicModel: Model<TopicDocument>) {
	}

	private async checkTopicExists(criteria: { title?: string; id?: string }): Promise<boolean> {
		if (!criteria.title && !criteria.id) return true;
		const query = { $or: [...(criteria.title ? [{ title: criteria.title }] : []), ...(criteria.id ? [{ id: criteria.id }] : [])] };
		const topic = await this.topicModel.findOne(query).lean();
		return !topic;
	}

	private async checkTitleAvailability(title: string, excludeId: string): Promise<void> {
		const topic = await this.topicModel.findOne({ title, id: { $ne: excludeId } }).lean();
		if (topic) throw new ConflictException(TOPIC_ERRORS.TITLE_EXISTS(title));
	}

	async create(createTopicDto: CreateTopicDto): Promise<Topic> {
		try {
			const isAvailable = await this.checkTopicExists({ title: createTopicDto.title });

			if (!isAvailable) throw new ConflictException(TOPIC_ERRORS.TITLE_EXISTS(createTopicDto.title));

			const newTopic = new this.topicModel({
				...createTopicDto,
				id: uuidv4(),
				createdAt: new Date(),
				updatedAt: new Date(),
			});

			return await newTopic.save();
		} catch (error) {
			if (error.name === 'ValidationError') {
				throw new BadRequestException({
					status: 'error',
					error: {
						code: 400,
						message: 'Validation failed',
						details: Object.values(error.errors).map((err: any) => ({
							property: err.path,
							message: err.message,
						})),
					},
				});
			}
			throw error;
		}
	}

	async getAll(): Promise<{ data: Topic[]; meta: { total: number } }> {
		const [topics, total] = await Promise.all([
			this.topicModel.find().lean().select('-__v'),
			this.topicModel.countDocuments(),
		]);
		return { data: topics, meta: { total } };
	}

	async getTopicPageLimit(page = 1, limit = 10, condition?: string): Promise<{
		data: Topic[];
		meta: { total: number; page: number; limit: number; totalPages: number }
	}> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		const filter = condition ? {
			$or: [{ title: { $regex: condition, $options: 'i' } }, {
				description: {
					$regex: condition,
					$options: 'i',
				},
			}],
		} : {};
		const skip = (sanitizedPage - 1) * sanitizedLimit;

		const [topics, total] = await Promise.all([
			this.topicModel.find(filter).skip(skip).limit(sanitizedLimit).lean().select('-__v'),
			this.topicModel.countDocuments(filter),
		]);

		return {
			data: topics,
			meta: {
				total,
				page: sanitizedPage,
				limit: sanitizedLimit,
				totalPages: Math.ceil(total / sanitizedLimit),
			},
		};
	}

	async searchTopics(query: SearchTopicDto): Promise<{
		data: Topic[];
		meta: { total: number; page: number; limit: number }
	}> {
		const { title, category, sortBy, sortOrder = 'asc', page = 1, limit = 10 } = query;
		const filter: any = {};
		if (title) filter.title = { $regex: title, $options: 'i' };
		if (category) filter.category = { $regex: category, $options: 'i' };

		const validSortFields = ['title', 'createdAt'];
		const sortField = validSortFields.includes(sortBy ?? '') ? sortBy! : 'title';
		const sortDirection: SortOrder = sortOrder === 'desc' ? 'desc' : 'asc';

		const [topics, total] = await Promise.all([
			this.topicModel
				.find(filter)
				.sort([[sortField, sortDirection]])
				.skip((page - 1) * limit)
				.limit(limit)
				.lean()
				.select('-__v'),
			this.topicModel.countDocuments(filter),
		]);

		return {
			data: topics,
			meta: { total, page, limit },
		};
	}

	async findOne(id: string): Promise<Topic> {
		if (!isValidUUID(id)) throw new NotFoundException(TOPIC_ERRORS.INVALID_ID);
		const topic = await this.topicModel.findOne({ id }).lean();
		if (!topic) throw new NotFoundException(TOPIC_ERRORS.NOT_FOUND(id));
		return topic;
	}

	async update(id: string, updateTopicDto: UpdateTopicDto): Promise<Topic> {
		if (!isValidUUID(id)) throw new NotFoundException(TOPIC_ERRORS.INVALID_ID);
		if (await this.checkTopicExists({ id })) throw new NotFoundException(TOPIC_ERRORS.NOT_FOUND(id));

		if (updateTopicDto.title) await this.checkTitleAvailability(updateTopicDto.title, id);

		const updatedTopic = await this.topicModel
			.findOneAndUpdate({ id }, updateTopicDto, { new: true })
			.select('-__v');

		if (!updatedTopic) throw new NotFoundException(TOPIC_ERRORS.NOT_FOUND(id));
		return updatedTopic;
	}

	async remove(id: string): Promise<Topic> {
		if (!isValidUUID(id)) throw new NotFoundException(TOPIC_ERRORS.INVALID_ID);
		const deletedTopic = await this.topicModel.findOneAndDelete({ id }).select('-__v');
		if (!deletedTopic) throw new NotFoundException(TOPIC_ERRORS.NOT_FOUND(id));
		return deletedTopic;
	}
}