import {
	Controller,
	DefaultValuePipe,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseIntPipe,
	ParseUUIDPipe,
	Query,
} from '@nestjs/common';
import { PaymentLogsService } from '@payments-logs/payment-logs.service';
import { PaymentLogDto } from '@payments-logs/dto/payment-log.dto';
import { PaginatedPaymentLogResponseDto } from '@payments-logs/dto/paginated-payment-log-response.dto';
import {
	ApiNoContentResponse,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiQuery,
	ApiResponse,
	ApiTags,
} from '@nestjs/swagger';
import { LogLevel } from '@payments-logs/dto/create-payment-log.dto'; // Import enum

@ApiTags('payments/payment-logs')
@Controller('payments/payment-logs')
export class PaymentLogsController {
	constructor(private readonly paymentLogsService: PaymentLogsService) {
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách payment logs (dành cho admin/debug)' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({
		name: 'transactionId',
		required: false,
		type: String,
		format: 'uuid',
		description: 'Lọc theo ID giao dịch',
	})
	@ApiQuery({ name: 'level', required: false, enum: LogLevel, description: 'Lọc theo cấp độ log' })
	@ApiQuery({ name: 'context', required: false, type: String, description: 'Lọc theo ngữ cảnh (tên service/module)' })
	@ApiQuery({ name: 'dateFrom', required: false, type: Date, description: 'Lọc log từ ngày (YYYY-MM-DD)' })
	@ApiQuery({ name: 'dateTo', required: false, type: Date, description: 'Lọc log đến ngày (YYYY-MM-DD)' })
	@ApiOkResponse({ type: PaginatedPaymentLogResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('transactionId') transactionId?: string,
		@Query('level') level?: LogLevel,
		@Query('context') context?: string,
		@Query('dateFrom') dateFrom?: Date, // NestJS sẽ cố gắng parse string thành Date
		@Query('dateTo') dateTo?: Date,
	): Promise<PaginatedPaymentLogResponseDto> {
		const safeLimit = Math.min(limit, 100); // Giới hạn số lượng log trả về
		return this.paymentLogsService.findAll(page, safeLimit, transactionId, level, context, dateFrom, dateTo);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy một payment log bằng ID (dành cho admin/debug)' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: PaymentLogDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment log không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<PaymentLogDto> {
		return this.paymentLogsService.findOne(id);
	}

	// API POST, PATCH, DELETE cho logs thường không public cho client
	// Nếu cần, chúng có thể là các endpoint được bảo vệ cho admin.
	// Ví dụ: Admin xóa log cũ
	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một payment log (Admin only - Cẩn trọng!)' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Payment log đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment log không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	// @UseGuards(AdminGuard) // Thêm Guard bảo vệ cho Admin
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.paymentLogsService.remove(id);
	}
}
