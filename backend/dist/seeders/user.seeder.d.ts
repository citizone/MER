import { Model, Connection } from 'mongoose';
import { Gender, UserStatus } from '@common/constants/user';
import { UserDocument } from '@users/schemas/user.schema';
interface CustomUserInput {
    name?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    password?: string;
    mobilePhone?: string;
    birthYear?: string;
    gender?: Gender;
    status?: UserStatus;
    role?: string;
    jobTitle?: string;
    telephone?: string;
    licenseNumber?: string;
    licenseState?: string;
    zocCode?: string;
    stripeCustomerId?: string;
    avatar?: string;
    verified?: boolean;
}
export declare class UserSeeder {
    private readonly userModel;
    private readonly connection;
    private readonly logger;
    private readonly config;
    constructor(userModel: Model<UserDocument>, connection: Connection);
    private ensureDatabaseConnection;
    clear(): Promise<void>;
    private generateRandomPhoneNumber;
    private generateUser;
    private generateCustomUser;
    seed(count?: number, customUsers?: CustomUserInput[]): Promise<void>;
}
export {};
