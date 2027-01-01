import type { AuditStore } from "@mer/backend-platform";
import { DeliveryCrudService } from "../../../../../shared/delivery-crud";
import { PRODUCT_INSIGHTS_DEF } from "../domain/product-insights";
import type { InMemoryProductInsightsStore } from "./product-insights-store";

/** Product Insights service: product insight metrics, snapshots and action insights for MER Platform tenants. */
export class ProductInsightsService extends DeliveryCrudService {
	constructor(store: InMemoryProductInsightsStore, deps: { audit?: AuditStore } = {}) {
		super(PRODUCT_INSIGHTS_DEF, store, deps);
	}
}
