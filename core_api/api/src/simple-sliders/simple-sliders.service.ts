import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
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

	// --- Updated findAll method to return "meta" object ---
	async findAll(
		options: FindAllSlidersDto,
	): Promise<{
		data: SimpleSlider[];
		meta: {
			total: number;
			page: number;
			limit: number;
			totalPages: number;
			// You can add hasNextPage, hasPreviousPage here if you still want them inside meta
			// hasNextPage: boolean;
			// hasPreviousPage: boolean;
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

		const [data, total] = await Promise.all([ // Renamed totalItems back to total for consistency
			this.simpleSliderModel
				.find(query)
				.skip((page - 1) * limit)
				.limit(limit)
				.exec(),
			this.simpleSliderModel.countDocuments(query).exec(),
		]);

		// Calculate totalPages
		const totalPages = Math.ceil(total / limit);

		// If you want hasNextPage/hasPreviousPage inside meta:
		// const hasNextPage = page < totalPages;
		// const hasPreviousPage = page > 1;

		// Return data with the new "meta" object
		return {
			data,
			meta: {
				total,
				page,
				limit,
				totalPages,
				// ... (add hasNextPage, hasPreviousPage here if desired)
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