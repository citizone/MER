import { CustomUserInput } from '@interfaces/user-seeder.interface'; // Adjust path as needed
import { Gender, UserRole, UserStatus } from '@common/constants/user'; // Adjust path as needed

export const defaultCustomUsersData: CustomUserInput[] = [
	{
		// name: 'admin', // Name is derived
		firstName: 'Admin',
		lastName: 'UserOne',
		email: 'admin@example.com', // Using example.com for safety
		password: 'password123',
		mobilePhone: '0987654321', // Unique phone
		birthYear: '1995',
		gender: Gender.male,
		status: UserStatus.ACTIVE,
		role: UserRole.admin, // Assuming UserRole is an enum like { admin: 'admin', customer: 'customer' }
		roles: ['admin', 'super_admin'], // <--- SỬ DỤNG MẢNG ROLES
		jobTitle: 'Software Developer',
		telephone: '0218368921',
		zocCode: 'EFX4O867',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/9.jpg',
		verified: true,
	},
	{
		firstName: 'Admin',
		lastName: 'UserTwo',
		email: 'admin2@example.com',
		password: 'password123',
		mobilePhone: '0987654322', // Unique phone
		birthYear: '1995',
		gender: Gender.female,
		status: UserStatus.ACTIVE,
		role: UserRole.admin,
		roles: ['admin', 'super_admin'],
		jobTitle: 'System Administrator',
		telephone: '0218368922',
		zocCode: 'EFX4O868',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/male/512/10.jpg',
		verified: true,
	},
	{
		firstName: 'Admin',
		lastName: 'UserThree',
		email: 'admin3@example.com',
		password: 'password123',
		mobilePhone: '0987654323', // Unique phone
		birthYear: '1990',
		// gender: Gender.male, // Gender có thể optional
		status: UserStatus.ACTIVE,
		role: UserRole.admin,
		roles: ['admin', 'super_admin'],
		jobTitle: 'Lead Developer',
		zocCode: 'EFX4O869',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/11.jpg',
		verified: true,
	},
	{
		firstName: 'Admin',
		lastName: 'UserFour',
		email: 'admin4@example.com',
		password: 'password123',
		mobilePhone: '0987654324', // Unique phone
		birthYear: '1988',
		gender: Gender.female,
		status: UserStatus.ACTIVE,
		role: UserRole.admin,
		roles: ['admin', 'super_admin'],
		jobTitle: 'DevOps Engineer',
		zocCode: 'EFX4O870',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/male/512/12.jpg',
		verified: true,
	},
	{
		firstName: 'Admin',
		lastName: 'UserFive',
		email: 'admin5@example.com',
		password: 'password123',
		mobilePhone: '0987654325', // Unique phone
		birthYear: '1992',
		gender: Gender.male,
		status: UserStatus.ACTIVE,
		role: UserRole.admin,
		roles: ['admin', 'super_admin'],
		jobTitle: 'Project Manager',
		zocCode: 'EFX4O871',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/13.jpg',
		verified: true,
	},
	// Bổ sung 5 users mới
	{
		firstName: 'Customer',
		lastName: 'One',
		email: 'customer1@example.com',
		password: 'password123',
		mobilePhone: '0987654326',
		birthYear: '1998',
		gender: Gender.female,
		status: UserStatus.ACTIVE,
		role: UserRole.customer, // Giả sử UserRole có giá trị 'customer'
		roles: ['customer'],
		jobTitle: undefined, // Khách hàng thường không có jobTitle trong context này
		telephone: '0283111222',
		zocCode: 'CUS1P001',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/male/512/14.jpg',
		verified: true,
	},
	{
		firstName: 'Editor',
		lastName: 'Primary',
		email: 'editor.primary@example.com',
		password: 'password123',
		mobilePhone: '0987654327',
		birthYear: '1991',
		gender: Gender.male,
		status: UserStatus.ACTIVE,
		role: UserRole.admin, // Giả sử editor là một loại admin
		roles: ['editor', 'content_manager'],
		jobTitle: 'Content Editor',
		telephone: '0243999888',
		zocCode: 'EDT1M002',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/15.jpg',
		verified: true,
	},
	{
		firstName: 'Support',
		lastName: 'LeadOne',
		email: 'support.lead@example.com',
		password: 'password123',
		mobilePhone: '0987654328',
		birthYear: '1985',
		gender: Gender.female,
		status: UserStatus.ACTIVE,
		role: UserRole.admin, // Giả sử support lead là một loại admin
		roles: ['support_lead', 'user_management'],
		jobTitle: 'Customer Support Lead',
		// telephone: không bắt buộc
		zocCode: 'SUP1L003',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/male/512/16.jpg',
		verified: false, // Ví dụ user chưa xác thực
	},
	{
		firstName: 'Sales',
		lastName: 'Executive',
		email: 'sales.exec@example.com',
		password: 'password123',
		mobilePhone: '0987654329',
		birthYear: '1993',
		gender: Gender.male,
		status: UserStatus.INACTIVE, // Ví dụ user không hoạt động
		role: UserRole.admin, // Giả sử sales là một loại admin
		roles: ['sales_executive', 'reporting_user'],
		jobTitle: 'Sales Executive',
		telephone: '0283777666',
		zocCode: 'SAL1X004',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/17.jpg',
		verified: true,
	},
	{
		firstName: 'Beta',
		lastName: 'TesterTwo',
		email: 'beta.tester2@example.com',
		password: 'password123',
		mobilePhone: '0987654330',
		birthYear: '2000',
		gender: Gender.male,
		status: UserStatus.ACTIVE,
		role: UserRole.customer, // Beta tester có thể là một loại customer
		roles: ['customer', 'beta_tester'],
		jobTitle: 'QA Tester', // Hoặc để undefined
		zocCode: 'BET1T005',
		avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/male/512/18.jpg',
		verified: false,
	},
];