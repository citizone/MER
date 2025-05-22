import { CreateBlogCategoryDto } from '@blogs-categories/dto/create-blog-category.dto';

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
		parentCategoryId: null, // Danh mục gốc
	},
	{
		name: 'NestJS Tutorials',
		slug: 'nestjs-tutorials',
		description: 'Hướng dẫn lập trình NestJS.',
		// Sẽ cần logic trong seeder để gán parentId nếu muốn tạo cây danh mục
		// Ví dụ: parentName: 'Tutorials' (logic seeder sẽ tìm ID của 'Tutorials' rồi gán)
		// Hoặc là seed 2 lần: lần 1 seed các category gốc, lần 2 seed category con.
	},
	{
		name: 'Tin Tức IT',
		slug: 'tin-tuc-it',
		description: 'Thông tin cập nhật về thị trường và sự kiện IT.',
	},
];
