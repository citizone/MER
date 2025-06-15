// src/common/helpers/object.helper.ts

/**
 * Loại bỏ các thuộc tính có giá trị undefined hoặc null khỏi một object.
 * Không thay đổi object gốc, trả về một object mới.
 * @param obj Object đầu vào.
 * @returns Object mới đã loại bỏ các thuộc tính undefined/null.
 */
export function removeUndefinedOrNullProperties<T extends Record<string, any>>(obj: T): Partial<T> {
	const result: Partial<T> = {};
	for (const key in obj) {
		if (obj[key] !== undefined && obj[key] !== null) {
			result[key] = obj[key];
		}
	}
	return result;
}

/**
 * Kiểm tra xem một object có rỗng không (không có key nào).
 * @param obj Object cần kiểm tra.
 * @returns boolean
 */
export function isObjectEmpty(obj: Record<string, any>): boolean {
	if (obj === null || obj === undefined || typeof obj !== 'object') {
		return true; // Hoặc ném lỗi tùy trường hợp
	}
	return Object.keys(obj).length === 0;
}

// Thêm các hàm xử lý object khác