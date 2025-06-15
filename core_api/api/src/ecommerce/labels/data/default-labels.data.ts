import { CreateLabelDto } from '../dto/create-label.dto';

export const defaultEcommerceLabelsData: CreateLabelDto[] = [
	{
		name: 'Hàng Mới Về',
		slug: 'hang-moi-ve',
		description: 'Sản phẩm mới được cập nhật.',
		color: '#4CAF50',
		icon: 'fa-new',
	},
	{
		name: 'Bán Chạy Nhất',
		slug: 'ban-chay-nhat',
		description: 'Top sản phẩm bán chạy.',
		color: '#FFC107',
		icon: 'fa-fire',
	},
	{
		name: 'Giảm Giá Sốc',
		slug: 'giam-gia-soc',
		description: 'Sản phẩm đang có ưu đãi giảm giá lớn.',
		color: '#F44336',
		icon: 'fa-tag',
	},
	{
		name: 'Số Lượng Có Hạn',
		slug: 'so-luong-co-han',
		description: 'Sản phẩm đặc biệt, số lượng giới hạn.',
		color: '#9C27B0',
		icon: 'fa-exclamation-circle',
	},
	{
		name: 'Eco Friendly',
		slug: 'eco-friendly',
		description: 'Sản phẩm thân thiện với môi trường.',
		color: '#8BC34A',
		icon: 'fa-leaf',
	},
	{
		name: 'Online Exclusive',
		slug: 'online-exclusive',
		description: 'Sản phẩm chỉ bán trực tuyến.',
		color: '#03A9F4',
		icon: 'fa-globe',
	},
	{
		name: 'Pre-Order',
		slug: 'pre-order',
		description: 'Sản phẩm cho phép đặt hàng trước.',
		color: '#795548',
		isActive: true,
		icon: 'fa-cart-plus',
	},
	{
		name: 'Clearance Sale',
		slug: 'clearance-sale',
		description: 'Hàng tồn kho, xả hàng giảm giá.',
		color: '#FF5722',
		isActive: true,
	}, // Thay đổi isActive thành true để có thể dùng
	// Thêm nhãn mới
	{
		name: 'Deal Hot Cuối Tuần',
		slug: 'deal-hot-cuoi-tuan',
		description: 'Ưu đãi đặc biệt chỉ có vào cuối tuần.',
		color: '#E91E63', // Màu hồng đậm
		icon: 'fa-bolt',
		isActive: true,
	},
	{
		name: 'Miễn Phí Vận Chuyển',
		slug: 'mien-phi-van-chuyen',
		description: 'Sản phẩm được áp dụng chính sách miễn phí vận chuyển.',
		color: '#00BCD4', // Màu xanh cyan
		icon: 'fa-shipping-fast',
		isActive: true,
	},
	{
		name: 'Quà Tặng Kèm',
		slug: 'qua-tang-kem',
		description: 'Mua sản phẩm này sẽ nhận được quà tặng kèm hấp dẫn.',
		color: '#FF9800', // Màu cam
		icon: 'fa-gift',
		isActive: true,
	},
	{
		name: 'Sản Phẩm Nổi Bật',
		slug: 'san-pham-noi-bat',
		description: 'Những sản phẩm đang được chú ý và quan tâm nhiều.',
		color: '#673AB7', // Màu tím đậm
		icon: 'fa-bullhorn',
		isActive: true,
	},
	{
		name: 'Hàng Chính Hãng',
		slug: 'hang-chinh-hang',
		description: 'Cam kết sản phẩm chính hãng 100%.',
		color: '#2196F3', // Màu xanh dương
		icon: 'fa-check-circle',
		isActive: true,
	},
	{
		name: 'Top Rated',
		slug: 'top-rated',
		description: 'Sản phẩm được khách hàng đánh giá cao.',
		color: '#CDDC39', // Màu vàng chanh
		icon: 'fa-star-half-alt',
		isActive: true,
	},
	{
		name: 'Xu Hướng 2025',
		slug: 'xu-huong-2025',
		description: 'Sản phẩm theo xu hướng mới nhất của năm 2025.',
		color: '#009688', // Màu teal
		icon: 'fa-chart-line',
		isActive: true,
	},
];
