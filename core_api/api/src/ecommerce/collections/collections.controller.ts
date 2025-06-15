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
import { CollectionsService } from './collections.service';
import { CreateCollectionDto } from './dto/create-collection.dto';
import { UpdateCollectionDto } from './dto/update-collection.dto';
import { CollectionDto } from './dto/collection.dto';
import { PaginatedCollectionResponseDto } from './dto/paginated-collection-response.dto';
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

@ApiTags('ecommerce/collections')
@Controller('ecommerce/collections')
export class CollectionsController {
  constructor(private readonly collectionsService: CollectionsService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo một bộ sưu tập mới' })
  @ApiBody({ type: CreateCollectionDto })
  @ApiCreatedResponse({ description: 'Bộ sưu tập đã được tạo.', type: CollectionDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug bộ sưu tập đã tồn tại.' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ (ví dụ: productId không tồn tại).' })
  async create(@Body() createDto: CreateCollectionDto): Promise<CollectionDto> {
    return this.collectionsService.create(createDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách bộ sưu tập' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiOkResponse({ type: PaginatedCollectionResponseDto })
  async findAll(
      @Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
      @Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
      @Query('search') search?: string,
      @Query('isActive', new ParseBoolPipe({ optional: true })) isActive?: boolean,
  ): Promise<PaginatedCollectionResponseDto> {
    const safeLimit = Math.min(limit, 100);
    return this.collectionsService.findAll(page, safeLimit, search, isActive);
  }

  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Lấy một bộ sưu tập bằng ID hoặc Slug' })
  @ApiParam({ name: 'idOrSlug', type: String })
  @ApiOkResponse({ type: CollectionDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bộ sưu tập không tìm thấy.' })
  async findOne(@Param('idOrSlug') idOrSlug: string): Promise<CollectionDto> {
    return this.collectionsService.findOne(idOrSlug);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật một bộ sưu tập' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateCollectionDto })
  @ApiOkResponse({ type: CollectionDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bộ sưu tập không tìm thấy.' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug cập nhật đã tồn tại.' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
  async update(
      @Param('id', ParseUUIDPipe) id: string,
      @Body() updateDto: UpdateCollectionDto,
  ): Promise<CollectionDto> {
    return this.collectionsService.update(id, updateDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa một bộ sưu tập' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiNoContentResponse({ description: 'Bộ sưu tập đã được xóa.' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bộ sưu tập không tìm thấy.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.collectionsService.remove(id);
  }

  // Endpoints quản lý sản phẩm trong bộ sưu tập
  @Post(':collectionId/products/:productId')
  @ApiOperation({ summary: 'Thêm một sản phẩm vào bộ sưu tập' })
  @ApiParam({ name: 'collectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'productId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CollectionDto })
  async addProductToCollection(
      @Param('collectionId', ParseUUIDPipe) collectionId: string,
      @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<CollectionDto> {
    return this.collectionsService.addProductToCollection(collectionId, productId);
  }

  @Delete(':collectionId/products/:productId')
  @ApiOperation({ summary: 'Xóa một sản phẩm khỏi bộ sưu tập' })
  @ApiParam({ name: 'collectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'productId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CollectionDto })
  async removeProductFromCollection(
      @Param('collectionId', ParseUUIDPipe) collectionId: string,
      @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<CollectionDto> {
    return this.collectionsService.removeProductFromCollection(collectionId, productId);
  }
}
