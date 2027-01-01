import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryDataMigrationStore } from "./application/data-migration-store";
import { DataMigrationService } from "./application/data-migration.service";
import { DataMigrationController } from "./presentation/http/data-migration.controller";

/**
 * Data Migration (group I): data migration jobs, field mappings and import runs from KiotViet/Sapo/MISA/Excel and other sources.
 * Records persist through the snapshot registry so they survive API
 * restarts; mutations are audit-logged.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [DataMigrationController],
	providers: [
		{
			provide: InMemoryDataMigrationStore,
			useFactory: () =>
				registerPersistentStore(
					"data-migration:InMemoryDataMigrationStore",
					new InMemoryDataMigrationStore(),
				),
		},
		{
			provide: DataMigrationService,
			inject: [InMemoryDataMigrationStore, AuditStore],
			useFactory: (store: InMemoryDataMigrationStore, audit: AuditStore) =>
				new DataMigrationService(store, { audit }),
		},
	],
	exports: [DataMigrationService, InMemoryDataMigrationStore],
})
export class DataMigrationModule {}
