"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SeedCommand = void 0;
const nestjs_command_1 = require("nestjs-command");
const common_1 = require("@nestjs/common");
const user_seeder_1 = require("./user.seeder");
const seeder_constants_1 = require("../common/constants/seeder.constants");
let SeedCommand = class SeedCommand {
    userSeeder;
    constructor(userSeeder) {
        this.userSeeder = userSeeder;
    }
    async seed() {
        await this.userSeeder.seed();
        console.log(seeder_constants_1.SEEDER.USER.SEED.SUCCESS);
    }
    async clear() {
        await this.userSeeder.clear();
        console.log(seeder_constants_1.SEEDER.USER.CLEAR.SUCCESS);
    }
};
exports.SeedCommand = SeedCommand;
__decorate([
    (0, nestjs_command_1.Command)({
        command: seeder_constants_1.SEEDER.COMMANDS.USER.SEED.COMMAND,
        describe: seeder_constants_1.SEEDER.COMMANDS.USER.SEED.DESCRIPTION,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SeedCommand.prototype, "seed", null);
__decorate([
    (0, nestjs_command_1.Command)({
        command: seeder_constants_1.SEEDER.COMMANDS.USER.CLEAR.COMMAND,
        describe: seeder_constants_1.SEEDER.COMMANDS.USER.CLEAR.DESCRIPTION,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SeedCommand.prototype, "clear", null);
exports.SeedCommand = SeedCommand = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [user_seeder_1.UserSeeder])
], SeedCommand);
//# sourceMappingURL=seed.command.js.map