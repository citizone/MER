/**
 * Customization Engine domain (CUST-01 + CUST-07).
 *
 * The "customize without forking" layer of the MER Platform
 * Framework: a tenant (customer site) adds its own fields on top of
 * standard objects (product, customer, order, entry, ...) purely by
 * configuration. Definitions and values live in this module's own
 * store, separate from core/blueprint data, so upgrading the core
 * or a blueprint can add new defaults but can never overwrite or
 * delete what a customer configured (CUST-07).
 */

export type CustomFieldType =
	| "text"
	| "richtext"
	| "number"
	| "boolean"
	| "date"
	| "select"
	| "media";

export const CUSTOM_FIELD_TYPES: readonly CustomFieldType[] = [
	"text",
	"richtext",
	"number",
	"boolean",
	"date",
	"select",
	"media",
];

/**
 * Core field names a custom field may never shadow: they belong to
 * the standard object itself, and redefining them per tenant would
 * fork the core contract.
 */
export const RESERVED_FIELD_KEYS: readonly string[] = [
	"id",
	"tenantId",
	"createdAt",
	"updatedAt",
	"status",
	"slug",
	"title",
	"code",
	"name",
];

export interface CustomFieldDefinition {
	id: string;
	tenantId: string;
	/** Standard object the field extends, e.g. product/customer/order. */
	objectType: string;
	/** Slug key, unique within tenant + objectType. */
	key: string;
	label: string;
	type: CustomFieldType;
	required: boolean;
	/** Allowed values; mandatory and non-empty for select fields. */
	options?: string[];
	defaultValue?: unknown;
	/** Admin list column visibility (default false). */
	showInList: boolean;
	/** Admin form visibility (default true). */
	showInForm: boolean;
	/** Display order in admin form/list (ascending). */
	order: number;
	/** Who introduced the definition: the customer, or a core default. */
	source: "custom" | "core-default";
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

/** Stored custom values for one standard object instance. */
export interface CustomValuesRecord {
	tenantId: string;
	objectType: string;
	objectId: string;
	values: Record<string, unknown>;
	createdAt: number;
	updatedAt: number;
	updatedBy?: string;
}

/** One entry in the tenant's customization change history (CUST-07). */
export interface CustomizationHistoryEntry {
	/** Config version after this change. */
	version: number;
	action: string;
	actorId: string;
	at: number;
	summary: string;
}

/** Full snapshot of a tenant's customizations (CUST-07 export). */
export interface CustomizationSnapshot {
	tenantId: string;
	version: number;
	exportedAt: number;
	fields: CustomFieldDefinition[];
	values: CustomValuesRecord[];
	history: CustomizationHistoryEntry[];
}

export const OBJECT_TYPE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FIELD_KEY_PATTERN = /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/;
