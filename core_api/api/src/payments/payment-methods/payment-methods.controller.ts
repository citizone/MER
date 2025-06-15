import {
	Body,
	Controller,
	DefaultValuePipe,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseBoolPipe,
	ParseIntPipe,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
} from '@nestjs/common';
import { PaymentMethodsService } from '@payments-method/payment-methods.service';
import { CreatePaymentMethodDto } from '@payments-method/dto/create-payment-method.dto';
import { UpdatePaymentMethodDto } from '@payments-method/dto/update-payment-method.dto';
import { PaymentMethodDto } from '@payments-method/dto/payment-method.dto';
import { PaginatedPaymentMethodResponseDto } from '@payments-method/dto/paginated-payment-method-response.dto';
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

@ApiTags('payments/payment-methods')
@Controller('payments/payment-methods')
export class PaymentMethodsController {
	constructor(private readonly paymentMethodsService: PaymentMethodsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một phương thức thanh toán mới' })
	@ApiBody({ type: CreatePaymentMethodDto })
	@ApiCreatedResponse({ description: 'Phương thức thanh toán đã được tạo.', type: PaymentMethodDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc mã phương thức thanh toán đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async create(@Body() createDto: CreatePaymentMethodDto): Promise<PaymentMethodDto> {
		return this.paymentMethodsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách phương thức thanh toán' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String, description: 'Tìm kiếm theo tên hoặc mã' })
	@ApiQuery({ name: 'isEnabled', required: false, type: Boolean, description: 'Lọc theo trạng thái kích hoạt' })
	@ApiOkResponse({ type: PaginatedPaymentMethodResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
		@Query('isEnabled', new ParseBoolPipe({ optional: true })) isEnabled?: boolean,
	): Promise<PaginatedPaymentMethodResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.paymentMethodsService.findAll(page, safeLimit, search, isEnabled);
	}

	@Get(':idOrCode')
	@ApiOperation({ summary: 'Lấy một phương thức thanh toán bằng ID hoặc Mã (Code)' })
	@ApiParam({
		name: 'idOrCode',
		type: String,
		description: 'ID (UUID) hoặc Mã (ví dụ: CREDIT_CARD) của phương thức thanh toán',
	})
	@ApiOkResponse({ type: PaymentMethodDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Phương thức thanh toán không tìm thấy.' })
	async findOne(@Param('idOrCode') idOrCode: string): Promise<PaymentMethodDto> {
		return this.paymentMethodsService.findOne(idOrCode);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một phương thức thanh toán' })
	@ApiParam({ name: 'id', type: String, format: 'uuid', description: 'ID của phương thức thanh toán cần cập nhật' })
	@ApiBody({ type: UpdatePaymentMethodDto })
	@ApiOkResponse({ type: PaymentMethodDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Phương thức thanh toán không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên phương thức thanh toán cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdatePaymentMethodDto,
	): Promise<PaymentMethodDto> {
		return this.paymentMethodsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một phương thức thanh toán' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Phương thức thanh toán đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Phương thức thanh toán không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.paymentMethodsService.remove(id);
	}
}
