import { Module } from '@nestjs/common';
import { RolesService } from '@roles/roles.service';
import { RolesController } from '@roles/roles.controller';
import { RolesSeederService } from '@roles/seeders/roles.seeder'; // Thêm import

@Module({
  controllers: [RolesController],
  providers: [
    RolesService,
    RolesSeederService // Thêm service seeder
  ],
  exports: [
    RolesService,
    RolesSeederService // Export để script seed.ts có thể sử dụng
  ],
})
export class RolesModule {}