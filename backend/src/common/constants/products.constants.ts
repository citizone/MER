export const DTO_API_PROPERTIES = {
	PRODUCT_IMAGE: {
		URL_EXAMPLE: 'https://example.com/image1.jpg',
		URL_DESC: 'URL của hình ảnh sản phẩm',
		ALT_TEXT_EXAMPLE: 'Ảnh chính sản phẩm',
		ALT_TEXT_DESC: 'Mô tả cho hình ảnh (alt text)'
	},
	CREATE_PRODUCT: {
		NAME_EXAMPLE: 'Áo Thun Cotton Cao Cấp',
		NAME_DESC: 'Tên sản phẩm',
		DESCRIPTION_EXAMPLE: 'Mô tả chi tiết về chiếc áo thun...',
		DESCRIPTION_DESC: 'Mô tả sản phẩm',
		PRICE_EXAMPLE: 299000,
		PRICE_DESC: 'Giá sản phẩm (đơn vị VNĐ)',
		SKU_EXAMPLE: 'ATCC-001-BLK-M',
		SKU_DESC: 'Mã SKU (Stock Keeping Unit) duy nhất của sản phẩm',
		CATEGORY_ID_EXAMPLE: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
		CATEGORY_ID_DESC: 'ID của danh mục sản phẩm (UUID)',
		STOCK_QUANTITY_EXAMPLE: 100,
		STOCK_QUANTITY_DESC: 'Số lượng tồn kho',
		TAGS_EXAMPLE: ['áo thun', 'cotton', 'mùa hè'],
		TAGS_DESC: 'Các thẻ (tags) liên quan đến sản phẩm',
		ATTRIBUTES_EXAMPLE: { mau_sac: 'Đỏ', kich_thuoc: 'L' },
		ATTRIBUTES_DESC: 'Các thuộc tính của sản phẩm (key: giá trị). Key phải khớp với key của Attribute đã định nghĩa.',
		IMAGES_DESC: 'Danh sách hình ảnh sản phẩm',
		IMAGES_EXAMPLE_NOTE: '[{ url: "https://...", altText: "..." }, ...]',
		WEIGHT_EXAMPLE: 0.5,
		WEIGHT_DESC: 'Cân nặng của sản phẩm (kg)',
		DIMENSIONS_EXAMPLE: { length: 20, width: 15, height: 5 },
		DIMENSIONS_DESC: 'Kích thước sản phẩm (cm)',
		IS_ACTIVE_EXAMPLE: true,
		IS_ACTIVE_DESC: 'Trạng thái hiển thị sản phẩm (true: hiển thị, false: ẩn)',
		TAG_IDS_EXAMPLE: ['tag-uuid-1', 'tag-uuid-2'],
		TAG_IDS_DESC: 'Mảng các ID của thẻ (Tag IDs) gắn với sản phẩm.'
	},
	FIND_ALL_PRODUCTS_BODY: { // <<< SECTION MỚI
		PAGE_DESC: 'Số trang (mặc định: 1)',
		PAGE_EXAMPLE: 1,
		LIMIT_DESC: 'Số lượng sản phẩm mỗi trang (mặc định: 10, tối đa: 100)',
		LIMIT_EXAMPLE: 10,
		SEARCH_DESC: 'Từ khóa tìm kiếm (trong tên, SKU, mô tả, tags sản phẩm)',
		SEARCH_EXAMPLE: 'áo thun',
		CATEGORY_ID_DESC: 'Lọc sản phẩm theo ID danh mục (UUID)',
		CATEGORY_ID_EXAMPLE: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
		SORT_BY_DESC: 'Sắp xếp theo trường nào (ví dụ: "name", "price", "createdAt")',
		SORT_BY_EXAMPLE: 'price',
		SORT_ORDER_DESC: 'Thứ tự sắp xếp ("asc" hoặc "desc")',
		SORT_ORDER_EXAMPLE: 'asc',
		TAG_ID_DESC: 'Lọc sản phẩm theo ID của một thẻ (Tag ID - UUID)', // Thêm mô tả cho tagId filter
		TAG_ID_EXAMPLE: 'tag-uuid-abcdef',                               // Thêm ví dụ cho tagId filter
	},
	ECOMMERCE_TAG: { // <<< SECTION MỚI CHO ECOMMERCE TAGS
		CREATE: {
			NAME_EXAMPLE: 'Hàng Mới Về',
			NAME_DESC: 'Tên của thẻ (tag) cho sản phẩm ecommerce',
			SLUG_EXAMPLE: 'hang-moi-ve',
			SLUG_DESC: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
			DESCRIPTION_EXAMPLE: 'Các sản phẩm mới được cập nhật trong tuần.',
			DESCRIPTION_DESC: 'Mô tả ngắn về thẻ sản phẩm',
		},
		UPDATE: {
			// Thêm mô tả cho UpdateTagDto nếu cần
		},
		FIND_ALL_QUERY: { // Nếu bạn dùng Query Params cho TagsController.findAll
			PAGE_DESC: 'Số trang (mặc định: 1)',
			PAGE_EXAMPLE: 1,
			LIMIT_DESC: 'Số lượng thẻ mỗi trang (mặc định: 10, tối đa: 100)',
			LIMIT_EXAMPLE: 10,
			SEARCH_DESC: 'Từ khóa tìm kiếm (trong tên, slug, mô tả thẻ)',
			SEARCH_EXAMPLE: 'khuyến mãi',
		}
	},
};