// src/seeders/seed.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { User, UserSchema } from '@users/schemas/user.schema';
import { UserSeeder } from './user.seeder';
import { Connection } from 'mongoose';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
	],
	providers: [
		UserSeeder,
		{
			provide: 'NativeConnection', // Provide the Connection token
			useFactory: (connection: Connection) => connection,
			inject: [getConnectionToken()], // Inject the default Mongoose connection
		},
	],
	exports: [UserSeeder],
})
export class SeedModule {
}