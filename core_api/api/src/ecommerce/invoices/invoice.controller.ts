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
import { InvoiceService } from '@ecommerce-invoices/invoice.service';
import { CreateInvoiceDto } from '@ecommerce-invoices/dto/create-invoice.dto';
import { UpdateInvoiceDto } from '@ecommerce-invoices/dto/update-invoice.dto';
import { InvoiceDto } from '@ecommerce-invoices/dto/invoice.dto';
import { PaginatedInvoiceResponseDto } from '@ecommerce-invoices/dto/paginated-invoice-response.dto';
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

@ApiTags('ecommerce/invoices')
@Controller('ecommerce/invoices')
export class InvoiceController {
	constructor(private readonly invoiceService: InvoiceService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một hóa đơn mới' })
	@ApiBody({ type: CreateInvoiceDto })
	@ApiCreatedResponse({ description: 'Hóa đơn đã được tạo.', type: InvoiceDto })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu không hợp lệ.',
	})
	async create(@Body() createDto: CreateInvoiceDto): Promise<InvoiceDto> {
		return this.invoiceService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách hóa đơn' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String, description: 'Tìm kiếm theo customerId' })
	@ApiOkResponse({ type: PaginatedInvoiceResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
	): Promise<PaginatedInvoiceResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.invoiceService.findAll(page, safeLimit, search);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy một hóa đơn bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: InvoiceDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Hóa đơn không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<InvoiceDto> {
		return this.invoiceService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một hóa đơn' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateInvoiceDto })
	@ApiOkResponse({ type: InvoiceDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Hóa đơn không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateInvoiceDto,
	): Promise<InvoiceDto> {
		return this.invoiceService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một hóa đơn' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Hóa đơn đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Hóa đơn không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.invoiceService.remove(id);
	}
}