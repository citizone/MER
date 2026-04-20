/**
 * Field Names Constants cho Admin
 * Centralized field name strings để tránh lỗi typo và dễ quản lý
 */

export const FIELD_NAMES = {
    // Common Fields
    ID: 'ID',
    NAME: 'Tên',
    TITLE: 'Tiêu đề',
    DESCRIPTION: 'Mô tả',
    STATUS: 'Trạng thái',
    CREATED_AT: 'Ngày tạo',
    UPDATED_AT: 'Ngày cập nhật',
    ACTIONS: 'Thao tác',
    IMAGE: 'Hình ảnh',
    SLUG: 'Đường dẫn',
    
    // Product Fields
    PRODUCT_ID: 'Mã sản phẩm',
    PRODUCT_NAME: 'Tên sản phẩm',
    PRODUCT_SKU: 'Mã SKU',
    PRODUCT_PRICE: 'Giá',
    PRODUCT_SALE_PRICE: 'Giá khuyến mãi',
    PRODUCT_STOCK: 'Số lượng',
    PRODUCT_CATEGORY: 'Danh mục',
    PRODUCT_BRAND: 'Thương hiệu',
    PRODUCT_IMAGE: 'Hình ảnh sản phẩm',
    PRODUCT_GALLERY: 'Thư viện ảnh',
    
    // Category Fields
    CATEGORY_ID: 'Mã danh mục',
    CATEGORY_NAME: 'Tên danh mục',
    CATEGORY_PARENT: 'Danh mục cha',
    CATEGORY_ORDER: 'Thứ tự',
    CATEGORY_SLUG: 'Đường dẫn danh mục',
    CATEGORY_PRODUCT_COUNT: 'Số sản phẩm',
    CATEGORY_DESCRIPTION: 'Mô tả danh mục',
    
    // Order Fields
    ORDER_ID: 'Mã đơn hàng',
    ORDER_NUMBER: 'Số đơn hàng',
    ORDER_STATUS: 'Trạng thái đơn hàng',
    ORDER_TOTAL: 'Tổng tiền',
    ORDER_DATE: 'Ngày đặt hàng',
    ORDER_CUSTOMER: 'Khách hàng',
    ORDER_PAYMENT: 'Thanh toán',
    ORDER_SHIPPING: 'Vận chuyển',
    ORDER_ITEMS: 'Sản phẩm',
    ORDER_QUANTITY: 'Số lượng',
    
    // User Fields
    USER_ID: 'Mã người dùng',
    USER_NAME: 'Tên người dùng',
    USER_EMAIL: 'Email',
    USER_PHONE: 'Số điện thoại',
    USER_ROLE: 'Vai trò',
    USER_AVATAR: 'Ảnh đại diện',
    USER_ADDRESS: 'Địa chỉ',
    
    // Brand Fields
    BRAND_ID: 'Mã thương hiệu',
    BRAND_NAME: 'Tên thương hiệu',
    BRAND_LOGO: 'Logo thương hiệu',
    BRAND_SLUG: 'Đường dẫn thương hiệu',
    BRAND_PRODUCT_COUNT: 'Số sản phẩm',
    BRAND_PARENT: 'Thương hiệu cha',
    BRAND_DESCRIPTION: 'Mô tả thương hiệu',
    
    // Table Headers
    TABLE_CHECKBOX: '',
    TABLE_ACTIONS: 'Thao tác',
    
    // Filter Fields
    FILTER_SEARCH: 'Tìm kiếm',
    FILTER_DATE: 'Ngày',
    FILTER_STATUS: 'Trạng thái',
    FILTER_CATEGORY: 'Danh mục',
    
    // Form Fields
    FORM_SUBMIT: 'Gửi',
    FORM_CANCEL: 'Hủy',
    FORM_RESET: 'Đặt lại',
};

export const PLACEHOLDER_TEXT = {
    SEARCH: 'Tìm kiếm...',
    SELECT: 'Chọn...',
    SELECT_DATE: 'Chọn ngày',
    SELECT_STATUS: 'Chọn trạng thái',
    SELECT_CATEGORY: 'Chọn danh mục',
    ENTER_NAME: 'Nhập tên',
    ENTER_EMAIL: 'Nhập email',
    ENTER_PHONE: 'Nhập số điện thoại',
    ENTER_DESCRIPTION: 'Nhập mô tả',
    PRODUCT_SEARCH: 'Tìm kiếm tên sản phẩm, danh mục, trạng thái hoặc từ khóa...',
};

export const BUTTON_TEXT = {
    ADD: 'Thêm',
    EDIT: 'Chỉnh sửa',
    DELETE: 'Xóa',
    VIEW: 'Xem',
    SAVE: 'Lưu',
    CANCEL: 'Hủy',
    CLOSE: 'Đóng',
    CONFIRM: 'Xác nhận',
    YES_DELETE: 'Có, Xóa nó!',
    FILTER: 'Bộ lọc',
    EXPORT: 'Xuất',
    IMPORT: 'Nhập',
    PREVIOUS: 'Trước',
    NEXT: 'Tiếp theo',
};
