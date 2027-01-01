import type { DeliveryModuleDef } from "../../../../../shared/delivery-crud";

/**
 * Data Migration (group I): data migration jobs, field mappings and import runs from KiotViet/Sapo/MISA/Excel and other sources.
 * Resources and seeded select options are declared here; the shared
 * delivery CRUD engine owns tenant isolation, validation, FK
 * integrity, idempotent create and audit (see shared/delivery-crud).
 */
export const DATA_MIGRATION_DEF: DeliveryModuleDef = {
	slug: "data-migration",
	resources: [
		{
			key: "jobs",
			fields: [
				{ name: "name", kind: "text", required: true },
				{ name: "sourceSystem", kind: "select", options: ["kiotviet", "sapo", "misa", "haravan", "wordpress", "excel-csv", "other"] },
				{ name: "entityType", kind: "select", options: ["products", "customers", "orders", "inventory", "suppliers", "accounting"] },
				{ name: "status", kind: "select", options: ["draft", "mapping", "dry-run", "importing", "completed", "failed", "rolled-back"] },
				{ name: "totalRows", kind: "number", min: 0, defaultValue: 0 },
				{ name: "importedRows", kind: "number", min: 0, defaultValue: 0 },
				{ name: "failedRows", kind: "number", min: 0, defaultValue: 0 },
				{ name: "note", kind: "text" },
			],
		},
		{
			key: "mappings",
			fields: [
				{ name: "jobId", kind: "text", required: true, fk: "jobs" },
				{ name: "sourceField", kind: "text", required: true },
				{ name: "targetField", kind: "text", required: true },
				{ name: "transform", kind: "select", options: ["none", "trim", "lowercase", "uppercase", "number", "date", "boolean"] },
				{ name: "required", kind: "boolean" },
			],
		},
		{
			key: "runs",
			fields: [
				{ name: "jobId", kind: "text", required: true, fk: "jobs" },
				{ name: "mode", kind: "select", options: ["dry-run", "import", "rollback"] },
				{ name: "status", kind: "select", options: ["queued", "running", "completed", "failed"] },
				{ name: "processedRows", kind: "number", min: 0, defaultValue: 0 },
				{ name: "errorRows", kind: "number", min: 0, defaultValue: 0 },
				{ name: "note", kind: "text" },
			],
		},
	],
};
