// src/ads/ads/ads.service.ts
import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, FilterQuery, Types } from 'mongoose';
import { Ads, AdsDocument, AdsLocation } from './schemas/ads.schema'; // Correct import
import { CreateAdDto } from './dto/create-ad.dto';
import { UpdateAdDto } from './dto/update-ad.dto';
import { AdQueryDto } from './dto/ad-query.dto';
import { AdsTypeService } from '../ads-type/ads-type.service'; // This path is correct.

@Injectable()
export class AdsService {
	constructor(
		@InjectModel(Ads.name)
		private adsModel: Model<AdsDocument>,
		private readonly adsTypeService: AdsTypeService,
	) {}

	async create(createAdDto: CreateAdDto): Promise<AdsDocument> {
		const existingAd = await this.adsModel.findOne({
			$or: [{ name: createAdDto.name }, { key: createAdDto.key }],
		}).exec();
		if (existingAd) {
			throw new ConflictException('Ad with this name or key already exists.');
		}

		const adsTypeDoc = await this.adsTypeService.findOne(createAdDto.adsTypeId); // This will return AdsTypeDocument
		if (!adsTypeDoc) {
			throw new BadRequestException(`Ads Type with ID "${createAdDto.adsTypeId}" not found.`);
		}

		const newAd = new this.adsModel({
			...createAdDto,
			adsType: new Types.ObjectId(createAdDto.adsTypeId), // Convert string ID to ObjectId for Mongoose reference
		});
		return newAd.save();
	}

	async findAll(query: AdQueryDto): Promise<{ data: AdsDocument[]; total: number; page: number; limit: number; meta: any }> {
		const { name, key, adsTypeId, location, status, page = '1', limit = '10' } = query;
		const pageNum = parseInt(page);
		const limitNum = parseInt(limit);
		const skip = (pageNum - 1) * limitNum;

		const filter: FilterQuery<AdsDocument> = {};
		if (name) filter.name = { $regex: name, $options: 'i' };
		if (key) filter.key = { $regex: key, $options: 'i' };
		if (adsTypeId) filter.adsType = new Types.ObjectId(adsTypeId); // Filter by ObjectId
		if (location) filter.location = location;
		if (status !== undefined) filter.status = status === 'true';

		filter.$or = [
			{ expiredAt: { $gte: new Date() } },
			{ expiredAt: null }
		];

		const [data, total] = await Promise.all([
			this.adsModel.find(filter)
				.populate('adsType') // Populate the adsType field
				.skip(skip)
				.limit(limitNum)
				.sort({ sortOrder: 1, name: 1 })
				.exec(),
			this.adsModel.countDocuments(filter).exec(),
		]);

		const meta = {
			title: `Danh sách quảng cáo - Trang ${pageNum}`,
			description: `Tổng cộng ${total} quảng cáo trên trang ${pageNum}.`,
			keywords: `quảng cáo, ${name || ''}, ${key || ''}, ${adsTypeId || ''}, ${location || ''}`,
			robots: 'index, follow',
			canonical: `/api/ads?page=${pageNum}&limit=${limitNum}`,
			og: {
				title: `Danh sách quảng cáo - Trang ${pageNum}`,
				type: 'website',
				url: `/api/ads?page=${pageNum}&limit=${limitNum}`,
				description: `Tổng cộng ${total} quảng cáo trên trang ${pageNum}.`,
			},
		};

		return { data, total, page: pageNum, limit: limitNum, meta };
	}

	async findOne(id: string): Promise<AdsDocument> {
		const ad = await this.adsModel.findById(id).populate('adsType').exec();
		if (!ad) {
			throw new NotFoundException(`Ad with ID "${id}" not found.`);
		}
		return ad;
	}

	async findOneByNameOrKey(identifier: string): Promise<AdsDocument> {
		const ad = await this.adsModel.findOne({
			$or: [{ name: identifier }, { key: identifier }],
		}).populate('adsType').exec();
		if (!ad) {
			throw new NotFoundException(`Ad with name or key "${identifier}" not found.`);
		}
		return ad;
	}

	async update(id: string, updateAdDto: UpdateAdDto): Promise<AdsDocument> {
		const ad = await this.findOne(id);

		if (updateAdDto.name && updateAdDto.name !== ad.name) {
			const existingName = await this.adsModel.findOne({ name: updateAdDto.name, _id: { $ne: id } }).exec();
			if (existingName) {
				throw new ConflictException('Ad with this name already exists.');
			}
		}
		if (updateAdDto.key && updateAdDto.key !== ad.key) {
			const existingKey = await this.adsModel.findOne({ key: updateAdDto.key, _id: { $ne: id } }).exec();
			if (existingKey) {
				throw new ConflictException('Ad with this key already exists.');
			}
		}

		if (updateAdDto.adsTypeId && updateAdDto.adsTypeId !== ad.adsType.toString()) { // Compare string IDs
			const newAdsType = await this.adsTypeService.findOne(updateAdDto.adsTypeId);
			if (!newAdsType) {
				throw new BadRequestException(`New Ads Type with ID "${updateAdDto.adsTypeId}" not found.`);
			}
			ad.adsType = new Types.ObjectId(updateAdDto.adsTypeId); // Update ObjectId reference
		}

		// Mongoose update pattern: findByIdAndUpdate or assign and save
		const updatedAd = await this.adsModel.findByIdAndUpdate(id, updateAdDto, { new: true }).exec();
		if (!updatedAd) {
			throw new NotFoundException(`Ad with ID "${id}" not found.`);
		}
		return updatedAd;
	}

	async remove(id: string): Promise<void> {
		const result = await this.adsModel.deleteOne({ _id: id }).exec();
		if (result.deletedCount === 0) {
			throw new NotFoundException(`Ad with ID "${id}" not found.`);
		}
	}
}