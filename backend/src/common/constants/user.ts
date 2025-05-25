export const DTO_API_PROPERTIES = {
	PERMISSION: {
		CREATE: {
			NAME_EXAMPLE: 'Tạo Sản Phẩm',
			NAME_DESC: 'Tên hiển thị của quyền, dễ hiểu cho người dùng/admin.',
			KEY_EXAMPLE: 'product:create',
			KEY_DESC: 'Khóa (key) duy nhất của quyền, dùng trong code để kiểm tra (ví dụ: resource:action). Chỉ chữ thường, số, dấu hai chấm, dấu gạch dưới.',
			DESCRIPTION_EXAMPLE: 'Cho phép người dùng tạo sản phẩm mới trong hệ thống ecommerce.',
			DESCRIPTION_DESC: 'Mô tả chi tiết về quyền này.',
			GROUP_EXAMPLE: 'Quản Lý Sản Phẩm',
			GROUP_DESC: 'Nhóm quyền để dễ quản lý và hiển thị trong UI (ví dụ: "Quản Lý Người Dùng", "Quản Lý Bài Viết").',
		},
	},
};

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


