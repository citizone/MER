// src/simple-sliders/simple-sliders.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, FilterQuery } from 'mongoose';
import { SimpleSlider } from './schemas/simple-slider.schema';
import { CreateSimpleSliderDto } from './dto/create-simple-slider.dto';
import { UpdateSimpleSliderDto } from './dto/update-simple-slider.dto';
import { FindAllSlidersDto } from './dto/find-all-sliders.dto';

@Injectable()
export class SimpleSlidersService {
	constructor(
		@InjectModel(SimpleSlider.name) private simpleSliderModel: Model<SimpleSlider>,
	) {
	}

	async create(createSimpleSliderDto: CreateSimpleSliderDto): Promise<SimpleSlider> {
		const createdSlider = new this.simpleSliderModel(createSimpleSliderDto);
		return createdSlider.save();
	}

	// --- Updated findAll method signature and return type ---
	async findAll(
		options: FindAllSlidersDto,
	): Promise<{
		data: SimpleSlider[];
		pagination: {
			totalItems: number;
			totalPages: number;
			currentPage: number;
			itemsPerPage: number;
			hasNextPage: boolean;
			hasPreviousPage: boolean;
		};
	}> {
		const page = parseInt(options.page || '1', 10);
		const limit = parseInt(options.limit || '10', 10);
		const search = options.search || '';
		const status = options.status !== undefined ? (options.status === 'true') : undefined;

		const query: FilterQuery<SimpleSlider> = {};

		if (search) {
			query.$or = [
				{ name: { $regex: search, $options: 'i' } },
				{ key: { $regex: search, $options: 'i' } },
				{ description: { $regex: search, $options: 'i' } },
				{ 'slideItems.title': { $regex: search, $options: 'i' } },
			];
		}

		if (status !== undefined) {
			query.status = status;
		}

		const [data, totalItems] = await Promise.all([
			this.simpleSliderModel
				.find(query)
				.skip((page - 1) * limit)
				.limit(limit)
				.exec(),
			this.simpleSliderModel.countDocuments(query).exec(), // Renamed to totalItems
		]);

		// Calculate pagination metadata
		const totalPages = Math.ceil(totalItems / limit);
		const hasNextPage = page < totalPages;
		const hasPreviousPage = page > 1;

		// Return data with enhanced pagination object
		return {
			data,
			pagination: {
				totalItems,
				totalPages,
				currentPage: page,
				itemsPerPage: limit,
				hasNextPage,
				hasPreviousPage,
			},
		};
	}

	async findOne(id: string): Promise<SimpleSlider> {
		const slider = await this.simpleSliderModel.findById(id).exec();
		if (!slider) {
			throw new NotFoundException(`SimpleSlider with ID "${id}" not found`);
		}
		return slider;
	}

	async findByKey(key: string): Promise<SimpleSlider> {
		const slider = await this.simpleSliderModel.findOne({ key }).exec();
		if (!slider) {
			throw new NotFoundException(`SimpleSlider with key "${key}" not found`);
		}
		return slider;
	}

	async findByName(name: string): Promise<SimpleSlider> {
		const slider = await this.simpleSliderModel.findOne({ name }).exec();
		if (!slider) {
			throw new NotFoundException(`SimpleSlider with name "${name}" not found`);
		}
		return slider;
	}

	async update(id: string, updateSimpleSliderDto: UpdateSimpleSliderDto): Promise<SimpleSlider> {
		const existingSlider = await this.simpleSliderModel
			.findByIdAndUpdate(id, updateSimpleSliderDto, { new: true })
			.exec();
		if (!existingSlider) {
			throw new NotFoundException(`SimpleSlider with ID "${id}" not found`);
		}
		return existingSlider;
	}

	async remove(id: string): Promise<SimpleSlider> {
		const deletedSlider = await this.simpleSliderModel.findByIdAndDelete(id).exec();
		if (!deletedSlider) {
			throw new NotFoundException(`SimpleSlider with ID "${id}" not found`);
		}
		return deletedSlider;
	}
}