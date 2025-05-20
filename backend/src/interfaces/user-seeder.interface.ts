import { Gender, UserStatus } from '@common/constants/user'; // Adjust path as needed

export interface CustomUserInput {
	name?: string;          // Optional: Full name, can be derived if firstName and lastName are provided
	firstName?: string;
	lastName?: string;
	email?: string;
	password?: string;
	mobilePhone?: string;
	birthYear?: string;     // Stored as string, consistent with previous seeder logic
	gender?: Gender;        // Uses the Gender enum/type
	status?: UserStatus;    // Uses the UserStatus enum/type
	role?: string;          // Role as a string (e.g., 'admin', 'customer'). Matches UserRole values.
	roles?: string[];
	jobTitle?: string;
	telephone?: string;     // Optional secondary phone
	licenseNumber?: string;
	licenseState?: string;
	zocCode?: string;
	stripeCustomerId?: string;
	avatar?: string;        // URL to an avatar image
	verified?: boolean;     // Email or account verification status
}