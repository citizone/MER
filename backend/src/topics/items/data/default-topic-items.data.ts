import { CreateTopicItemDto, TopicItemStatus } from '@topics-topics/dto/create-topic-item.dto';

/**
 * LƯU Ý:
 * - topicCategoryId: Nên là SLUG của TopicCategory.
 * Trong TopicItemsSeederService, bạn sẽ tìm ID thực tế của category dựa trên slug này.
 * - authorId: Tạm thời có thể để trống hoặc dùng một UUID giả định.
 */
export const defaultTopicItemsData: CreateTopicItemDto[] = [
	{
		title: '5 Bước Để Quản Lý Thời Gian Hiệu Quả Hơn Mỗi Ngày',
		slug: '5-buoc-quan-ly-thoi-gian-hieu-qua',
		content: '<p>Quản lý thời gian là một kỹ năng quan trọng không thể thiếu trong công việc và cuộc sống. Bài viết này sẽ giới thiệu 5 bước đã được chứng minh để bạn làm chủ thời gian của mình.</p><h3>Bước 1: Lên Kế Hoạch Chi Tiết</h3><p>Hãy bắt đầu mỗi ngày hoặc mỗi tuần bằng việc liệt kê các công việc cần làm và sắp xếp chúng theo thứ tự ưu tiên.</p><h3>Bước 2: Loại Bỏ Sự Sao Lãng</h3><p>Tắt thông báo không cần thiết, tạo không gian làm việc yên tĩnh...</p><h3>Bước 3: Áp Dụng Kỹ Thuật Pomodoro</h3><p>Làm việc tập trung trong 25 phút, sau đó nghỉ ngắn 5 phút...</p><h3>Bước 4: Học Cách Nói "Không"</h3><p>Đừng ôm đồm quá nhiều việc. Hãy biết từ chối những yêu cầu không phù hợp hoặc không quan trọng.</p><h3>Bước 5: Đánh Giá và Điều Chỉnh</h3><p>Cuối mỗi ngày, hãy xem lại những gì bạn đã làm được và điều chỉnh kế hoạch cho ngày tiếp theo.</p>',
		excerpt: 'Học cách làm chủ thời gian của bạn với 5 bước đơn giản, giúp tăng năng suất và giảm căng thẳng trong công việc cũng như cuộc sống hàng ngày.',
		topicCategoryId: 'ky-nang-mem', // Slug của TopicCategory "Kỹ Năng Mềm"
		authorId: 'user-uuid-author-1', // Placeholder
		status: TopicItemStatus.PUBLISHED,
		publishedAt: new Date('2025-05-01T08:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/FFCA28/000000?text=QuanLyThoiGian',
		isFeatured: true,
		sortOrder: 1,
		meta: { 'tags': 'quản lý thời gian, năng suất, kỹ năng mềm', 'estimated_read_time': '7 phút' },
	},
	{
		title: 'Giới Thiệu về Trí Tuệ Nhân Tạo (AI) cho Người Mới Bắt Đầu',
		slug: 'gioi-thieu-ai-cho-nguoi-moi',
		content: '<p>Trí Tuệ Nhân Tạo (AI) đang ngày càng trở nên phổ biến và có những tác động to lớn đến mọi mặt của đời sống. Vậy AI là gì? Nó hoạt động như thế nào và có những ứng dụng nào đáng chú ý?</p><h3>AI là gì?</h3><p>AI là viết tắt của Artificial Intelligence, là lĩnh vực khoa học máy tính nhằm tạo ra các hệ thống có khả năng thực hiện các nhiệm vụ mà thông thường đòi hỏi trí thông minh của con người.</p><h3>Các loại AI chính:</h3><ul><li>AI Hẹp (Narrow AI)</li><li>AI Tổng Quát (General AI)</li><li>Siêu Trí Tuệ (Superintelligence)</li></ul><h3>Ứng dụng của AI:</h3><p>Trợ lý ảo, xe tự lái, nhận dạng hình ảnh, dịch thuật tự động, y tế, tài chính,...</p>',
		excerpt: 'Một bài viết nhập môn về Trí Tuệ Nhân Tạo, giải thích các khái niệm cơ bản, các loại AI và những ứng dụng tiềm năng của AI trong tương lai.',
		topicCategoryId: 'tri-tue-nhan-tao-ai', // Slug của TopicCategory "Trí Tuệ Nhân Tạo (AI)"
		authorId: 'user-uuid-author-2',
		status: TopicItemStatus.PUBLISHED,
		publishedAt: new Date('2025-04-15T10:30:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/42A5F5/FFFFFF?text=IntroToAI',
		meta: { 'tags': 'AI, trí tuệ nhân tạo, machine learning, công nghệ', 'estimated_read_time': '10 phút' },
	},
	{
		title: 'Cách Xây Dựng Mục Tiêu SMART để Đạt Được Thành Công',
		slug: 'xay-dung-muc-tieu-smart',
		content: '<p>Phương pháp SMART giúp bạn đặt ra những mục tiêu cụ thể, đo lường được, khả thi, liên quan và có thời hạn. Đây là công cụ mạnh mẽ để biến ước mơ thành hiện thực.</p><p>S - Specific (Cụ thể)</p><p>M - Measurable (Đo lường được)</p><p>A - Achievable (Khả thi)</p><p>R - Relevant (Liên quan)</p><p>T - Time-bound (Có thời hạn)</p>',
		excerpt: 'Tìm hiểu cách thiết lập mục tiêu theo phương pháp SMART (Specific, Measurable, Achievable, Relevant, Time-bound) để tăng cơ hội thành công.',
		topicCategoryId: 'ky-nang-mem', // Giả sử category slug 'phat-trien-ban-than' đã được đổi/hoặc dùng 'ky-nang-mem'
		authorId: 'user-uuid-author-1',
		status: TopicItemStatus.DRAFT, // Bản nháp
		featuredImageUrl: 'https://placehold.co/1200x630/8D6E63/FFFFFF?text=SMARTGoals',
		meta: { 'tags': 'mục tiêu, SMART, phát triển bản thân, kế hoạch', 'estimated_read_time': '6 phút' },
	},
	// Thêm các mục chủ đề mới
	{
		title: 'Nguyên Tắc Vàng Trong Quản Lý Tài Chính Cá Nhân',
		slug: 'nguyen-tac-vang-quan-ly-tai-chinh-ca-nhan',
		content: '<p>Quản lý tài chính cá nhân thông minh là chìa khóa dẫn đến tự do tài chính. Hãy cùng khám phá các nguyên tắc cốt lõi.</p><ol><li>Theo dõi chi tiêu</li><li>Lập ngân sách</li><li>Tạo quỹ khẩn cấp</li><li>Đầu tư sớm</li><li>Tránh nợ xấu</li></ol>',
		excerpt: 'Nắm vững các nguyên tắc cơ bản để quản lý dòng tiền, tiết kiệm và đầu tư hiệu quả cho một tương lai tài chính vững chắc.',
		topicCategoryId: 'tai-chinh-ca-nhan',
		authorId: 'user-uuid-author-3',
		status: TopicItemStatus.PUBLISHED,
		publishedAt: new Date('2025-05-10T09:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/66BB6A/FFFFFF?text=TaiChinhCaNhan',
		isFeatured: true,
		sortOrder: 2,
		meta: { 'tags': 'tài chính cá nhân, tiết kiệm, đầu tư, quản lý tiền', 'estimated_read_time': '8 phút' },
	},
	{
		title: '7 Thói Quen Hàng Ngày Để Cải Thiện Sức Khỏe Tinh Thần',
		slug: '7-thoi-quen-cai-thien-suc-khoe-tinh-than',
		content: '<p>Sức khỏe tinh thần cũng quan trọng như sức khỏe thể chất. Dưới đây là 7 thói quen bạn có thể áp dụng.</p><ul><li>Thiền định</li><li>Tập thể dục đều đặn</li><li>Ngủ đủ giấc</li><li>Kết nối với người khác</li><li>Dành thời gian cho sở thích</li><li>Viết nhật ký</li><li>Học cách biết ơn</li></ul>',
		excerpt: 'Khám phá những thói quen đơn giản nhưng hiệu quả giúp bạn nuôi dưỡng một tinh thần khỏe mạnh và tích cực hơn mỗi ngày.',
		topicCategoryId: 'suc-khoe-tinh-than',
		authorId: 'user-uuid-author-2',
		status: TopicItemStatus.PUBLISHED,
		publishedAt: new Date('2025-05-18T14:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/FFEE58/000000?text=SucKhoeTinhThan',
		meta: { 'tags': 'sức khỏe tinh thần, thiền, thói quen tốt, self-care', 'estimated_read_time': '7 phút' },
	},
	{
		title: 'Phong Cách Lãnh Đạo Nào Phù Hợp Với Bạn?',
		slug: 'phong-cach-lanh-dao-phu-hop',
		content: '<p>Có nhiều phong cách lãnh đạo khác nhau, mỗi phong cách có ưu và nhược điểm riêng. Hiểu rõ chúng giúp bạn chọn lựa và phát triển phong cách phù hợp nhất.</p><p>Các phong cách phổ biến: Dân chủ, Độc đoán, Tự do, Giao dịch, Chuyển đổi,...</p>',
		excerpt: 'Phân tích các phong cách lãnh đạo phổ biến và cách xác định phong cách nào sẽ giúp bạn dẫn dắt đội nhóm hiệu quả nhất.',
		topicCategoryId: 'lanh-dao-quan-ly',
		authorId: 'user-uuid-author-3',
		status: TopicItemStatus.PUBLISHED,
		publishedAt: new Date('2025-05-22T11:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/7E57C2/FFFFFF?text=PhongCachLanhDao',
		isFeatured: true,
		sortOrder: 0, // Nổi bật lên đầu
		meta: { 'tags': 'lãnh đạo, quản lý, đội nhóm, phong cách lãnh đạo', 'estimated_read_time': '9 phút' },
	},
	{
		title: 'Blockchain và Tương Lai Của Công Nghệ Phi Tập Trung',
		slug: 'blockchain-va-tuong-lai-cong-nghe-phi-tap-trung',
		content: '<p>Blockchain không chỉ là Bitcoin. Công nghệ này có tiềm năng cách mạng hóa nhiều ngành công nghiệp nhờ vào tính minh bạch, bảo mật và phi tập trung của nó.</p>',
		excerpt: 'Tìm hiểu sâu hơn về công nghệ Blockchain, cách hoạt động và những ứng dụng đột phá có thể thay đổi thế giới.',
		topicCategoryId: 'cong-nghe-doi-moi',
		authorId: 'user-uuid-author-4',
		status: TopicItemStatus.PUBLISHED,
		publishedAt: new Date('2025-05-25T08:30:00Z'), // Giả sử hôm nay là 25/05/2025
		featuredImageUrl: 'https://placehold.co/1200x630/26A69A/FFFFFF?text=BlockchainFuture',
		meta: { 'tags': 'blockchain, công nghệ, phi tập trung, cryptocurrency, web3', 'estimated_read_time': '12 phút' },
	},
	{
		title: 'Thiền Định Cho Người Bận Rộn: Chỉ 5 Phút Mỗi Ngày',
		slug: 'thien-dinh-5-phut-cho-nguoi-ban-ron',
		content: '<p>Bạn nghĩ mình không có thời gian để thiền? Bài viết này sẽ hướng dẫn bạn cách thực hành thiền chỉ với 5 phút mỗi ngày để giảm căng thẳng và tăng sự tập trung.</p>',
		excerpt: 'Hướng dẫn thiền nhanh 5 phút dành cho những người có lịch trình bận rộn, giúp tìm lại sự bình yên và tập trung.',
		topicCategoryId: 'suc-khoe-tinh-than',
		authorId: 'user-uuid-author-1',
		status: TopicItemStatus.ARCHIVED, // Mục đã cũ, lưu trữ lại
		publishedAt: new Date('2024-11-10T00:00:00Z'),
		featuredImageUrl: 'https://placehold.co/1200x630/BDBDBD/000000?text=Thien5Phut',
		meta: { 'tags': 'thiền, mindfulness, giảm stress, sức khỏe', 'estimated_read_time': '4 phút' },
	},
];
