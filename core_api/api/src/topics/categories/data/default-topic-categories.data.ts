import { CreateTopicCategoryDto } from '@topics-topics-category/dto/create-topic-category.dto';

export const defaultTopicCategoriesData: CreateTopicCategoryDto[] = [
	{
		name: 'Kỹ Năng Mềm',
		slug: 'ky-nang-mem',
		description: 'Phát triển các kỹ năng giao tiếp, làm việc nhóm, quản lý thời gian.',
		imageUrl: 'https://placehold.co/300x200/FF7043/FFFFFF?text=KyNangMem',
		sortOrder: 1,
	},
	{
		name: 'Lãnh Đạo và Quản Lý',
		slug: 'lanh-dao-quan-ly',
		description: 'Các chủ đề về kỹ năng lãnh đạo, quản lý đội nhóm hiệu quả.',
		imageUrl: 'https://placehold.co/300x200/AB47BC/FFFFFF?text=LanhDao',
		sortOrder: 2,
	},
	{
		name: 'Tài Chính Cá Nhân',
		slug: 'tai-chinh-ca-nhan',
		description: 'Quản lý tài chính cá nhân, đầu tư, tiết kiệm.',
		imageUrl: 'https://placehold.co/300x200/26A69A/FFFFFF?text=TaiChinhCN',
		sortOrder: 3,
	},
	{
		name: 'Sức Khỏe và Tinh Thần',
		slug: 'suc-khoe-tinh-than',
		description: 'Chăm sóc sức khỏe thể chất và tinh thần, thiền, yoga.',
		imageUrl: 'https://placehold.co/300x200/66BB6A/FFFFFF?text=SucKhoeTT',
		sortOrder: 4,
	},
	{
		name: 'Công Nghệ và Đổi Mới',
		slug: 'cong-nghe-doi-moi',
		description: 'Các xu hướng công nghệ, đổi mới sáng tạo và ứng dụng.',
		parentCategoryId: null, // Danh mục gốc
		sortOrder: 5,
	},
	{
		name: 'Trí Tuệ Nhân Tạo (AI)',
		slug: 'tri-tue-nhan-tao-ai',
		description: 'Tìm hiểu về AI, Machine Learning và ứng dụng.',
		// parentSlug: 'cong-nghe-doi-moi' // Sẽ được xử lý trong seeder
		sortOrder: 1, // Sort order trong danh mục con
	},
];
