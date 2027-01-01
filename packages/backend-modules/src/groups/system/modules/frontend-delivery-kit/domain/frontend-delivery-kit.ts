import type { DeliveryModuleDef } from "../../../../../shared/delivery-crud";

/**
 * Frontend Delivery Kit (group I): frontend delivery kits: Figma-to-code kits, pages and components with QA status.
 * Resources and seeded select options are declared here; the shared
 * delivery CRUD engine owns tenant isolation, validation, FK
 * integrity, idempotent create and audit (see shared/delivery-crud).
 */
export const FRONTEND_DELIVERY_KIT_DEF: DeliveryModuleDef = {
	slug: "frontend-delivery-kit",
	resources: [
		{
			key: "kits",
			fields: [
				{ name: "name", kind: "text", required: true },
				{ name: "framework", kind: "select", options: ["nuxt", "next", "react", "vue", "static-html"] },
				{ name: "status", kind: "select", options: ["draft", "design", "development", "qa", "delivered"] },
				{ name: "figmaUrl", kind: "url" },
				{ name: "repositoryUrl", kind: "url" },
				{ name: "note", kind: "text" },
			],
		},
		{
			key: "pages",
			fields: [
				{ name: "kitId", kind: "text", required: true, fk: "kits" },
				{ name: "name", kind: "text", required: true },
				{ name: "routePath", kind: "text", required: true },
				{ name: "status", kind: "select", options: ["todo", "design", "building", "qa", "done"] },
				{ name: "responsive", kind: "boolean", defaultValue: true },
			],
		},
		{
			key: "components",
			fields: [
				{ name: "kitId", kind: "text", required: true, fk: "kits" },
				{ name: "name", kind: "text", required: true },
				{ name: "category", kind: "select", options: ["layout", "navigation", "commerce", "content", "form", "feedback"] },
				{ name: "status", kind: "select", options: ["todo", "building", "qa", "done"] },
				{ name: "note", kind: "text" },
			],
		},
	],
};
