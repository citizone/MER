import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';
import { AttributeDto } from './dto/attribute.dto';
import { PaginatedAttributeResponseDto } from './dto/paginated-attribute-response.dto';
import { v4 as uuidv4 } from 'uuid';

interface AttributeDefinition {
	id: string;
	name: string;
	key: string; // Khóa này sẽ được dùng trong object attributes của Product
	description?: string;
	// valueType?: string;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class AttributesService {
	private attributes: AttributeDefinition[] = []; // Store attribute definitions trong bộ nhớ

	async create(createAttributeDto: CreateAttributeDto): Promise<AttributeDto> {
		const { name, key } = createAttributeDto;

		if (this.attributes.find(attr => attr.key.toLowerCase() === key.toLowerCase())) {
			throw new ConflictException(`Thuộc tính với khóa (key) "${key}" đã tồn tại.`);
		}
		if (this.attributes.find(attr => attr.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Thuộc tính với tên "${name}" đã tồn tại.`);
		}

		const newAttribute: AttributeDefinition = {
			id: uuidv4(),
			...createAttributeDto,
			key: key.toLowerCase(), // Đảm bảo key là chữ thường
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.attributes.push(newAttribute);
		return new AttributeDto(newAttribute);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
	): Promise<PaginatedAttributeResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));

		let filteredAttributes = [...this.attributes];

		if (search) {
			const searchTerm = search.toLowerCase();
			filteredAttributes = filteredAttributes.filter(attr =>
				attr.name.toLowerCase().includes(searchTerm) ||
				attr.key.toLowerCase().includes(searchTerm) ||
				(attr.description && attr.description.toLowerCase().includes(searchTerm)),
			);
		}

		filteredAttributes.sort((a, b) => a.name.localeCompare(b.name));

		const total = filteredAttributes.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const paginatedData = filteredAttributes.slice(skip, skip + sanitizedLimit);

		return {
			data: paginatedData.map(attr => new AttributeDto(attr)),
			meta: {
				total,
				page: sanitizedPage,
				limit: sanitizedLimit,
				totalPages,
			},
		};
	}

	async findOne(idOrKey: string): Promise<AttributeDto> {
		const attribute = this.attributes.find(attr => attr.id === idOrKey || attr.key.toLowerCase() === idOrKey.toLowerCase());
		if (!attribute) {
			throw new NotFoundException(`Thuộc tính với ID hoặc Khóa (Key) "${idOrKey}" không tìm thấy.`);
		}
		return new AttributeDto(attribute);
	}

	async findManyByKeys(keys: string[]): Promise<AttributeDto[]> {
		const lowerCaseKeys = keys.map(k => k.toLowerCase());
		return this.attributes
			.filter(attr => lowerCaseKeys.includes(attr.key.toLowerCase()))
			.map(attr => new AttributeDto(attr));
	}

	async checkAttributeKeysExist(keys: string[]): Promise<boolean> {
		if (!keys || keys.length === 0) return true; // Không có key nào để kiểm tra
		const lowerCaseKeys = keys.map(k => k.toLowerCase());
		const foundAttributes = await this.findManyByKeys(lowerCaseKeys);
		return foundAttributes.length === new Set(lowerCaseKeys).size; // Đảm bảo tất cả các key duy nhất đều được tìm thấy
	}


	async update(id: string, updateAttributeDto: UpdateAttributeDto): Promise<AttributeDto> {
		const attributeIndex = this.attributes.findIndex(attr => attr.id === id);
		if (attributeIndex === -1) {
			throw new NotFoundException(`Thuộc tính với ID "${id}" không tìm thấy.`);
		}

		const attributeToUpdate = { ...this.attributes[attributeIndex] };

		if (updateAttributeDto.name && updateAttributeDto.name.toLowerCase() !== attributeToUpdate.name.toLowerCase()) {
			if (this.attributes.find(attr => attr.name.toLowerCase() === updateAttributeDto.name!.toLowerCase() && attr.id !== id)) {
				throw new ConflictException(`Thuộc tính với tên "${updateAttributeDto.name}" đã tồn tại.`);
			}
			attributeToUpdate.name = updateAttributeDto.name;
		}

		// Key không nên được cập nhật qua endpoint này để tránh phức tạp.
		// Nếu cần thay đổi key, nên có một quy trình riêng.

		if (updateAttributeDto.description !== undefined) {
			attributeToUpdate.description = updateAttributeDto.description;
		}
		// if (updateAttributeDto.valueType !== undefined) {
		//     attributeToUpdate.valueType = updateAttributeDto.valueType;
		// }

		attributeToUpdate.updatedAt = new Date();
		this.attributes[attributeIndex] = attributeToUpdate;
		return new AttributeDto(attributeToUpdate);
	}

	async remove(id: string): Promise<void> {
		const attributeIndex = this.attributes.findIndex(attr => attr.id === id);
		if (attributeIndex === -1) {
			throw new NotFoundException(`Thuộc tính với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Kiểm tra xem thuộc tính này có đang được sử dụng bởi sản phẩm nào không trước khi xóa.
		// Điều này đòi hỏi ProductsService phải có phương thức để kiểm tra.
		// Ví dụ: const productsUsingAttribute = await this.productsService.countProductsUsingAttributeKey(this.attributes[attributeIndex].key);
		// if (productsUsingAttribute > 0) {
		// throw new BadRequestException(`Không thể xóa thuộc tính "${this.attributes[attributeIndex].name}" vì nó đang được sử dụng bởi các sản phẩm.`);
		// }
		this.attributes.splice(attributeIndex, 1);
	}
}
