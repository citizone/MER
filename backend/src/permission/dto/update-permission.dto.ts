import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreatePermissionDto } from './create-permission.dto';

// 'key' của permission là định danh chính và không nên thay đổi sau khi tạo.
// Nếu cần thay đổi key, nên coi đó là việc tạo permission mới và xóa permission cũ.
export class UpdatePermissionDto extends PartialType(
	OmitType(CreatePermissionDto, ['key'] as const),
) {}
