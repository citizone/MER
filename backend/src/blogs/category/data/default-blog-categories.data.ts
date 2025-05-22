import { CreateBlogCategoryDto } from '../dto/create-blog-category.dto'; // Đảm bảo đường dẫn này đúng

export const defaultBlogCategoriesData: CreateBlogCategoryDto[] = [
	{
		name: 'Công Nghệ Mới',
		slug: 'cong-nghe-moi',
		description: 'Cập nhật các xu hướng và công nghệ mới nhất trong ngành IT.',
	},
	{
		name: 'Lập Trình Web',
		slug: 'lap-trinh-web',
		description: 'Hướng dẫn, thủ thuật và các bài viết chuyên sâu về lập trình web (Frontend, Backend).',
	},
	{
		name: 'Phát Triển Di Động',
		slug: 'phat-trien-di-dong',
		description: 'Bài viết về lập trình ứng dụng cho iOS và Android.',
	},
	{
		name: 'Tutorials',
		slug: 'tutorials',
		description: 'Các bài hướng dẫn thực hành từng bước.',
		parentCategoryId: null,
	},
	{
		name: 'NestJS Tutorials',
		slug: 'nestjs-tutorials',
		description: 'Hướng dẫn lập trình NestJS.',
		parentCategoryId: null,
	},
	{
		name: 'Tin Tức IT',
		slug: 'tin-tuc-it',
		description: 'Thông tin cập nhật về thị trường và sự kiện IT.',
	},
	{
		name: 'Linh Kiện Máy Tính', // << THÊM MỚI dựa trên defaultPostsData
		slug: 'linh-kien-may-tinh',
		description: 'Các bài viết, đánh giá về linh kiện máy tính như CPU, GPU, RAM, Mainboard, SSD, v.v.',
	},
	{
		name: 'Phần Cứng Máy Tính', // << THÊM MỚI (ví dụ, có thể gộp với Linh Kiện)
		slug: 'hardware', // Slug 'hardware' được dùng trong tagIds của posts
		description: 'Thông tin chung về phần cứng máy tính.',
	},
	{
		name: 'Đánh Giá Sản Phẩm', // << THÊM MỚI (ví dụ)
		slug: 'reviews', // Slug 'reviews' được dùng trong tagIds của posts
		description: 'Các bài đánh giá chi tiết về sản phẩm công nghệ.',
	},
];
