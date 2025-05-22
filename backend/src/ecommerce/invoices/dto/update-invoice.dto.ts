import { IsString, IsNumber, IsDate, IsOptional } from 'class-validator';

export class UpdateInvoiceDto {
	@IsString({ message: 'Customer ID phải là chuỗi' })
	@IsOptional()
	customerId?: string;

	@IsNumber({}, { message: 'Tổng số tiền phải là số' })
	@IsOptional()
	totalAmount?: number;

	@IsDate({ message: 'Ngày hóa đơn phải là ngày hợp lệ' })
	@IsOptional()
	invoiceDate?: Date;

	@IsString({ message: 'Trạng thái phải là chuỗi' })
	@IsOptional()
	status?: string;
}