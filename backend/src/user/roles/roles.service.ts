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

@Injectable()
export class RolesService {
	private roles: Role[] = []; // Store roles trong bộ nhớ

	constructor() {
		// Khởi tạo một vài role mẫu nếu cần (hoặc để seeder làm)
		// Ví dụ:
		// this.roles.push({ key: 'guest', displayName: 'Guest User', createdAt: new Date(), updatedAt: new Date() });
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

	async findAll(): Promise<RoleDto[]> {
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
		return this.roles.filter(r => keys.includes(r.key)).map(r => new RoleDto(r));
	}

	async update(key: string, updateRoleDto: UpdateRoleDto): Promise<RoleDto> {
		const roleIndex = this.roles.findIndex(r => r.key === key);
		if (roleIndex === -1) {
			throw new NotFoundException(`Role with key "${key}" not found.`);
		}
		const updatedRole = { ...this.roles[roleIndex] };

		if (updateRoleDto.displayName !== undefined) {
			updatedRole.displayName = updateRoleDto.displayName;
		}
		if (updateRoleDto.description !== undefined) {
			updatedRole.description = updateRoleDto.description;
		}
		updatedRole.updatedAt = new Date();

		this.roles[roleIndex] = updatedRole;
		return new RoleDto(updatedRole);
	}

	async remove(key: string): Promise<void> {
		const roleIndex = this.roles.findIndex(r => r.key === key);
		if (roleIndex === -1) {
			throw new NotFoundException(`Role with key "${key}" not found.`);
		}
		this.roles.splice(roleIndex, 1);
	}
}