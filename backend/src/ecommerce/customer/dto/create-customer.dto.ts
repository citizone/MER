import { IsString, IsEmail, IsOptional } from 'class-validator';

export class CreateCustomerDto {
	@IsString({ message: 'Tên phải là chuỗi ký tự' })
	name: string;

	@IsEmail({}, { message: 'Email không hợp lệ' })
	email: string;

	@IsString({ message: 'Số điện thoại phải là chuỗi ký tự' })
	@IsOptional()
	phone?: string;

	@IsString({ message: 'Địa chỉ phải là chuỗi ký tự' })
	@IsOptional()
	address?: string;
}