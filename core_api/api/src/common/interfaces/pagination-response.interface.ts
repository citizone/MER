export interface PaginatedResponse<T> {
	data: T[]; // Mảng dữ liệu trả về
	meta: {
		totalItems: number; // Tổng số mục
		itemCount: number; // Số mục trên trang hiện tại
		itemsPerPage: number; // Số mục tối đa trên mỗi trang
		totalPages: number; // Tổng số trang
		currentPage: number; // Trang hiện tại
	};
}