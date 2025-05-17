import { Document } from 'mongoose';
import { Gender, UserStatus, UserRole } from '@common/constants/user';
export type UserDocument = User & Document;
export declare class User {
    id: string;
    name: string;
    firstName: string;
    lastName: string;
    email: string;
    password: string;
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
}
export declare const UserSchema: any;
