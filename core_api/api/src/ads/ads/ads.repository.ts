// /var/www/html/mer/core_api/api/src/ads/ads/ads.repository.ts
import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Ads, AdsDocument } from './schemas/ads.schema';

@Injectable() // This decorator is crucial
export class AdsRepository extends Repository<AdsDocument> {
	constructor(private dataSource: DataSource) {
		super(Ads, dataSource.createEntityManager());
	}
}