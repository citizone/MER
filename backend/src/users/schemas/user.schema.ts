import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { Gender, UserRole, UserStatus } from '@common/constants/user';

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
	@Prop({ required: true, unique: true })
	id: string;

	@Prop({ required: true })
	name: string;

	@Prop({ required: true })
	firstName: string;

	@Prop({ required: true })
	lastName: string;

	@Prop({ required: true, unique: true })
	email: string;

	@Prop({ required: true })
	password: string;

	@Prop({ required: true })
	mobilePhone: string;

	@Prop()
	birthYear?: number;

	@Prop({ type: String, enum: Object.values(Gender), required: true })
	gender: Gender;

	@Prop({ type: String, enum: Object.values(UserStatus), required: true })
	status: UserStatus;

	@Prop({ type: String, enum: Object.values(UserRole), required: true })
	role: string;

	@Prop()
	jobTitle?: string;

	@Prop()
	telephone?: string;

	@Prop()
	licenseNumber?: string;

	@Prop()
	licenseState?: string;

	@Prop()
	zocCode?: string;

	@Prop()
	stripeCustomerId?: string;

	@Prop()
	avatar?: string;

	@Prop()
	roles: string[];

	@Prop({ required: true })
	verified: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);