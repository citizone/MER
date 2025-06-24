import {
	PipeTransform,
	Injectable,
	ArgumentMetadata,
	BadRequestException,
} from '@nestjs/common';
import { Types } from 'mongoose'; // Import Types từ mongoose để kiểm tra ObjectId

@Injectable()
export class ParseMongoIdPipe implements PipeTransform<string, string> {
	// Option để pipe là tùy chọn (optional), ví dụ khi dùng @Query()
	constructor(private readonly options?: { optional?: boolean }) {}

	transform(value: string, metadata: ArgumentMetadata): string {
		// Nếu giá trị là null, undefined hoặc chuỗi rỗng và pipe là tùy chọn, trả về ngay
		if (this.options?.optional && (!value || value.trim() === '')) {
			return value;
		}

		// Kiểm tra xem giá trị có phải là MongoDB ObjectId hợp lệ không
		if (!Types.ObjectId.isValid(value)) {
			throw new BadRequestException(`Validation failed (Invalid MongoDB ObjectId). Given ID: ${value}`);
		}
		return value; // Trả về giá trị đã được xác thực
	}
}