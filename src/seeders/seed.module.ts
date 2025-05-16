import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { User, UserSchema } from '@users/schemas/user.schema';
import { UserSeeder } from '@seeders/user.seeder';
import { Connection } from 'mongoose';
import { TopicSeeder } from '@seeders/topics/topics.seeder';
import { SeederCommand } from '@seeders/seed.command';
import { TopicsModule } from '@topics-topic/topics-topic.module';
import { UsersModule } from '@users/users.module';
import { CommandModule } from 'nestjs-command';
import { TopicSchema } from '@topics-topic/schemas/topics.schema';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'User', schema: UserSchema }]),
		MongooseModule.forFeature([{ name: 'Topic', schema: TopicSchema }]),
	],
	providers: [
		UserSeeder,
		TopicSeeder,
		SeederCommand,
		{
			provide: 'NativeConnection', // Provide the Connection token
			useFactory: (connection: Connection) => connection,
			inject: [getConnectionToken()], // Inject the default Mongoose connection
		},
	],
	exports: [
		UserSeeder,
		TopicSeeder,
		SeederCommand
	],
})
export class SeedModule {
}