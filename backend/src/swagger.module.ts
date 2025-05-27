import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CredentialsDto } from '@src/user/auth/dto/credentials.dto';
import { LoginRequestDto } from '@src/user/auth/dto/login-request.dto';

interface AppConfig {
	appName: string;
	appDescription: string;
}

/**
 * Removes specified schemas from Swagger document and replaces references with generic types.
 * @param document - The Swagger document to modify.
 * @param schemasToHide - Array of schema names to hide.
 */
export function hideSwaggerSchemas(document: any, schemasToHide: string[]): void {
	if (!document.components?.schemas) return;

	// Remove specified schemas
	schemasToHide.forEach((schemaName) => {
		delete document.components.schemas[schemaName];
	});

	// Replace references to hidden schemas in responses and request bodies
	Object.entries(document.paths).forEach(([path, methods]) => {
		Object.entries(methods as Record<string, any>).forEach(([method, operation]: [string, any]) => {
			// Handle responses
			if (operation.responses) {
				Object.entries(operation.responses).forEach(([status, response]: [string, any]) => {
					const schema = response.content?.['application/json']?.schema;
					if (schema?.$ref && schemasToHide.includes(schema.$ref.split('/').pop())) {
						response.content['application/json'].schema = { type: 'object' };
					} else if (schema?.items?.$ref && schemasToHide.includes(schema.items.$ref.split('/').pop())) {
						response.content['application/json'].schema = { type: 'array', items: { type: 'object' } };
					}
				});
			}
			// Handle request bodies
			const requestSchema = operation.requestBody?.content?.['application/json']?.schema;
			if (requestSchema?.$ref && schemasToHide.includes(requestSchema.$ref.split('/').pop())) {
				operation.requestBody.content['application/json'].schema = { type: 'object' };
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


		const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig,{
			extraModels: [CredentialsDto, LoginRequestDto] // Có thể cần nếu DTO lồng nhau không tự động nhận diện
		});


		// Hide specific schemas in Swagger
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
		logger.error(`Failed to setup Swagger: ${error.message}`, error.stack);
		throw error;
	}
}