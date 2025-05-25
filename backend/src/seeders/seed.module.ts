import { Module } from '@nestjs/common';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { UserSchema } from '@users-mer/users/schemas/user.schema';
import { UserSeeder } from '@seeders/user.seeder';
import { Connection } from 'mongoose';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'User', schema: UserSchema }]),
	],
	providers: [
		UserSeeder,
		{
			provide: 'NativeConnection',
			useFactory: (connection: Connection) => connection,
			inject: [getConnectionToken()],
		},
	],
	exports: [
		UserSeeder,
	],
})
export class SeedModule {
}