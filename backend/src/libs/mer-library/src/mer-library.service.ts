import { Injectable } from '@nestjs/common';
import * as bcryptjs from 'bcryptjs';
import { isEmail } from 'class-validator'; // Sử dụng class-validator cho email validation

@Injectable()
export class MerUtilsService {
	/**
	 * Băm mật khẩu bằng bcryptjs.
	 * @param password - Mật khẩu gốc cần băm.
	 * @returns Promise chứa mật khẩu đã được băm.
	 */
	async hashPassword(password: string): Promise<string> {
		const saltRounds = 10; // Số vòng salt, có thể cấu hình từ bên ngoài nếu muốn
		return bcryptjs.hash(password, saltRounds);
	}

	/**
	 * So sánh mật khẩu gốc với một chuỗi băm.
	 * @param password - Mật khẩu gốc.
	 * @param hash - Chuỗi băm cần so sánh.
	 * @returns Promise<boolean> - true nếu khớp, false nếu không.
	 */
	async comparePassword(password: string, hash: string): Promise<boolean> {
		return bcryptjs.compare(password, hash);
	}

	/**
	 * Kiểm tra xem một chuỗi có phải là địa chỉ email hợp lệ không.
	 * Sử dụng isEmail từ class-validator.
	 * @param email - Chuỗi email cần kiểm tra.
	 * @returns boolean - true nếu là email hợp lệ, false nếu không.
	 */
	isValidEmail(email: string): boolean {
		if (!email || typeof email !== 'string') {
			return false;
		}
		return isEmail(email);
	}

	/**
	 * Tạo một slug từ chuỗi văn bản.
	 * Ví dụ: "Xin Chào Thế Giới" -> "xin-chao-the-gioi"
	 * @param text - Chuỗi cần tạo slug.
	 * @returns string - Slug đã được tạo.
	 */
	generateSlug(text: string): string {
		if (!text) return '';
		return text
			.toString()
			.normalize('NFKD') // Normalize Vietnamese characters
			.toLowerCase()
			.trim()
			.replace(/\s+/g, '-') // Replace spaces with -
			.replace(/[^\w-]+/g, '') // Remove all non-word chars
			.replace(/--+/g, '-'); // Replace multiple - with single -
	}

	// Thêm các hàm dùng chung khác ở đây...
	// Ví dụ: generateRandomString, formatDate, etc.
}
