import { CreateProductOptionDto } from '@ecommerce-product-options/dto/create-product-option.dto';

export const defaultProductOptionsData: CreateProductOptionDto[] = [
	// Tùy chọn cho thuộc tính 'mau_sac'
	{ attributeKey: 'mau_sac', value: 'Đỏ', displayName: 'Màu Đỏ Tươi', meta: { hex_code: '#FF0000' }, sortOrder: 1 },
	{
		attributeKey: 'mau_sac',
		value: 'Xanh Dương',
		displayName: 'Xanh Biển Sâu',
		meta: { hex_code: '#0000FF' },
		sortOrder: 2,
	},
	{ attributeKey: 'mau_sac', value: 'Vàng', displayName: 'Vàng Chanh', meta: { hex_code: '#FFFF00' }, sortOrder: 3 },
	{ attributeKey: 'mau_sac', value: 'Trắng', sortOrder: 4 },
	{ attributeKey: 'mau_sac', value: 'Đen', sortOrder: 5 },

	// Tùy chọn cho thuộc tính 'kich_thuoc' (quần áo)
	{ attributeKey: 'kich_thuoc', value: 'S', displayName: 'Size S (Nhỏ)', sortOrder: 1 },
	{ attributeKey: 'kich_thuoc', value: 'M', displayName: 'Size M (Vừa)', sortOrder: 2 },
	{ attributeKey: 'kich_thuoc', value: 'L', displayName: 'Size L (Lớn)', sortOrder: 3 },
	{ attributeKey: 'kich_thuoc', value: 'XL', displayName: 'Size XL (Rất Lớn)', sortOrder: 4 },

	// Tùy chọn cho thuộc tính 'kich_thuoc' (giày dép)
	{ attributeKey: 'kich_thuoc', value: '38', sortOrder: 10 },
	{ attributeKey: 'kich_thuoc', value: '39', sortOrder: 11 },
	{ attributeKey: 'kich_thuoc', value: '40', sortOrder: 12 },
	{ attributeKey: 'kich_thuoc', value: '41', sortOrder: 13 },
	{ attributeKey: 'kich_thuoc', value: '42', sortOrder: 14 },

	// Tùy chọn cho thuộc tính 'chat_lieu'
	{ attributeKey: 'chat_lieu', value: 'Cotton', sortOrder: 1 },
	{ attributeKey: 'chat_lieu', value: 'Polyester', sortOrder: 2 },
	{ attributeKey: 'chat_lieu', value: 'Da Thật', sortOrder: 3 },
	{ attributeKey: 'chat_lieu', value: 'Nhôm', sortOrder: 4 },

	// Tùy chọn cho thuộc tính 'ram'
	{ attributeKey: 'ram', value: '8GB', sortOrder: 1 },
	{ attributeKey: 'ram', value: '16GB', sortOrder: 2 },
	{ attributeKey: 'ram', value: '32GB', sortOrder: 3 },
	{ attributeKey: 'ram', value: '64GB', sortOrder: 4 },

	// Tùy chọn cho thuộc tính 'bo_nho_trong'
	{ attributeKey: 'bo_nho_trong', value: '128GB', sortOrder: 1 },
	{ attributeKey: 'bo_nho_trong', value: '256GB', sortOrder: 2 },
	{ attributeKey: 'bo_nho_trong', value: '512GB', sortOrder: 3 },
	{ attributeKey: 'bo_nho_trong', value: '1TB', sortOrder: 4 },
	{ attributeKey: 'bo_nho_trong', value: '2TB', sortOrder: 5 },

	// Tùy chọn cho 'loai_ram'
	{ attributeKey: 'loai_ram', value: 'DDR4', sortOrder: 1 },
	{ attributeKey: 'loai_ram', value: 'DDR5', sortOrder: 2 },
	{ attributeKey: 'loai_ram', value: 'LPDDR5', sortOrder: 3 },

	// Tùy chọn cho 'thuong_hieu' (ví dụ)
	{ attributeKey: 'thuong_hieu', value: 'Apple', sortOrder: 1 },
	{ attributeKey: 'thuong_hieu', value: 'Samsung', sortOrder: 2 },
	{ attributeKey: 'thuong_hieu', value: 'Dell', sortOrder: 3 },
	{ attributeKey: 'thuong_hieu', value: 'ASUS', sortOrder: 4 },
	{ attributeKey: 'thuong_hieu', value: 'HP', sortOrder: 5 },
	{ attributeKey: 'thuong_hieu', value: 'Logitech', sortOrder: 6 },
	{ attributeKey: 'thuong_hieu', value: 'Corsair', sortOrder: 7 },
	{ attributeKey: 'thuong_hieu', value: 'Intel', sortOrder: 8 },
	{ attributeKey: 'thuong_hieu', value: 'AMD', sortOrder: 9 },
	{ attributeKey: 'thuong_hieu', value: 'NVIDIA', sortOrder: 10 },

];
