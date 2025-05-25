import { CreatePostDto, PostStatus } from '@blogs-posts/dto/create-post.dto';

/**
/**
* LƯU Ý:
* - categoryId: Nên là SLUG của BlogCategory.
* Trong PostsSeederService, bạn sẽ tìm ID thực tế của category dựa trên slug này.
* - tagIds: Nên là mảng các SLUG của BlogTag.
* Trong PostsSeederService, bạn sẽ tìm IDs thực tế của các tags dựa trên slugs này.
* - authorId: Tạm thời có thể để trống hoặc dùng một UUID giả định.
* Nếu có User module, bạn sẽ lấy ID thực tế của user.
 */
export const defaultPostsData: CreatePostDto[] = [
	{
		title: 'Khám Phá Sức Mạnh của NestJS trong Phát Triển Backend',
		slug: 'kham-pha-suc-manh-nestjs',
		content: '<p>NestJS là một framework Node.js mạnh mẽ...</p><h2>Ưu điểm</h2><ul><li>TypeScript</li><li>Module hóa</li></ul>',
		excerpt: 'Tìm hiểu về NestJS, một framework Node.js hiện đại cho các ứng dụng server-side hiệu quả và có khả năng mở rộng.',
		categoryId: 'lap-trinh-web', // Matches 'Lập Trình Web'
		tagIds: ['nestjs', 'nodejs', 'typescript', 'api', 'backend'],
		authorId: 'user-uuid-placeholder-1',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-05-20T10:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/3F51B5/FFFFFF?text=NestJSBackend',
		meta: { views: 150, likes: 25 },
	},
	{
		title: 'Hướng Dẫn Tạo REST API với NestJS và TypeORM',
		slug: 'rest-api-nestjs-typeorm',
		content: '<p>Trong bài viết này, chúng ta sẽ từng bước xây dựng một REST API...</p>',
		excerpt: 'Một hướng dẫn chi tiết cách xây dựng RESTful API sử dụng NestJS kết hợp với TypeORM để tương tác cơ sở dữ liệu.',
		categoryId: 'nestjs-tutorials', // Matches 'NestJS Tutorials'
		tagIds: ['nestjs', 'tutorial', 'api', 'typeorm', 'database'],
		authorId: 'user-uuid-placeholder-2',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-05-21T14:30:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/4CAF50/FFFFFF?text=NestJSTypeORM',
		meta: { views: 220, likes: 30 },
	},
	{
		title: 'Tối Ưu Hóa Hiệu Năng Ứng Dụng Node.js',
		slug: 'toi-uu-hoa-hieu-nang-nodejs',
		content: '<p>Các kỹ thuật và công cụ để tối ưu hiệu năng cho ứng dụng Node.js của bạn...</p>',
		excerpt: 'Khám phá các phương pháp và best practices để cải thiện tốc độ và khả năng mở rộng của ứng dụng Node.js.',
		categoryId: 'lap-trinh-web', // Matches 'Lập Trình Web', could also be 'cong-nghe-moi'
		tagIds: ['nodejs', 'performance', 'devops', 'backend'],
		authorId: 'user-uuid-placeholder-1',
		status: PostStatus.DRAFT,
		featuredImageUrl: 'https://placehold.co/1200x630/FF9800/FFFFFF?text=NodePerformance',
	},
	{
		title: 'Top 5 Laptop Đồ Họa Đáng Mua Nhất Năm 2025',
		slug: 'top-5-laptop-do-hoa-2025',
		content: '<p>Đánh giá chi tiết các mẫu laptop mạnh mẽ nhất dành cho dân thiết kế đồ họa và biên tập video trong năm 2025.</p>',
		excerpt: 'Bạn đang tìm kiếm laptop đồ họa? Khám phá ngay 5 lựa chọn hàng đầu với hiệu năng vượt trội và màn hình sắc nét.',
		categoryId: 'laptop', // Matches 'Laptop' (child of 'hardware')
		tagIds: ['laptop', 'do-hoa', 'reviews', 'cong-nghe-moi', 'tu-van-chon-mua'],
		authorId: 'user-uuid-placeholder-3',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-04-10T09:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/8BC34A/FFFFFF?text=LaptopDoHoa2025',
		meta: { views: 120, likes: 15 },
	},
	{
		title: 'Hướng Dẫn Tự Build PC Gaming Từ A Đến Z Cho Người Mới',
		slug: 'huong-dan-build-pc-gaming-cho-nguoi-moi',
		content: '<p>Từng bước chi tiết giúp bạn tự tay lắp ráp một bộ PC gaming ưng ý, từ chọn linh kiện đến cài đặt.</p>',
		excerpt: 'Muốn tự build PC gaming nhưng chưa biết bắt đầu từ đâu? Bài viết này sẽ hướng dẫn bạn tất cả!',
		categoryId: 'tutorials', // Matches 'Tutorials'
		tagIds: ['pc-building', 'gaming-pc', 'linh-kien-may-tinh', 'tutorial', 'hardware'],
		authorId: 'user-uuid-placeholder-4',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-04-15T11:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/FF5722/FFFFFF?text=BuildPCGaming',
		meta: { views: 350, likes: 45 },
	},
	{
		title: 'So Sánh CPU Intel Gen 14 và AMD Ryzen 8000 Series: Ai Là Vua Hiệu Năng?',
		slug: 'so-sanh-cpu-intel-14th-vs-amd-ryzen-8000',
		content: '<p>Phân tích sâu về kiến trúc, hiệu năng chơi game và làm việc của hai dòng CPU đầu bảng từ Intel và AMD.</p>',
		excerpt: 'Intel Gen 14 hay AMD Ryzen 8000? Đâu là lựa chọn CPU tối ưu cho nhu cầu của bạn? Cùng tìm hiểu.',
		categoryId: 'linh-kien-may-tinh', // Matches 'Linh Kiện Máy Tính' (child of 'hardware')
		tagIds: ['cpu', 'intel', 'amd', 'ryzen', 'hardware', 'reviews', 'cong-nghe-moi'],
		authorId: 'user-uuid-placeholder-1',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-04-20T14:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/00BCD4/FFFFFF?text=CPUComparison',
		meta: { views: 420, likes: 60 },
	},
	{
		title: 'Card Đồ Họa NVIDIA RTX 5000 Series: Những Điều Cần Biết',
		slug: 'nvidia-rtx-5000-series-preview',
		content: '<p>Tổng hợp tin đồn, rò rỉ và những kỳ vọng về thế hệ card đồ họa tiếp theo từ NVIDIA.</p>',
		excerpt: 'RTX 5000 series hứa hẹn mang đến những đột phá gì về hiệu năng và công nghệ? Cập nhật thông tin mới nhất.',
		categoryId: 'linh-kien-may-tinh', // Matches 'Linh Kiện Máy Tính' (child of 'hardware')
		tagIds: ['gpu', 'nvidia', 'rtx-5000', 'hardware', 'tin-tuc-it', 'cong-nghe-moi'],
		authorId: 'user-uuid-placeholder-2',
		status: PostStatus.DRAFT,
		featuredImageUrl: 'https://placehold.co/1200x630/76B900/FFFFFF?text=RTX5000Series',
	},
	{
		title: 'Cách Chọn RAM Phù Hợp Cho Máy Tính Của Bạn',
		slug: 'cach-chon-ram-phu-hop',
		content: '<p>DDR4 hay DDR5? Dung lượng bao nhiêu là đủ? Tốc độ bus quan trọng thế nào? Tất cả sẽ được giải đáp.</p>',
		excerpt: 'Đừng để việc chọn RAM làm khó bạn. Hướng dẫn chi tiết giúp bạn đưa ra lựa chọn thông minh cho PC hoặc laptop.',
		categoryId: 'tutorials', // Matches 'Tutorials', could also be 'linh-kien-may-tinh' or 'tu-van-chon-mua'
		tagIds: ['ram', 'linh-kien-may-tinh', 'hardware', 'pc-building', 'tutorial', 'tu-van-chon-mua'],
		authorId: 'user-uuid-placeholder-3',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-03-25T10:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/9C27B0/FFFFFF?text=ChonRAMPC',
		meta: { views: 180, likes: 22 },
	},
	{
		title: 'SSD NVMe PCIe 5.0: Tốc Độ Lưu Trữ Của Tương Lai',
		slug: 'ssd-nvme-pcie-5',
		content: '<p>Khám phá công nghệ SSD NVMe PCIe 5.0 mới nhất và những lợi ích vượt trội mà nó mang lại cho hệ thống của bạn.</p>',
		excerpt: 'Tốc độ đọc ghi siêu nhanh, PCIe 5.0 đang định nghĩa lại chuẩn mực lưu trữ. Tìm hiểu ngay!',
		categoryId: 'linh-kien-may-tinh', // Matches 'Linh Kiện Máy Tính' (child of 'hardware')
		tagIds: ['ssd', 'nvme', 'pcie5', 'hardware', 'storage', 'cong-nghe-moi'],
		authorId: 'user-uuid-placeholder-4',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-03-10T16:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/009688/FFFFFF?text=PCIe5SSD',
		meta: { views: 250, likes: 35 },
	},
	{
		title: 'Đánh Giá Laptop Ultrabook 2025: Mỏng Nhẹ và Mạnh Mẽ',
		slug: 'danh-gia-laptop-ultrabook-2025',
		content: '<p>Những mẫu ultrabook nổi bật nhất năm 2025, cân bằng giữa tính di động, thiết kế và hiệu năng.</p>',
		excerpt: 'Tìm kiếm sự hoàn hảo giữa tính di động và sức mạnh? Đừng bỏ qua bài đánh giá các ultrabook hàng đầu này.',
		categoryId: 'laptop', // Matches 'Laptop' (child of 'hardware'), could also be 'reviews'
		tagIds: ['laptop', 'ultrabook', 'reviews', 'mong-nhe', 'cong-nghe-moi'],
		authorId: 'user-uuid-placeholder-1',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-02-20T08:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/607D8B/FFFFFF?text=Ultrabook2025',
		meta: { views: 300, likes: 40 },
	},
	{
		title: 'Màn Hình Gaming: Tần Số Quét Cao Có Thực Sự Cần Thiết?',
		slug: 'man-hinh-gaming-tan-so-quet',
		content: '<p>Phân tích vai trò của tần số quét (Hz) đối với trải nghiệm chơi game và liệu bạn có cần đầu tư vào màn hình 144Hz, 240Hz hay cao hơn.</p>',
		excerpt: '144Hz, 240Hz, hay thậm chí 360Hz? Tần số quét màn hình nào là phù hợp cho bạn để chiến game mượt mà?',
		categoryId: 'linh-kien-may-tinh', // Matches 'Linh Kiện Máy Tính' (child of 'hardware'), could also be 'reviews'
		tagIds: ['man-hinh', 'gaming', 'hardware', 'tan-so-quet', 'reviews'],
		authorId: 'user-uuid-placeholder-2',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-02-15T13:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/F44336/FFFFFF?text=GamingMonitorHz',
		meta: { views: 280, likes: 38 },
	},
	{
		title: 'Hướng Dẫn Vệ Sinh và Bảo Dưỡng Laptop Đúng Cách',
		slug: 've-sinh-bao-duong-laptop',
		content: '<p>Giữ cho chiếc laptop yêu quý của bạn luôn sạch sẽ và hoạt động bền bỉ với các bước vệ sinh và bảo dưỡng đơn giản tại nhà.</p>',
		excerpt: 'Laptop của bạn đang chậm đi và nóng lên? Có thể đã đến lúc cần vệ sinh rồi đấy! Xem ngay hướng dẫn chi tiết.',
		categoryId: 'tutorials', // Matches 'Tutorials'
		tagIds: ['laptop', 'bao-duong', 'tutorial', 'hardware'],
		authorId: 'user-uuid-placeholder-3',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-01-28T10:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/FFEB3B/000000?text=VeSinhLaptop',
		meta: { views: 150, likes: 18 },
	},
	{
		title: 'PC Mini: Giải Pháp Nhỏ Gọn Cho Không Gian Làm Việc Hiện Đại',
		slug: 'pc-mini-giai-phap-nho-gon',
		content: '<p>Khám phá ưu điểm của máy tính mini (Mini PC) và những lựa chọn đáng cân nhắc cho văn phòng hoặc giải trí tại gia.</p>',
		excerpt: 'Nhỏ nhưng có võ! PC Mini đang trở thành xu hướng cho không gian làm việc tối giản và hiệu quả. Tìm hiểu thêm.',
		categoryId: 'may-tinh-de-ban', // Matches 'Máy Tính Để Bàn' (child of 'hardware')
		tagIds: ['mini-pc', 'hardware', 'van-phong', 'htpc', 'cong-nghe-moi'],
		authorId: 'user-uuid-placeholder-4',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-01-15T15:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/795548/FFFFFF?text=MiniPC',
		meta: { views: 200, likes: 28 },
	},
	{
		title: 'Các Lỗi Thường Gặp Khi Build PC và Cách Khắc Phục',
		slug: 'loi-thuong-gap-khi-build-pc',
		content: '<p>Tổng hợp những lỗi phổ biến mà người mới tự build PC hay mắc phải và hướng dẫn cách xử lý hiệu quả.</p>',
		excerpt: 'Tự build PC không khó, nhưng tránh lỗi còn quan trọng hơn. Đọc ngay để quá trình lắp ráp của bạn suôn sẻ!',
		categoryId: 'tutorials', // Matches 'Tutorials'
		tagIds: ['pc-building', 'hardware', 'troubleshooting', 'tutorial'],
		authorId: 'user-uuid-placeholder-1',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-05-01T11:30:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/E91E63/FFFFFF?text=PCBuildErrors',
		meta: { views: 190, likes: 24 },
	},
	{
		title: 'Tương Lai Của Công Nghệ Tản Nhiệt Cho CPU và GPU',
		slug: 'tuong-lai-tan-nhiet-cpu-gpu',
		content: '<p>Từ tản nhiệt khí, tản nhiệt nước AIO đến các giải pháp làm mát bằng chất lỏng tùy chỉnh và những công nghệ mới nổi.</p>',
		excerpt: 'Linh kiện ngày càng mạnh mẽ đòi hỏi giải pháp tản nhiệt hiệu quả hơn. Xu hướng nào sẽ thống trị tương lai?',
		categoryId: 'linh-kien-may-tinh', // Matches 'Linh Kiện Máy Tính' (child of 'hardware'), could also be 'cong-nghe-moi'
		tagIds: ['tan-nhiet', 'cpu-cooler', 'gpu-cooler', 'hardware', 'cong-nghe-moi'],
		authorId: 'user-uuid-placeholder-2',
		status: PostStatus.DRAFT,
		featuredImageUrl: 'https://placehold.co/1200x630/2196F3/FFFFFF?text=CoolingTech',
	},
	{
		title: 'Chọn Mainboard Cho PC: Những Yếu Tố Cần Lưu Ý',
		slug: 'chon-mainboard-cho-pc',
		content: '<p>Chipset, socket, kích thước, khe cắm RAM, cổng kết nối... Hướng dẫn toàn diện giúp bạn chọn bo mạch chủ phù hợp.</p>',
		excerpt: 'Mainboard là xương sống của PC. Đừng bỏ qua những yếu tố quan trọng này khi lựa chọn!',
		categoryId: 'tutorials', // Matches 'Tutorials', could also be 'linh-kien-may-tinh' or 'tu-van-chon-mua'
		tagIds: ['mainboard', 'bo-mach-chu', 'pc-building', 'hardware', 'tutorial', 'tu-van-chon-mua'],
		authorId: 'user-uuid-placeholder-3',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-04-28T09:30:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/FFC107/000000?text=ChonMainboard',
		meta: { views: 210, likes: 29 },
	},
	{
		title: 'Bàn Phím Cơ: Lựa Chọn Switch Nào Cho Bạn?',
		slug: 'ban-phim-co-chon-switch',
		content: '<p>Blue, Red, Brown, Black... Tìm hiểu sự khác biệt giữa các loại switch bàn phím cơ phổ biến để tìm ra lựa chọn hoàn hảo cho nhu cầu gõ và chơi game của bạn.</p>',
		excerpt: 'Mỗi loại switch mang lại một cảm giác gõ khác nhau. Khám phá thế giới switch bàn phím cơ!',
		categoryId: 'linh-kien-may-tinh', // Matches 'Linh Kiện Máy Tính' (child of 'hardware'), could also be 'tu-van-chon-mua'
		tagIds: ['ban-phim-co', 'mechanical-keyboard', 'switch', 'hardware', 'gaming', 'tutorial', 'tu-van-chon-mua'],
		authorId: 'user-uuid-placeholder-4',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-04-05T16:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/8D6E63/FFFFFF?text=KeyboardSwitches',
		meta: { views: 320, likes: 42 },
	},
	{
		title: 'Xu Hướng Laptop Màn Hình Gập: Đột Phá Hay Chỉ Là Nhất Thời?',
		slug: 'laptop-man-hinh-gap-xu-huong',
		content: '<p>Phân tích tiềm năng, ưu nhược điểm và tương lai của dòng laptop với công nghệ màn hình gập độc đáo.</p>',
		excerpt: 'Laptop màn hình gập mang đến sự linh hoạt chưa từng có. Liệu đây có phải là tương lai của máy tính xách tay?',
		categoryId: 'cong-nghe-moi', // Matches 'Công Nghệ Mới', could also be 'laptop' or 'tin-tuc-it'
		tagIds: ['laptop', 'man-hinh-gap', 'foldable', 'cong-nghe-moi', 'tin-tuc-it'],
		authorId: 'user-uuid-placeholder-1',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-03-18T11:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/9E9E9E/FFFFFF?text=FoldableLaptop',
		meta: { views: 270, likes: 33 },
	},
	// 5 bài viết mới - đã được cập nhật categoryId
	{
		title: 'Điện Toán Đám Mây 101: Những Điều Cơ Bản Cần Biết',
		slug: 'dien-toan-dam-may-co-ban',
		content: '<p>Bài viết này giới thiệu về các khái niệm cơ bản của điện toán đám mây như IaaS, PaaS, SaaS, các mô hình triển khai (Public, Private, Hybrid) và lợi ích mà nó mang lại cho doanh nghiệp và người dùng cá nhân.</p><h3>Các Mô Hình Dịch Vụ Chính</h3><ul><li>IaaS (Infrastructure as a Service)</li><li>PaaS (Platform as a Service)</li><li>SaaS (Software as a Service)</li></ul>',
		excerpt: 'Tìm hiểu những kiến thức nền tảng về Điện toán đám mây (Cloud Computing), các mô hình dịch vụ và lợi ích chính.',
		categoryId: 'dien-toan-dam-may', // Matches 'Điện Toán Đám Mây'
		tagIds: ['cloud-computing', 'iaas', 'paas', 'saas', 'cong-nghe-moi', 'kien-thuc-co-ban'],
		authorId: 'user-uuid-placeholder-2',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-05-10T09:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/03A9F4/FFFFFF?text=CloudComputing101',
		meta: { views: 180, likes: 20 },
	},
	{
		title: 'Bảo Vệ Dữ Liệu Cá Nhân Trực Tuyến: 7 Mẹo Không Thể Bỏ Qua',
		slug: 'bao-ve-du-lieu-ca-nhan-online',
		content: '<p>Trong thời đại số, việc bảo vệ thông tin cá nhân trở nên vô cùng quan trọng. Dưới đây là 7 mẹo giúp bạn an toàn hơn khi trực tuyến:</p><ol><li>Sử dụng mật khẩu mạnh và duy nhất.</li><li>Kích hoạt xác thực hai yếu tố (2FA).</li><li>Cẩn thận với các email và liên kết lừa đảo (phishing).</li><li>Thường xuyên cập nhật phần mềm.</li><li>Sử dụng VPN khi truy cập Wi-Fi công cộng.</li><li>Kiểm tra quyền riêng tư trên mạng xã hội.</li><li>Sao lưu dữ liệu quan trọng.</li></ol>',
		excerpt: '7 mẹo thiết thực giúp bạn tăng cường bảo mật thông tin cá nhân và tránh các rủi ro khi hoạt động trên không gian mạng.',
		categoryId: 'an-ninh-mang', // Matches 'An Ninh Mạng', could also be 'tutorials'
		tagIds: ['cybersecurity', 'an-toan-thong-tin', 'bao-mat', 'tutorial', 'privacy'],
		authorId: 'user-uuid-placeholder-3',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-05-15T14:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/FF5252/FFFFFF?text=CyberSecurityTips',
		meta: { views: 250, likes: 35 },
	},
	{
		title: 'Trí Tuệ Nhân Tạo (AI) và Học Máy (ML): Khái Niệm và Ứng Dụng Thực Tiễn',
		slug: 'ai-ml-khai-niem-ung-dung',
		content: '<p>AI và ML không còn là khái niệm xa vời mà đã len lỏi vào mọi mặt của đời sống, từ trợ lý ảo, xe tự lái đến các hệ thống gợi ý sản phẩm. Bài viết này sẽ giúp bạn hiểu rõ hơn về chúng.</p><h2>AI vs ML</h2><p>AI là một lĩnh vực rộng lớn, trong khi ML là một nhánh của AI...</p>',
		excerpt: 'Giải thích dễ hiểu về Trí tuệ nhân tạo (AI) và Học máy (Machine Learning) cùng những ứng dụng nổi bật trong cuộc sống hiện đại.',
		categoryId: 'tri-tue-nhan-tao-hoc-may', // Matches 'Trí Tuệ Nhân Tạo (AI/ML)'
		tagIds: ['ai', 'machine-learning', 'artificial-intelligence', 'cong-nghe-moi', 'tuong-lai', 'kien-thuc-co-ban'],
		authorId: 'user-uuid-placeholder-4',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-05-05T10:30:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/673AB7/FFFFFF?text=AIandML',
		meta: { views: 310, likes: 48 },
	},
	{
		title: 'Hướng Dẫn Chọn Mua Smartphone Phù Hợp Nhu Cầu Năm 2025',
		slug: 'chon-mua-smartphone-2025',
		content: '<p>Thị trường smartphone vô cùng đa dạng. Để chọn được chiếc điện thoại ưng ý, bạn cần cân nhắc các yếu tố như ngân sách, hệ điều hành, camera, hiệu năng và thời lượng pin. </p><h3>Các yếu tố cần xem xét:</h3><ul><li>Ngân sách</li><li>Hệ điều hành (iOS vs Android)</li><li>Kích thước màn hình và chất lượng hiển thị</li><li>Camera</li><li>Hiệu năng và RAM</li><li>Thời lượng pin</li><li>Thương hiệu và chính sách bảo hành</li></ul>',
		excerpt: 'Đừng mua smartphone theo trào lưu! Bài viết này cung cấp các tiêu chí quan trọng giúp bạn chọn được chiếc điện thoại tốt nhất cho mình.',
		categoryId: 'tu-van-chon-mua', // Matches 'Tư Vấn Chọn Mua', could also be 'thiet-bi-di-dong' or 'tutorials'
		tagIds: ['smartphone', 'mobile', 'reviews', 'huong-dan-mua-sam', 'cong-nghe-moi', 'android', 'ios', 'thiet-bi-di-dong'],
		authorId: 'user-uuid-placeholder-1',
		status: PostStatus.PUBLISHED,
		publishedAt: new Date('2025-04-25T16:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/4DD0E1/000000?text=SmartphoneGuide2025',
		meta: { views: 280, likes: 30 },
	},
	{
		title: 'Thực Tế Ảo (VR) và Thực Tế Tăng Cường (AR): Tương Lai Nào Đang Chờ Đón?',
		slug: 'tuong-lai-vr-ar',
		content: '<p>VR và AR đang dần thay đổi cách chúng ta tương tác với thế giới số, từ giải trí, giáo dục đến công nghiệp. Tương lai của chúng sẽ còn bùng nổ hơn nữa với sự phát triển của Metaverse và các thiết bị đeo thông minh.</p>',
		excerpt: 'VR và AR không chỉ dừng lại ở game. Khám phá tiềm năng vô hạn và những xu hướng phát triển của hai công nghệ đột phá này.',
		categoryId: 'thuc-te-ao-tang-cuong-vr-ar', // Matches 'Thực Tế Ảo & Tăng Cường (VR/AR)'
		tagIds: ['vr', 'ar', 'virtual-reality', 'augmented-reality', 'metaverse', 'cong-nghe-moi', 'tin-tuc-it', 'tuong-lai'],
		authorId: 'user-uuid-placeholder-2',
		status: PostStatus.DRAFT,
		featuredImageUrl: 'https://placehold.co/1200x630/AFB42B/000000?text=FutureOfVRAR',
	},
];