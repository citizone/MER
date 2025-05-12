import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, SchemaTypes } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

@Schema({ timestamps: true }) // Optional: Adds createdAt and updatedAt fields
export class User extends Document {
	@Prop({ required: true, unique: true, default: uuidv4 })
	declare id: string;

	@Prop({ type: String, required: true })
	name: string;

	@Prop({
		type: String,
		required: true,
		unique: true,
		match: [/^[^@]+@[^@]+\.[^@]+$/, 'Please enter a valid email address'],
	})
	email: string;

	@Prop({ type: String, required: true })
	password: string;
}

export const UserSchema = SchemaFactory.createForClass(User);