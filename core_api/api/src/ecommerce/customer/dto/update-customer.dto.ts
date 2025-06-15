import { IsEmail, IsOptional, IsString } from 'class-validator';

export class UpdateCustomerDto {
	@IsString({ message: 'Tên phải là chuỗi ký tự' })
	@IsOptional()
	name?: string;

	@IsEmail({}, { message: 'Email không hợp lệ' })
	@IsOptional()
	email?: string;

	@IsString({ message: 'Số điện thoại phải là chuỗi ký tự' })
	@IsOptional()
	phone?: string;

	@IsString({ message: 'Địa chỉ phải là chuỗi ký tự' })
	@IsOptional()
	address?: string;
}