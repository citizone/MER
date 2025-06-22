import { ConflictException, HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreatePermissionDto } from '@users-mer/permission/dto/create-permission.dto';
import { UpdatePermissionDto } from '@users-mer/permission/dto/update-permission.dto';
import { PermissionDto } from '@users-mer/permission/dto/permission.dto';
import { v4 as uuidv4 } from 'uuid';
import { FindAllPermissionsDto } from '@src/user/permission/dto/find-all-permissions.dto';

interface Permission {
	id: string;
	name: string;
	key: string; // Unique programmatic key
	description?: string;
	group?: string;
	createdAt: Date;
	updatedAt: Date;
}

// Defines sortable fields
type SortablePermissionKeys = 'name' | 'key' | 'description' | 'group' | 'createdAt' | 'updatedAt';

@Injectable()
export class PermissionsService {
	private readonly logger = new Logger(PermissionsService.name);
	private permissions: Permission[] = [];

	async create(createDto: CreatePermissionDto): Promise<PermissionDto> {
		const { name, key } = createDto;
		const lowerKey = key.toLowerCase();

		if (this.permissions.find(p => p.key === lowerKey)) {
			throw new ConflictException(`Permission with key "${lowerKey}" already exists.`);
		}
		// Tùy chọn: Kiểm tra trùng tên nếu cần
		// if (this.permissions.find(p => p.name.toLowerCase() === name.toLowerCase())) {
		//     throw new ConflictException(`Quyền với tên "${name}" đã tồn tại.`);
		// }

		const newPermission: Permission = {
			id: uuidv4(),
			name,
			key: lowerKey,
			description: createDto.description,
			group: createDto.group,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.permissions.push(newPermission);
		this.logger.log(`Created permission: ${newPermission.name} (Key: ${newPermission.key})`);
		return new PermissionDto(newPermission);
	}

	findAll = async (
		page?: FindAllPermissionsDto,
		limit: number = 10,
		search?: string | undefined,
		group?: string | undefined,
		sortBy?: string | undefined, // Add sortBy parameter
		sortOrder?: undefined, // Add sortOrder parameter, default is 'asc'
	): Promise<{
		data: PermissionDto[];
		meta: { totalItems: number; page: number; limit: number; totalPages: number; status: string | number }
	}> => {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10)); // Max limit 100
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

		// Dynamic sorting
		if (sortBy) {
			filtered.sort((a, b) => {
				const getField = (p: Permission, field: string) => {
					const value = p[field as keyof Permission]; // Type assertion for safety
					// For fields that can be string or undefined/null, normalize to an empty string for comparison
					if (field === 'description' || field === 'group') {
						return value || '';
					}
					return value;
				};

				const valA = getField(a, sortBy);
				const valB = getField(b, sortBy);

				let comparison = 0;
				if (valA instanceof Date && valB instanceof Date) {
					comparison = valA.getTime() - valB.getTime();
				} else {
					// Default to string comparison, works well for name, key, description, group
					comparison = String(valA).localeCompare(String(valB));
				}
				return sortOrder === 'desc' ? comparison * -1 : comparison;
			});
		} else {
			// Default sort: by group first, then by name (as per old logic)
			filtered.sort((a, b) => {
				const groupCompare = (a.group || '').localeCompare(b.group || '');
				if (groupCompare !== 0) {
					return groupCompare;
				}
				return a.name.localeCompare(b.name);
			});
		}

		const totalItems = filtered.length;
		const totalPages = Math.ceil(totalItems / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const data = filtered.slice(skip, skip + sanitizedLimit);

		return {
			data: data.map(p => new PermissionDto(p)),
			meta: {
				page: sanitizedPage,
				limit: sanitizedLimit,
				totalPages,
				totalItems: totalItems,
				status: HttpStatus.OK,
			},
		};
	};

	async getAll(): Promise<PermissionDto[]> {
		this.logger.log(`Đang lấy tất cả ${this.permissions.length} quyền mà không phân trang.`);
		return this.permissions.map(p => new PermissionDto(p));
	}

	async findOne(idOrKey: string): Promise<PermissionDto> {
		const lowerIdOrKey = idOrKey.toLowerCase();
		const permission = this.permissions.find(p => p.id === idOrKey || p.key === lowerIdOrKey);
		if (!permission) {
			throw new NotFoundException(`Permission with ID or Key "${idOrKey}" not found.`);
		}
		return new PermissionDto(permission);
	}

	async findManyByKeys(keys: string[]): Promise<PermissionDto[]> {
		if (!keys || keys.length === 0) return [];
		const lowerCaseKeySet = new Set(keys.map(k => k.toLowerCase()));
		return this.permissions
			.filter(p => lowerCaseKeySet.has(p.key))
			.map(p => new PermissionDto(p));
	}

	async checkPermissionKeysExist(keys: string[]): Promise<{ allExist: boolean; missingKeys: string[] }> {
		if (!keys || keys.length === 0) return { allExist: true, missingKeys: [] };
		const lowerCaseKeysSet = new Set(keys.map(k => k.toLowerCase()));
		const foundKeys = new Set<string>();

		this.permissions.forEach(p => {
			if (lowerCaseKeysSet.has(p.key)) {
				foundKeys.add(p.key);
			}
		});

		if (foundKeys.size === lowerCaseKeysSet.size) {
			return { allExist: true, missingKeys: [] };
		} else {
			const missing = Array.from(lowerCaseKeysSet).filter(k => !foundKeys.has(k));
			return { allExist: false, missingKeys: missing };
		}
	}

	async update(id: string, updateDto: UpdatePermissionDto): Promise<PermissionDto> {
		const index = this.permissions.findIndex(p => p.id === id);
		if (index === -1) {
			throw new NotFoundException(`Permission with ID "${id}" not found.`);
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

		if (updateDto.hasOwnProperty('description')) {
			permissionToUpdate.description = updateDto.description;
		}
		if (updateDto.hasOwnProperty('group')) {
			permissionToUpdate.group = updateDto.group;
		}

		permissionToUpdate.updatedAt = new Date();
		this.permissions[index] = permissionToUpdate;
		this.logger.log(`Updated permission: ${permissionToUpdate.name} (ID: ${id})`);
		return new PermissionDto(permissionToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.permissions.findIndex(p => p.id === id);
		if (index === -1) {
			throw new NotFoundException(`Permission with ID "${id}" not found.`);
		}
		this.logger.log(`Removed permission: ${this.permissions[index].name} (ID: ${id})`);
		this.permissions.splice(index, 1);
	}
}
