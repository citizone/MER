import { CreatePaymentMethodDto } from '@payments-method/dto/create-payment-method.dto';

export const defaultPaymentMethodsData: CreatePaymentMethodDto[] = [
	{
		name: 'Thanh Toán Khi Nhận Hàng (COD)',
		code: 'COD',
		description: 'Khách hàng trả tiền mặt khi nhận được sản phẩm.',
		logoUrl: 'https://cdn.example.com/payment-logos/cod.png', // Placeholder
		instructions: 'Vui lòng chuẩn bị đủ số tiền mặt khi nhân viên giao hàng liên hệ. Vui lòng kiểm tra hàng trước khi thanh toán.',
		sortOrder: 1,
		isEnabled: true,
		configuration: {
			supported_regions: ['VN'],
			max_amount: 20000000, // Giới hạn số tiền tối đa cho COD
			fee: 0, // Phí COD (nếu có)
		},
	},
	{
		name: 'Chuyển Khoản Ngân Hàng',
		code: 'BANK_TRANSFER',
		description: 'Chuyển khoản trực tiếp vào tài khoản ngân hàng của cửa hàng. Đơn hàng sẽ được xử lý sau khi xác nhận thanh toán.',
		logoUrl: 'https://cdn.example.com/payment-logos/bank_transfer.png',
		instructions: 'Nội dung chuyển khoản: DH[Mã Đơn Hàng] - [Tên Khách Hàng]. Thông tin tài khoản:\n- Chủ TK: CONG TY TNHH ABC COMMERCE\n- Số TK: 0123456789\n- Ngân hàng: Vietcombank - CN Tân Định, TP.HCM\nSau khi chuyển khoản, vui lòng thông báo cho chúng tôi.',
		sortOrder: 2,
		isEnabled: true,
		configuration: {
			account_name: 'CONG TY TNHH ABC COMMERCE',
			account_number: '0123456789',
			bank_name: 'Vietcombank',
			branch: 'CN Tan Dinh, TP.HCM',
			qr_code_url: 'https://cdn.example.com/qr/bank_transfer_qr.png', // URL tới mã QR tài khoản
		},
	},
	{
		name: 'Ví Điện Tử Momo',
		code: 'MOMO_WALLET',
		description: 'Thanh toán nhanh chóng và tiện lợi qua ví điện tử Momo.',
		logoUrl: 'https://cdn.example.com/payment-logos/momo.png',
		instructions: 'Mở ứng dụng Momo và quét mã QR để thanh toán hoặc thanh toán qua số điện thoại liên kết.',
		sortOrder: 3,
		isEnabled: true,
		configuration: {
			merchant_id: 'MOMO_MERCHANT_XYZ123',
			partner_code: 'MOMOPARTNERCODE',
			store_id: 'STORE001',
		},
	},
	{
		name: 'Ví Điện Tử ZaloPay',
		code: 'ZALOPAY_WALLET',
		description: 'Thanh toán an toàn và dễ dàng với ví ZaloPay.',
		logoUrl: 'https://cdn.example.com/payment-logos/zalopay.png',
		instructions: 'Quét mã QR ZaloPay hoặc chọn thanh toán qua ứng dụng ZaloPay.',
		sortOrder: 4,
		isEnabled: true,
		configuration: {
			app_id: 'ZLPAPP123',
			mac_key: '**********', // Lưu ý: Key nhạy cảm không nên để trực tiếp ở đây trong production
		},
	},
	{
		name: 'Thẻ Tín Dụng/Ghi Nợ (Qua Stripe)',
		code: 'STRIPE_CREDIT_CARD',
		description: 'Chấp nhận Visa, Mastercard, Amex và các loại thẻ quốc tế khác qua cổng thanh toán Stripe.',
		logoUrl: 'https://cdn.example.com/payment-logos/stripe_cards.png',
		instructions: 'Bạn sẽ được chuyển đến trang thanh toán an toàn của Stripe để nhập thông tin thẻ.',
		sortOrder: 5,
		isEnabled: false, // Ví dụ: Tạm thời chưa kích hoạt
		configuration: {
			publishable_key: 'pk_test_yourstrippublishablekey',
			supported_cards: ['visa', 'mastercard', 'amex'],
		},
	},
	{
		name: 'PayPal',
		code: 'PAYPAL_EXPRESS_CHECKOUT',
		description: 'Thanh toán quốc tế an toàn và nhanh chóng qua tài khoản PayPal.',
		logoUrl: 'https://cdn.example.com/payment-logos/paypal.png',
		instructions: 'Đăng nhập vào tài khoản PayPal của bạn để hoàn tất thanh toán.',
		sortOrder: 6,
		isEnabled: false, // Tạm thời chưa kích hoạt
		configuration: {
			client_id: 'PAYPAL_CLIENT_ID_TEST',
			mode: 'sandbox', // hoặc 'live'
		},
	},
	// Thêm các phương thức mới
	{
		name: 'VNPay QR Code',
		code: 'VNPAY_QR',
		description: 'Thanh toán bằng cách quét mã VNPayQR qua ứng dụng ngân hàng hoặc ví điện tử hỗ trợ.',
		logoUrl: 'https://cdn.example.com/payment-logos/vnpay_qr.png',
		instructions: 'Sử dụng ứng dụng Mobile Banking của ngân hàng hoặc ví điện tử có hỗ trợ VNPayQR để quét mã và thanh toán.',
		sortOrder: 7,
		isEnabled: true,
		configuration: {
			vnp_TmnCode: 'YOUR_VNPAY_TMNCODE',
			vnp_HashSecret: 'YOUR_VNPAY_HASH_SECRET', // Key nhạy cảm
			vnp_ReturnUrl: 'https://yourdomain.com/payment/vnpay_return',
		},
	},
	{
		name: 'Ví Điện Tử ShopeePay',
		code: 'SHOPEEPAY_WALLET',
		description: 'Thanh toán tiện lợi bằng ví ShopeePay.',
		logoUrl: 'https://cdn.example.com/payment-logos/shopeepay.png',
		instructions: 'Mở ứng dụng Shopee và chọn ShopeePay để quét mã hoặc thanh toán.',
		sortOrder: 8,
		isEnabled: true,
		configuration: {
			partner_id: 'SHOPEEPAY_PARTNER_ID',
			shop_id: 'YOUR_SHOP_ID_ON_SHOPEEPAY',
		},
	},
	{
		name: 'Viettel Money',
		code: 'VIETTEL_MONEY',
		description: 'Thanh toán dễ dàng với tài khoản Viettel Money.',
		logoUrl: 'https://cdn.example.com/payment-logos/viettel_money.png',
		instructions: 'Sử dụng ứng dụng Viettel Money để thực hiện thanh toán.',
		sortOrder: 9,
		isEnabled: true,
		configuration: {
			access_key: 'VIETTELMONEY_ACCESS_KEY',
		},
	},
	{
		name: 'Apple Pay (Qua Stripe)', // Ví dụ liên kết qua Stripe
		code: 'STRIPE_APPLE_PAY',
		description: 'Thanh toán nhanh và an toàn bằng Apple Pay trên các thiết bị Apple.',
		logoUrl: 'https://cdn.example.com/payment-logos/apple_pay.png',
		instructions: 'Chọn Apple Pay và xác thực bằng Face ID hoặc Touch ID.',
		sortOrder: 10,
		isEnabled: false, // Phụ thuộc vào cấu hình Stripe
		configuration: {
			stripe_account_id: 'acct_yourstripeaccount', // Liên kết với tài khoản Stripe đã có
			country_code: 'VN',
		},
	},
	{
		name: 'Google Pay (Qua Stripe)', // Ví dụ liên kết qua Stripe
		code: 'STRIPE_GOOGLE_PAY',
		description: 'Thanh toán dễ dàng với Google Pay trên các thiết bị Android và web.',
		logoUrl: 'https://cdn.example.com/payment-logos/google_pay.png',
		instructions: 'Chọn Google Pay và xác thực giao dịch.',
		sortOrder: 11,
		isEnabled: false, // Phụ thuộc vào cấu hình Stripe
		configuration: {
			stripe_account_id: 'acct_yourstripeaccount',
		},
	},
	{
		name: 'Thanh Toán Trả Góp Qua Thẻ (Ngân Hàng Đối Tác)',
		code: 'INSTALLMENT_CARD_PARTNER',
		description: 'Hỗ trợ trả góp 0% hoặc có lãi suất qua thẻ tín dụng của các ngân hàng đối tác.',
		logoUrl: 'https://cdn.example.com/payment-logos/installment.png',
		instructions: 'Chọn ngân hàng và kỳ hạn trả góp mong muốn. Áp dụng cho các sản phẩm đủ điều kiện.',
		sortOrder: 12,
		isEnabled: true,
		configuration: {
			partner_banks: ['Sacombank', 'VPBank', 'Techcombank', 'HSBC'],
			min_amount: 3000000, // Số tiền tối thiểu để áp dụng trả góp
			supported_tenors: [3, 6, 9, 12], // Các kỳ hạn (tháng)
		},
	},
	{
		name: 'Thanh toán qua ATM Nội địa (Cổng OnePAY)',
		code: 'ONEPAY_DOMESTIC_ATM',
		description: 'Chấp nhận thanh toán bằng thẻ ATM nội địa của các ngân hàng Việt Nam qua cổng OnePAY.',
		logoUrl: 'https://cdn.example.com/payment-logos/onepay_atm.png',
		instructions: 'Bạn sẽ được chuyển đến cổng thanh toán OnePAY để nhập thông tin thẻ ATM và OTP.',
		sortOrder: 13,
		isEnabled: false, // Cần tích hợp OnePAY
		configuration: {
			vpc_Merchant: 'ONEPAY_MERCHANT_ID',
			vpc_AccessCode: 'ONEPAY_ACCESS_CODE',
			secure_secret: 'ONEPAY_SECURE_SECRET', // Key nhạy cảm
		},
	},
];
