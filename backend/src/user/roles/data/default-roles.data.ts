import { CreateRoleDto } from '@users-mer/roles/dto/create-role.dto';

export const defaultRolesData: CreateRoleDto[] = [
	{
		key: 'admin',
		displayName: 'Administrator',
		description: 'Has full system access.',
	},
	{
		key: 'editor',
		displayName: 'Editor',
		description: 'Can create and manage content.',
	},
	{
		key: 'users',
		displayName: 'Users',
		description: 'Can only view content.',
	},
	{
		key: 'viewer',
		displayName: 'Viewer',
		description: 'Can only view content.',
	},
	{
		key: 'guest',
		displayName: 'Guest',
		description: 'Limited access for unauthenticated users or new users.',
	},
	{
		key: 'super_admin', // Role cho admin user trong UserSeeder
		displayName: 'Super Administrator',
		description: 'Manages administrators and core system settings.',
	},
];