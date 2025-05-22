import { IsString, IsNumber, IsDate, IsOptional } from 'class-validator';

export class CreateInvoiceDto {
	@IsString({ message: 'Customer ID phải là chuỗi' })
	customerId: string;

	@IsNumber({}, { message: 'Tổng số tiền phải là số' })
	totalAmount: number;

	@IsDate({ message: 'Ngày hóa đơn phải là ngày hợp lệ' })
	invoiceDate: Date;

	@IsString({ message: 'Trạng thái phải là chuỗi' })
	@IsOptional()
	status?: string;
}