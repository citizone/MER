import { UsersService } from '@users/users.service';
import { CreateUserDto } from '@users/dto/create-user.dto';
import { UpdateUserDto } from '@users/dto/update-user.dto';
import { GetUserPageLimitDto } from '@users/dto/get-user-page-limit.dto';
import { SearchUserDto } from '@users/dto/search-user.dto';
import { SuccessResponse } from '@common/interfaces/success-response.interface';
export declare const IS_PUBLIC_KEY = "isPublic";
export declare const Public: () => import("@nestjs/common").CustomDecorator<string>;
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    register(createUserDto: CreateUserDto): Promise<SuccessResponse>;
    findAll(): Promise<SuccessResponse>;
    getPageLimit(body: GetUserPageLimitDto): Promise<SuccessResponse>;
    findOne(id: string): Promise<SuccessResponse>;
    update(id: string, updateUserDto: UpdateUserDto): Promise<SuccessResponse>;
    searchUsers(searchQuery: SearchUserDto): Promise<SuccessResponse>;
    remove(id: string): Promise<SuccessResponse>;
}
