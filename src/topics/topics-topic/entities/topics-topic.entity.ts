import { Entity, ObjectIdColumn, Column } from 'typeorm';
import { ObjectId } from 'mongodb';

@Entity()
export class Topic {
	@ObjectIdColumn()
	id: ObjectId;

	@Column()
	title: string;

	@Column()
	description: string;

	@Column({ default: () => 'new Date()' })
	createdAt: Date;

	@Column({ default: () => 'new Date()' })
	updatedAt: Date;
}