import { UserStatus } from '@common/constants/user';
export declare class CreateUserDto {
    name: string;
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    mobilePhone: string;
    birthYear?: number;
    gender: 'male' | 'female';
    status: UserStatus;
    role: string;
    jobTitle?: string;
    telephone?: string;
    licenseNumber?: string;
    licenseState?: string;
    zocCode?: string;
    stripeCustomerId?: string;
    avatar?: string;
    verified: boolean;
}
