import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectModel, InjectConnection } from '@nestjs/mongoose';
import { Model, Connection } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { faker } from '@faker-js/faker';
import { Topic, TopicDocument } from '@topics-topic/schemas/topics.schema';
import { SEEDER } from '@common/constants/seeder.constants';

interface CustomTopicInput {
	title?: string;
	description?: string;
	category?: string;
	status?: string;
}

interface SeederConfig {
	batchSize: number;
	defaultCount: number;
}

@Injectable()
export class TopicSeeder {
	private readonly logger = new Logger(TopicSeeder.name);
	private readonly config: SeederConfig = {
		batchSize: 100,
		defaultCount: SEEDER.TOPIC?.DEFAULT_COUNT || 10,
	};

	constructor(
		@InjectModel(Topic.name) private readonly topicModel: Model<TopicDocument>,
		@InjectConnection() private readonly connection: Connection,
	) {
		console.log('TopicSeeder initialized with model:', topicModel);
		console.log('Connection readyState:', connection.readyState);
	}

	private ensureDatabaseConnection(): void {
		if (!this.connection.readyState) {
			this.logger.error(SEEDER.TOPIC?.MESSAGES?.DATABASE_NOT_CONNECTED || 'Database connection failed');
			throw new Error('Database connection failed');
		}
	}

	async clear(): Promise<void> {
		this.logger.log(SEEDER.TOPIC?.MESSAGES?.CLEAR_START || 'Clearing topics collection');
		this.ensureDatabaseConnection();

		try {
			await this.topicModel.deleteMany({});
			this.logger.log(SEEDER.TOPIC?.MESSAGES?.CLEAR_SUCCESS || 'Topics collection cleared successfully');
		} catch (error) {
			this.logger.error(
				`${SEEDER.TOPIC?.MESSAGES?.CLEAR_ERROR || 'Error clearing topics collection'}: ${error.message}`,
				error.stack,
			);
			throw error;
		}
	}

	private generateRandomTopic(existingTitles: Set<string>): Partial<Topic> {
		let title: string;

		do {
			title = faker.lorem.words({ min: 3, max: 5 });
		} while (existingTitles.has(title));

		existingTitles.add(title);

		return {
			id: uuidv4(),
			title,
			description: faker.lorem.paragraph(),
			category: faker.helpers.arrayElement(['Technology', 'Education', 'Health', 'Finance', 'Lifestyle']),
			status: faker.helpers.arrayElement(['active', 'inactive', 'draft']),
		};
	}

	private generateCustomTopic(topic: CustomTopicInput): Partial<Topic> {
		const title = topic.title || faker.lorem.words({ min: 3, max: 5 });

		return {
			id: uuidv4(),
			title,
			description: topic.description || faker.lorem.paragraph(),
			category: topic.category || faker.helpers.arrayElement(['Technology', 'Education', 'Health', 'Finance', 'Lifestyle']),
			status: topic.status || faker.helpers.arrayElement(['active', 'inactive', 'draft']),
		};
	}

	async seed(count: number = this.config.defaultCount, customTopics: CustomTopicInput[] = []): Promise<void> {
		this.logger.log(SEEDER.TOPIC?.MESSAGES?.SEED_START || 'Seeding topics collection');
		this.ensureDatabaseConnection();

		if (count < 0) {
			throw new Error('Count must be non-negative');
		}

		const existingTitles = new Set<string>(
			customTopics
				.map(t => t.title as string | undefined)
				.filter((title): title is string => Boolean(title)),
		);

		const topics: Partial<Topic>[] = [];
		const defaultCustomTopics: CustomTopicInput[] = [
			{
				title: 'Introduction to AI',
				description: 'A beginner guide to artificial intelligence concepts.',
				category: 'Technology',
				status: 'active',
			},
			{
				title: 'Financial Planning 101',
				description: 'Learn the basics of personal finance and budgeting.',
				category: 'Finance',
				status: 'active',
			},
		];

		// Generate custom topics
		for (const topic of [...defaultCustomTopics, ...customTopics]) {
			topics.push(this.generateCustomTopic(topic));
		}

		// Generate random topics
		for (let i = 0; i < count; i++) {
			topics.push(this.generateRandomTopic(existingTitles));
		}

		try {
			// Batch insert topics
			for (let i = 0; i < topics.length; i += this.config.batchSize) {
				const batch = topics.slice(i, i + this.config.batchSize);
				// Check for existing titles to avoid unique constraint errors
				const existing = await this.topicModel.find({ title: { $in: batch.map(t => t.title) } });
				const existingTitlesInDb = new Set(existing.map(t => t.title));
				const uniqueBatch = batch.filter(t => t.title && !existingTitlesInDb.has(t.title));
				if (uniqueBatch.length > 0) {
					await this.topicModel.insertMany(uniqueBatch);
				}
			}

			this.logger.log(SEEDER.TOPIC?.MESSAGES?.SEED_SUCCESS || 'Topics seeded successfully');
			topics.forEach(topic => {
				this.logger.log(
					SEEDER.TOPIC?.MESSAGES?.SEED_TOPIC_CREATED?.replace('{{title}}', topic.title || 'unknown title') ||
					`Created topic: ${topic.title}`,
				);
			});
		} catch (error) {
			this.logger.error(
				`${SEEDER.TOPIC?.MESSAGES?.SEED_ERROR || 'Error seeding topics'}: ${error.message}`,
				error.stack,
			);
			throw error;
		}
	}
}