import { CustomUserInput } from '@interfaces/user-seeder.interface'; // Adjust path as needed
import { Gender, UserStatus, UserRole } from '@common/constants/user'; // Adjust path as needed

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
];

// Note: You might need to create/adjust the CustomUserInput interface path
// if you also move it or if it's defined elsewhere.
// For this example, I'm assuming CustomUserInput might be moved to an interface file
// or kept in the seeder. If it's defined in user.seeder.ts, you'd adjust the import.
// Example: import { CustomUserInput } from '../user.seeder'; (if in the same directory)