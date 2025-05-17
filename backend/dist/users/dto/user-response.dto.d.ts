import { Gender, UserStatus, UserRole } from '@common/constants/user';
export declare class UserResponseDto {
    id: string;
    name: string;
    firstName: string;
    lastName: string;
    email: string;
    mobilePhone: string;
    birthYear?: number;
    gender: Gender;
    status: UserStatus;
    role: keyof typeof UserRole;
    jobTitle?: string;
    telephone?: string;
    licenseNumber?: string;
    licenseState?: string;
    zocCode?: string;
    stripeCustomerId?: string;
    avatar?: string;
    verified: boolean;
    createdAt: Date;
    updatedAt: Date;
}
