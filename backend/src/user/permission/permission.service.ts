import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreatePermissionDto } from '@users-mer/permission/dto/create-permission.dto';
import { UpdatePermissionDto } from '@users-mer/permission/dto/update-permission.dto';
import { PermissionDto } from '@users-mer/permission/dto/permission.dto';
import { PaginatedPermissionResponseDto } from '@users-mer/permission/dto/paginated-permission-response.dto';
import { v4 as uuidv4 } from 'uuid';

interface Permission {
	id: string;
	name: string;
	key: string; // Unique programmatic key
	description?: string;
	group?: string;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class PermissionsService {
	private readonly logger = new Logger(PermissionsService.name);
	private permissions: Permission[] = [];

	async create(createDto: CreatePermissionDto): Promise<PermissionDto> {
		const { name, key } = createDto;
		const lowerKey = key.toLowerCase();

		if (this.permissions.find(p => p.key === lowerKey)) {
			throw new ConflictException(`Quyền với khóa (key) "${lowerKey}" đã tồn tại.`);
		}
		// Tùy chọn: Kiểm tra trùng tên nếu cần
		// if (this.permissions.find(p => p.name.toLowerCase() === name.toLowerCase())) {
		//     throw new ConflictException(`Quyền với tên "${name}" đã tồn tại.`);
		// }

		const newPermission: Permission = {
			id: uuidv4(),
			name,
			key: lowerKey, // Lưu key dưới dạng chữ thường để đảm bảo tính duy nhất và dễ so sánh
			description: createDto.description,
			group: createDto.group,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.permissions.push(newPermission);
		this.logger.log(`Created permission: ${newPermission.name} (Key: ${newPermission.key})`);
		return new PermissionDto(newPermission);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		group?: string,
	): Promise<PaginatedPermissionResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.permissions];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(p =>
				p.name.toLowerCase().includes(searchTerm) ||
				p.key.toLowerCase().includes(searchTerm) ||
				(p.description && p.description.toLowerCase().includes(searchTerm)),
			);
		}
		if (group) {
			const groupTerm = group.toLowerCase();
			filtered = filtered.filter(p => p.group && p.group.toLowerCase() === groupTerm);
		}

		filtered.sort((a, b) => (a.group || '').localeCompare(b.group || '') || a.name.localeCompare(b.name));

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const data = filtered.slice(skip, skip + sanitizedLimit);

		return {
			data: data.map(p => new PermissionDto(p)),
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrKey: string): Promise<PermissionDto> {
		const lowerIdOrKey = idOrKey.toLowerCase();
		const permission = this.permissions.find(p => p.id === idOrKey || p.key === lowerIdOrKey);
		if (!permission) {
			throw new NotFoundException(`Quyền với ID hoặc Khóa (Key) "${idOrKey}" không tìm thấy.`);
		}
		return new PermissionDto(permission);
	}

	async findManyByKeys(keys: string[]): Promise<PermissionDto[]> {
		if (!keys || keys.length === 0) return [];
		const lowerCaseKeys = keys.map(k => k.toLowerCase());
		return this.permissions
			.filter(p => lowerCaseKeys.includes(p.key))
			.map(p => new PermissionDto(p));
	}

	async checkPermissionKeysExist(keys: string[]): Promise<{ allExist: boolean; missingKeys: string[] }> {
		if (!keys || keys.length === 0) return { allExist: true, missingKeys: [] };
		const lowerCaseKeys = new Set(keys.map(k => k.toLowerCase()));
		const foundKeys = new Set<string>();

		this.permissions.forEach(p => {
			if (lowerCaseKeys.has(p.key)) {
				foundKeys.add(p.key);
			}
		});

		if (foundKeys.size === lowerCaseKeys.size) {
			return { allExist: true, missingKeys: [] };
		} else {
			const missing = Array.from(lowerCaseKeys).filter(k => !foundKeys.has(k));
			return { allExist: false, missingKeys: missing };
		}
	}

	async update(id: string, updateDto: UpdatePermissionDto): Promise<PermissionDto> {
		const index = this.permissions.findIndex(p => p.id === id);
		if (index === -1) {
			throw new NotFoundException(`Quyền với ID "${id}" không tìm thấy.`);
		}

		const permissionToUpdate = { ...this.permissions[index] };

		// Key không được cập nhật
		// if (updateDto.key && updateDto.key.toLowerCase() !== permissionToUpdate.key) {
		//     const lowerNewKey = updateDto.key.toLowerCase();
		//     if (this.permissions.find(p => p.key === lowerNewKey && p.id !== id)) {
		//         throw new ConflictException(`Quyền với khóa (key) "${lowerNewKey}" đã tồn tại.`);
		//     }
		//     permissionToUpdate.key = lowerNewKey;
		// }

		if (updateDto.name && updateDto.name.toLowerCase() !== permissionToUpdate.name.toLowerCase()) {
			// Tùy chọn: Kiểm tra trùng tên nếu cần
			// if (this.permissions.find(p => p.name.toLowerCase() === updateDto.name!.toLowerCase() && p.id !== id)) {
			//     throw new ConflictException(`Quyền với tên "${updateDto.name}" đã tồn tại.`);
			// }
			permissionToUpdate.name = updateDto.name;
		}

		if (updateDto.description !== undefined) permissionToUpdate.description = updateDto.description;
		if (updateDto.group !== undefined) permissionToUpdate.group = updateDto.group;

		permissionToUpdate.updatedAt = new Date();
		this.permissions[index] = permissionToUpdate;
		this.logger.log(`Updated permission: ${permissionToUpdate.name} (ID: ${id})`);
		return new PermissionDto(permissionToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.permissions.findIndex(p => p.id === id);
		if (index === -1) {
			throw new NotFoundException(`Quyền với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Kiểm tra xem quyền này có đang được sử dụng bởi role nào không trước khi xóa.
		this.logger.log(`Removed permission: ${this.permissions[index].name} (ID: ${id})`);
		this.permissions.splice(index, 1);
	}
}
