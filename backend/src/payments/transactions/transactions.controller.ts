import {
	Body,
	Controller,
	DefaultValuePipe,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseIntPipe,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
} from '@nestjs/common';
import { TransactionsService } from '@payments-transaction/transactions.service';
import {
	CreateTransactionDto,
	TransactionStatus,
	TransactionType,
} from '@payments-transaction/dto/create-transaction.dto';
import { UpdateTransactionDto } from '@payments-transaction/dto/update-transaction.dto';
import { TransactionDto } from '@payments-transaction/dto/transaction.dto';
import { PaginatedTransactionResponseDto } from '@payments-transaction/dto/paginated-transaction-response.dto';
import {
	ApiBody,
	ApiCreatedResponse,
	ApiNoContentResponse,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiQuery,
	ApiResponse,
	ApiTags,
} from '@nestjs/swagger';

@ApiTags('payments/transactions')
@Controller('payments/transactions')
export class TransactionsController {
	constructor(private readonly transactionsService: TransactionsService) {
	}

	// Endpoint này thường được gọi nội bộ bởi hệ thống sau khi có thông tin từ cổng thanh toán,
	// hoặc admin tạo thủ công. Client ít khi trực tiếp tạo transaction.
	@Post()
	@ApiOperation({ summary: 'Tạo một giao dịch mới (thường dùng nội bộ hoặc cho admin)' })
	@ApiBody({ type: CreateTransactionDto })
	@ApiCreatedResponse({ description: 'Giao dịch đã được tạo.', type: TransactionDto })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'GatewayTransactionId đã tồn tại.' })
	async create(@Body() createDto: CreateTransactionDto): Promise<TransactionDto> {
		return this.transactionsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách giao dịch' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'orderId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID đơn hàng' })
	@ApiQuery({ name: 'userId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID người dùng' })
	@ApiQuery({
		name: 'status',
		required: false,
		enum: TransactionStatus,
		description: 'Lọc theo trạng thái giao dịch',
	})
	@ApiQuery({ name: 'type', required: false, enum: TransactionType, description: 'Lọc theo loại giao dịch' })
	@ApiQuery({ name: 'paymentMethod', required: false, type: String, description: 'Tìm theo phương thức thanh toán' })
	@ApiQuery({ name: 'dateFrom', required: false, type: Date, description: 'Lọc từ ngày (YYYY-MM-DD)' })
	@ApiQuery({ name: 'dateTo', required: false, type: Date, description: 'Lọc đến ngày (YYYY-MM-DD)' })
	@ApiOkResponse({ type: PaginatedTransactionResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('orderId') orderId?: string,
		@Query('userId') userId?: string,
		@Query('status') status?: TransactionStatus,
		@Query('type') type?: TransactionType,
		@Query('paymentMethod') paymentMethod?: string,
		@Query('dateFrom') dateFrom?: Date,
		@Query('dateTo') dateTo?: Date,
	): Promise<PaginatedTransactionResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.transactionsService.findAll(page, safeLimit, orderId, userId, status, type, paymentMethod, dateFrom, dateTo);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy một giao dịch bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: TransactionDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Giao dịch không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionDto> {
		return this.transactionsService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một giao dịch (thường là trạng thái hoặc metadata từ cổng TT)' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateTransactionDto })
	@ApiOkResponse({ type: TransactionDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Giao dịch không tìm thấy.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateTransactionDto,
	): Promise<TransactionDto> {
		// Có thể chia thành các endpoint cụ thể hơn như /:id/update-status
		return this.transactionsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một giao dịch (thận trọng khi sử dụng)' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Giao dịch đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Giao dịch không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.transactionsService.remove(id);
	}
}
