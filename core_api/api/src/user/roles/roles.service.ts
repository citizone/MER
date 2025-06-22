import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateRoleDto } from '@users-mer/roles/dto/create-role.dto';
import { UpdateRoleDto } from '@users-mer/roles/dto/update-role.dto';
import { RoleDto } from '@users-mer/roles/dto/role.dto';

interface Role {
	key: string;
	displayName: string;
	description?: string;
	createdAt: Date;
	updatedAt: Date;
}

// Định nghĩa kiểu cho tham số phân trang (có thể đặt trong file chung)
export interface PaginationParams {
	page: number;
	limit: number;
}

// Định nghĩa kiểu cho kết quả trả về có phân trang (có thể đặt trong file chung)
export interface PaginatedResult<T> {
	data: T[];
	meta: {
		totalItems: number;
		itemCount: number; // Số lượng mục trên trang hiện tại
		itemsPerPage: number;
		totalPages: number;
		currentPage: number;
	};
}

@Injectable()
export class RolesService {
	private roles: Role[] = []; // Store roles trong bộ nhớ

	constructor() {
		// Khởi tạo một vài role mẫu nếu cần
		// Ví dụ:
		// this.roles.push({ key: 'admin', displayName: 'Administrator', createdAt: new Date(), updatedAt: new Date() });
		// this.roles.push({ key: 'editor', displayName: 'Editor', createdAt: new Date(), updatedAt: new Date() });
		// for (let i = 1; i <= 25; i++) {
		//   this.roles.push({ key: `role${i}`, displayName: `Sample Role ${i}`, createdAt: new Date(), updatedAt: new Date() });
		// }
	}

	async create(createRoleDto: CreateRoleDto): Promise<RoleDto> {
		const { key, displayName, description } = createRoleDto;
		const existingRole = this.roles.find(r => r.key === key);
		if (existingRole) {
			throw new ConflictException(`Role with key "${key}" already exists.`);
		}
		const newRole: Role = {
			key,
			displayName,
			description,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.roles.push(newRole);
		return new RoleDto(newRole);
	}

    async findAll(paginationParams: PaginationParams): Promise<PaginatedResult<RoleDto>> {
        const { page, limit } = paginationParams;
        const totalItems = this.roles.length;
        const totalPages = Math.ceil(totalItems / limit);

        // Tối ưu: Đảm bảo page hợp lệ, giới hạn trong khoảng [1, totalPages > 0 ? totalPages : 1]
        const currentPage = Math.max(1, Math.min(page, totalPages > 0 ? totalPages : 1));

        const startIndex = (currentPage - 1) * limit;
        const endIndex = startIndex + limit;

        const paginatedRoles = this.roles.slice(startIndex, endIndex);
        const itemCount = paginatedRoles.length;

        return {
            data: paginatedRoles.map(r => new RoleDto(r)),
            meta: {
                totalItems,
                itemCount,
                itemsPerPage: limit,
                totalPages,
                currentPage,
            },
        };
    }


	async findItemAll(): Promise<RoleDto[]> {
		return this.roles.map(r => new RoleDto(r));
	}

	async findOne(key: string): Promise<RoleDto> {
		const role = this.roles.find(r => r.key === key);
		if (!role) {
			throw new NotFoundException(`Role with key "${key}" not found.`);
		}
		return new RoleDto(role);
	}

	async findManyByKeys(keys: string[]): Promise<RoleDto[]> {
		// Tối ưu: Sử dụng Set để tra cứu nhanh hơn
		const keySet = new Set(keys);
		return this.roles.filter(r => keySet.has(r.key)).map(r => new RoleDto(r));
	}

	async update(key: string, updateRoleDto: UpdateRoleDto): Promise<RoleDto> {
		const roleIndex = this.roles.findIndex(r => r.key === key);
		if (roleIndex === -1) {
			throw new NotFoundException(`Role with key "${key}" not found.`);
		}
		// Tạo một bản sao để cập nhật, tránh thay đổi trực tiếp object gốc trong mảng trước khi gán lại
		const updatedRoleData = { ...this.roles[roleIndex] };

		if (updateRoleDto.displayName !== undefined) {
			updatedRoleData.displayName = updateRoleDto.displayName;
		}
		if (updateRoleDto.description !== undefined) {
			updatedRoleData.description = updateRoleDto.description;
		}
		// Chỉ cập nhật nếu có thay đổi thực sự (ngoài updatedAt)
		if (updateRoleDto.displayName !== undefined || updateRoleDto.description !== undefined) {
			updatedRoleData.updatedAt = new Date();
		}


		this.roles[roleIndex] = updatedRoleData;
		return new RoleDto(updatedRoleData);
	}

	async remove(key: string): Promise<void> {
		const roleIndex = this.roles.findIndex(r => r.key === key);
		if (roleIndex === -1) {
			throw new NotFoundException(`Role with key "${key}" not found.`);
		}
		this.roles.splice(roleIndex, 1);
	}
}