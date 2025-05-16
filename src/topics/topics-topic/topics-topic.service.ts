import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateTopicDto } from '@topics-topic/dto/create-topics-topic.dto';
import { UpdateTopicDto } from '@topics-topic/dto/update-topics-topic.dto';
import { Topic, TopicDocument } from '@topics-topic/schemas/topics.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';


@Injectable()
export class TopicsService {
	constructor(
		@InjectModel(Topic.name) private topicModel: Model<TopicDocument>,
	) {
		console.log('TopicsService initialized with model:', topicModel);
	}

	async create(createTopicDto: CreateTopicDto): Promise<Topic> {
		const createdTopic = new this.topicModel(createTopicDto);
		return createdTopic.save();
	}

	async findAll(): Promise<Topic[]> {
		return this.topicModel.find().exec();
	}

	async findOne(id: string): Promise<Topic> {
		const topic = await this.topicModel.findOne({ id }).exec();
		if (!topic) {
			throw new NotFoundException(`Topic with ID ${id} not found`);
		}
		return topic;
	}

	async update(id: string, updateTopicDto: UpdateTopicDto): Promise<Topic> {
		const updatedTopic = await this.topicModel
			.findOneAndUpdate({ id }, { $set: updateTopicDto }, { new: true })
			.exec();
		if (!updatedTopic) {
			throw new NotFoundException(`Topic with ID ${id} not found`);
		}
		return updatedTopic;
	}

	async remove(id: string): Promise<void> {
		const result = await this.topicModel.deleteOne({ id }).exec();
		if (result.deletedCount === 0) {
			throw new NotFoundException(`Topic with ID ${id} not found`);
		}
	}
}