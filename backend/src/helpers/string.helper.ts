import slugify from 'slugify';

/**
 * Tạo slug từ một chuỗi văn bản.
 * @param text Chuỗi đầu vào.
 * @returns Chuỗi slug.
 */
export function generateSlug(text: string): string {
	if (!text) return '';
	return slugify(text, {
		lower: true,      // Chuyển thành chữ thường
		strict: true,     // Loại bỏ các ký tự đặc biệt không mong muốn
		trim: true,       // Loại bỏ khoảng trắng đầu cuối
		replacement: '-', // Thay thế khoảng trắng bằng dấu gạch nối
		remove: /[*+~.()'"!:@]/g // Loại bỏ thêm các ký tự này
	});
}

/**
 * Viết hoa chữ cái đầu của mỗi từ trong chuỗi.
 * @param text Chuỗi đầu vào.
 * @returns Chuỗi đã được viết hoa chữ cái đầu mỗi từ.
 */
export function capitalizeWords(text: string): string {
	if (!text) return '';
	return text.toLowerCase().replace(/\b\w/g, char => char.toUpperCase());
}

/**
 * Tạo một chuỗi ngẫu nhiên với độ dài cho trước.
 * @param length Độ dài của chuỗi ngẫu nhiên.
 * @returns Chuỗi ngẫu nhiên.
 */
export function generateRandomString(length: number): string {
	const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
	let result = '';
	const charactersLength = characters.length;
	for (let i = 0; i < length; i++) {
		result += characters.charAt(Math.floor(Math.random() * charactersLength));
	}
	return result;
}

// Thêm các hàm xử lý chuỗi khác nếu cần