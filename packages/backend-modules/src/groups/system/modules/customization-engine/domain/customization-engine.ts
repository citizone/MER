/**
 * Customization Engine domain (CUST-01..07) — the Rapid Custom
 * Engine: custom fields on standard objects, whole custom objects
 * with generic REST records, condition rules, computed fields and
 * versioned configuration, all per tenant and without forking.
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
	| "media"
	| "computed";

export const CUSTOM_FIELD_TYPES: readonly CustomFieldType[] = [
	"text",
	"richtext",
	"number",
	"boolean",
	"date",
	"select",
	"media",
	"computed",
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
	/** Arithmetic formula; mandatory for computed fields (CUST-05). */
	formula?: string;
	/** Formula producing the default for a number field (CUST-05). */
	defaultFormula?: string;
	/** Detail-screen section grouping in admin (CUST-03). */
	section?: string;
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
	/** Stable event code; admin renders text from code + params. */
	action: string;
	actorId: string;
	at: number;
	params?: Record<string, string | number | boolean>;
	/** Legacy hard-coded sentence; parsed into params on read. */
	summary?: string;
}

/** Full snapshot of a tenant's customizations (CUST-06/07 export). */
export interface CustomizationSnapshot {
	tenantId: string;
	version: number;
	exportedAt: number;
	fields: CustomFieldDefinition[];
	values: CustomValuesRecord[];
	history: CustomizationHistoryEntry[];
	/** Custom object definitions (CUST-02); absent in old snapshots. */
	objects?: CustomObjectDefinition[];
	/** Condition rules (CUST-04); absent in old snapshots. */
	rules?: CustomRuleDefinition[];
}

/** One field of a custom object definition (CUST-02). */
export interface CustomObjectField {
	key: string;
	label: string;
	type: CustomFieldType;
	required: boolean;
	options?: string[];
	defaultValue?: unknown;
	formula?: string;
	defaultFormula?: string;
	section?: string;
	showInList: boolean;
	showInForm: boolean;
	order: number;
}

/**
 * A tenant-defined business object (CUST-02): defined purely by
 * configuration, served by the generic record REST API — no new
 * module, no deploy. Statuses/transitions model its workflow.
 */
export interface CustomObjectDefinition {
	id: string;
	tenantId: string;
	/** Slug code, unique within the tenant. */
	code: string;
	name: string;
	description?: string;
	/** Field used as the record title in admin lists. */
	titleField?: string;
	/** Record status key; "status" unless renamed. */
	statusField: string;
	/** Workflow statuses; empty means the object has no workflow. */
	statuses: string[];
	/** Allowed transitions per status; absent = any change allowed. */
	transitions?: Record<string, string[]>;
	fields: CustomObjectField[];
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

/** One record of a custom object (CUST-02). */
export interface CustomObjectRecord {
	id: string;
	tenantId: string;
	objectCode: string;
	values: Record<string, unknown>;
	status?: string;
	createdBy?: string;
	updatedBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type RuleTrigger =
	"beforeCreate" | "afterCreate" | "beforeUpdate" | "afterUpdate";

export const RULE_TRIGGERS: readonly RuleTrigger[] = [
	"beforeCreate",
	"afterCreate",
	"beforeUpdate",
	"afterUpdate",
];

export type RuleOperator =
	| "eq"
	| "neq"
	| "gt"
	| "gte"
	| "lt"
	| "lte"
	| "contains"
	| "empty"
	| "notEmpty";

export const RULE_OPERATORS: readonly RuleOperator[] = [
	"eq",
	"neq",
	"gt",
	"gte",
	"lt",
	"lte",
	"contains",
	"empty",
	"notEmpty",
];

export interface RuleCondition {
	field: string;
	operator: RuleOperator;
	value?: unknown;
}

export interface RuleAction {
	type: "setField" | "block" | "requireField";
	field?: string;
	value?: unknown;
	message?: string;
}

/** Condition -> action rule on a custom object (CUST-04). */
export interface CustomRuleDefinition {
	id: string;
	tenantId: string;
	objectCode: string;
	name?: string;
	trigger: RuleTrigger;
	/** All conditions must hold (AND); empty = always run. */
	conditions: RuleCondition[];
	actions: RuleAction[];
	enabled: boolean;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

/** Stored configuration snapshot for version rollback (CUST-06). */
export interface ConfigVersionSnapshot {
	version: number;
	at: number;
	actorId: string;
	action?: string;
	params?: Record<string, string | number | boolean>;
	/** Legacy hard-coded sentence; parsed into params on read. */
	summary?: string;
	fields: CustomFieldDefinition[];
	objects: CustomObjectDefinition[];
	rules: CustomRuleDefinition[];
}

export const OBJECT_TYPE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FIELD_KEY_PATTERN = /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/;
