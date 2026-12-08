import "reflect-metadata";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { buildCorsOptions } from "./cors-options";
async function bootstrap() {
	const app = await NestFactory.create(AppModule);
	app.setGlobalPrefix("api");
	// CORS (ARCH-20): env-driven allowlist — apex + admin subdomain by
	// default, tenant custom domains only when the operator adds them.
	app.enableCors(
		buildCorsOptions({
			CORS_ALLOWED_ORIGINS: process.env.CORS_ALLOWED_ORIGINS,
			CORS_ALLOWED_ORIGIN_SUFFIXES:
				process.env.CORS_ALLOWED_ORIGIN_SUFFIXES,
			DOMAIN: process.env.DOMAIN,
			NODE_ENV: process.env.NODE_ENV,
		}),
	);
	app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
			forbidNonWhitelisted: true,
			transform: true,
		}),
	);
	app.enableShutdownHooks();
	await app.listen(Number(process.env.PORT ?? 3001), "0.0.0.0");
}
void bootstrap();
