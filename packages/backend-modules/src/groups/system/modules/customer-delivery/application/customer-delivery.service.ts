import type { AuditStore } from "@mer/backend-platform";
import { DeliveryCrudService } from "../../../../../shared/delivery-crud";
import { CUSTOMER_DELIVERY_DEF } from "../domain/customer-delivery";
import type { InMemoryCustomerDeliveryStore } from "./customer-delivery-store";

/** Customer Delivery service: customer delivery projects, milestones and handovers for MER Platform go-lives. */
export class CustomerDeliveryService extends DeliveryCrudService {
	constructor(store: InMemoryCustomerDeliveryStore, deps: { audit?: AuditStore } = {}) {
		super(CUSTOMER_DELIVERY_DEF, store, deps);
	}
}
