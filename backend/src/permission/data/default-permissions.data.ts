import { CreatePermissionDto } from '../dto/create-permission.dto';

// Định nghĩa các quyền dựa trên các module bạn đã tạo
// Quy ước key: resource:action (ví dụ: product:create, user:read_all, blog_post:publish)
// Group có thể là tên module hoặc một nhóm chức năng logic.

export const defaultPermissionsData: CreatePermissionDto[] = [
	// User Management
	{
		name: 'Xem Danh Sách Người Dùng',
		key: 'user:read_list',
		group: 'User Management',
		description: 'Cho phép xem danh sách tất cả người dùng.',
	},
	{
		name: 'Xem Chi Tiết Người Dùng',
		key: 'user:read_one',
		group: 'User Management',
		description: 'Cho phép xem thông tin chi tiết của một người dùng.',
	},
	{
		name: 'Tạo Người Dùng Mới',
		key: 'user:create',
		group: 'User Management',
		description: 'Cho phép tạo tài khoản người dùng mới.',
	},
	{
		name: 'Cập Nhật Thông Tin Người Dùng (Bản thân)',
		key: 'user:update_own_profile',
		group: 'User Management',
		description: 'Cho phép người dùng tự cập nhật thông tin cá nhân của mình.',
	},
	{
		name: 'Cập Nhật Thông Tin Người Dùng (Bất kỳ)',
		key: 'user:update_any_profile',
		group: 'User Management',
		description: 'Cho phép cập nhật thông tin của bất kỳ người dùng nào.',
	},
	{
		name: 'Xóa Người Dùng',
		key: 'user:delete',
		group: 'User Management',
		description: 'Cho phép xóa tài khoản người dùng.',
	},
	{
		name: 'Quản Lý Vai Trò Người Dùng',
		key: 'user:manage_roles',
		group: 'User Management',
		description: 'Cho phép gán/gỡ vai trò cho người dùng.',
	},

	// Role & Permission Management (thường cho Super Admin/Admin)
	{
		name: 'Xem Danh Sách Vai Trò',
		key: 'role:read_list',
		group: 'Role Management',
		description: 'Cho phép xem danh sách tất cả vai trò.',
	},
	{
		name: 'Xem Chi Tiết Vai Trò',
		key: 'role:read_one',
		group: 'Role Management',
		description: 'Cho phép xem thông tin chi tiết của một vai trò.',
	},
	{ name: 'Tạo Vai Trò Mới', key: 'role:create', group: 'Role Management', description: 'Cho phép tạo vai trò mới.' },
	{
		name: 'Cập Nhật Vai Trò',
		key: 'role:update',
		group: 'Role Management',
		description: 'Cho phép cập nhật thông tin vai trò.',
	},
	{ name: 'Xóa Vai Trò', key: 'role:delete', group: 'Role Management', description: 'Cho phép xóa vai trò.' },
	{
		name: 'Xem Danh Sách Quyền',
		key: 'permission:read_list',
		group: 'Permission Management',
		description: 'Cho phép xem danh sách tất cả các quyền.',
	},
	{
		name: 'Quản Lý Quyền Hạn (Tạo/Sửa/Xóa)',
		key: 'permission:manage',
		group: 'Permission Management',
		description: 'Cho phép tạo, sửa, xóa các định nghĩa quyền.',
	},
	{
		name: 'Gán Quyền Cho Vai Trò',
		key: 'role:assign_permissions',
		group: 'Role Management',
		description: 'Cho phép gán/gỡ quyền cho vai trò.',
	},

	// --- Ecommerce Modules ---
	// Products
	{
		name: 'Xem DS Sản Phẩm (Ecommerce)',
		key: 'product:read_list',
		group: 'Ecommerce - Products',
		description: 'Xem danh sách sản phẩm.',
	},
	{
		name: 'Xem Chi Tiết Sản Phẩm (Ecommerce)',
		key: 'product:read_one',
		group: 'Ecommerce - Products',
		description: 'Xem chi tiết một sản phẩm.',
	},
	{
		name: 'Tạo Sản Phẩm (Ecommerce)',
		key: 'product:create',
		group: 'Ecommerce - Products',
		description: 'Tạo sản phẩm mới.',
	},
	{
		name: 'Cập Nhật Sản Phẩm (Ecommerce)',
		key: 'product:update',
		group: 'Ecommerce - Products',
		description: 'Cập nhật thông tin sản phẩm.',
	},
	{
		name: 'Xóa Sản Phẩm (Ecommerce)',
		key: 'product:delete',
		group: 'Ecommerce - Products',
		description: 'Xóa sản phẩm.',
	},

	// Ecommerce Categories
	{
		name: 'Xem DS Danh Mục SP (Ecommerce)',
		key: 'ecommerce_category:read_list',
		group: 'Ecommerce - Categories',
		description: 'Xem danh sách danh mục sản phẩm.',
	},
	{
		name: 'Xem Chi Tiết Danh Mục SP (Ecommerce)',
		key: 'ecommerce_category:read_one',
		group: 'Ecommerce - Categories',
		description: 'Xem chi tiết danh mục sản phẩm.',
	},
	{
		name: 'Quản Lý Danh Mục SP (Ecommerce)',
		key: 'ecommerce_category:manage',
		group: 'Ecommerce - Categories',
		description: 'Tạo, sửa, xóa danh mục sản phẩm.',
	},

	// Ecommerce Attributes
	{
		name: 'Xem DS Thuộc Tính SP (Ecommerce)',
		key: 'ecommerce_attribute:read_list',
		group: 'Ecommerce - Attributes',
		description: 'Xem danh sách thuộc tính sản phẩm.',
	},
	{
		name: 'Xem Chi Tiết Thuộc Tính SP (Ecommerce)',
		key: 'ecommerce_attribute:read_one',
		group: 'Ecommerce - Attributes',
		description: 'Xem chi tiết thuộc tính sản phẩm.',
	},
	{
		name: 'Quản Lý Thuộc Tính SP (Ecommerce)',
		key: 'ecommerce_attribute:manage',
		group: 'Ecommerce - Attributes',
		description: 'Tạo, sửa, xóa thuộc tính sản phẩm.',
	},

	// Ecommerce ProductOptions
	{
		name: 'Xem DS Tùy Chọn SP (Ecommerce)',
		key: 'ecommerce_product_option:read_list',
		group: 'Ecommerce - Product Options',
		description: 'Xem danh sách tùy chọn sản phẩm.',
	},
	{
		name: 'Xem Chi Tiết Tùy Chọn SP (Ecommerce)',
		key: 'ecommerce_product_option:read_one',
		group: 'Ecommerce - Product Options',
		description: 'Xem chi tiết tùy chọn sản phẩm.',
	},
	{
		name: 'Quản Lý Tùy Chọn SP (Ecommerce)',
		key: 'ecommerce_product_option:manage',
		group: 'Ecommerce - Product Options',
		description: 'Tạo, sửa, xóa tùy chọn sản phẩm.',
	},

	// Ecommerce Tags
	{
		name: 'Xem DS Thẻ SP (Ecommerce)',
		key: 'ecommerce_tag:read_list',
		group: 'Ecommerce - Tags',
		description: 'Xem danh sách thẻ sản phẩm.',
	},
	{
		name: 'Xem Chi Tiết Thẻ SP (Ecommerce)',
		key: 'ecommerce_tag:read_one',
		group: 'Ecommerce - Tags',
		description: 'Xem chi tiết thẻ sản phẩm.',
	},
	{
		name: 'Quản Lý Thẻ SP (Ecommerce)',
		key: 'ecommerce_tag:manage',
		group: 'Ecommerce - Tags',
		description: 'Tạo, sửa, xóa thẻ sản phẩm.',
	},

	// Ecommerce Labels
	{
		name: 'Xem DS Nhãn SP (Ecommerce)',
		key: 'ecommerce_label:read_list',
		group: 'Ecommerce - Labels',
		description: 'Xem danh sách nhãn sản phẩm.',
	},
	{
		name: 'Xem Chi Tiết Nhãn SP (Ecommerce)',
		key: 'ecommerce_label:read_one',
		group: 'Ecommerce - Labels',
		description: 'Xem chi tiết nhãn sản phẩm.',
	},
	{
		name: 'Quản Lý Nhãn SP (Ecommerce)',
		key: 'ecommerce_label:manage',
		group: 'Ecommerce - Labels',
		description: 'Tạo, sửa, xóa nhãn sản phẩm.',
	},

	// Ecommerce Reviews
	{
		name: 'Xem Đánh Giá SP (Ecommerce)',
		key: 'ecommerce_review:read_list',
		group: 'Ecommerce - Reviews',
		description: 'Xem các đánh giá sản phẩm.',
	},
	{
		name: 'Tạo Đánh Giá SP (Ecommerce)',
		key: 'ecommerce_review:create',
		group: 'Ecommerce - Reviews',
		description: 'Cho phép người dùng tạo đánh giá cho sản phẩm đã mua.',
	},
	{
		name: 'Duyệt Đánh Giá SP (Ecommerce)',
		key: 'ecommerce_review:moderate',
		group: 'Ecommerce - Reviews',
		description: 'Duyệt (approve/reject) đánh giá sản phẩm.',
	},
	{
		name: 'Xóa Đánh Giá SP (Ecommerce)',
		key: 'ecommerce_review:delete',
		group: 'Ecommerce - Reviews',
		description: 'Xóa đánh giá sản phẩm.',
	},

	// Ecommerce Discounts
	{
		name: 'Xem DS Giảm Giá (Ecommerce)',
		key: 'ecommerce_discount:read_list',
		group: 'Ecommerce - Discounts',
		description: 'Xem danh sách chương trình giảm giá.',
	},
	{
		name: 'Xem Chi Tiết Giảm Giá (Ecommerce)',
		key: 'ecommerce_discount:read_one',
		group: 'Ecommerce - Discounts',
		description: 'Xem chi tiết chương trình giảm giá.',
	},
	{
		name: 'Quản Lý Giảm Giá (Ecommerce)',
		key: 'ecommerce_discount:manage',
		group: 'Ecommerce - Discounts',
		description: 'Tạo, sửa, xóa chương trình giảm giá.',
	},

	// Ecommerce Inventory
	{
		name: 'Xem Tồn Kho (Ecommerce)',
		key: 'ecommerce_inventory:read',
		group: 'Ecommerce - Inventory',
		description: 'Xem thông tin tồn kho sản phẩm.',
	},
	{
		name: 'Cập Nhật Tồn Kho (Ecommerce)',
		key: 'ecommerce_inventory:update',
		group: 'Ecommerce - Inventory',
		description: 'Điều chỉnh số lượng tồn kho.',
	},

	// Ecommerce Prices
	{
		name: 'Xem Giá SP (Ecommerce)',
		key: 'ecommerce_price:read_list',
		group: 'Ecommerce - Prices',
		description: 'Xem các bản ghi giá.',
	}, // Có thể không cần nếu giá được hiển thị qua Product
	{
		name: 'Quản Lý Giá SP (Ecommerce)',
		key: 'ecommerce_price:manage',
		group: 'Ecommerce - Prices',
		description: 'Tạo, sửa, xóa các bản ghi giá.',
	},

	// Ecommerce FlashSales
	{
		name: 'Xem DS Flash Sale (Ecommerce)',
		key: 'ecommerce_flash_sale:read_list',
		group: 'Ecommerce - Flash Sales',
		description: 'Xem danh sách sự kiện flash sale.',
	},
	{
		name: 'Xem Chi Tiết Flash Sale (Ecommerce)',
		key: 'ecommerce_flash_sale:read_one',
		group: 'Ecommerce - Flash Sales',
		description: 'Xem chi tiết sự kiện flash sale.',
	},
	{
		name: 'Quản Lý Flash Sale (Ecommerce)',
		key: 'ecommerce_flash_sale:manage',
		group: 'Ecommerce - Flash Sales',
		description: 'Tạo, sửa, xóa sự kiện flash sale.',
	},

	// Ecommerce Collections
	{
		name: 'Xem DS Bộ Sưu Tập (Ecommerce)',
		key: 'ecommerce_collection:read_list',
		group: 'Ecommerce - Collections',
		description: 'Xem danh sách bộ sưu tập.',
	},
	{
		name: 'Xem Chi Tiết Bộ Sưu Tập (Ecommerce)',
		key: 'ecommerce_collection:read_one',
		group: 'Ecommerce - Collections',
		description: 'Xem chi tiết bộ sưu tập.',
	},
	{
		name: 'Quản Lý Bộ Sưu Tập (Ecommerce)',
		key: 'ecommerce_collection:manage',
		group: 'Ecommerce - Collections',
		description: 'Tạo, sửa, xóa bộ sưu tập.',
	},

	// --- Blog Modules ---
	// Blog Posts
	{
		name: 'Xem Bài Viết Blog (Công khai)',
		key: 'blog_post:read_published',
		group: 'Blog - Posts',
		description: 'Xem các bài viết blog đã xuất bản.',
	},
	{
		name: 'Xem Tất Cả Bài Viết Blog (Admin)',
		key: 'blog_post:read_all',
		group: 'Blog - Posts',
		description: 'Xem tất cả bài viết (draft, published, archived).',
	},
	{
		name: 'Tạo Bài Viết Blog',
		key: 'blog_post:create',
		group: 'Blog - Posts',
		description: 'Tạo bài viết blog mới.',
	},
	{
		name: 'Sửa Bài Viết Blog (Của mình)',
		key: 'blog_post:update_own',
		group: 'Blog - Posts',
		description: 'Sửa bài viết do mình tạo.',
	},
	{
		name: 'Sửa Bài Viết Blog (Bất kỳ)',
		key: 'blog_post:update_any',
		group: 'Blog - Posts',
		description: 'Sửa bất kỳ bài viết nào.',
	},
	{ name: 'Xóa Bài Viết Blog', key: 'blog_post:delete', group: 'Blog - Posts', description: 'Xóa bài viết blog.' },
	{
		name: 'Xuất Bản Bài Viết Blog',
		key: 'blog_post:publish',
		group: 'Blog - Posts',
		description: 'Thay đổi trạng thái bài viết sang published.',
	},

	// Blog Categories
	{
		name: 'Xem DS Danh Mục Blog',
		key: 'blog_category:read_list',
		group: 'Blog - Categories',
		description: 'Xem danh sách danh mục blog.',
	},
	{
		name: 'Quản Lý Danh Mục Blog',
		key: 'blog_category:manage',
		group: 'Blog - Categories',
		description: 'Tạo, sửa, xóa danh mục blog.',
	},

	// Blog Tags
	{
		name: 'Xem DS Thẻ Blog',
		key: 'blog_tag:read_list',
		group: 'Blog - Tags',
		description: 'Xem danh sách thẻ blog.',
	},
	{ name: 'Quản Lý Thẻ Blog', key: 'blog_tag:manage', group: 'Blog - Tags', description: 'Tạo, sửa, xóa thẻ blog.' },

	// --- FAQ Modules ---
	// FAQ Categories
	{
		name: 'Xem DS Danh Mục FAQ',
		key: 'faq_category:read_list',
		group: 'FAQ - Categories',
		description: 'Xem danh sách danh mục FAQ.',
	},
	{
		name: 'Quản Lý Danh Mục FAQ',
		key: 'faq_category:manage',
		group: 'FAQ - Categories',
		description: 'Tạo, sửa, xóa danh mục FAQ.',
	},

	// FAQ Items
	{
		name: 'Xem DS FAQ Items',
		key: 'faq_item:read_list',
		group: 'FAQ - Items',
		description: 'Xem danh sách các câu hỏi FAQ.',
	},
	{
		name: 'Quản Lý FAQ Items',
		key: 'faq_item:manage',
		group: 'FAQ - Items',
		description: 'Tạo, sửa, xóa các câu hỏi FAQ.',
	},

	// --- Topic Modules ---
	// Topic Categories
	{
		name: 'Xem DS Danh Mục Chủ Đề',
		key: 'topic_category:read_list',
		group: 'Topics - Categories',
		description: 'Xem danh sách danh mục chủ đề.',
	},
	{
		name: 'Quản Lý Danh Mục Chủ Đề',
		key: 'topic_category:manage',
		group: 'Topics - Categories',
		description: 'Tạo, sửa, xóa danh mục chủ đề.',
	},

	// Topic Items
	{
		name: 'Xem DS Mục Chủ Đề',
		key: 'topic_item:read_list',
		group: 'Topics - Items',
		description: 'Xem danh sách các mục chủ đề.',
	},
	{
		name: 'Quản Lý Mục Chủ Đề',
		key: 'topic_item:manage',
		group: 'Topics - Items',
		description: 'Tạo, sửa, xóa các mục chủ đề.',
	},

	// --- Payment Modules ---
	// Payment Transactions
	{
		name: 'Xem Giao Dịch Thanh Toán',
		key: 'payment_transaction:read_list',
		group: 'Payments - Transactions',
		description: 'Xem danh sách giao dịch.',
	},
	{
		name: 'Xem Chi Tiết Giao Dịch',
		key: 'payment_transaction:read_one',
		group: 'Payments - Transactions',
		description: 'Xem chi tiết một giao dịch.',
	},
	{
		name: 'Cập Nhật Trạng Thái Giao Dịch',
		key: 'payment_transaction:update_status',
		group: 'Payments - Transactions',
		description: 'Cập nhật trạng thái giao dịch.',
	},

	// Payment Methods
	{
		name: 'Xem DS Phương Thức Thanh Toán',
		key: 'payment_method:read_list',
		group: 'Payments - Methods',
		description: 'Xem danh sách phương thức thanh toán.',
	},
	{
		name: 'Quản Lý Phương Thức Thanh Toán',
		key: 'payment_method:manage',
		group: 'Payments - Methods',
		description: 'Quản lý các phương thức thanh toán.',
	},

	// --- System Settings ---
	{
		name: 'Xem Cài Đặt Hệ Thống',
		key: 'setting:read',
		group: 'System Settings',
		description: 'Cho phép xem các cài đặt hệ thống.',
	},
	{
		name: 'Thay Đổi Cài Đặt Hệ Thống',
		key: 'setting:update',
		group: 'System Settings',
		description: 'Cho phép thay đổi các cài đặt hệ thống.',
	},
];
