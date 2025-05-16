import { Inject, Injectable } from '@nestjs/common';
import { UserSeeder } from '@seeders/user.seeder';
import { Command, CommandRunner } from 'nest-commander';
import { TopicSeeder } from '@seeders/topics/topics.seeder';

@Command({ name: 'seed', description: 'Seed database with initial data' })
export class SeederCommand extends CommandRunner {
	constructor(
		@Inject(UserSeeder) private readonly userSeeder: UserSeeder,
		@Inject(TopicSeeder) private readonly topicSeeder: TopicSeeder,
	) {
		super();
		console.log('SeederCommand initialized with:', { userSeeder, topicSeeder });
	}

	async run(): Promise<void> {
		console.log('Starting database seeding...');

		// Clear existing data
		await this.userSeeder.clear();
		await this.topicSeeder.clear();

		// Seed users
		await this.userSeeder.seed(10, [
			{
				name: 'admin',
				firstName: 'admin',
				lastName: 'Phuc',
				email: 'admin@gmail.com',
				password: 'password123',
				mobilePhone: '0987654321',
				birthYear: '1995',
				gender: 'male',
				status: 'active',
				role: 'admin',
				jobTitle: 'Software Developer',
				telephone: '0218368921',
				zocCode: 'EFX4O867',
				avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/9.jpg',
				verified: true,
			},
		]);

		// Seed topics
		await this.topicSeeder.seed(10, [
			{
				title: 'Advanced Machine Learning',
				description: 'Deep dive into ML algorithms and applications.',
				category: 'Technology',
				status: 'active',
			},
		]);

		console.log('Database seeding completed.');
	}
}