import { Model } from 'mongoose';
import { CreateUserDto } from '@users/dto/create-user.dto';
import { UpdateUserDto } from '@users/dto/update-user.dto';
import { SearchUserDto } from '@users/dto/search-user.dto';
import { User, UserDocument } from '@users/schemas/user.schema';
export declare class UsersService {
    private userModel;
    constructor(userModel: Model<UserDocument>);
    private checkUserExists;
    private checkEmailAvailability;
    create(createUserDto: CreateUserDto): Promise<User>;
    getAll(): Promise<{
        data: User[];
        meta: {
            total: number;
        };
    }>;
    getUserPageLimit(page?: number, limit?: number, condition?: string): Promise<{
        data: User[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    searchUsers(query: SearchUserDto): Promise<{
        data: User[];
        meta: {
            total: number;
            page: number;
            limit: number;
        };
    }>;
    findOne(id: string): Promise<User>;
    findByNameAndPassword(email: string, password: string): Promise<User>;
    update(id: string, updateUserDto: UpdateUserDto): Promise<User>;
    remove(id: string): Promise<User>;
}
