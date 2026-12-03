import { HealthController } from './health.controller';
import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountingModule, ArchitectureOperationsModule, AuditActivityModule, CatalogInventoryModule, CatalogModule, CustomerCrmModule, PosSalesModule, ProductSeoModule, UserAccountsModule } from '@mer/backend-modules';
import { DATABASE, createDatabase } from '@mer/backend-platform';
import { SessionGuard } from './session.guard';

@Global()
@Module({ providers: [{ provide: DATABASE, useFactory: () => createDatabase().initialize() }], exports: [DATABASE] })
class DatabaseModule {}

@Module({ imports: [DatabaseModule, CatalogModule, ArchitectureOperationsModule, AuditActivityModule, UserAccountsModule, ProductSeoModule, CatalogInventoryModule, CustomerCrmModule, AccountingModule, PosSalesModule], controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: SessionGuard }] })
export class AppModule {}
