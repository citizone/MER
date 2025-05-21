import { CreateCategoryDto } from '@ecommerce-category/dto/create-category.dto';

export const defaultCategoriesData: CreateCategoryDto[] = [
	{
		name: 'Thời Trang Nam', // Tên danh mục
		slug: 'thoi-trang-nam', // Slug này phải khớp với categoryId trong defaultProductsData
		description: 'Các sản phẩm thời trang dành cho nam giới.',
		imageUrl: 'https://placehold.co/300x200/1E88E5/FFFFFF?text=ThoiTrangNam',
	},
	{
		name: 'Thời Trang Nữ',
		slug: 'thoi-trang-nu',
		description: 'Các sản phẩm thời trang dành cho nữ giới.',
		imageUrl: 'https://placehold.co/300x200/D81B60/FFFFFF?text=ThoiTrangNu',
	},
	{
		name: 'Phụ Kiện Công Nghệ',
		slug: 'phu-kien-cong-nghe',
		description: 'Các loại phụ kiện cho thiết bị công nghệ.',
		imageUrl: 'https://placehold.co/300x200/FB8C00/FFFFFF?text=PhuKienCN',
	},
	{
		name: 'Laptop',
		slug: 'laptop',
		description: 'Laptop cho công việc, học tập và giải trí.',
		imageUrl: 'https://placehold.co/300x200/4CAF50/FFFFFF?text=Laptop',
	},
	{
		name: 'Linh Kiện Máy Tính',
		slug: 'linh-kien-may-tinh',
		description: 'CPU, GPU, RAM, Mainboard, SSD, HDD...',
		imageUrl: 'https://placehold.co/300x200/795548/FFFFFF?text=LinhKienMT',
	},
	{
		name: 'Máy Tính Để Bàn',
		slug: 'may-tinh-de-ban',
		description: 'Máy bộ, PC custom cho gaming và công việc.',
		imageUrl: 'https://placehold.co/300x200/607D8B/FFFFFF?text=PCDeBan',
	},
];
