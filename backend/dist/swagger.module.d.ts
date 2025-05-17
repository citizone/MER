import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
export declare function hideSwaggerSchemas(document: any, schemasToHide: string[]): void;
export declare function setupSwagger(app: INestApplication, configService: ConfigService): void;
