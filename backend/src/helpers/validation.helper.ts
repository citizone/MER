// src/common/helpers/validation.helper.ts
import { isEmail as classValidatorIsEmail } from 'class-validator';

/**
 * Kiểm tra tính hợp lệ của địa chỉ email.
 * @param email Chuỗi email cần kiểm tra.
 * @returns boolean
 */
export function isValidEmail(email: string): boolean {
	if (!email || typeof email !== 'string') {
		return false;
	}
	return classValidatorIsEmail(email);
}

/**
 * Kiểm tra xem một chuỗi có phải là số điện thoại Việt Nam hợp lệ không (ví dụ đơn giản).
 * @param phoneNumber Số điện thoại cần kiểm tra.
 * @returns boolean
 */
export function isValidVietnamesePhoneNumber(phoneNumber: string): boolean {
	if (!phoneNumber || typeof phoneNumber !== 'string') return false;
	// Regex đơn giản cho SĐT Việt Nam (bắt đầu bằng 0, theo sau là 9 chữ số)
	// Bạn có thể cần regex phức tạp hơn để bao gồm các đầu số mới hoặc các trường hợp khác.
	const phoneRegex = /^(0[3|5|7|8|9])+([0-9]{8})\b$/;
	return phoneRegex.test(phoneNumber);
}

// Thêm các hàm validation tùy chỉnh khác