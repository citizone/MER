import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CredentialsDto } from '@auth/dto/credentials.dto';
import { LoginRequestDto } from '@auth/dto/login-request.dto';

interface AppConfig {
	appName: string;
	appDescription: string;
}

/**
 * Removes specified schemas from Swagger document and replaces references with generic types.
 * @param document - The Swagger document to modify.
 * @param schemasToHideNames - Array of schema names to hide.
 */
export function hideSwaggerSchemas(document: any, schemasToHideNames: string[]): void {
	if (!document.components?.schemas) {
		return;
	}

	const schemasToHideSet = new Set(schemasToHideNames);

	// Remove specified schemas
	schemasToHideSet.forEach((schemaName) => {
		// Check if schemaName actually exists before deleting
		if (document.components.schemas[schemaName]) {
			delete document.components.schemas[schemaName];
		}
	});

	// Replace references to hidden schemas in responses and request bodies
	Object.values(document.paths as Record<string, any>).forEach((pathMethods: Record<string, any>) => {
		Object.values(pathMethods).forEach((operation: any) => {
			// Handle responses
			if (operation.responses) {
				Object.values(operation.responses as Record<string, any>).forEach((response: any) => {
					const content = response.content?.['application/json'];
					if (content?.schema) {
						const schema = content.schema;
						const refName = schema.$ref?.split('/').pop();
						if (refName && schemasToHideSet.has(refName)) {
							content.schema = { type: 'object' };
						} else {
							const itemsRefName = schema.items?.$ref?.split('/').pop();
							if (itemsRefName && schemasToHideSet.has(itemsRefName)) {
								content.schema = { type: 'array', items: { type: 'object' } };
							}
						}
					}
				});
			}

			// Handle request bodies
			const requestBodyContent = operation.requestBody?.content?.['application/json'];
			if (requestBodyContent?.schema) {
				const schema = requestBodyContent.schema;
				const refName = schema.$ref?.split('/').pop();
				if (refName && schemasToHideSet.has(refName)) {
					requestBodyContent.schema = { type: 'object' };
				} else {
					const itemsRefName = schema.items?.$ref?.split('/').pop();
					if (itemsRefName && schemasToHideSet.has(itemsRefName)) {
						requestBodyContent.schema = { type: 'array', items: { type: 'object' } };
					}
				}
			}
		});
	});
}

/**
 * Configures Swagger for the NestJS application.
 * @param app - The NestJS application instance.
 * @param configService - The ConfigService instance.
 */
export function setupSwagger(app: INestApplication, configService: ConfigService): void {
	const logger = new Logger('SwaggerSetup');

	try {
		// Load app configuration
		const appConfig: AppConfig = {
			appName: configService.get<string>('APP_NAME') ?? 'MER',
			appDescription: configService.get<string>('APP_DESCRIPTION') ?? 'The MER API description',
		};

		// Configure Swagger
		const swaggerConfig = new DocumentBuilder()
			.setTitle(`${appConfig.appName} API`)
			.setDescription(appConfig.appDescription)
			.setVersion('1.0')
			.build();

		const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig, {
			extraModels: [CredentialsDto, LoginRequestDto], // Có thể cần nếu DTO lồng nhau không tự động nhận diện
		});

		// Hide specific schemas in Swagger
		// Khuyến nghị: Chuyển danh sách này ra file cấu hình riêng hoặc tổ chức lại để dễ bảo trì
		const schemasToHide = [
			'create-user-dto', 'update-user-dto', 'search-user-dto', 'get-user-page-limit-dto',
			'create-topic-dto', 'update-topic-dto', 'search-topic-dto', 'get-topic-page-limit-dto',
			'create-role-dto', 'update-role-dto', 'search-role-dto', 'get-role-page-limit-dto',
			'createtopiccategory-dto', 'updatetopiccategory-dto', 'searchtopiccategory-dto', 'gettopiccategory-page-limit-dto',
			'User', 'CreateUserDto', 'UpdateUserDto',
			'UserResponseDto',
			'CreateBlogsCategoryDto',
			'UpdateBlogsCategoryDto',
			'CreateBlogsPostDto',
			'UpdateBlogsPostDto',
			'CreateBlogsTagDto',
			'UpdateBlogsTagDto',
			'CreateContactDto',
			'UpdateContactDto',
			'CreateFaqsCategoryDto',
			'UpdateFaqsCategoryDto',
			'CreateFaqsFaqDto',
			'CreatePaymentLogDto',
			'UpdateFaqsFaqDto',
			'UpdatePaymentLogDto',
			'CreatePaymentMethodDto',
			'UpdatePaymentMethodDto',
			'CreatePaymentTransactionDto',
			'UpdatePaymentTransactionDto',
			'CreateSettingDto',
			'UpdateSettingDto',
			'CreateEcommerceBrandDto',
			'UpdateEcommerceBrandDto',
			'CreateEcommerceCustomerDto',
			'UpdateTopicDto',
			'UpdateEcommerceCustomerDto',
			'SearchTopicDto',
			'GetTopicPageLimitDto',
			'TopicResponseDto',
			'CreateTopicDto',
			'UpdateTopicsCategoryDto',
			'CreateTopicsCategoryDto',
			'UpdateEcommerceReviewDto',
			'CreateEcommerceReviewDto',
			'UpdateEcommerceProductionTagDto',
			'CreateEcommerceProductionTagDto',
			'UpdateEcommerceProductionPriceDto',
			'CreateEcommerceProductionPriceDto',
			'UpdateEcommerceProductionOptionDto',
			'CreateEcommerceProductionOptionDto',
			'UpdateEcommerceProductionLabelDto',
			'CreateEcommerceProductionLabelDto',
			'UpdateEcommerceProductionInventoryDto',
			'CreateEcommerceProductionInventoryDto',
			'UpdateEcommerceProductionCollectionDto',
			'CreateEcommerceProductionCollectionDto',
			'UpdateEcommerceProductionCategoryDto',
			'CreateEcommerceProductionCategoryDto',
			'UpdateEcommerceProductionAttributeDto',
			'CreateEcommerceProductionAttributeDto',
			'UpdateEcommerceProductionDto',
			'CreateEcommerceProductionDto',
			'UpdateEcommerceOrderDto',
			'CreateEcommerceOrderDto',
			'UpdateEcommerceInvoiceDto',
			'CreateEcommerceInvoiceDto',
			'UpdateEcommerceFlashSaleDto',
			'CreateEcommerceFlashSaleDto',
			'UpdateEcommerceDiscountDto',
			'CreateEcommerceDiscountDto',
			'PaginatedReviewResponseDto',
			'CredentialsDto',
			'LoginRequestDto',
			'RoleDto',
			'MetaDto',
			'CreateFaqItemDto',
			'BlogTagDto',
			'FaqItemDto',
			'UpdateFaqItemDto',
			'PaymentLogDto',
			'PaginatedFaqItemResponseDto',
			'UpdateFaqCategoryDto',
			'PostDto',
			'UpdatePostDto',
			'CreateBlogTagDto',
			'PaginatedBlogTagResponseDto',
			'UpdateBlogTagDto',
			'ContactDto',
			'CreateFaqCategoryDto',
			'FaqCategoryDto',
			'PaginatedFaqCategoryResponseDto',
			'PaginatedPostResponseDto',
			'PostAuthorDto',
			'CreatePostDto',
			'UpdateBlogCategoryDto',
			'BlogCategoryDto',
			'PaginationMetaDto',
			'PaginatedDto',
			'PaginatedBlogCategoryResponseDto',
			'CreateBlogCategoryDto',
			'ReviewedProductInfoDto',
			'PaginatedPriceResponseDto',
			'PaginatedInventoryResponseDto',
			'PaginatedCollectionResponseDto',
			'PaginatedFlashSaleResponseDto',
			'FlashSaleProductDetailsDto',
			'CreateProductOptionDto',
			'PaginatedAttributeResponseDto',
			'PaginatedProductResponseDto',
			'PaginatedPaymentMethodResponseDto',
			'PaginatedPaymentLogResponseDto',
			'PaymentMethodDto',
			'CreateTransactionDto',
			'TransactionOrderInfoDto',
			'TransactionUserInfo',
			'TransactionDto',
			'SettingDto',
			'UpdateTransactionDto',
			'PaginatedTransactionResponseDto',
			'PermissionDto',
			'PaginatedPermissionResponseDto',
			'CreateBrandDto',
			'DiscountCategoryInfoDto',
			'BrandDto',
			'PaginatedBrandResponseDto',
			'CreateCustomerDto',
			'UpdateBrandDto',
			'PaginatedOrderResponseDto',
			'CustomerDto',
			'PaginatedCustomerResponseDto',
			'UpdateCustomerDto',
			'InvoiceItemDto',
			'CreateInvoiceDto',
			'InvoiceDto',
			'PaginatedInvoiceResponseDto',
			'UpdateInvoiceDto',
			'CreateOrderDto',
			'OrderDto',
			'UpdateOrderDto',
			'CreateDiscountDto',
			'DiscountProductInfoDto',
			'DiscountDto',
			'UpdateDiscountDto',
			'PaginatedDiscountResponseDto',
			'ProductImageDto',
			'LabelDto',
			'CreateProductDto',
			'ProductDto',
			'UpdateProductDto',
			'CreateCategoryDto',
			'CategoryDto',
			'PaginatedCategoryResponseDto',
			'CreateAttributeDto',
			'UpdateCategoryDto',
			'AttributeDto',
			'UpdateAttributeDto',
			'ProductOptionDto',
			'FindAllProductsBodyDto',
			'PaginatedProductOptionResponseDto',
			'UpdateProductOptionDto',
			'TagDto',
			'CreateTagDto',
			'PaginatedTagResponseDto',
			'UpdateTagDto',
			'CreateLabelDto',
			'PaginatedLabelResponseDto',
			'UpdateLabelDto',
			'FlashSaleProductInputDto',
			'CreateFlashSaleDto',
			'FlashSaleDto',
			'UpdateFlashSaleDto',
			'CreateCollectionDto',
			'CollectionProductInfoDto',
			'CollectionDto',
			'UpdateCollectionDto',
			'CreateInventoryDto',
			'InventoryProductInfoDto',
			'InventoryDto',
			'UpdateInventoryDetailsDto',
			'AdjustStockDto',
			'CreatePriceDto',
			'PriceProductInfoDto',
			'PriceDto',
			'UpdatePriceDto',
			'ReviewerInfoDto',
			'CreateReviewDto',
			'ReviewDto',
			'UpdateReviewDto',
			'TopicAuthorDto',
			'UpdateTopicItemDto',
			'PaginatedTopicItemResponseDto',
			'TopicItemDto',
			'CreateTopicItemDto',
			'UpdateTopicCategoryDto',
			'PaginatedTopicCategoryResponseDto',
			'TopicCategoryDto',
			'CreateTopicCategoryDto',
			'SearchUserDto', 'GetUserPageLimitDto', 'CreateRoleDto',
			'UpdateRoleDto', 'SearchRoleDto', 'GetRolePageLimitDto',
			'CreatePermissionDto', 'UpdatePermissionDto', 'SearchPermissionDto', 'GetPermissionPageLimitDto',
			'CreatePermissionGroupDto', 'UpdatePermissionGroupDto', 'SearchPermissionGroupDto', 'GetPermissionGroupPageLimitDto',
			'CreatePermissionGroupPermissionDto', 'UpdatePermissionGroupPermissionDto', 'SearchPermissionGroupPermissionDto', 'GetPermissionGroupPermissionPageLimitDto',
		];
		hideSwaggerSchemas(swaggerDocument, schemasToHide);

		// Setup Swagger UI at /api
		SwaggerModule.setup('api', app, swaggerDocument);
		logger.log('Swagger setup completed successfully');
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		const stack = error instanceof Error ? error.stack : undefined;
		logger.error(`Failed to setup Swagger: ${message}`, stack);
		throw error;
	}
}