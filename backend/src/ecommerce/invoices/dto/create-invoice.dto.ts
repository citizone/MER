import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	ArrayMinSize,
	IsArray,
	isArray,
	IsDate, IsInt, IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString, Min,
	ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class InvoiceItemDto { // << Định nghĩa cho từng item
	@ApiProperty({ example: 'SKU:ATN-BSC-CT-001', description: 'ID hoặc SKU của sản phẩm/dịch vụ' })
	@IsString() @IsNotEmpty() productId: string;

	@ApiProperty({ example: 'Áo Thun Nam Basic Cổ Tròn', description: 'Tên sản phẩm/dịch vụ' })
	@IsString() @IsNotEmpty() productName: string;

	@ApiProperty({ example: 1, description: 'Số lượng' })
	@IsInt() @Min(1) quantity: number;

	@ApiProperty({ example: 199000, description: 'Đơn giá' })
	@IsNumber() @Min(0) unitPrice: number;

	@ApiProperty({ example: 199000, description: 'Tổng tiền cho mục này' })
	@IsNumber() @Min(0) totalPrice: number;

	@ApiPropertyOptional({ description: 'Thuế suất (ví dụ: 10 cho 10%)' })
	@IsNumber() @IsOptional() taxRate?: number;
}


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

	@IsOptional()
	orderId?: string;

	@IsOptional()
	paymentMethod?: string;

	@IsOptional()
	notes?: string;

	@IsOptional()
	note?: string;

	@IsOptional()
	dueDate?: Date;

	@ApiPropertyOptional({ type: [InvoiceItemDto], description: 'Danh sách các mục hàng trong hóa đơn' })
	@IsArray()
	@ValidateNested({ each: true }) // Quan trọng cho việc validate mảng các object
	@ArrayMinSize(1)               // Ví dụ: hóa đơn phải có ít nhất 1 item
	@Type(() => InvoiceItemDto)    // Quan trọng cho class-transformer và validation
	@IsOptional()
	items?: InvoiceItemDto[]; // <<< Kiểu dữ liệu phải là InvoiceItemDto[]
}


export enum InvoiceStatus {
	PENDING = 'pending',
	PAID = 'paid',
	OVERDUE = 'overdue',
	CANCELLED = 'cancelled',
	DRAFT = 'draft',
	VOID = 'void',
}


