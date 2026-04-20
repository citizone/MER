/**
 * UI Messages Constants cho Admin
 * Centralized messages cho các thông báo UI trong admin panel
 */

export const UI_MESSAGES = {
    // Common Actions
    ADD: 'Thêm',
    EDIT: 'Chỉnh sửa',
    DELETE: 'Xóa',
    VIEW: 'Xem',
    SAVE: 'Lưu',
    CANCEL: 'Hủy',
    CLOSE: 'Đóng',
    CONFIRM: 'Xác nhận',
    SEARCH: 'Tìm kiếm',
    FILTER: 'Bộ lọc',
    EXPORT: 'Xuất',
    IMPORT: 'Nhập',
    REFRESH: 'Làm mới',
    BACK: 'Quay lại',
    NEXT: 'Tiếp theo',
    PREVIOUS: 'Trước',
    
    // Status
    ACTIVE: 'Đang hoạt động',
    INACTIVE: 'Ngưng hoạt động',
    PENDING: 'Đang chờ',
    COMPLETED: 'Hoàn thành',
    CANCELLED: 'Đã hủy',
    APPROVED: 'Đã duyệt',
    REJECTED: 'Đã từ chối',
    DRAFT: 'Nháp',
    PUBLISHED: 'Đã xuất bản',
    
    // Common Messages
    NO_RESULTS_FOUND: 'Xin lỗi! Không tìm thấy kết quả',
    NO_RESULTS_DESCRIPTION: 'Chúng tôi đã tìm kiếm nhưng không tìm thấy kết quả phù hợp.',
    SELECT_AT_LEAST_ONE: 'Vui lòng chọn ít nhất một mục',
    ARE_YOU_SURE: 'Bạn có chắc chắn không?',
    CONFIRM_DELETE: 'Bạn có chắc chắn muốn xóa bản ghi này không?',
    CONFIRM_DELETE_MULTIPLE: 'Bạn có chắc chắn muốn xóa các mục đã chọn?',
    
    // Success Messages
    DELETED_SUCCESS: 'Đã xóa!',
    DELETED_DESCRIPTION: 'Bản ghi đã được xóa thành công.',
    SAVED_SUCCESS: 'Đã lưu!',
    SAVED_DESCRIPTION: 'Dữ liệu đã được lưu thành công.',
    UPDATED_SUCCESS: 'Đã cập nhật!',
    UPDATED_DESCRIPTION: 'Dữ liệu đã được cập nhật thành công.',
    CREATED_SUCCESS: 'Đã tạo!',
    CREATED_DESCRIPTION: 'Bản ghi đã được tạo thành công.',
    
    // Error Messages
    ERROR_OCCURRED: 'Đã xảy ra lỗi',
    ERROR_TITLE: 'Lỗi!',
    TRY_AGAIN: 'Vui lòng thử lại sau.',
    ERROR_MESSAGE: 'Có lỗi xảy ra, vui lòng thử lại sau.',
    INVALID_INPUT: 'Dữ liệu không hợp lệ',
    REQUIRED_FIELD: 'Trường này là bắt buộc',
    
    // Loading
    LOADING: 'Đang tải...',
    PROCESSING: 'Đang xử lý...',
    PLEASE_WAIT: 'Vui lòng đợi...',
    
    // SweetAlert Titles
    SUCCESS_TITLE: 'Thành công!',
    ADD_SUCCESS: 'Thêm danh mục thành công!',
    UPDATE_SUCCESS: 'Cập nhật danh mục thành công!',
};

export const PRODUCT_MESSAGES = {
    LIST_TITLE: 'Danh sách sản phẩm',
    PAGE_TITLE: 'Sản phẩm',
    ADD_PRODUCT: 'Thêm sản phẩm',
    EDIT_PRODUCT: 'Chỉnh sửa sản phẩm',
    DELETE_PRODUCT: 'Xóa sản phẩm',
    PRODUCT_DETAILS: 'Chi tiết sản phẩm',
    TOTAL_PRODUCTS: 'Tổng sản phẩm',
    ACTIVE_PRODUCTS: 'Sản phẩm đang bán',
    OUT_OF_STOCK: 'Hết hàng',
    INACTIVE_PRODUCTS: 'Ngưng bán',
    TOTAL_PRODUCTS_COUNT: 'Tổng số sản phẩm',
    OUT_OF_STOCK_PRODUCTS: 'Sản phẩm hết hàng',
    INACTIVE_PRODUCTS_DESC: 'Sản phẩm ngưng hoạt động',
    PRODUCT_DELETED: 'Sản phẩm đã được xóa thành công.',
    SEARCH_PLACEHOLDER: 'Tìm kiếm tên sản phẩm, danh mục, trạng thái hoặc từ khóa...',
    SELECT_DATE: 'Chọn ngày',
    SELECT_STATUS: 'Chọn trạng thái',
    ALL: 'Tất cả',
};

export const CATEGORY_MESSAGES = {
    LIST_TITLE: 'Danh sách danh mục',
    PAGE_TITLE: 'Danh mục',
    ADD_CATEGORY: 'Thêm danh mục',
    EDIT_CATEGORY: 'Chỉnh sửa danh mục',
    DELETE_CATEGORY: 'Xóa danh mục',
    CATEGORY_DETAILS: 'Chi tiết danh mục',
    CATEGORY_DELETED: 'Danh mục đã được xóa thành công.',
};

export const ORDER_MESSAGES = {
    LIST_TITLE: 'Danh sách đơn hàng',
    PAGE_TITLE: 'Đơn hàng',
    ADD_ORDER: 'Thêm đơn hàng',
    EDIT_ORDER: 'Chỉnh sửa đơn hàng',
    DELETE_ORDER: 'Xóa đơn hàng',
    ORDER_DETAILS: 'Chi tiết đơn hàng',
    ORDER_DELETED: 'Đơn hàng đã được xóa thành công.',
};

export const USER_MESSAGES = {
    LIST_TITLE: 'Danh sách người dùng',
    PAGE_TITLE: 'Người dùng',
    ADD_USER: 'Thêm người dùng',
    EDIT_USER: 'Chỉnh sửa người dùng',
    DELETE_USER: 'Xóa người dùng',
    USER_DETAILS: 'Chi tiết người dùng',
    USER_DELETED: 'Người dùng đã được xóa thành công.',
};

export const BRAND_MESSAGES = {
    LIST_TITLE: 'Danh sách thương hiệu',
    PAGE_TITLE: 'Thương hiệu',
    ADD_BRAND: 'Thêm thương hiệu',
    EDIT_BRAND: 'Chỉnh sửa thương hiệu',
    DELETE_BRAND: 'Xóa thương hiệu',
    BRAND_DETAILS: 'Chi tiết thương hiệu',
    BRAND_DELETED: 'Thương hiệu đã được xóa thành công.',
};

export const PERMISSION_MESSAGES = {
    LIST_TITLE: 'Danh sách quyền',
    PAGE_TITLE: 'Quyền',
    ADD_PERMISSION: 'Thêm quyền',
    EDIT_PERMISSION: 'Chỉnh sửa quyền',
    DELETE_PERMISSION: 'Xóa quyền',
    PERMISSION_DETAILS: 'Chi tiết quyền',
    PERMISSION_DELETED: 'Quyền đã được xóa thành công.',
};

export const ROLE_MESSAGES = {
    LIST_TITLE: 'Danh sách vai trò',
    PAGE_TITLE: 'Vai trò',
    ADD_ROLE: 'Thêm vai trò',
    EDIT_ROLE: 'Chỉnh sửa vai trò',
    DELETE_ROLE: 'Xóa vai trò',
    ROLE_DETAILS: 'Chi tiết vai trò',
    ROLE_DELETED: 'Vai trò đã được xóa thành công.',
};

export const INVOICE_MESSAGES = {
    LIST_TITLE: 'Danh sách hóa đơn',
    PAGE_TITLE: 'Hóa đơn',
    ADD_INVOICE: 'Thêm hóa đơn',
    EDIT_INVOICE: 'Chỉnh sửa hóa đơn',
    DELETE_INVOICE: 'Xóa hóa đơn',
    INVOICE_DETAILS: 'Chi tiết hóa đơn',
    INVOICE_DELETED: 'Hóa đơn đã được xóa thành công.',
};
