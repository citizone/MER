import type { AuditStore } from "@mer/backend-platform";
import { DeliveryCrudService } from "../../../../../shared/delivery-crud";
import { FRONTEND_DELIVERY_KIT_DEF } from "../domain/frontend-delivery-kit";
import type { InMemoryFrontendDeliveryKitStore } from "./frontend-delivery-kit-store";

/** Frontend Delivery Kit service: frontend delivery kits: Figma-to-code kits, pages and components with QA status. */
export class FrontendDeliveryKitService extends DeliveryCrudService {
	constructor(store: InMemoryFrontendDeliveryKitStore, deps: { audit?: AuditStore } = {}) {
		super(FRONTEND_DELIVERY_KIT_DEF, store, deps);
	}
}
