import type { AuditStore } from "@mer/backend-platform";
import {
	DeliveryCrudService,
	type DeliveryRecord,
} from "../../../../../shared/delivery-crud";
import { FRONTEND_DELIVERY_KIT_DEF } from "../domain/frontend-delivery-kit";
import type { InMemoryFrontendDeliveryKitStore } from "./frontend-delivery-kit-store";

/**
 * Frontend Delivery Kit service: Figma-to-code kits, pages and
 * components, plus `exportKit` — a self-contained delivery manifest
 * (kit + pages + components + QA readiness) the receiving team can
 * verify without admin access. Readiness counts only done pages and
 * components; an empty kit exports at 0%, never a fake 100%.
 */
export class FrontendDeliveryKitService extends DeliveryCrudService {
	constructor(
		store: InMemoryFrontendDeliveryKitStore,
		deps: { audit?: AuditStore } = {},
	) {
		super(FRONTEND_DELIVERY_KIT_DEF, store, deps);
	}

	exportKit(
		tenantId: string,
		kitId: string,
	): {
		manifestVersion: "v1";
		exportedAt: string;
		kit: DeliveryRecord;
		pages: DeliveryRecord[];
		components: DeliveryRecord[];
		readiness: {
			pagesTotal: number;
			pagesDone: number;
			componentsTotal: number;
			componentsDone: number;
			percent: number;
		};
	} {
		const kit = this.get(tenantId, "kits", kitId);
		const pages = this.list(tenantId, "pages", { filters: { kitId } });
		const components = this.list(tenantId, "components", {
			filters: { kitId },
		});
		const pagesDone = pages.filter((row) => row.status === "done").length;
		const componentsDone = components.filter(
			(row) => row.status === "done",
		).length;
		const total = pages.length + components.length;
		return {
			manifestVersion: "v1",
			exportedAt: new Date().toISOString(),
			kit,
			pages,
			components,
			readiness: {
				pagesTotal: pages.length,
				pagesDone,
				componentsTotal: components.length,
				componentsDone,
				percent:
					total === 0
						? 0
						: Math.round(((pagesDone + componentsDone) / total) * 100),
			},
		};
	}
}
