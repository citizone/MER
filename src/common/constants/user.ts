export const UserRole = {
	professional_user: 'professional_user',
	distributor_user: 'distributor_user',
	sales_rep_user: 'sales_rep_user',
	group_user: 'group_user',
	super_admin: 'super_admin',
	admin: 'admin',
	customer: 'customer',
	manager: 'manager',
} as const;

export const Gender = {
	male: 'male',
	female: 'female',
	other: 'other',
} as const;

export type Gender = typeof Gender[keyof typeof Gender];


export const UserStatus = {
	active: 'active',
	ACTIVE: 'active',
	INACTIVE: 'inactive',
	inactive: 'inactive',
	suspended: 'suspended',
} as const;

export type UserRole = typeof UserRole[keyof typeof UserRole];


export type UserStatus = typeof UserStatus[keyof typeof UserStatus];


