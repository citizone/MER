/**
 * Product Module Constants
 * Tập trung tất cả text constants cho Product module
 */

// Messages
export const PRODUCT_MESSAGES = {
    // Page Titles
    LIST_TITLE: 'Danh sách sản phẩm',
    PAGE_TITLE: 'Sản phẩm',
    ADD_PRODUCT: 'Thêm sản phẩm',
    EDIT_PRODUCT: 'Chỉnh sửa sản phẩm',
    DELETE_PRODUCT: 'Xóa sản phẩm',
    PRODUCT_DETAILS: 'Chi tiết sản phẩm',
    
    // Success Messages
    PRODUCT_CREATED: 'Sản phẩm đã được tạo thành công.',
    PRODUCT_UPDATED: 'Sản phẩm đã được cập nhật thành công.',
    PRODUCT_DELETED: 'Sản phẩm đã được xóa thành công.',
    
    // Confirm Messages
    CONFIRM_DELETE: 'Bạn có chắc chắn muốn xóa sản phẩm này không?',
    
    // Info
    PRODUCT_INFO: 'Thông tin sản phẩm',
};

// Field Labels
export const PRODUCT_LABELS = {
    NAME: 'Tên sản phẩm',
    SKU: 'Mã SKU',
    CATEGORY: 'Danh mục',
    BRAND: 'Thương hiệu',
    PRICE: 'Giá',
    STOCK: 'Tồn kho',
    STATUS: 'Trạng thái',
    DESCRIPTION: 'Mô tả',
    IMAGES: 'Hình ảnh',
    CREATED_AT: 'Ngày tạo',
    UPDATED_AT: 'Cập nhật lần cuối',
};

// Table Headers
export const PRODUCT_TABLE = {
    ID: 'ID',
    NAME: 'Tên sản phẩm',
    CATEGORY: 'Danh mục',
    PRICE: 'Giá',
    STOCK: 'Tồn kho',
    STATUS: 'Trạng thái',
    ACTIONS: 'Thao tác',
};

// Status Text
export const PRODUCT_STATUS = {
    PUBLISHED: 'Đang bán',
    DRAFT: 'Nháp',
    INACTIVE: 'Ngưng bán',
};

// Placeholders
export const PRODUCT_PLACEHOLDERS = {
    SEARCH: 'Tìm kiếm sản phẩm...',
    NAME: 'Nhập tên sản phẩm',
    SKU: 'Nhập mã SKU',
    PRICE: 'Nhập giá',
    STOCK: 'Nhập số lượng tồn kho',
    DESCRIPTION: 'Nhập mô tả',
};

// Widget Labels
export const PRODUCT_WIDGETS = {
    TOTAL: 'Tổng sản phẩm',
    TOTAL_CAPTION: 'Tổng số sản phẩm',
    PUBLISHED: 'Sản phẩm đang bán',
    PUBLISHED_CAPTION: 'Đang bán',
    LOW_STOCK: 'Hàng sắp hết',
    LOW_STOCK_CAPTION: 'Sản phẩm sắp hết',
    OUT_OF_STOCK: 'Hết hàng',
    OUT_OF_STOCK_CAPTION: 'Sản phẩm hết hàng',
};

// Filter Options
export const PRODUCT_FILTERS = {
    ALL: 'Tất cả',
    PUBLISHED: 'Đang bán',
    DRAFT: 'Nháp',
    INACTIVE: 'Ngưng bán',
};

// Loading Messages
export const PRODUCT_LOADING = {
    LOADING_DATA: 'Đang tải dữ liệu...',
    LOADING_LIST: 'Đang tải danh sách sản phẩm...',
    LOADING_DETAIL: 'Đang tải chi tiết sản phẩm...',
};

// Empty State
export const PRODUCT_EMPTY = {
    NO_RESULTS: 'Không tìm thấy sản phẩm phù hợp',
    NO_RESULTS_DESCRIPTION: 'Chúng tôi đã tìm kiếm nhưng không tìm thấy sản phẩm phù hợp.',
};

// Action Buttons
export const PRODUCT_ACTIONS = {
    VIEW: 'Xem',
    EDIT: 'Sửa',
    DELETE: 'Xóa',
};
