import { CreateLabelDto } from '../dto/create-label.dto';

export const defaultEcommerceLabelsData: CreateLabelDto[] = [
	{ name: 'Hàng Mới Về', slug: 'hang-moi-ve', description: 'Sản phẩm mới được cập nhật.', color: '#4CAF50', icon: 'fa-new' },
	{ name: 'Bán Chạy Nhất', slug: 'ban-chay-nhat', description: 'Top sản phẩm bán chạy.', color: '#FFC107', icon: 'fa-fire' },
	{ name: 'Giảm Giá Sốc', slug: 'giam-gia-soc', description: 'Sản phẩm đang có ưu đãi giảm giá lớn.', color: '#F44336', icon: 'fa-tag' },
	{ name: 'Số Lượng Có Hạn', slug: 'so-luong-co-han', description: 'Sản phẩm đặc biệt, số lượng giới hạn.', color: '#9C27B0' },
	{ name: 'Eco Friendly', slug: 'eco-friendly', description: 'Sản phẩm thân thiện với môi trường.', color: '#8BC34A' },
	{ name: 'Online Exclusive', slug: 'online-exclusive', description: 'Sản phẩm chỉ bán trực tuyến.', color: '#03A9F4' },
	{ name: 'Pre-Order', slug: 'pre-order', description: 'Sản phẩm cho phép đặt hàng trước.', color: '#795548', isActive: true },
	{ name: 'Clearance Sale', slug: 'clearance-sale', description: 'Hàng tồn kho, xả hàng giảm giá.', color: '#FF5722', isActive: false },
];
