import type { AuditStore } from "@mer/backend-platform";
import { DeliveryCrudService } from "../../../../../shared/delivery-crud";
import { DATA_MIGRATION_DEF } from "../domain/data-migration";
import type { InMemoryDataMigrationStore } from "./data-migration-store";

/** Data Migration service: data migration jobs, field mappings and import runs from KiotViet/Sapo/MISA/Excel and other sources. */
export class DataMigrationService extends DeliveryCrudService {
	constructor(store: InMemoryDataMigrationStore, deps: { audit?: AuditStore } = {}) {
		super(DATA_MIGRATION_DEF, store, deps);
	}
}
