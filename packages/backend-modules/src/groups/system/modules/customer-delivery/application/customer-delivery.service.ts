import { ApiError, type AuditStore } from "@mer/backend-platform";
import {
	DeliveryCrudService,
	type DeliveryRecord,
} from "../../../../../shared/delivery-crud";
import { CUSTOMER_DELIVERY_DEF } from "../domain/customer-delivery";
import type { InMemoryCustomerDeliveryStore } from "./customer-delivery-store";

const HANDOVER_TYPES = [
	"training",
	"documentation",
	"credentials",
	"acceptance",
] as const;

/**
 * Customer Delivery service: delivery projects, milestones and
 * handovers, plus the go-live gate:
 *
 * - `handoverChecklist` idempotently ensures the four standard
 *   handover items exist for a project and reports readiness
 *   (milestones done, handovers done, percent).
 * - `completeProject` refuses (409, listing what is missing) until
 *   every milestone and handover is done — a project cannot be
 *   marked completed with open acceptance work.
 */
export class CustomerDeliveryService extends DeliveryCrudService {
	constructor(
		store: InMemoryCustomerDeliveryStore,
		deps: { audit?: AuditStore } = {},
	) {
		super(CUSTOMER_DELIVERY_DEF, store, deps);
	}

	handoverChecklist(
		tenantId: string,
		projectId: string,
		options: { actorId?: string } = {},
	): {
		project: DeliveryRecord;
		handovers: DeliveryRecord[];
		milestonesTotal: number;
		milestonesDone: number;
		handoversDone: number;
		readinessPercent: number;
		ready: boolean;
	} {
		const project = this.get(tenantId, "projects", projectId);
		const existing = this.list(tenantId, "handovers", {
			filters: { projectId },
		});
		for (const type of HANDOVER_TYPES) {
			if (!existing.some((row) => row.type === type)) {
				this.create(
					tenantId,
					"handovers",
					{ projectId, type, status: "pending" },
					{ actorId: options.actorId },
				);
			}
		}
		const handovers = this.list(tenantId, "handovers", {
			filters: { projectId },
		});
		const milestones = this.list(tenantId, "milestones", {
			filters: { projectId },
		});
		const milestonesDone = milestones.filter(
			(row) => row.status === "done",
		).length;
		const handoversDone = handovers.filter(
			(row) => row.status === "done",
		).length;
		const total = milestones.length + handovers.length;
		const done = milestonesDone + handoversDone;
		return {
			project,
			handovers,
			milestonesTotal: milestones.length,
			milestonesDone,
			handoversDone,
			readinessPercent: total === 0 ? 0 : Math.round((done / total) * 100),
			ready:
				milestones.length > 0 &&
				milestonesDone === milestones.length &&
				handoversDone === handovers.length,
		};
	}

	completeProject(
		tenantId: string,
		projectId: string,
		options: { actorId?: string } = {},
	): DeliveryRecord {
		const checklist = this.handoverChecklist(tenantId, projectId, options);
		if (!checklist.ready) {
			const missing: string[] = [];
			if (checklist.milestonesTotal === 0)
				missing.push("no milestones defined");
			else if (checklist.milestonesDone < checklist.milestonesTotal)
				missing.push(
					`${checklist.milestonesTotal - checklist.milestonesDone} milestone(s) not done`,
				);
			const openHandovers = checklist.handovers.filter(
				(row) => row.status !== "done",
			);
			if (openHandovers.length > 0)
				missing.push(
					`handover not done: ${openHandovers.map((row) => String(row.type)).join(", ")}`,
				);
			throw new ApiError(
				"PROJECT_NOT_READY",
				`Project cannot complete: ${missing.join("; ")}`,
				409,
				{ missing },
			);
		}
		return this.update(
			tenantId,
			"projects",
			projectId,
			{ status: "completed" },
			{ actorId: options.actorId },
		);
	}
}
