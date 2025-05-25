// src/common/helpers/array.helper.ts

/**
 * Chia một mảng thành các mảng con (chunks) với kích thước cho trước.
 * @param array Mảng đầu vào.
 * @param chunkSize Kích thước của mỗi chunk.
 * @returns Mảng chứa các chunk.
 */
export function chunkArray<T>(array: T[], chunkSize: number): T[][] {
	if (chunkSize <= 0) {
		throw new Error("Chunk size must be greater than 0.");
	}
	const result: T[][] = [];
	for (let i = 0; i < array.length; i += chunkSize) {
		result.push(array.slice(i, i + chunkSize));
	}
	return result;
}

/**
 * Loại bỏ các phần tử trùng lặp trong một mảng các giá trị nguyên thủy.
 * @param array Mảng đầu vào.
 * @returns Mảng mới không có phần tử trùng lặp.
 */
export function uniqueArray<T>(array: T[]): T[] {
	return [...new Set(array)];
}

/**
 * Xáo trộn (shuffle) một mảng.
 * @param array Mảng đầu vào.
 * @returns Mảng mới đã được xáo trộn (không thay đổi mảng gốc).
 */
export function shuffleArray<T>(array: T[]): T[] {
	const newArray = [...array];
	for (let i = newArray.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[newArray[i], newArray[j]] = [newArray[j], newArray[i]]; // Swap
	}
	return newArray;
}

// Thêm các hàm xử lý mảng khác