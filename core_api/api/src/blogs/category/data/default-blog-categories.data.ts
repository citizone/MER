import { CreateBlogCategoryDto } from '@blogs-categories/dto/create-blog-category.dto'; // Đảm bảo đường dẫn này đúng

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
		'name': 'Máy Tính Để Bàn',
		'slug': 'may-tinh-de-ban',
		'description': 'Khám phá các dòng máy tính để bàn (PC) mạnh mẽ cho công việc, học tập và giải trí, bao gồm máy bộ, PC gaming và máy trạm chuyên nghiệp.',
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
	{
		name: 'Laptop', // << THÊM MỚI
		slug: 'laptop',
		description: 'Đánh giá, tin tức và hướng dẫn về các dòng laptop mới nhất, từ ultrabook mỏng nhẹ đến laptop gaming cấu hình cao.',
		parentCategoryId: 'hardware', // Làm con của Phần Cứng Máy Tính
	},
	{
		name: 'Đánh Giá Sản Phẩm',
		slug: 'reviews', // Slug 'reviews' được dùng trong tagIds của posts
		description: 'Các bài đánh giá chi tiết, khách quan về các sản phẩm công nghệ, phần mềm và dịch vụ mới trên thị trường.',
		parentCategoryId: null,
	},
	{
		name: 'Tư Vấn Chọn Mua', // << THÊM MỚI
		slug: 'tu-van-chon-mua',
		description: 'Bài viết tư vấn, so sánh và hướng dẫn chọn mua các sản phẩm công nghệ, điện tử, giúp bạn đưa ra quyết định thông minh phù hợp với nhu cầu và ngân sách.',
		parentCategoryId: null,
	},
	{
		name: 'An Ninh Mạng', // << THÊM MỚI
		slug: 'an-ninh-mang',
		description: 'Kiến thức, mẹo và tin tức về an ninh mạng, bảo mật dữ liệu cá nhân và doanh nghiệp, giúp bạn an toàn hơn trong thế giới số.',
		parentCategoryId: null,
	},
	{
		name: 'Phần Cứng Máy Tính',
		slug: 'hardware',
		description: 'Thông tin, đánh giá và hướng dẫn về các thành phần phần cứng máy tính, từ PC, laptop đến các linh kiện.',
	},
	{
		name: 'Máy Tính Để Bàn',
		slug: 'may-tinh-de-ban',
		description: 'Khám phá các dòng máy tính để bàn (PC) mạnh mẽ cho công việc, học tập và giải trí, bao gồm máy bộ, PC gaming và máy trạm chuyên nghiệp.',
		parentCategoryId: 'hardware', // Làm con của Phần Cứng Máy Tính
	},
	{
		name: 'Laptop',
		slug: 'laptop',
		description: 'Đánh giá, tin tức và hướng dẫn về các dòng laptop mới nhất, từ ultrabook mỏng nhẹ đến laptop gaming cấu hình cao.',
		parentCategoryId: 'hardware', // Làm con của Phần Cứng Máy Tính
	},
	{
		name: 'Linh Kiện Máy Tính',
		slug: 'linh-kien-may-tinh',
		description: 'Các bài viết, đánh giá chi tiết về linh kiện máy tính như CPU, GPU, RAM, Mainboard, SSD, nguồn, vỏ case và các phụ kiện khác.',
		parentCategoryId: 'hardware', // Làm con của Phần Cứng Máy Tính
	},
	{
		name: 'Thiết Bị Di Động', // << THÊM MỚI
		slug: 'thiet-bi-di-dong',
		description: 'Tin tức, đánh giá, thủ thuật và hướng dẫn chọn mua các thiết bị di động như smartphones, tablets, wearables.',
	},
	{
		name: 'Phát Triển Di Động',
		slug: 'phat-trien-di-dong',
		description: 'Bài viết về lập trình và phát triển ứng dụng cho các nền tảng di động như iOS và Android, bao gồm cả native và cross-platform.',
		parentCategoryId: 'thiet-bi-di-dong', // Làm con của Thiết Bị Di Động
	},
	{
		name: 'Điện Toán Đám Mây', // << THÊM MỚI
		slug: 'dien-toan-dam-may',
		description: 'Bài viết, hướng dẫn và tin tức về các công nghệ điện toán đám mây (Cloud Computing) như AWS, Azure, Google Cloud và các giải pháp liên quan.',
	},
	{
		name: 'Trí Tuệ Nhân Tạo (AI/ML)', // << THÊM MỚI
		slug: 'tri-tue-nhan-tao-hoc-may',
		description: 'Khám phá thế giới Trí Tuệ Nhân Tạo (AI) và Học Máy (Machine Learning), các khái niệm, thuật toán và ứng dụng thực tiễn trong đời sống và kinh doanh.',
	},
	{
		name: 'Thực Tế Ảo & Tăng Cường (VR/AR)', // << THÊM MỚI
		slug: 'thuc-te-ao-tang-cuong-vr-ar',
		description: 'Cập nhật xu hướng, công nghệ và ứng dụng của Thực Tế Ảo (VR), Thực Tế Tăng Cường (AR) và Thực Tế Hỗn Hợp (MR).',
	},
];
