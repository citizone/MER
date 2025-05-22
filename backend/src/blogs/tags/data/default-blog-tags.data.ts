import { CreateBlogTagDto } from '@blogs-tags/dto/create-blog-tag.dto';

export const defaultBlogTagsData: CreateBlogTagDto[] = [
	{ name: 'JavaScript', slug: 'javascript', description: 'Các bài viết về ngôn ngữ lập trình JavaScript.' },
	{ name: 'TypeScript', slug: 'typescript', description: 'Sử dụng TypeScript để phát triển ứng dụng mạnh mẽ.' },
	{ name: 'Node.js', slug: 'nodejs', description: 'Xây dựng ứng dụng backend với Node.js.' },
	{ name: 'NestJS', slug: 'nestjs', description: 'Framework NestJS cho Node.js.' },
	{ name: 'React', slug: 'react', description: 'Thư viện UI React cho frontend.' },
	{ name: 'Angular', slug: 'angular', description: 'Framework Angular cho frontend.' },
	{ name: 'Database', slug: 'database', description: 'Các chủ đề liên quan đến cơ sở dữ liệu.' },
	{ name: 'API', slug: 'api', description: 'Thiết kế và phát triển API.' },
	{ name: 'DevOps', slug: 'devops', description: 'Thực hành và công cụ DevOps.' },
	{ name: 'Tutorial', slug: 'tutorial', description: 'Các bài hướng dẫn.' },
];
