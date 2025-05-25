import { Injectable, Logger } from '@nestjs/common';
import { PermissionsService } from '@users-mer/permission/permission.service';
import { defaultPermissionsData } from '@users-mer/permission/data/default-permissions.data';

@Injectable()
export class PermissionsSeederService {
	private readonly logger = new Logger(PermissionsSeederService.name);

	constructor(private readonly permissionsService: PermissionsService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding quyền hạn...');
		for (const permissionData of defaultPermissionsData) {
			try {
				// Kiểm tra quyền bằng key để tránh trùng lặp
				const existingPermission = await this.permissionsService.findOne(permissionData.key)
					.catch(() => null);
				if (existingPermission) {
					this.logger.log(`Quyền "${permissionData.name}" (Key: ${permissionData.key}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.permissionsService.create(permissionData);
					this.logger.log(`Đã seed thành công quyền: ${created.name} (Key: ${created.key})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding quyền "${permissionData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding quyền hạn đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả quyền hạn...');
		const result = await this.permissionsService.findAll(1, 1000); // Lấy nhiều để xóa hết
		for (const permission of result.data) {
			try {
				await this.permissionsService.remove(permission.id);
				this.logger.log(`Đã xóa quyền "${permission.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa quyền ID "${permission.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả quyền hạn.');
	}
}
