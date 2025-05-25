import {
	CreateTransactionDto,
	TransactionStatus,
	TransactionType,
} from '@payments-transaction/dto/create-transaction.dto';

/**
 * LƯU Ý:
 * - orderId, invoiceId, userId: Nên là các UUID thực tế của các bản ghi đã được seed.
 * Trong TransactionsSeederService, bạn sẽ cần logic để lấy các ID này nếu cần,
 * hoặc dùng các ID placeholder nếu bạn biết trước.
 *
 * Để đơn giản, ở đây sẽ dùng các UUID placeholder cho orderId/invoiceId
 * và EMAIL của khách hàng làm PLACEHOLDER cho userId.
 * Các PLACEHOLDER_ORDER_ID_X và EMAIL_PLACEHOLDER_USER_ID_X nên được thay thế
 * bằng ID thực tế (hoặc SKU/email để tra cứu) từ các seeder tương ứng.
 */
export const defaultTransactionsData: CreateTransactionDto[] = [
	{
		orderId: 'ORDER-20250520-001',
		userId: 'an.nguyen@example.com', // Nguyễn Văn An
		amount: 199000,
		currency: 'VND',
		paymentMethod: 'Credit Card',
		gatewayTransactionId: 'stripe_ch_123abc456def',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán cho đơn hàng Áo Thun Nam Basic',
		metadata: { customer_ip: '192.168.1.10', stripe_charge_id: 'ch_123abc456def' },
	},
	{
		orderId: 'ORDER-20250521-002',
		userId: 'binh.tran@example.com', // Trần Thị Bình
		amount: 499000,
		currency: 'VND',
		paymentMethod: 'Momo',
		gatewayTransactionId: 'momo_trans_789xyz123',
		status: TransactionStatus.PENDING,
		type: TransactionType.PAYMENT,
		description: 'Chờ thanh toán cho Quần Jeans Nữ',
	},
	{
		orderId: 'ORDER-20250515-000', // Một đơn hàng cũ đã được hoàn tiền
		userId: 'chau.le@example.com', // Lê Minh Châu
		amount: 50000, // Số tiền hoàn
		currency: 'VND',
		paymentMethod: 'Credit Card',
		gatewayTransactionId: 'stripe_re_abcdef123', // Refund ID
		status: TransactionStatus.SUCCESSFUL, // Trạng thái của giao dịch hoàn tiền là thành công
		type: TransactionType.REFUND,
		description: 'Hoàn tiền một phần cho đơn hàng XYZ (lý do: trả hàng)',
		metadata: { original_charge_id: 'ch_prev123' },
	},
	{
		// Giao dịch không gắn với order cụ thể, ví dụ nạp tiền vào ví
		userId: 'dat.vu@example.com', // Vũ Tiến Đạt
		amount: 1000000,
		currency: 'VND',
		paymentMethod: 'Bank Transfer',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT, // Hoặc một loại 'deposit' nếu có
		description: 'Nạp tiền vào tài khoản ví người dùng.',
		gatewayTransactionId: 'bank_dep_datvu001',
	},
	{
		orderId: 'ORDER-20250523-004',
		userId: 'dung.pham@example.com', // Phạm Quốc Dũng
		amount: 45990000,
		currency: 'VND',
		paymentMethod: 'COD',
		status: TransactionStatus.FAILED,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán COD thất bại cho Laptop Gaming (khách không nhận hàng)',
		metadata: { reason: 'Customer not available' },
	},
	// Bắt đầu 20 giao dịch mới
	{
		orderId: 'ORDER-20250524-006',
		userId: 'mai.hoang@example.com', // Hoàng Thị Mai
		amount: 32500000,
		currency: 'VND',
		paymentMethod: 'Installment via Credit Card',
		gatewayTransactionId: 'installment_mai_001',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Trả góp Laptop Dell XPS 13',
		metadata: { installment_plan: '6 months', bank: 'VCB' },
	},
	{
		orderId: 'ORDER-20250525-007',
		userId: 'ha.dang@example.com', // Đặng Thu Hà
		amount: 28990000,
		currency: 'VND',
		paymentMethod: 'Apple Pay',
		gatewayTransactionId: 'applepay_hadang_002',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán MacBook Air M2',
	},
	{
		userId: 'huy.ngo@example.com', // Ngô Gia Huy
		amount: 500000,
		currency: 'VND',
		paymentMethod: 'ZaloPay',
		gatewayTransactionId: 'zalopay_huyngo_topup_003',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT, // Nạp tiền
		description: 'Nạp tiền vào ví ZaloPay từ tài khoản ngân hàng.',
	},
	{
		orderId: 'ORDER-20250502-008',
		userId: 'lananh.trinh@example.com', // Trịnh Lan Anh
		amount: 18790000,
		currency: 'VND',
		paymentMethod: 'Bank Transfer',
		gatewayTransactionId: 'bank_lananh_aio_004',
		status: TransactionStatus.PENDING,
		type: TransactionType.PAYMENT,
		description: 'Chờ xác nhận thanh toán PC All-in-One HP',
	},
	{
		orderId: 'ORDER-20250420-009',
		userId: 'nam.do@example.com', // Đỗ Bảo Nam
		amount: 10500000,
		currency: 'VND',
		paymentMethod: 'Credit Card',
		gatewayTransactionId: 'stripe_ch_namdo_cpu_005',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán CPU Intel Core i7',
	},
	{
		orderId: 'ORDER-20250422-010',
		userId: 'nhi.ly@example.com', // Lý Yến Nhi
		amount: 11200000,
		currency: 'VND',
		paymentMethod: 'COD',
		status: TransactionStatus.SUCCESSFUL, // Giả sử COD thành công
		type: TransactionType.PAYMENT,
		description: 'Thanh toán COD CPU AMD Ryzen 7',
		metadata: { shipping_partner: 'GHTK', tracking_code: 'GHTK123XYZ' },
	},
	{
		orderId: 'ORDER-20250315-011',
		userId: 'minh.bui@example.com', // Bùi Quang Minh
		amount: 32000000,
		currency: 'VND',
		paymentMethod: 'Credit Card',
		gatewayTransactionId: 'stripe_ch_minhbui_gpu_006',
		status: TransactionStatus.FAILED,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán GPU RTX 4080 thất bại - Thẻ không đủ số dư',
		metadata: { error_code: 'card_declined', error_message: 'Insufficient funds' },
	},
	{
		// Giao dịch hoàn tiền cho một phần đơn hàng
		orderId: 'ORDER-20250310-012', // Đơn hàng giả định
		userId: 'thao.vo@example.com', // Võ Phương Thảo
		amount: 1500000, // Hoàn 1.5 triệu
		currency: 'VND',
		paymentMethod: 'Bank Transfer', // Phương thức hoàn tiền
		gatewayTransactionId: 'bank_refund_thaovo_007',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.REFUND,
		description: 'Hoàn tiền cho sản phẩm RAM bị lỗi trong đơn hàng #ORDER-20250310-012',
		metadata: { original_transaction_id: 'stripe_ch_ram_error_001' },
	},
	{
		userId: 'long.ho@example.com', // Hồ Hoàng Long
		amount: 200000,
		currency: 'VND',
		paymentMethod: 'Momo',
		gatewayTransactionId: 'momo_payout_longho_008',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYOUT, // Chi trả (ví dụ: cho cộng tác viên)
		description: 'Chi trả hoa hồng tháng 5/2025',
	},
	{
		orderId: 'ORDER-20250526-013', // Giao dịch mới
		userId: 'tuan.mai@example.com', // Mai Anh Tuấn
		amount: 2800000,
		currency: 'VND',
		paymentMethod: 'Credit Card',
		gatewayTransactionId: 'stripe_ch_tuanmai_ram_009',
		status: TransactionStatus.PENDING,
		type: TransactionType.PAYMENT,
		description: 'Đang xử lý thanh toán RAM Corsair',
	},
	{
		orderId: 'ORDER-20250527-014',
		userId: 'oanh.dinh@example.com', // Đinh Thị Kim Oanh
		amount: 4500000,
		currency: 'VND',
		paymentMethod: 'Bank Transfer',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán RAM G.Skill Trident Z5',
		metadata: { bank_reference: 'FT250527001OANH' },
	},
	{
		orderId: 'ORDER-20250528-015',
		userId: 'bao.luu@example.com', // Lưu Gia Bảo
		amount: 12500000,
		currency: 'VND',
		paymentMethod: 'COD',
		status: TransactionStatus.CANCELLED, // Đơn hàng bị hủy trước khi giao
		type: TransactionType.PAYMENT, // Vẫn là payment nhưng bị cancelled
		description: 'Đơn hàng Mainboard ASUS đã bị hủy theo yêu cầu khách hàng.',
	},
	{
		// Giao dịch điều chỉnh hệ thống
		amount: 10000, // Điều chỉnh dương
		currency: 'VND',
		paymentMethod: 'System Adjustment',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.ADJUSTMENT,
		description: 'Điều chỉnh số dư hệ thống do lỗi làm tròn.',
		metadata: { reason: 'Rounding error correction', batch_id: 'ADJ20250528' },
	},
	{
		orderId: 'ORDER-20250529-016',
		userId: 'duc.phan@example.com', // Phan Minh Đức
		amount: 3500000,
		currency: 'VND',
		paymentMethod: 'Momo',
		gatewayTransactionId: 'momo_trans_ducphan_psu_010',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán Nguồn Corsair',
	},
	{
		orderId: 'ORDER-20250530-017',
		userId: 'trang.chu@example.com', // Chu Thị Thu Trang
		amount: 2200000,
		currency: 'VND',
		paymentMethod: 'Credit Card',
		gatewayTransactionId: 'stripe_ch_trangchu_case_011',
		status: TransactionStatus.PENDING,
		type: TransactionType.PAYMENT,
		description: 'Chờ thanh toán Vỏ Case NZXT',
	},
	{
		orderId: 'ORDER-20250531-018',
		userId: 'hung.duong@example.com', // Dương Mạnh Hùng
		amount: 21000000,
		currency: 'VND',
		paymentMethod: 'Bank Transfer',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán PC Văn Phòng HP Envy',
		metadata: { transaction_code: 'VCBFT250531001' },
	},
	{
		orderId: 'ORDER-20250601-019',
		userId: 'vy.nguyen@example.com', // Nguyễn Thảo Vy
		amount: 85000000,
		currency: 'VND',
		paymentMethod: 'Installment via Credit Card',
		gatewayTransactionId: 'installment_vynguyen_pc_002',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Trả góp PC Đồ Họa Custom',
		metadata: { installment_plan: '12 months', bank: 'Sacombank' },
	},
	{
		orderId: 'ORDER-20250602-020',
		userId: 'thang.tran@example.com', // Trần Đức Thắng
		amount: 15500000,
		currency: 'VND',
		paymentMethod: 'COD',
		status: TransactionStatus.PENDING, // Đang chờ giao và thu tiền
		type: TransactionType.PAYMENT,
		description: 'Đơn hàng Mini PC Intel NUC - COD',
	},
	{
		orderId: 'ORDER-20250603-021',
		userId: 'huyen.le@example.com', // Lê Ngọc Huyền
		amount: 13500000,
		currency: 'VND',
		paymentMethod: 'Momo',
		gatewayTransactionId: 'momo_trans_huyenle_monitor_012',
		status: TransactionStatus.SUCCESSFUL,
		type: TransactionType.PAYMENT,
		description: 'Thanh toán Màn Hình Dell UltraSharp',
	},
	{
		// Hoàn tiền một phần cho đơn hàng của an.nguyen@example.com
		orderId: 'ORDER-20250520-001',
		userId: 'an.nguyen@example.com',
		amount: 50000, // Hoàn 50k
		currency: 'VND',
		paymentMethod: 'Credit Card', // Hoàn về thẻ
		gatewayTransactionId: 'stripe_re_annguyen_partial_001',
		status: TransactionStatus.PARTIALLY_REFUNDED, // Hoặc SUCCESSFUL cho giao dịch refund này
		type: TransactionType.REFUND,
		description: 'Hoàn tiền một phần cho Áo Thun do lỗi nhỏ.',
		metadata: { original_charge_id: 'stripe_ch_123abc456def' },
	},
];
