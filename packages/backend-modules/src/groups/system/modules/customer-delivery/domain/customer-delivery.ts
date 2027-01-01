import type { DeliveryModuleDef } from "../../../../../shared/delivery-crud";

/**
 * Customer Delivery (group I): customer delivery projects, milestones and handovers for MER Platform go-lives.
 * Resources and seeded select options are declared here; the shared
 * delivery CRUD engine owns tenant isolation, validation, FK
 * integrity, idempotent create and audit (see shared/delivery-crud).
 */
export const CUSTOMER_DELIVERY_DEF: DeliveryModuleDef = {
	slug: "customer-delivery",
	resources: [
		{
			key: "projects",
			fields: [
				{ name: "name", kind: "text", required: true },
				{ name: "customerName", kind: "text", required: true },
				{ name: "packageTier", kind: "select", options: ["starter", "growth", "business", "enterprise"] },
				{ name: "status", kind: "select", options: ["draft", "in-progress", "uat", "go-live", "completed", "on-hold"] },
				{ name: "ownerName", kind: "text" },
				{ name: "targetGoLiveDate", kind: "date" },
				{ name: "note", kind: "text" },
			],
		},
		{
			key: "milestones",
			fields: [
				{ name: "projectId", kind: "text", required: true, fk: "projects" },
				{ name: "title", kind: "text", required: true },
				{ name: "status", kind: "select", options: ["pending", "in-progress", "done", "blocked"] },
				{ name: "dueDate", kind: "date" },
				{ name: "acceptanceNote", kind: "text" },
			],
		},
		{
			key: "handovers",
			fields: [
				{ name: "projectId", kind: "text", required: true, fk: "projects" },
				{ name: "type", kind: "select", options: ["training", "documentation", "credentials", "acceptance"] },
				{ name: "status", kind: "select", options: ["pending", "scheduled", "done"] },
				{ name: "scheduledAt", kind: "date" },
				{ name: "note", kind: "text" },
			],
		},
	],
};
