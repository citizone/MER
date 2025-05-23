import { CreateReviewDto, ReviewStatus } from '@ecommerce-reviews/dto/create-review.dto';

/**
 * LƯU Ý:
 * - productSku: SKU của Product. Trong ReviewsSeederService, bạn sẽ tìm ID thực tế của product dựa trên SKU này.
 * - userId: Tạm thời có thể để trống hoặc dùng một UUID giả định.
 * Nếu có User module, bạn sẽ lấy ID thực tế của user.
 */
export const defaultReviewsData: Omit<CreateReviewDto, 'productId'>[] & { productSku: string }[] = [
	{
		productSku: 'ATN-BSC-CT-001', // SKU của 'Áo Thun Nam Basic Cổ Tròn'
		// userId: 'user-uuid-placeholder-1',
		reviewerName: 'Khách Hàng A',
		reviewerEmail: 'customera@example.com',
		rating: 5,
		title: 'Tuyệt vời!',
		comment: 'Áo chất liệu tốt, mặc mát, form đẹp. Sẽ ủng hộ shop tiếp.',
		status: ReviewStatus.APPROVED,
	},
	{
		productSku: 'ATN-BSC-CT-001', // Thêm một review nữa cho cùng sản phẩm
		reviewerName: 'Người Mua B',
		reviewerEmail: 'buyerb@example.com',
		rating: 4,
		title: 'Khá ổn',
		comment: 'Giá cả hợp lý, chất lượng tạm được. Giao hàng hơi chậm một chút.',
		status: ReviewStatus.APPROVED,
	},
	{
		productSku: 'QJN-SKN-FT-002', // SKU của 'Quần Jeans Nữ Skinny Fit'
		userId: 'user-uuid-placeholder-2', // Giả sử user này tồn tại
		reviewerName: 'Chị Trang', // Có thể có cả userId và reviewerName nếu muốn ghi đè tên hiển thị
		reviewerEmail: 'trangpham@example.com',
		rating: 5,
		title: 'Rất ưng ý!',
		comment: 'Quần jeans co giãn tốt, mặc tôn dáng. Màu sắc như hình. Shop tư vấn nhiệt tình.',
		status: ReviewStatus.APPROVED,
	},
	{
		productSku: 'LAP-ROG-G16-I9-4070', // SKU của 'Laptop Gaming ROG Strix G16'
		reviewerName: 'Gamer Pro',
		reviewerEmail: 'gamerpro@example.com',
		rating: 4, // Sửa rating thành 4
		title: 'Hiệu năng tốt nhưng cần cải thiện tản nhiệt', // Sửa title
		comment: 'Hiệu năng mạnh mẽ cho các tựa game mới nhất, màn hình đẹp. Tuy nhiên, máy khá nóng khi chơi game nặng trong thời gian dài. Thiết kế hầm hố, đèn LED ấn tượng.',
		status: ReviewStatus.PENDING, // Chờ duyệt
	},
	// Thêm review mới
	{
		productSku: 'TNB-X5-PRO', // SKU của 'Tai Nghe Bluetooth Không Dây X5'
		reviewerName: 'Tín Đồ Âm Nhạc',
		reviewerEmail: 'musiclover@example.com',
		rating: 5,
		title: 'Âm thanh chất lượng cao!',
		comment: 'Tai nghe chống ồn tốt, bass sâu, pin trâu. Rất đáng tiền cho một sản phẩm không dây.',
		status: ReviewStatus.APPROVED,
	},
	{
		productSku: 'CPU-INTEL-13700K', // SKU của 'CPU Intel Core i7-13700K'
		userId: 'user-uuid-placeholder-3',
		reviewerName: 'Dân IT',
		reviewerEmail: 'itguy@example.com',
		rating: 5,
		title: 'CPU mạnh mẽ cho công việc',
		comment: 'Nâng cấp lên CPU này thấy hiệu năng cải thiện rõ rệt khi làm việc đa nhiệm và render video. Nhiệt độ ổn định với tản nhiệt tốt.',
		status: ReviewStatus.APPROVED,
	},
	{
		productSku: 'PC-ACER-PO5000-I7-4070TI', // SKU của 'PC Gaming Predator Orion 5000'
		reviewerName: 'StreamerX',
		reviewerEmail: 'streamerx@example.com',
		rating: 4,
		title: 'Cỗ máy chiến game thực thụ',
		comment: 'PC này cân tốt mọi game AAA ở max setting. Thiết kế case đẹp, LED RGB đồng bộ. Chỉ có điều giá hơi cao một chút.',
		status: ReviewStatus.APPROVED,
	},
	{
		productSku: 'MAC-AIR-M2-13-256', // SKU của 'MacBook Air M2 13 inch'
		reviewerName: 'Doanh Nhân Trẻ',
		reviewerEmail: 'youngentrepreneur@example.com',
		rating: 5,
		title: 'Hoàn hảo cho công việc di động',
		comment: 'MacBook Air M2 mỏng nhẹ, pin cực lâu, hiệu năng đủ dùng cho các tác vụ văn phòng và duyệt web. Màn hình Retina rất đẹp.',
		status: ReviewStatus.APPROVED,
	},
	{
		productSku: 'SSD-SS-980PRO-1TB', // SKU của 'SSD Samsung 980 PRO 1TB NVMe PCIe 4.0'
		reviewerName: 'Người dùng nâng cấp',
		reviewerEmail: 'upgrader@example.com',
		rating: 5,
		title: 'Tốc độ không thể tin được!',
		comment: 'Sau khi nâng cấp lên SSD này, máy tính khởi động và mở ứng dụng nhanh hơn hẳn. Rất đáng đầu tư.',
		status: ReviewStatus.APPROVED,
	}
];
