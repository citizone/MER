import { CreateCategoryDto } from '@ecommerce-category/dto/create-category.dto';

export const defaultCategoriesData: CreateCategoryDto[] = [
	{
		name: 'Điện Thoại',
		slug: 'dien-thoai',
		description: 'Các loại điện thoại thông minh và phổ thông.',
		imageUrl: 'https://placehold.co/300x200/FFC107/000000?text=DienThoai',
	},
	{
		name: 'Máy Tính Bảng',
		slug: 'may-tinh-bang',
		parentCategoryId: null, // Danh mục gốc
		description: 'Máy tính bảng từ các thương hiệu nổi tiếng.',
	},
	{
		name: 'Laptop',
		slug: 'laptop',
		description: 'Laptop cho công việc, học tập và giải trí.',
		imageUrl: 'https://placehold.co/300x200/4CAF50/FFFFFF?text=Laptop',
	},
	// Tạo một danh mục con cho Laptop để test
	// Giả sử ID của 'Laptop' sẽ được biết sau khi seed, hoặc bạn có thể hardcode nếu ID là cố định (ví dụ: không dùng uuid)
	// Để đơn giản, seeder sẽ tạo danh mục gốc trước, sau đó bạn có thể tạo danh mục con thủ công hoặc logic seeder phức tạp hơn
	{
		name: 'Phụ Kiện Điện Thoại',
		slug: 'phu-kien-dien-thoai',
		description: 'Ốp lưng, sạc, cáp, tai nghe cho điện thoại.',
	},
	{
		name: 'Linh Kiện Máy Tính',
		slug: 'linh-kien-may-tinh',
		description: 'CPU, GPU, RAM, Mainboard, SSD, HDD...',
	},
	{
		name: 'Máy Tính Để Bàn',
		slug: 'may-tinh-de-ban',
		description: 'Máy bộ, PC custom cho gaming và công việc.',
	}
];
