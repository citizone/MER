import type { DeliveryModuleDef } from "../../../../../shared/delivery-crud";

/**
 * Product Insights (group I): product insight metrics, snapshots and action insights for MER Platform tenants.
 * Resources and seeded select options are declared here; the shared
 * delivery CRUD engine owns tenant isolation, validation, FK
 * integrity, idempotent create and audit (see shared/delivery-crud).
 */
export const PRODUCT_INSIGHTS_DEF: DeliveryModuleDef = {
	slug: "product-insights",
	resources: [
		{
			key: "metrics",
			fields: [
				{ name: "code", kind: "text", required: true },
				{ name: "name", kind: "text", required: true },
				{ name: "unit", kind: "select", options: ["count", "percent", "vnd", "minutes", "score"] },
				{ name: "direction", kind: "select", options: ["higher-better", "lower-better"] },
				{ name: "targetValue", kind: "number" },
				{ name: "note", kind: "text" },
			],
			uniqueField: "code",
		},
		{
			key: "snapshots",
			fields: [
				{ name: "metricId", kind: "text", required: true, fk: "metrics" },
				{ name: "periodLabel", kind: "text", required: true },
				{ name: "value", kind: "number", required: true },
				{ name: "source", kind: "select", options: ["manual", "api", "import", "system"] },
				{ name: "capturedAt", kind: "date" },
				{ name: "note", kind: "text" },
			],
		},
		{
			key: "insights",
			fields: [
				{ name: "metricId", kind: "text", fk: "metrics", fkOptional: true },
				{ name: "title", kind: "text", required: true },
				{ name: "severity", kind: "select", options: ["info", "warning", "critical"] },
				{ name: "status", kind: "select", options: ["open", "acknowledged", "resolved"] },
				{ name: "description", kind: "text" },
				{ name: "recommendation", kind: "text" },
			],
		},
	],
};
