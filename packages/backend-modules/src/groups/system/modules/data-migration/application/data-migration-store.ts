import { InMemoryDeliveryStore } from "../../../../../shared/delivery-crud";

/** Snapshot-persistent store for data-migration (see shared/delivery-crud). */
export class InMemoryDataMigrationStore extends InMemoryDeliveryStore {}
