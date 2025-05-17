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
export declare const UserSchema: import("mongoose").Schema<User, import("mongoose").Model<User, any, any, any, Document<unknown, any, User, any> & User & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, User, Document<unknown, {}, import("mongoose").FlatRecord<User>, {}> & import("mongoose").FlatRecord<User> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
