import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

@Module({})
class WorkerModule {}
async function bootstrap() {
    const app = await NestFactory.createApplicationContext(WorkerModule);
    app.enableShutdownHooks();
    // Keep the idle context alive until the first job consumer is registered.
    const timer = setInterval(() => {}, 60_000);
    process.once("beforeExit", () => clearInterval(timer));
}
void bootstrap();
