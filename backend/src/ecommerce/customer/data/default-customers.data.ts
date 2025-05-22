import { CreateCustomerDto } from '@ecommerce-customer/dto/create-customer.dto';

export const defaultCustomersData: CreateCustomerDto[] = [
	{
		name: 'Nguyễn Văn An',
		email: 'an.nguyen@example.com',
		phone: '0901234567',
		address: '123 Đường Láng, Hà Nội',
	},
	{
		name: 'Trần Thị Bình',
		email: 'binh.tran@example.com',
		phone: '0912345678',
		address: '456 Lê Lợi, TP.HCM',
	},
	{
		name: 'Lê Minh Châu',
		email: 'chau.le@example.com',
		phone: '0923456789',
		address: '789 Hai Bà Trưng, Đà Nẵng',
	},
	{
		name: 'Phạm Quốc Dũng',
		email: 'dung.pham@example.com',
		phone: '0934567890',
		address: '101 Nguyễn Huệ, Huế',
	},
	{
		name: 'Hoàng Thị Mai',
		email: 'mai.hoang@example.com',
		phone: '0945678901',
		address: '202 Trần Phú, Nha Trang',
	},
];