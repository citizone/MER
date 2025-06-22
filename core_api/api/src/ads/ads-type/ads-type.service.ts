// src/ads/ads-type/ads-type.service.ts
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, FilterQuery, Types } from 'mongoose'; // Import Types for ObjectId if needed later
import { AdsType, AdsTypeDocument } from './schemas/ads-type.schema'; // Correct import here
import { CreateAdsTypeDto } from './dto/create-ads-type.dto';
import { UpdateAdsTypeDto } from './dto/update-ads-type.dto';
import { AdsTypeQueryDto } from './dto/ads-type-query.dto';

@Injectable()
export class AdsTypeService {
  constructor(
      @InjectModel(AdsType.name)
      private adsTypeModel: Model<AdsTypeDocument>,
  ) {}

  async create(createAdsTypeDto: CreateAdsTypeDto): Promise<AdsTypeDocument> {
    const existingAdsType = await this.adsTypeModel.findOne({
      $or: [{ name: createAdsTypeDto.name }, { key: createAdsTypeDto.key }],
    }).exec();
    if (existingAdsType) {
      throw new ConflictException('Ads type with this name or key already exists.');
    }
    const newAdsType = new this.adsTypeModel(createAdsTypeDto);
    return newAdsType.save();
  }

  async findAll(query: AdsTypeQueryDto): Promise<{ data: AdsTypeDocument[]; total: number; page: number; limit: number }> {
    const { name, key, status, page = '1', limit = '10' } = query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const filter: FilterQuery<AdsTypeDocument> = {};
    if (name) filter.name = { $regex: name, $options: 'i' };
    if (key) filter.key = { $regex: key, $options: 'i' };
    if (status !== undefined) filter.status = status === 'true';

    const [data, total] = await Promise.all([
      this.adsTypeModel.find(filter).skip(skip).limit(limitNum).sort({ name: 1 }).exec(),
      this.adsTypeModel.countDocuments(filter).exec(),
    ]);

    return { data, total, page: pageNum, limit: limitNum };
  }

  async findOne(id: string): Promise<AdsTypeDocument> {
    // Mongoose uses _id, not id
    const adsType = await this.adsTypeModel.findById(id).exec();
    if (!adsType) {
      throw new NotFoundException(`Ads type with ID "${id}" not found.`);
    }
    return adsType;
  }

  async findOneByNameOrKey(identifier: string): Promise<AdsTypeDocument> {
    const adsType = await this.adsTypeModel.findOne({
      $or: [{ name: identifier }, { key: identifier }],
    }).exec();
    if (!adsType) {
      throw new NotFoundException(`Ads type with name or key "${identifier}" not found.`);
    }
    return adsType;
  }

  async update(id: string, updateAdsTypeDto: UpdateAdsTypeDto): Promise<AdsTypeDocument> {
    const adsType = await this.findOne(id);

    if (updateAdsTypeDto.name && updateAdsTypeDto.name !== adsType.name) {
      const existingName = await this.adsTypeModel.findOne({ name: updateAdsTypeDto.name, _id: { $ne: id } }).exec();
      if (existingName) {
        throw new ConflictException('Ads type with this name already exists.');
      }
    }
    if (updateAdsTypeDto.key && updateAdsTypeDto.key !== adsType.key) {
      const existingKey = await this.adsTypeModel.findOne({ key: updateAdsTypeDto.key, _id: { $ne: id } }).exec();
      if (existingKey) {
        throw new ConflictException('Ads type with this key already exists.');
      }
    }

    // Use findByIdAndUpdate for simplicity or assign and save if you have middleware
    const updatedAdsType = await this.adsTypeModel.findByIdAndUpdate(id, updateAdsTypeDto, { new: true }).exec();
    if (!updatedAdsType) {
      throw new NotFoundException(`Ads type with ID "${id}" not found.`);
    }
    return updatedAdsType;
  }

  async remove(id: string): Promise<void> {
    const result = await this.adsTypeModel.deleteOne({ _id: id }).exec();
    if (result.deletedCount === 0) {
      throw new NotFoundException(`Ads type with ID "${id}" not found.`);
    }
  }
}