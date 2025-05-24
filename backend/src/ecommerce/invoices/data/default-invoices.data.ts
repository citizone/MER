import { CreateInvoiceDto, InvoiceStatus, InvoiceItemDto } from '../dto/create-invoice.dto';

/**
 * LƯU Ý QUAN TRỌNG VỀ customerId VÀ items[].productId:
 * - customerId: Hiện đang sử dụng EMAIL của khách hàng làm PLACEHOLDER.
 * Trong InvoicesSeederService, bạn sẽ cần tìm ID (UUID) thực tế của khách hàng từ CustomersService.
 * - items[].productId: Hiện đang sử dụng SKU của sản phẩm làm PLACEHOLDER.
 * Trong InvoicesSeederService, bạn sẽ cần tìm ID (UUID) thực tế của sản phẩm từ ProductsService.
 */
export const defaultInvoicesData: CreateInvoiceDto[] = [
	{
		customerId: 'an.nguyen@example.com', // Nguyễn Văn An
		orderId: 'ORDER-20250520-001',
		totalAmount: 199000,
		invoiceDate: new Date('2025-05-20T10:00:00Z'),
		dueDate: new Date('2025-06-05T10:00:00Z'),
		status: InvoiceStatus.PAID,
		paymentMethod: 'Credit Card',
		items: [ // Đây là một mảng các object, đúng với InvoiceItemDto[]
			{
				productId: 'ATN-BSC-CT-001',
				productName: 'Áo Thun Nam Basic Cổ Tròn',
				quantity: 1,
				unitPrice: 199000,
				totalPrice: 199000,
				taxRate: 0,
			},
		],
		notes: 'Khách hàng VIP, ưu tiên giao hàng.',
	},
	{
		customerId: 'binh.tran@example.com', // Trần Thị Bình
		orderId: 'ORDER-20250521-002',
		totalAmount: 499000,
		invoiceDate: new Date('2025-05-21T11:30:00Z'),
		dueDate: new Date('2025-06-06T11:30:00Z'),
		status: InvoiceStatus.PENDING,
		paymentMethod: 'Bank Transfer',
		items: [
			{
				productId: 'QJN-SKN-FT-002',
				productName: 'Quần Jeans Nữ Skinny Fit',
				quantity: 1,
				unitPrice: 499000,
				totalPrice: 499000,
			},
		],
	},
	{
		customerId: 'chau.le@example.com', // Lê Minh Châu
		orderId: 'ORDER-20250522-003',
		totalAmount: 790000,
		invoiceDate: new Date('2025-05-22T14:15:00Z'),
		dueDate: new Date('2025-06-07T14:15:00Z'),
		status: InvoiceStatus.PAID,
		paymentMethod: 'Momo',
		items: [
			{
				productId: 'TNB-X5-PRO',
				productName: 'Tai Nghe Bluetooth Không Dây X5',
				quantity: 1,
				unitPrice: 790000,
				totalPrice: 790000,
			},
		],
	},
	// Thêm hóa đơn mới (dữ liệu từ lượt trước, đã đúng cấu trúc)
	{
		customerId: 'dung.pham@example.com',
		orderId: 'ORDER-20250523-004',
		totalAmount: 45990000,
		invoiceDate: new Date('2025-05-23T09:00:00Z'),
		dueDate: new Date('2025-06-08T09:00:00Z'),
		status: InvoiceStatus.PENDING,
		paymentMethod: 'COD',
		items: [
			{
				productId: 'LAP-ROG-G16-I9-4070',
				productName: 'Laptop Gaming ROG Strix G16',
				quantity: 1,
				unitPrice: 45990000,
				totalPrice: 45990000,
			},
		],
		notes: 'Giao hàng sau 5 giờ chiều.',
	},
	{
		customerId: 'mai.hoang@example.com',
		orderId: 'ORDER-20250524-005',
		totalAmount: 3200000 + 2800000,
		invoiceDate: new Date(2025, 4, 24, 10, 30, 0),
		dueDate: new Date(2025, 5, 9, 10, 30, 0),
		status: InvoiceStatus.PAID,
		paymentMethod: 'ZaloPay',
		items: [
			{
				productId: 'SSD-SS-980PRO-1TB',
				productName: 'SSD Samsung 980 PRO 1TB',
				quantity: 1,
				unitPrice: 3200000,
				totalPrice: 3200000,
			},
			{
				productId: 'RAM-COR-LPX-32G-D4-3200',
				productName: 'RAM Corsair Vengeance LPX 32GB DDR4',
				quantity: 1,
				unitPrice: 2800000,
				totalPrice: 2800000,
			},
		],
	},
	{
		customerId: 'dat.vu@example.com',
		orderId: 'ORDER-20250415-006',
		totalAmount: 10500000,
		invoiceDate: new Date('2025-04-15T11:00:00Z'),
		dueDate: new Date('2025-04-30T11:00:00Z'),
		status: InvoiceStatus.OVERDUE,
		paymentMethod: 'Bank Transfer',
		items: [
			{
				productId: 'CPU-INTEL-13700K',
				productName: 'CPU Intel Core i7-13700K',
				quantity: 1,
				unitPrice: 10500000,
				totalPrice: 10500000,
			},
		],
		notes: 'Đã nhắc nhở thanh toán nhiều lần.',
	},
	{
		customerId: 'ha.dang@example.com',
		orderId: 'ORDER-20250501-007',
		totalAmount: 179000,
		invoiceDate: new Date('2025-05-01T16:00:00Z'),
		dueDate: new Date('2025-05-16T16:00:00Z'),
		status: InvoiceStatus.PAID,
		paymentMethod: 'Momo',
		items: [
			{
				productId: 'ATN-BSC-CT-001',
				productName: 'Áo Thun Nam Basic Cổ Tròn (KM)',
				quantity: 1,
				unitPrice: 179000,
				totalPrice: 179000,
			},
		],
	},
	{
		customerId: 'huy.ngo@example.com',
		orderId: 'ORDER-20250525-008',
		totalAmount: 3200000,
		invoiceDate: new Date(2025, 4, 25, 10, 0, 0),
		dueDate: new Date(2025, 5, 10, 10, 0, 0),
		status: InvoiceStatus.DRAFT,
		items: [
			{
				productId: 'KEYB-LOGI-GPROXTKL',
				productName: 'Bàn Phím Cơ Logitech G Pro X TKL',
				quantity: 1,
				unitPrice: 3200000,
				totalPrice: 3200000,
			},
		],
	},
	{
		customerId: 'trang.chu@example.com',
		orderId: 'ORDER-20250410-009',
		totalAmount: 0,
		invoiceDate: new Date('2025-04-10T12:00:00Z'),
		dueDate: new Date('2025-04-25T12:00:00Z'),
		status: InvoiceStatus.CANCELLED,
		paymentMethod: 'COD',
		items: [
			{
				productId: 'TNB-X5-PRO',
				productName: 'Tai Nghe Bluetooth Không Dây X5 (Đã hủy)',
				quantity: 1,
				unitPrice: 790000,
				totalPrice: 0,
			},
		],
		notes: 'Khách hàng báo hủy đơn hàng.',
	},
];
