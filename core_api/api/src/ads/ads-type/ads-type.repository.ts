import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { AdsType, AdsTypeDocument } from './schemas/ads-type.schema';

@Injectable() // This decorator is crucial
export class AdsTypeRepository extends Repository<AdsTypeDocument> {
	constructor(private dataSource: DataSource) {
		super(AdsType, dataSource.createEntityManager());
	}
}