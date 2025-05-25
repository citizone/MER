import { Module } from '@nestjs/common';
import { PermissionsService } from '@permission/permission.service';
import { PermissionsController } from '@permission/permission.controller';
import { PermissionsSeederService } from '@permission/seeders/permissions.seeder'; // Thêm import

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
