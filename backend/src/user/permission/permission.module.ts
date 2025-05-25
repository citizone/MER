import { Module } from '@nestjs/common';
import { PermissionsService } from '@users-mer/permission/permission.service';
import { PermissionsController } from '@users-mer/permission/permission.controller';
import { PermissionsSeederService } from '@users-mer/permission/seeders/permissions.seeder'; // Thêm import

@Module({
	controllers: [PermissionsController],
	providers: [
		PermissionsService,
		PermissionsSeederService, // Thêm SeederService vào providers
	],
	exports: [
		PermissionsService,       // Export service để các module khác (như RolesModule) có thể dùng
		PermissionsSeederService, // Export seeder service cho script seed chính
	],
})
export class PermissionsModule {
}
