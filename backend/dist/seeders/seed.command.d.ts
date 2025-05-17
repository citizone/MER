import { UserSeeder } from './user.seeder';
export declare class SeedCommand {
    private readonly userSeeder;
    constructor(userSeeder: UserSeeder);
    seed(): any;
    clear(): any;
}
