// src/common/helpers/date.helper.ts
import { format, parseISO, isValid, differenceInDays, addDays } from 'date-fns';
import { vi } from 'date-fns/locale'; // Để format ngày tháng theo tiếng Việt

/**
 * Định dạng một đối tượng Date thành chuỗi.
 * @param date Đối tượng Date hoặc chuỗi ngày ISO.
 * @param formatString Chuỗi định dạng (mặc định: 'dd/MM/yyyy HH:mm:ss').
 * @returns Chuỗi ngày đã định dạng hoặc chuỗi rỗng nếu ngày không hợp lệ.
 */
export function formatDate(date: Date | string, formatString: string = 'dd/MM/yyyy HH:mm:ss'): string {
	const dateObj = typeof date === 'string' ? parseISO(date) : date;
	if (!isValid(dateObj)) {
		return ''; // Hoặc ném lỗi tùy theo yêu cầu
	}
	return format(dateObj, formatString, { locale: vi });
}

/**
 * Kiểm tra xem một ngày có nằm trong quá khứ không.
 * @param date Đối tượng Date hoặc chuỗi ngày ISO.
 * @returns boolean
 */
export function isPastDate(date: Date | string): boolean {
	const dateObj = typeof date === 'string' ? parseISO(date) : date;
	if (!isValid(dateObj)) return false;
	return dateObj < new Date();
}

/**
 * Tính số ngày giữa hai ngày.
 * @param dateLeft Ngày thứ nhất.
 * @param dateRight Ngày thứ hai.
 * @returns Số ngày chênh lệch.
 */
export function getDaysDifference(dateLeft: Date | string, dateRight: Date | string): number {
	const dateObjLeft = typeof dateLeft === 'string' ? parseISO(dateLeft) : dateLeft;
	const dateObjRight = typeof dateRight === 'string' ? parseISO(dateRight) : dateRight;
	if (!isValid(dateObjLeft) || !isValid(dateObjRight)) return NaN;
	return differenceInDays(dateObjLeft, dateObjRight);
}

/**
 * Thêm một số ngày vào một ngày cho trước.
 * @param date Ngày gốc.
 * @param amount Số ngày cần thêm.
 * @returns Đối tượng Date mới.
 */
export function addDaysToDate(date: Date | string, amount: number): Date {
	const dateObj = typeof date === 'string' ? parseISO(date) : date;
	if (!isValid(dateObj)) return new Date(NaN); // Trả về Invalid Date
	return addDays(dateObj, amount);
}

// Thêm các hàm xử lý ngày tháng khác