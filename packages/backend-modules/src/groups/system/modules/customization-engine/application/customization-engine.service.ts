import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	paginate,
	parsePageQuery,
	matchesSearch,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	CUSTOM_FIELD_TYPES,
	FIELD_KEY_PATTERN,
	OBJECT_TYPE_PATTERN,
	RESERVED_FIELD_KEYS,
	RULE_OPERATORS,
	RULE_TRIGGERS,
	type CustomFieldDefinition,
	type CustomFieldType,
	type CustomObjectDefinition,
	type CustomObjectField,
	type CustomObjectRecord,
	type CustomRuleDefinition,
	type CustomValuesRecord,
	type CustomizationSnapshot,
	type RuleAction,
	type RuleCondition,
	type RuleOperator,
	type RuleTrigger,
} from "../domain/customization-engine";
import {
	evaluateFormula,
	parseFormula,
	type ParsedFormula,
} from "../domain/formula";
import type {
	CustomizationEngineStore,
	TenantCustomizationState,
} from "./customization-engine-store";

export interface CustomizationEngineServiceDeps {
	audit?: AuditStore;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface CreateCustomFieldInput {
	objectType?: unknown;
	key?: unknown;
	label?: unknown;
	type?: unknown;
	required?: unknown;
	options?: unknown;
	defaultValue?: unknown;
	formula?: unknown;
	defaultFormula?: unknown;
	section?: unknown;
	showInList?: unknown;
	showInForm?: unknown;
	order?: unknown;
}

export interface DefineObjectInput {
	code?: unknown;
	name?: unknown;
	description?: unknown;
	titleField?: unknown;
	statusField?: unknown;
	statuses?: unknown;
	transitions?: unknown;
	fields?: unknown;
}

export interface DefineRuleInput {
	objectCode?: unknown;
	name?: unknown;
	trigger?: unknown;
	conditions?: unknown;
	actions?: unknown;
	enabled?: unknown;
}

export interface MergeDefaultsReport {
	added: { objectType: string; key: string }[];
	kept: { objectType: string; key: string }[];
	conflicts: {
		objectType: string;
		key: string;
		coreType: string;
		customerType: string;
	}[];
	version: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidDateValue(value: string): boolean {
	const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (dateOnly) {
		const y = Number(dateOnly[1]);
		const m = Number(dateOnly[2]);
		const d = Number(dateOnly[3]);
		const date = new Date(Date.UTC(y, m - 1, d));
		return (
			date.getUTCFullYear() === y &&
			date.getUTCMonth() === m - 1 &&
			date.getUTCDate() === d
		);
	}
	return (
		/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) &&
		!Number.isNaN(Date.parse(value))
	);
}

function isValidMediaUrl(value: string): boolean {
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/** Returns an error message when the value does not fit the field type. */
function valueTypeError(
	field: Pick<CustomFieldDefinition, "type" | "options">,
	value: unknown,
): string | null {
	switch (field.type) {
		case "text":
		case "richtext":
			return typeof value === "string" ? null : "must be a text string";
		case "number":
		case "computed":
			return typeof value === "number" && Number.isFinite(value)
				? null
				: "must be a number";
		case "boolean":
			return typeof value === "boolean" ? null : "must be true/false";
		case "date":
			return typeof value === "string" && isValidDateValue(value)
				? null
				: "must be a valid date (YYYY-MM-DD)";
		case "select":
			return typeof value === "string" &&
				(field.options ?? []).includes(value)
				? null
				: `must be one of: ${(field.options ?? []).join(", ")}`;
		case "media":
			return typeof value === "string" && isValidMediaUrl(value)
				? null
				: "must be an http/https URL";
	}
}

interface ParsedField {
	objectType: string;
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
 * Customization Engine service (CUST-01 + CUST-07).
 *
 * Tenants extend standard objects with their own fields by
 * configuration only — no core fork. Definitions and values are
 * stored apart from core/blueprint data with a config version and
 * change history; merging new core defaults (a core/blueprint
 * upgrade) only adds what is missing and never edits or deletes a
 * customer's customization, so upgrades cannot overwrite tenant
 * configuration. Every input is validated at the boundary and ALL
 * field errors are reported together (VALIDATION_FAILED with
 * details.fields), matching the repo validation standard.
 */
export class CustomizationEngineService {
	constructor(
		private readonly store: CustomizationEngineStore,
		private readonly deps: CustomizationEngineServiceDeps = {},
	) {}

	// ── Field definitions (CUST-01) ─────────────────────────────────

	createField(
		tenantId: string,
		input: CreateCustomFieldInput,
		options: CallOptions = {},
	): CustomFieldDefinition {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const parsed = this.parseFieldDefinition(input ?? {}, validator, "");
		validator.throwIfInvalid();

		const state = this.store.getState(tenant);
		if (
			state.fields.some(
				(f) =>
					f.objectType === parsed.objectType && f.key === parsed.key,
			)
		) {
			throw new ApiError(
				"CUSTOM_FIELD_EXISTS",
				`Custom field ${parsed.key} already exists on ${parsed.objectType}`,
				409,
				{ objectType: parsed.objectType, key: parsed.key },
			);
		}
		const now = Date.now();
		const field: CustomFieldDefinition = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			source: "custom",
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		state.fields.push(field);
		this.bumpVersion(
			state,
			options,
			"field-created",
			{ fieldKey: field.key, fieldType: field.type, objectType: field.objectType },
		);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.field-created", field.id, {
			objectType: field.objectType,
			key: field.key,
			type: field.type,
			version: state.version,
		});
		return field;
	}

	listFields(tenantId: string, objectType?: string): CustomFieldDefinition[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (objectType !== undefined && !OBJECT_TYPE_PATTERN.test(objectType)) {
			const validator = new FieldValidator();
			validator.add(
				"objectType",
				"INVALID_SLUG",
				"objectType must be a slug of lowercase letters, digits and dashes",
			);
			validator.throwIfInvalid();
		}
		return this.store
			.getState(tenant)
			.fields.filter((f) => !objectType || f.objectType === objectType)
			.sort(
				(a, b) =>
					a.objectType.localeCompare(b.objectType) ||
					a.order - b.order ||
					a.createdAt - b.createdAt,
			);
	}

	/**
	 * Deletes a definition only. Stored values are kept and reported
	 * as orphans so no customer data is silently destroyed.
	 */
	deleteField(
		tenantId: string,
		fieldId: string,
		options: CallOptions = {},
	): {
		deleted: CustomFieldDefinition;
		orphanedValueCount: number;
		orphanedObjectIds: string[];
		version: number;
	} {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const index = state.fields.findIndex((f) => f.id === fieldId);
		if (index < 0) {
			throw new ApiError(
				"CUSTOM_FIELD_NOT_FOUND",
				"Custom field does not exist",
				404,
				{ fieldId },
			);
		}
		const deleted = state.fields.splice(index, 1)[0]!;
		const orphanedObjectIds = state.values
			.filter(
				(r) =>
					r.objectType === deleted.objectType &&
					deleted.key in r.values,
			)
			.map((r) => r.objectId);
		this.bumpVersion(
			state,
			options,
			"field-deleted",
			{ fieldKey: deleted.key, objectType: deleted.objectType, orphanValues: orphanedObjectIds.length },
		);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.field-deleted", deleted.id, {
			objectType: deleted.objectType,
			key: deleted.key,
			orphanedValueCount: orphanedObjectIds.length,
			version: state.version,
		});
		return {
			deleted,
			orphanedValueCount: orphanedObjectIds.length,
			orphanedObjectIds,
			version: state.version,
		};
	}

	// ── Values (CUST-01) ────────────────────────────────────────────

	/**
	 * Partial merge of custom values for one object instance,
	 * validated against the tenant's definitions: unknown fields,
	 * wrong types, select values outside options, media that is not
	 * a URL and missing required fields are all reported together.
	 */
	setValues(
		tenantId: string,
		objectType: string,
		objectId: string,
		values: unknown,
		options: CallOptions = {},
	): ReturnType<CustomizationEngineService["getValues"]> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		if (!OBJECT_TYPE_PATTERN.test(objectType ?? "")) {
			validator.add(
				"objectType",
				"INVALID_SLUG",
				"objectType must be a slug of lowercase letters, digits and dashes",
			);
		}
		if (typeof objectId !== "string" || !objectId.trim()) {
			validator.add("objectId", "REQUIRED", "objectId is required");
		}
		if (!isRecord(values)) {
			validator.add("values", "INVALID_TYPE", "values must be an object");
		}
		validator.throwIfInvalid();
		const incoming = values as Record<string, unknown>;

		const state = this.store.getState(tenant);
		const definitions = state.fields.filter(
			(f) => f.objectType === objectType,
		);
		const byKey = new Map(definitions.map((f) => [f.key, f]));
		const existing = state.values.find(
			(r) => r.objectType === objectType && r.objectId === objectId,
		);
		const merged: Record<string, unknown> = { ...(existing?.values ?? {}) };

		const erroredKeys = new Set<string>();
		for (const [key, value] of Object.entries(incoming)) {
			const definition = byKey.get(key);
			if (!definition) {
				validator.add(
					key,
					"UNKNOWN_FIELD",
					`Field ${key} is not defined for ${objectType}`,
				);
				continue;
			}
			if (definition.type === "computed") {
				erroredKeys.add(key);
				validator.add(
					key,
					"COMPUTED_READONLY",
					`${definition.label} is a computed field and cannot be entered directly`,
				);
				continue;
			}
			if (value === null || value === undefined) {
				delete merged[key];
				continue;
			}
			const error = valueTypeError(definition, value);
			if (error) {
				erroredKeys.add(key);
				validator.add(
					key,
					"INVALID_VALUE",
					`${definition.label} ${error}`,
				);
			} else {
				merged[key] = value;
			}
		}
		for (const definition of definitions) {
			if (
				definition.required &&
				!erroredKeys.has(definition.key) &&
				!(definition.key in merged) &&
				definition.defaultValue === undefined
			) {
				validator.add(
					definition.key,
					"REQUIRED",
					`${definition.label} is required`,
				);
			}
		}
		validator.throwIfInvalid();

		const now = Date.now();
		const record: CustomValuesRecord = existing ?? {
			tenantId: tenant,
			objectType,
			objectId,
			values: {},
			createdAt: now,
			updatedAt: now,
		};
		record.values = merged;
		record.updatedAt = now;
		record.updatedBy = options.actorId;
		if (!existing) state.values.push(record);
		this.store.saveState(tenant, state);
		this.audit(
			tenant,
			options,
			"customization.values-set",
			`${objectType}:${objectId}`,
			{ objectType, objectId, keys: Object.keys(incoming) },
		);
		return this.getValues(tenant, objectType, objectId);
	}

	getValues(tenantId: string, objectType: string, objectId: string) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const definitions = state.fields
			.filter((f) => f.objectType === objectType)
			.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
		const record = state.values.find(
			(r) => r.objectType === objectType && r.objectId === objectId,
		);
		const stored = record?.values ?? {};
		const definedKeys = new Set(definitions.map((f) => f.key));
		const values: Record<string, unknown> = { ...stored };
		for (const definition of definitions) {
			if (definition.type === "computed") delete values[definition.key];
			if (
				!(definition.key in values) &&
				definition.defaultValue !== undefined
			) {
				values[definition.key] = definition.defaultValue;
			}
		}
		this.applyFormulas(definitions, values);
		return {
			objectType,
			objectId,
			values,
			/** Stored keys whose definition was deleted (kept, not lost). */
			orphanKeys: Object.keys(stored).filter((k) => !definedKeys.has(k)),
			fields: definitions,
			updatedAt: record?.updatedAt ?? null,
		};
	}

	/**
	 * Admin rendering schema: the frontend admin builds the form and
	 * list columns from this configuration, no per-customer code.
	 */
	getAdminSchema(tenantId: string, objectType: string) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (!OBJECT_TYPE_PATTERN.test(objectType ?? "")) {
			const validator = new FieldValidator();
			validator.add(
				"objectType",
				"INVALID_SLUG",
				"objectType must be a slug of lowercase letters, digits and dashes",
			);
			validator.throwIfInvalid();
		}
		const definitions = this.store
			.getState(tenant)
			.fields.filter((f) => f.objectType === objectType)
			.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
		return {
			objectType,
			formFields: definitions
				.filter((f) => f.showInForm)
				.map((f) => ({
					key: f.key,
					label: f.label,
					type: f.type,
					required: f.required,
					...(f.options ? { options: f.options } : {}),
					...(f.defaultValue !== undefined
						? { defaultValue: f.defaultValue }
						: {}),
					order: f.order,
				})),
			listColumns: definitions
				.filter((f) => f.showInList)
				.map((f) => ({
					key: f.key,
					label: f.label,
					type: f.type,
					order: f.order,
				})),
		};
	}

	// ── Upgrade safety (CUST-07) ────────────────────────────────────

	exportCustomizations(tenantId: string): CustomizationSnapshot {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		return {
			tenantId: tenant,
			version: state.version,
			exportedAt: Date.now(),
			fields: state.fields,
			values: state.values,
			history: state.history.map((entry) => ({
				version: entry.version,
				action: entry.action,
				actorId: entry.actorId,
				at: entry.at,
				params:
					entry.params ??
					parseLegacyCustomizationSummary(entry.action, entry.summary ?? ""),
			})),
			objects: state.objects,
			rules: state.rules,
		};
	}

	/**
	 * Verifies everything in a snapshot is still present and
	 * unchanged. Additions since the snapshot (new core defaults,
	 * newer config version) are not differences — this is the check
	 * run after a core/blueprint upgrade.
	 */
	verifyIntact(
		tenantId: string,
		snapshot: CustomizationSnapshot,
	): { intact: boolean; differences: string[] } {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const differences: string[] = [];
		if (!isRecord(snapshot) || !Array.isArray(snapshot.fields)) {
			return { intact: false, differences: ["snapshot is invalid"] };
		}
		if (snapshot.tenantId && snapshot.tenantId !== tenant) {
			differences.push(
				`snapshot belongs to tenant ${snapshot.tenantId}, not ${tenant}`,
			);
		}
		if (
			typeof snapshot.version === "number" &&
			state.version < snapshot.version
		) {
			differences.push(
				`configuration version decreased from ${snapshot.version} to ${state.version}`,
			);
		}
		for (const field of snapshot.fields) {
			const current = state.fields.find(
				(f) => f.objectType === field.objectType && f.key === field.key,
			);
			if (!current) {
				differences.push(
					`missing definition ${field.objectType}.${field.key}`,
				);
				continue;
			}
			for (const prop of [
				"label",
				"type",
				"required",
				"showInList",
				"showInForm",
				"order",
			] as const) {
				if (current[prop] !== field[prop]) {
					differences.push(
						`definition ${field.objectType}.${field.key} changed ${prop}: ${JSON.stringify(field[prop])} -> ${JSON.stringify(current[prop])}`,
					);
				}
			}
			if (
				JSON.stringify(current.options ?? null) !==
				JSON.stringify(field.options ?? null)
			) {
				differences.push(
					`definition ${field.objectType}.${field.key} changed options`,
				);
			}
			if (
				JSON.stringify(current.defaultValue ?? null) !==
				JSON.stringify(field.defaultValue ?? null)
			) {
				differences.push(
					`definition ${field.objectType}.${field.key} changed defaultValue`,
				);
			}
		}
		for (const record of snapshot.values ?? []) {
			const current = state.values.find(
				(r) =>
					r.objectType === record.objectType &&
					r.objectId === record.objectId,
			);
			if (!current) {
				differences.push(
					`missing value ${record.objectType}:${record.objectId}`,
				);
				continue;
			}
			for (const [key, value] of Object.entries(record.values ?? {})) {
				if (
					JSON.stringify(current.values[key] ?? null) !==
					JSON.stringify(value ?? null)
				) {
					differences.push(
						`value ${record.objectType}:${record.objectId}.${key} has changed or been lost`,
					);
				}
			}
		}
		for (const object of snapshot.objects ?? []) {
			const current = state.objects.find((o) => o.code === object.code);
			if (!current) {
				differences.push(`missing custom object ${object.code}`);
			} else if (
				JSON.stringify(current.fields) !== JSON.stringify(object.fields)
			) {
				differences.push(
					`definition object ${object.code} has changed`,
				);
			}
		}
		for (const rule of snapshot.rules ?? []) {
			if (!state.rules.some((r) => r.id === rule.id)) {
				differences.push(
					`missing rule ${rule.id} on ${rule.objectCode}`,
				);
			}
		}
		return { intact: differences.length === 0, differences };
	}

	/**
	 * Simulates/applies a core or blueprint upgrade: only defaults
	 * the tenant does not have yet are added. Existing customer
	 * definitions are never edited or deleted and values are never
	 * touched; a core default whose key collides with a customer
	 * field of a different type is reported as a conflict for the
	 * operator, keeping the customer's definition.
	 */
	mergeCoreDefaults(
		tenantId: string,
		defaults: unknown,
		options: CallOptions = {},
	): MergeDefaultsReport {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		if (!Array.isArray(defaults)) {
			validator.add("defaults", "INVALID_TYPE", "defaults must be an array");
			validator.throwIfInvalid();
		}
		const parsed = (defaults as unknown[]).map((item, index) =>
			this.parseFieldDefinition(
				isRecord(item) ? item : {},
				validator,
				`defaults[${index}].`,
			),
		);
		const seen = new Set<string>();
		parsed.forEach((field, index) => {
			const id = `${field.objectType}.${field.key}`;
			if (seen.has(id)) {
				validator.add(
					`defaults[${index}].key`,
					"DUPLICATE_KEY",
					`Default ${id} is declared more than once`,
				);
			}
			seen.add(id);
		});
		validator.throwIfInvalid();

		const state = this.store.getState(tenant);
		const report: MergeDefaultsReport = {
			added: [],
			kept: [],
			conflicts: [],
			version: state.version,
		};
		const now = Date.now();
		for (const field of parsed) {
			const existing = state.fields.find(
				(f) => f.objectType === field.objectType && f.key === field.key,
			);
			if (!existing) {
				state.fields.push({
					id: randomUUID(),
					tenantId: tenant,
					...field,
					source: "core-default",
					createdAt: now,
					updatedAt: now,
				});
				report.added.push({
					objectType: field.objectType,
					key: field.key,
				});
			} else if (existing.type !== field.type) {
				report.conflicts.push({
					objectType: field.objectType,
					key: field.key,
					coreType: field.type,
					customerType: existing.type,
				});
			} else {
				report.kept.push({
					objectType: field.objectType,
					key: field.key,
				});
			}
		}
		if (report.added.length > 0) {
			this.bumpVersion(
				state,
				options,
				"defaults-merged",
				{ added: report.added.length, kept: report.kept.length, conflicts: report.conflicts.length },
			);
			this.store.saveState(tenant, state);
		}
		report.version = state.version;
		this.audit(tenant, options, "customization.defaults-merged", tenant, {
			added: report.added.length,
			kept: report.kept.length,
			conflicts: report.conflicts.length,
			version: state.version,
		});
		return report;
	}

	// ── Custom objects (CUST-02) ────────────────────────────────────

	/**
	 * Defines a whole tenant business object by configuration. From
	 * this moment the generic record API serves full CRUD for it —
	 * no new module, no deploy, core untouched.
	 */
	defineObject(
		tenantId: string,
		input: DefineObjectInput,
		options: CallOptions = {},
	): CustomObjectDefinition {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const parsed = this.parseObjectDefinition(input ?? {}, validator, "");
		validator.throwIfInvalid();
		const state = this.store.getState(tenant);
		if (state.objects.some((o) => o.code === parsed.code)) {
			throw new ApiError(
				"CUSTOM_OBJECT_EXISTS",
				`Custom object ${parsed.code} already exists`,
				409,
				{ code: parsed.code },
			);
		}
		const now = Date.now();
		const object: CustomObjectDefinition = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		state.objects.push(object);
		this.bumpVersion(
			state,
			options,
			"object-defined",
			{ objectCode: object.code, fieldCount: object.fields.length },
		);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.object-defined", object.id, {
			code: object.code,
			fieldCount: object.fields.length,
			version: state.version,
		});
		return object;
	}

	listObjects(tenantId: string): CustomObjectDefinition[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.getState(tenant)
			.objects.sort((a, b) => a.code.localeCompare(b.code));
	}

	getObject(tenantId: string, code: string): CustomObjectDefinition {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const object = this.store
			.getState(tenant)
			.objects.find((o) => o.code === code);
		if (!object) {
			throw new ApiError(
				"CUSTOM_OBJECT_NOT_FOUND",
				`Custom object ${code} does not exist`,
				404,
				{ code },
			);
		}
		return object;
	}

	/**
	 * Admin rendering schema for a custom object (CUST-03): form,
	 * list columns, detail sections and workflow actions, so the
	 * admin builds every screen from configuration alone.
	 */
	getObjectAdminSchema(tenantId: string, code: string) {
		const object = this.getObject(tenantId, code);
		const fields = [...object.fields].sort(
			(a, b) => a.order - b.order || a.key.localeCompare(b.key),
		);
		const describe = (f: CustomObjectField) => ({
			key: f.key,
			label: f.label,
			type: f.type,
			required: f.required,
			...(f.options ? { options: f.options } : {}),
			...(f.defaultValue !== undefined
				? { defaultValue: f.defaultValue }
				: {}),
			...(f.formula ? { formula: f.formula, readOnly: true } : {}),
			...(f.section ? { section: f.section } : {}),
			order: f.order,
		});
		const sections = new Map<string, ReturnType<typeof describe>[]>();
		for (const field of fields) {
			const section = field.section ?? "General";
			sections.set(section, [
				...(sections.get(section) ?? []),
				describe(field),
			]);
		}
		return {
			objectCode: object.code,
			name: object.name,
			titleField: object.titleField ?? null,
			statusField: object.statusField,
			statuses: object.statuses,
			transitions: object.transitions ?? null,
			formFields: fields.filter((f) => f.showInForm).map(describe),
			listColumns: fields.filter((f) => f.showInList).map(describe),
			detailSections: [...sections.entries()].map(
				([label, sectionFields]) => ({
					key: label,
					label,
					fields: sectionFields,
				}),
			),
			statusActions: object.statuses.map((status) => ({
				from: status,
				to:
					object.transitions?.[status] ??
					object.statuses.filter((s) => s !== status),
			})),
		};
	}

	// ── Generic records (CUST-02) ───────────────────────────────────

	createRecord(
		tenantId: string,
		objectCode: string,
		input: unknown,
		options: CallOptions = {},
	) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const object = this.requireObject(state, objectCode);
		const { values, status } = this.splitRecordInput(object, input);
		const candidate: Record<string, unknown> = { ...values };
		this.applyDefaults(object, candidate);
		const ruleRequired = this.runRules(
			state,
			object,
			"beforeCreate",
			candidate,
		);
		this.validateRecordValues(object, candidate, ruleRequired);
		const resolvedStatus = this.resolveInitialStatus(object, status);
		const now = Date.now();
		const record: CustomObjectRecord = {
			id: randomUUID(),
			tenantId: tenant,
			objectCode: object.code,
			values: this.storedValues(object, candidate),
			...(resolvedStatus ? { status: resolvedStatus } : {}),
			createdBy: options.actorId,
			updatedBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		state.records.push(record);
		this.runRules(state, object, "afterCreate", record.values);
		record.values = this.storedValues(object, record.values);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.record-created", record.id, {
			objectCode: object.code,
			status: record.status,
		});
		return this.presentRecord(object, record);
	}

	listRecords(
		tenantId: string,
		objectCode: string,
		query: Record<string, unknown> = {},
	) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const object = this.requireObject(state, objectCode);
		const validator = new FieldValidator();
		const knownKeys = new Set([
			...object.fields.map((f) => f.key),
			object.statusField,
			"page",
			"pageSize",
		]);
		for (const key of Object.keys(query)) {
			if (!knownKeys.has(key)) {
				validator.add(
					key,
					"UNKNOWN_FIELD",
					`Cannot filter by field ${key} of ${object.code}`,
				);
			}
		}
		validator.throwIfInvalid();
		const filters = Object.entries(query).filter(
			([key]) => key !== "page" && key !== "pageSize",
		);
		const matched = state.records
			.filter((r) => r.objectCode === object.code)
			.map((r) => this.presentRecord(object, r))
			.filter((presented) =>
				filters.every(([key, expected]) => {
					const actual =
						key === object.statusField
							? presented.status
							: presented.values[key];
					return this.filterMatches(actual, expected);
				}),
			)
			.sort(
				(a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id),
			);
		const page = parsePageQuery(query);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			matched.slice(start, start + page.pageSize),
			matched.length,
			page,
		);
	}

	getRecord(tenantId: string, objectCode: string, recordId: string) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const object = this.requireObject(state, objectCode);
		return this.presentRecord(
			object,
			this.requireRecord(state, object, recordId),
		);
	}

	updateRecord(
		tenantId: string,
		objectCode: string,
		recordId: string,
		input: unknown,
		options: CallOptions = {},
	) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const object = this.requireObject(state, objectCode);
		const record = this.requireRecord(state, object, recordId);
		const { values, status } = this.splitRecordInput(object, input);
		const candidate: Record<string, unknown> = { ...record.values };
		for (const [key, value] of Object.entries(values)) {
			if (value === null || value === undefined) delete candidate[key];
			else candidate[key] = value;
		}
		const ruleRequired = this.runRules(
			state,
			object,
			"beforeUpdate",
			candidate,
		);
		this.validateRecordValues(object, candidate, ruleRequired);
		const nextStatus = this.resolveTransition(
			object,
			record.status,
			status,
		);
		record.values = this.storedValues(object, candidate);
		if (nextStatus) record.status = nextStatus;
		record.updatedAt = Date.now();
		record.updatedBy = options.actorId;
		this.runRules(state, object, "afterUpdate", record.values);
		record.values = this.storedValues(object, record.values);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.record-updated", record.id, {
			objectCode: object.code,
			status: record.status,
		});
		return this.presentRecord(object, record);
	}

	deleteRecord(
		tenantId: string,
		objectCode: string,
		recordId: string,
		options: CallOptions = {},
	) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const object = this.requireObject(state, objectCode);
		const index = state.records.findIndex(
			(r) => r.objectCode === object.code && r.id === recordId,
		);
		if (index < 0) {
			throw new ApiError(
				"CUSTOM_RECORD_NOT_FOUND",
				"Record does not exist",
				404,
				{ objectCode, recordId },
			);
		}
		const [deleted] = state.records.splice(index, 1);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.record-deleted", recordId, {
			objectCode: object.code,
		});
		return { deleted: this.presentRecord(object, deleted!) };
	}

	// ── Condition rules (CUST-04) ───────────────────────────────────

	defineRule(
		tenantId: string,
		input: DefineRuleInput,
		options: CallOptions = {},
	): CustomRuleDefinition {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const validator = new FieldValidator();
		const parsed = this.parseRuleDefinition(
			input ?? {},
			state,
			validator,
			"",
		);
		validator.throwIfInvalid();
		const now = Date.now();
		const rule: CustomRuleDefinition = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		state.rules.push(rule);
		this.bumpVersion(
			state,
			options,
			"rule-defined",
			{ trigger: rule.trigger, objectCode: rule.objectCode },
		);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.rule-defined", rule.id, {
			objectCode: rule.objectCode,
			trigger: rule.trigger,
			version: state.version,
		});
		return rule;
	}

	listRules(tenantId: string, objectCode?: string): CustomRuleDefinition[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.getState(tenant)
			.rules.filter((r) => !objectCode || r.objectCode === objectCode)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	deleteRule(
		tenantId: string,
		ruleId: string,
		options: CallOptions = {},
	): { deleted: CustomRuleDefinition; version: number } {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		const index = state.rules.findIndex((r) => r.id === ruleId);
		if (index < 0) {
			throw new ApiError(
				"CUSTOM_RULE_NOT_FOUND",
				"Rule does not exist",
				404,
				{
					ruleId,
				},
			);
		}
		const [deleted] = state.rules.splice(index, 1);
		this.bumpVersion(
			state,
			options,
			"rule-deleted",
			{ trigger: deleted!.trigger, objectCode: deleted!.objectCode },
		);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.rule-deleted", ruleId, {
			objectCode: deleted!.objectCode,
			version: state.version,
		});
		return { deleted: deleted!, version: state.version };
	}

	// ── Import / versions / rollback (CUST-06) ──────────────────────

	/**
	 * Imports a customization configuration (fields + objects +
	 * rules). Everything is validated first; on any error nothing is
	 * applied. Mode "merge" (default) adds/replaces by key/code/id,
	 * mode "replace" swaps the whole configuration. Records and
	 * values are data and are never imported or deleted here.
	 */
	importCustomizations(
		tenantId: string,
		input: unknown,
		options: CallOptions & { mode?: unknown } = {},
	) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		if (!isRecord(input)) {
			validator.add(
				"config",
				"INVALID_TYPE",
				"import configuration must be an object",
			);
			validator.throwIfInvalid();
		}
		const config = input as Record<string, unknown>;
		const mode = options.mode ?? config.mode ?? "merge";
		if (mode !== "merge" && mode !== "replace") {
			validator.add(
				"mode",
				"INVALID_ENUM",
				"mode must be merge or replace",
			);
		}
		const state = this.store.getState(tenant);

		const rawFields = config.fields ?? [];
		if (!Array.isArray(rawFields)) {
			validator.add("fields", "INVALID_TYPE", "fields must be an array");
		}
		const parsedFields = (Array.isArray(rawFields) ? rawFields : []).map(
			(item, index) =>
				this.parseFieldDefinition(
					isRecord(item) ? item : {},
					validator,
					`fields[${index}].`,
				),
		);
		const fieldKeys = new Set<string>();
		parsedFields.forEach((field, index) => {
			const id = `${field.objectType}.${field.key}`;
			if (fieldKeys.has(id)) {
				validator.add(
					`fields[${index}].key`,
					"DUPLICATE_KEY",
					`Field ${id} is duplicated in the import configuration`,
				);
			}
			fieldKeys.add(id);
		});

		const rawObjects = config.objects ?? [];
		if (!Array.isArray(rawObjects)) {
			validator.add("objects", "INVALID_TYPE", "objects must be an array");
		}
		const parsedObjects = (Array.isArray(rawObjects) ? rawObjects : []).map(
			(item, index) =>
				this.parseObjectDefinition(
					isRecord(item) ? item : {},
					validator,
					`objects[${index}].`,
				),
		);
		const objectCodes = new Set<string>();
		parsedObjects.forEach((object, index) => {
			if (objectCodes.has(object.code)) {
				validator.add(
					`objects[${index}].code`,
					"DUPLICATE_KEY",
					`Object ${object.code} is duplicated in the import configuration`,
				);
			}
			objectCodes.add(object.code);
		});

		// Rules validate against the object set that will exist after import.
		const effectiveObjects =
			mode === "replace"
				? parsedObjects
				: [
						...state.objects.filter(
							(o) => !objectCodes.has(o.code),
						),
						...parsedObjects,
					];
		const probeState: TenantCustomizationState = {
			...state,
			objects: effectiveObjects.map((o) => ({
				id: "probe",
				tenantId: tenant,
				createdAt: 0,
				updatedAt: 0,
				...o,
			})),
		};
		const rawRules = config.rules ?? [];
		if (!Array.isArray(rawRules)) {
			validator.add("rules", "INVALID_TYPE", "rules must be an array");
		}
		const parsedRules = (Array.isArray(rawRules) ? rawRules : []).map(
			(item, index) =>
				this.parseRuleDefinition(
					isRecord(item) ? item : {},
					probeState,
					validator,
					`rules[${index}].`,
				),
		);
		validator.throwIfInvalid();

		const now = Date.now();
		if (mode === "replace") {
			state.fields = [];
			state.objects = [];
			state.rules = [];
		}
		for (const field of parsedFields) {
			const existing = state.fields.find(
				(f) => f.objectType === field.objectType && f.key === field.key,
			);
			if (existing) {
				Object.assign(existing, field, { updatedAt: now });
			} else {
				state.fields.push({
					id: randomUUID(),
					tenantId: tenant,
					...field,
					source: "custom",
					createdAt: now,
					updatedAt: now,
				});
			}
		}
		for (const object of parsedObjects) {
			const existing = state.objects.find((o) => o.code === object.code);
			if (existing) {
				Object.assign(existing, object, { updatedAt: now });
			} else {
				state.objects.push({
					id: randomUUID(),
					tenantId: tenant,
					...object,
					createdAt: now,
					updatedAt: now,
				});
			}
		}
		const rawRuleList = Array.isArray(rawRules) ? rawRules : [];
		parsedRules.forEach((rule, index) => {
			const rawId = isRecord(rawRuleList[index])
				? (rawRuleList[index] as Record<string, unknown>).id
				: undefined;
			const existing =
				typeof rawId === "string"
					? state.rules.find((r) => r.id === rawId)
					: undefined;
			if (existing) {
				Object.assign(existing, rule, { updatedAt: now });
			} else {
				state.rules.push({
					id:
						typeof rawId === "string" && rawId
							? rawId
							: randomUUID(),
					tenantId: tenant,
					...rule,
					createdAt: now,
					updatedAt: now,
				});
			}
		});
		this.bumpVersion(
			state,
			options,
			"config-imported",
			{ mode: String(mode), fields: parsedFields.length, objects: parsedObjects.length, rules: parsedRules.length },
		);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.config-imported", tenant, {
			mode,
			fields: parsedFields.length,
			objects: parsedObjects.length,
			rules: parsedRules.length,
			version: state.version,
		});
		return {
			mode,
			version: state.version,
			imported: {
				fields: parsedFields.length,
				objects: parsedObjects.length,
				rules: parsedRules.length,
			},
		};
	}

	listVersions(tenantId: string) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const state = this.store.getState(tenant);
		return {
			version: state.version,
			history: state.history.map((entry) => ({
				version: entry.version,
				code: entry.action,
				action: entry.action,
				actorId: entry.actorId,
				at: entry.at,
				params: entry.params ?? parseLegacyCustomizationSummary(entry.action, entry.summary ?? ""),
			})),
			snapshots: state.configSnapshots.map((snapshot) => ({
				version: snapshot.version,
				at: snapshot.at,
				actorId: snapshot.actorId,
				code: snapshot.action ?? "config-snapshot",
				params: snapshot.params ?? parseLegacyCustomizationSummary(snapshot.action ?? "", snapshot.summary ?? ""),
				fieldCount: snapshot.fields.length,
				objectCount: snapshot.objects.length,
				ruleCount: snapshot.rules.length,
			})),
		};
	}

	/**
	 * Rolls configuration back to a stored snapshot version. Data
	 * (values/records) is kept; definitions that disappear leave
	 * orphan values, exactly like deleting a field definition.
	 */
	rollbackConfig(
		tenantId: string,
		version: unknown,
		options: CallOptions = {},
	) {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		if (
			typeof version !== "number" ||
			!Number.isInteger(version) ||
			version < 0
		) {
			validator.add(
				"version",
				"INVALID_TYPE",
				"version must be a non-negative integer",
			);
		}
		validator.throwIfInvalid();
		const state = this.store.getState(tenant);
		const snapshot = state.configSnapshots.find(
			(s) => s.version === version,
		);
		if (!snapshot) {
			throw new ApiError(
				"CONFIG_VERSION_NOT_FOUND",
				`No configuration snapshot for version ${version}`,
				404,
				{
					version,
					available: state.configSnapshots.map((s) => s.version),
				},
			);
		}
		state.fields = JSON.parse(
			JSON.stringify(snapshot.fields),
		) as CustomFieldDefinition[];
		state.objects = JSON.parse(
			JSON.stringify(snapshot.objects),
		) as CustomObjectDefinition[];
		state.rules = JSON.parse(
			JSON.stringify(snapshot.rules),
		) as CustomRuleDefinition[];
		this.bumpVersion(
			state,
			options,
			"config-rollback",
			{ version: Number(version) },
		);
		this.store.saveState(tenant, state);
		this.audit(tenant, options, "customization.config-rollback", tenant, {
			rolledBackTo: version,
			version: state.version,
		});
		return { rolledBackTo: version, version: state.version };
	}

	// ── Rapid Custom internals ──────────────────────────────────────

	private requireObject(
		state: TenantCustomizationState,
		code: string,
	): CustomObjectDefinition {
		const object = state.objects.find((o) => o.code === code);
		if (!object) {
			throw new ApiError(
				"CUSTOM_OBJECT_NOT_FOUND",
				`Custom object ${code} does not exist`,
				404,
				{ code },
			);
		}
		return object;
	}

	private requireRecord(
		state: TenantCustomizationState,
		object: CustomObjectDefinition,
		recordId: string,
	): CustomObjectRecord {
		const record = state.records.find(
			(r) => r.objectCode === object.code && r.id === recordId,
		);
		if (!record) {
			throw new ApiError(
				"CUSTOM_RECORD_NOT_FOUND",
				"Record does not exist",
				404,
				{ objectCode: object.code, recordId },
			);
		}
		return record;
	}

	private parseObjectDefinition(
		input: DefineObjectInput,
		validator: FieldValidator,
		prefix: string,
	): Omit<
		CustomObjectDefinition,
		"id" | "tenantId" | "createdBy" | "createdAt" | "updatedAt"
	> {
		const code = typeof input.code === "string" ? input.code.trim() : "";
		if (!OBJECT_TYPE_PATTERN.test(code)) {
			validator.add(
				`${prefix}code`,
				"INVALID_SLUG",
				"code must be a slug of lowercase letters, digits and dashes (e.g. phieu-bao-hanh)",
			);
		}
		const name = typeof input.name === "string" ? input.name.trim() : "";
		if (!name)
			validator.add(`${prefix}name`, "REQUIRED", "name is required");
		let description: string | undefined;
		if (input.description !== undefined) {
			if (typeof input.description !== "string") {
				validator.add(
					`${prefix}description`,
					"INVALID_TYPE",
					"description must be a string",
				);
			} else {
				description = input.description;
			}
		}
		const statusField =
			typeof input.statusField === "string" && input.statusField.trim()
				? input.statusField.trim()
				: "status";
		if (!FIELD_KEY_PATTERN.test(statusField)) {
			validator.add(
				`${prefix}statusField`,
				"INVALID_SLUG",
				"statusField must be a valid field slug",
			);
		}
		let statuses: string[] = [];
		if (input.statuses !== undefined) {
			if (
				!Array.isArray(input.statuses) ||
				input.statuses.some(
					(s) => typeof s !== "string" || !FIELD_KEY_PATTERN.test(s),
				)
			) {
				validator.add(
					`${prefix}statuses`,
					"INVALID_VALUE",
					"statuses must be an array of status slugs (e.g. moi, dang-xu-ly, hoan-thanh)",
				);
			} else if (new Set(input.statuses).size !== input.statuses.length) {
				validator.add(
					`${prefix}statuses`,
					"DUPLICATE_OPTION",
					"statuses must not contain duplicates",
				);
			} else {
				statuses = [...(input.statuses as string[])];
			}
		}
		let transitions: Record<string, string[]> | undefined;
		if (input.transitions !== undefined) {
			if (!isRecord(input.transitions)) {
				validator.add(
					`${prefix}transitions`,
					"INVALID_TYPE",
					"transitions must be an object {status: [targetStatus]}",
				);
			} else {
				transitions = {};
				for (const [from, targets] of Object.entries(
					input.transitions,
				)) {
					if (!statuses.includes(from)) {
						validator.add(
							`${prefix}transitions.${from}`,
							"UNKNOWN_STATUS",
							`Status ${from} is not in statuses`,
						);
					}
					if (
						!Array.isArray(targets) ||
						targets.some(
							(t) =>
								typeof t !== "string" || !statuses.includes(t),
						)
					) {
						validator.add(
							`${prefix}transitions.${from}`,
							"UNKNOWN_STATUS",
							`Transition target from ${from} must be in statuses`,
						);
					} else {
						transitions[from] = [...(targets as string[])];
					}
				}
			}
		}

		const rawFields = input.fields ?? [];
		if (!Array.isArray(rawFields) || rawFields.length === 0) {
			validator.add(
				`${prefix}fields`,
				"REQUIRED",
				"fields is required and must not be empty",
			);
		}
		const reserved = [
			"id",
			"tenantId",
			"createdAt",
			"updatedAt",
			statusField,
		];
		const parsedFields = (Array.isArray(rawFields) ? rawFields : []).map(
			(item, index) => {
				const parsed = this.parseFieldDefinition(
					{
						...(isRecord(item) ? item : {}),
						objectType: code || "object",
					},
					validator,
					`${prefix}fields[${index}].`,
					reserved,
				);
				const { objectType: _ignored, ...field } = parsed;
				return field as CustomObjectField;
			},
		);
		const seenKeys = new Set<string>();
		parsedFields.forEach((field, index) => {
			if (seenKeys.has(field.key)) {
				validator.add(
					`${prefix}fields[${index}].key`,
					"DUPLICATE_KEY",
					`Field ${field.key} is declared more than once`,
				);
			}
			seenKeys.add(field.key);
		});
		// Formula references must point at numeric/computed fields of
		// this object, never at themselves, and never in a cycle.
		const byKey = new Map(parsedFields.map((f) => [f.key, f]));
		parsedFields.forEach((field, index) => {
			for (const source of [field.formula, field.defaultFormula]) {
				if (!source) continue;
				let references: string[] = [];
				try {
					references = parseFormula(source).references;
				} catch {
					continue; // syntax error already reported
				}
				for (const reference of references) {
					const target = byKey.get(reference);
					if (!target) {
						validator.add(
							`${prefix}fields[${index}].${field.formula === source ? "formula" : "defaultFormula"}`,
							"UNKNOWN_FIELD",
							`The formula references field ${reference} which does not exist on the object`,
						);
					} else if (
						target.type !== "number" &&
						target.type !== "computed"
					) {
						validator.add(
							`${prefix}fields[${index}].formula`,
							"INVALID_FORMULA",
							`Formulas only compute on number fields, ${reference} is ${target.type}`,
						);
					} else if (reference === field.key) {
						validator.add(
							`${prefix}fields[${index}].formula`,
							"INVALID_FORMULA",
							"A formula must not reference its own field",
						);
					}
				}
			}
		});
		const visiting = new Set<string>();
		const visited = new Set<string>();
		const visit = (key: string): boolean => {
			if (visited.has(key)) return false;
			if (visiting.has(key)) return true;
			visiting.add(key);
			const field = byKey.get(key);
			if (field?.formula) {
				try {
					for (const reference of parseFormula(field.formula)
						.references) {
						if (visit(reference)) return true;
					}
				} catch {
					/* reported above */
				}
			}
			visiting.delete(key);
			visited.add(key);
			return false;
		};
		for (const field of parsedFields) {
			if (field.type === "computed" && visit(field.key)) {
				validator.add(
					`${prefix}fields`,
					"INVALID_FORMULA",
					`The formula for field ${field.key} creates a reference cycle`,
				);
				break;
			}
		}

		let titleField: string | undefined;
		if (input.titleField !== undefined) {
			if (
				typeof input.titleField !== "string" ||
				!byKey.has(input.titleField)
			) {
				validator.add(
					`${prefix}titleField`,
					"UNKNOWN_FIELD",
					"titleField must be a field of the object",
				);
			} else {
				titleField = input.titleField;
			}
		}

		return {
			code,
			name,
			...(description !== undefined ? { description } : {}),
			...(titleField ? { titleField } : {}),
			statusField,
			statuses,
			...(transitions ? { transitions } : {}),
			fields: parsedFields,
		};
	}

	private parseRuleDefinition(
		input: DefineRuleInput,
		state: TenantCustomizationState,
		validator: FieldValidator,
		prefix: string,
	): Omit<
		CustomRuleDefinition,
		"id" | "tenantId" | "createdBy" | "createdAt" | "updatedAt"
	> {
		const objectCode =
			typeof input.objectCode === "string" ? input.objectCode.trim() : "";
		const object = state.objects.find((o) => o.code === objectCode);
		if (!object) {
			validator.add(
				`${prefix}objectCode`,
				"UNKNOWN_OBJECT",
				`Object ${objectCode || "(empty)"} is not defined`,
			);
		}
		const trigger = input.trigger as RuleTrigger;
		if (!RULE_TRIGGERS.includes(trigger)) {
			validator.add(
				`${prefix}trigger`,
				"INVALID_ENUM",
				`trigger must be one of: ${RULE_TRIGGERS.join(", ")}`,
			);
		}
		const fieldKeys = new Set(object?.fields.map((f) => f.key) ?? []);
		const isKnownField = (key: unknown): key is string =>
			typeof key === "string" &&
			(fieldKeys.has(key) ||
				(object !== undefined && key === object.statusField));

		const rawConditions = input.conditions ?? [];
		if (!Array.isArray(rawConditions)) {
			validator.add(
				`${prefix}conditions`,
				"INVALID_TYPE",
				"conditions must be an array",
			);
		}
		const conditions: RuleCondition[] = (
			Array.isArray(rawConditions) ? rawConditions : []
		).map((item, index) => {
			const condition = isRecord(item) ? item : {};
			if (!isKnownField(condition.field)) {
				validator.add(
					`${prefix}conditions[${index}].field`,
					"UNKNOWN_FIELD",
					`The condition references field ${String(condition.field)} does not exist`,
				);
			}
			const operator = condition.operator as RuleOperator;
			if (!RULE_OPERATORS.includes(operator)) {
				validator.add(
					`${prefix}conditions[${index}].operator`,
					"INVALID_ENUM",
					`operator must be one of: ${RULE_OPERATORS.join(", ")}`,
				);
			}
			if (
				operator !== "empty" &&
				operator !== "notEmpty" &&
				condition.value === undefined
			) {
				validator.add(
					`${prefix}conditions[${index}].value`,
					"REQUIRED",
					"value is required for this operator",
				);
			}
			return {
				field:
					typeof condition.field === "string" ? condition.field : "",
				operator,
				...(condition.value !== undefined
					? { value: condition.value }
					: {}),
			};
		});

		const rawActions = input.actions ?? [];
		if (!Array.isArray(rawActions) || rawActions.length === 0) {
			validator.add(
				`${prefix}actions`,
				"REQUIRED",
				"actions is required and must not be empty",
			);
		}
		const actions: RuleAction[] = (
			Array.isArray(rawActions) ? rawActions : []
		).map((item, index) => {
			const action = isRecord(item) ? item : {};
			const type = action.type as RuleAction["type"];
			if (!["setField", "block", "requireField"].includes(type)) {
				validator.add(
					`${prefix}actions[${index}].type`,
					"INVALID_ENUM",
					"type must be setField, block or requireField",
				);
			}
			if (type === "setField" || type === "requireField") {
				if (
					!isKnownField(action.field) ||
					action.field === object?.statusField
				) {
					validator.add(
						`${prefix}actions[${index}].field`,
						"UNKNOWN_FIELD",
						`The action references field ${String(action.field)} is invalid`,
					);
				}
				const target = object?.fields.find(
					(f) => f.key === action.field,
				);
				if (target?.type === "computed") {
					validator.add(
						`${prefix}actions[${index}].field`,
						"COMPUTED_READONLY",
						"Computed fields cannot be assigned/required by rules",
					);
				}
			}
			if (type === "setField" && action.value === undefined) {
				validator.add(
					`${prefix}actions[${index}].value`,
					"REQUIRED",
					"value is required for setField",
				);
			}
			if (
				(type === "block" || type === "requireField") &&
				(trigger === "afterCreate" || trigger === "afterUpdate")
			) {
				validator.add(
					`${prefix}actions[${index}].type`,
					"NOT_ALLOWED",
					"block/requireField is only used with trigger beforeCreate/beforeUpdate",
				);
			}
			return {
				type,
				...(typeof action.field === "string"
					? { field: action.field }
					: {}),
				...(action.value !== undefined ? { value: action.value } : {}),
				...(typeof action.message === "string"
					? { message: action.message }
					: {}),
			};
		});

		const enabled = input.enabled ?? true;
		if (typeof enabled !== "boolean") {
			validator.add(
				`${prefix}enabled`,
				"INVALID_TYPE",
				"enabled must be true/false",
			);
		}
		return {
			objectCode,
			...(typeof input.name === "string" && input.name.trim()
				? { name: input.name.trim() }
				: {}),
			trigger,
			conditions,
			actions,
			enabled: enabled !== false,
		};
	}

	private splitRecordInput(
		object: CustomObjectDefinition,
		input: unknown,
	): { values: Record<string, unknown>; status?: unknown } {
		const validator = new FieldValidator();
		if (!isRecord(input)) {
			validator.add(
				"values",
				"INVALID_TYPE",
				"record data must be an object",
			);
			validator.throwIfInvalid();
		}
		const body = input as Record<string, unknown>;
		const { actorId: _actor, values: nested, ...rest } = body;
		const values: Record<string, unknown> = isRecord(nested)
			? { ...nested }
			: { ...rest };
		let status: unknown;
		if (object.statusField in values) {
			status = values[object.statusField];
			delete values[object.statusField];
		}
		if (body.status !== undefined) {
			status = body.status;
			if (object.statusField !== "status") delete values.status;
		}
		return { values, status };
	}

	private applyDefaults(
		object: CustomObjectDefinition,
		candidate: Record<string, unknown>,
	): void {
		for (const field of object.fields) {
			if (
				field.type !== "computed" &&
				!(field.key in candidate) &&
				field.defaultValue !== undefined
			) {
				candidate[field.key] = field.defaultValue;
			}
		}
		this.applyFormulas(object.fields, candidate);
	}

	/** Values as stored: computed fields are derived, never persisted. */
	private storedValues(
		object: CustomObjectDefinition,
		candidate: Record<string, unknown>,
	): Record<string, unknown> {
		const computedKeys = new Set(
			object.fields
				.filter((f) => f.type === "computed")
				.map((f) => f.key),
		);
		return Object.fromEntries(
			Object.entries(candidate).filter(([key]) => !computedKeys.has(key)),
		);
	}

	private validateRecordValues(
		object: CustomObjectDefinition,
		candidate: Record<string, unknown>,
		ruleRequired: Set<string>,
	): void {
		const validator = new FieldValidator();
		const byKey = new Map(object.fields.map((f) => [f.key, f]));
		const errored = new Set<string>();
		for (const [key, value] of Object.entries(candidate)) {
			const field = byKey.get(key);
			if (!field) {
				validator.add(
					key,
					"UNKNOWN_FIELD",
					`Field ${key} is not defined for ${object.code}`,
				);
				continue;
			}
			if (field.type === "computed") continue; // derived, checked by formula
			if (value === null || value === undefined) continue;
			const error = valueTypeError(field, value);
			if (error) {
				errored.add(key);
				validator.add(key, "INVALID_VALUE", `${field.label} ${error}`);
			}
		}
		for (const field of object.fields) {
			if (field.type === "computed" || errored.has(field.key)) continue;
			const required = field.required || ruleRequired.has(field.key);
			if (
				required &&
				(candidate[field.key] === undefined ||
					candidate[field.key] === null ||
					candidate[field.key] === "") &&
				field.defaultValue === undefined &&
				!field.defaultFormula
			) {
				validator.add(
					field.key,
					"REQUIRED",
					`${field.label} is required`,
				);
			}
		}
		validator.throwIfInvalid();
	}

	private resolveInitialStatus(
		object: CustomObjectDefinition,
		status: unknown,
	): string | undefined {
		if (object.statuses.length === 0) {
			if (status !== undefined) {
				const validator = new FieldValidator();
				validator.add(
					object.statusField,
					"NOT_ALLOWED",
					`Object ${object.code} has no status workflow`,
				);
				validator.throwIfInvalid();
			}
			return undefined;
		}
		if (status === undefined) return object.statuses[0];
		if (typeof status !== "string" || !object.statuses.includes(status)) {
			const validator = new FieldValidator();
			validator.add(
				object.statusField,
				"INVALID_ENUM",
				`${object.statusField} must be one of: ${object.statuses.join(", ")}`,
			);
			validator.throwIfInvalid();
		}
		return status as string;
	}

	private resolveTransition(
		object: CustomObjectDefinition,
		current: string | undefined,
		status: unknown,
	): string | undefined {
		if (status === undefined) return undefined;
		const next = this.resolveInitialStatus(object, status);
		if (!next || next === current) return next;
		const allowed = object.transitions?.[current ?? ""];
		if (allowed && !allowed.includes(next)) {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot transition status from ${current} sang ${next}`,
				409,
				{ from: current, to: next, allowed },
			);
		}
		return next;
	}

	/**
	 * Runs enabled rules for a trigger against the candidate values.
	 * setField mutates the candidate, block aborts with the rule's
	 * reason, requireField returns extra required keys for validation.
	 */
	private runRules(
		state: TenantCustomizationState,
		object: CustomObjectDefinition,
		trigger: RuleTrigger,
		candidate: Record<string, unknown>,
	): Set<string> {
		const ruleRequired = new Set<string>();
		this.applyFormulas(object.fields, candidate);
		for (const rule of state.rules) {
			if (
				!rule.enabled ||
				rule.objectCode !== object.code ||
				rule.trigger !== trigger
			) {
				continue;
			}
			const matched = rule.conditions.every((condition) =>
				this.conditionMatches(candidate[condition.field], condition),
			);
			if (!matched) continue;
			for (const action of rule.actions) {
				if (action.type === "block") {
					throw new ApiError(
						"RULE_BLOCKED",
						action.message ??
							`Rule ${rule.name ?? rule.id} blocks this operation`,
						422,
						{ ruleId: rule.id, objectCode: object.code, trigger },
					);
				}
				if (action.type === "setField" && action.field) {
					candidate[action.field] = action.value;
				}
				if (action.type === "requireField" && action.field) {
					ruleRequired.add(action.field);
				}
			}
			this.applyFormulas(object.fields, candidate);
		}
		return ruleRequired;
	}

	private conditionMatches(
		actual: unknown,
		condition: RuleCondition,
	): boolean {
		const expected = condition.value;
		switch (condition.operator) {
			case "empty":
				return actual === undefined || actual === null || actual === "";
			case "notEmpty":
				return actual !== undefined && actual !== null && actual !== "";
			case "eq":
				return actual === expected;
			case "neq":
				return actual !== expected;
			case "contains":
				return (
					typeof actual === "string" &&
					typeof expected === "string" &&
					matchesSearch(expected, actual)
				);
			case "gt":
			case "gte":
			case "lt":
			case "lte": {
				if (typeof actual !== "number" || typeof expected !== "number")
					return false;
				if (condition.operator === "gt") return actual > expected;
				if (condition.operator === "gte") return actual >= expected;
				if (condition.operator === "lt") return actual < expected;
				return actual <= expected;
			}
		}
	}

	private filterMatches(actual: unknown, expected: unknown): boolean {
		if (actual === undefined || actual === null) return false;
		if (typeof actual === "number") return actual === Number(expected);
		if (typeof actual === "boolean")
			return String(actual) === String(expected);
		if (typeof actual === "string" && typeof expected === "string")
			return normalizeSearchText(actual) === normalizeSearchText(expected);
		return String(actual) === String(expected);
	}

	private presentRecord(
		object: CustomObjectDefinition,
		record: CustomObjectRecord,
	) {
		const values: Record<string, unknown> = { ...record.values };
		this.applyDefaults(object, values);
		return {
			id: record.id,
			objectCode: record.objectCode,
			values,
			...(record.status !== undefined
				? { status: record.status, [object.statusField]: record.status }
				: {}),
			title: object.titleField
				? ((values[object.titleField] as string | undefined) ?? null)
				: null,
			createdBy: record.createdBy ?? null,
			updatedBy: record.updatedBy ?? null,
			createdAt: record.createdAt,
			updatedAt: record.updatedAt,
		};
	}

	// ── Internals ───────────────────────────────────────────────────

	private parseFieldDefinition(
		input: CreateCustomFieldInput,
		validator: FieldValidator,
		prefix: string,
		reservedKeys: readonly string[] = RESERVED_FIELD_KEYS,
	): ParsedField {
		const objectType =
			typeof input.objectType === "string" ? input.objectType.trim() : "";
		if (!OBJECT_TYPE_PATTERN.test(objectType)) {
			validator.add(
				`${prefix}objectType`,
				"INVALID_SLUG",
				"objectType must be a slug of lowercase letters, digits and dashes (e.g. product)",
			);
		}
		const key = typeof input.key === "string" ? input.key.trim() : "";
		if (
			reservedKeys.some(
				(reserved) => reserved.toLowerCase() === key.toLowerCase(),
			)
		) {
			validator.add(
				`${prefix}key`,
				"RESERVED_KEY",
				`key "${key}" is a core field of the standard object and cannot be redefined by customization`,
			);
		} else if (!FIELD_KEY_PATTERN.test(key)) {
			validator.add(
				`${prefix}key`,
				"INVALID_SLUG",
				"key must be a slug of lowercase letters, digits, dashes/underscores",
			);
		}
		const label = typeof input.label === "string" ? input.label.trim() : "";
		if (!label)
			validator.add(`${prefix}label`, "REQUIRED", "label is required");

		const type = input.type as CustomFieldType;
		if (!CUSTOM_FIELD_TYPES.includes(type)) {
			validator.add(
				`${prefix}type`,
				"INVALID_ENUM",
				`type must be one of: ${CUSTOM_FIELD_TYPES.join(", ")}`,
			);
		}
		const required = input.required ?? false;
		if (typeof required !== "boolean") {
			validator.add(
				`${prefix}required`,
				"INVALID_TYPE",
				"required must be true/false",
			);
		}
		const showInList = input.showInList ?? false;
		if (typeof showInList !== "boolean") {
			validator.add(
				`${prefix}showInList`,
				"INVALID_TYPE",
				"showInList must be true/false",
			);
		}
		const showInForm = input.showInForm ?? true;
		if (typeof showInForm !== "boolean") {
			validator.add(
				`${prefix}showInForm`,
				"INVALID_TYPE",
				"showInForm must be true/false",
			);
		}
		const order = input.order ?? 0;
		if (typeof order !== "number" || !Number.isFinite(order)) {
			validator.add(`${prefix}order`, "INVALID_TYPE", "order must be a number");
		}

		let options: string[] | undefined;
		if (type === "select") {
			if (
				!Array.isArray(input.options) ||
				input.options.length === 0 ||
				input.options.some((o) => typeof o !== "string" || !o.trim())
			) {
				validator.add(
					`${prefix}options`,
					"REQUIRED",
					"options is required and must not be empty for a select field",
				);
			} else if (new Set(input.options).size !== input.options.length) {
				validator.add(
					`${prefix}options`,
					"DUPLICATE_OPTION",
					"options must not contain duplicates",
				);
			} else {
				options = [...(input.options as string[])];
			}
		} else if (input.options !== undefined) {
			validator.add(
				`${prefix}options`,
				"NOT_ALLOWED",
				"options is only used for select fields",
			);
		}

		if (
			input.defaultValue !== undefined &&
			type !== "computed" &&
			CUSTOM_FIELD_TYPES.includes(type) &&
			(type !== "select" || options)
		) {
			const error = valueTypeError({ type, options }, input.defaultValue);
			if (error) {
				validator.add(
					`${prefix}defaultValue`,
					"INVALID_VALUE",
					`defaultValue ${error}`,
				);
			}
		}

		let formula: string | undefined;
		if (type === "computed") {
			try {
				formula = parseFormula(input.formula).source;
			} catch (error) {
				validator.add(
					`${prefix}formula`,
					"INVALID_FORMULA",
					`invalid formula: ${(error as Error).message}`,
				);
			}
			if (input.defaultValue !== undefined) {
				validator.add(
					`${prefix}defaultValue`,
					"NOT_ALLOWED",
					"computed fields have no defaultValue; the value is calculated by the formula",
				);
			}
			if (required === true) {
				validator.add(
					`${prefix}required`,
					"NOT_ALLOWED",
					"computed fields cannot set required; the value is calculated by the formula",
				);
			}
		} else if (input.formula !== undefined) {
			validator.add(
				`${prefix}formula`,
				"NOT_ALLOWED",
				"formula is only used for computed fields",
			);
		}
		let defaultFormula: string | undefined;
		if (input.defaultFormula !== undefined) {
			if (type !== "number") {
				validator.add(
					`${prefix}defaultFormula`,
					"NOT_ALLOWED",
					"defaultFormula is only used for number fields",
				);
			} else {
				try {
					defaultFormula = parseFormula(input.defaultFormula).source;
				} catch (error) {
					validator.add(
						`${prefix}defaultFormula`,
						"INVALID_FORMULA",
						`invalid defaultFormula: ${(error as Error).message}`,
					);
				}
			}
		}
		let section: string | undefined;
		if (input.section !== undefined) {
			if (typeof input.section !== "string" || !input.section.trim()) {
				validator.add(
					`${prefix}section`,
					"INVALID_TYPE",
					"section must be a non-empty string",
				);
			} else {
				section = input.section.trim();
			}
		}

		return {
			objectType,
			key,
			label,
			type,
			required: required === true,
			...(options ? { options } : {}),
			...(input.defaultValue !== undefined
				? { defaultValue: input.defaultValue }
				: {}),
			...(formula ? { formula } : {}),
			...(defaultFormula ? { defaultFormula } : {}),
			...(section ? { section } : {}),
			showInList: showInList === true,
			showInForm: showInForm !== false,
			order:
				typeof order === "number" && Number.isFinite(order) ? order : 0,
		};
	}

	private bumpVersion(
		state: TenantCustomizationState,
		options: CallOptions,
		action: string,
		params: Record<string, string | number | boolean>,
	): void {
		state.version += 1;
		const at = Date.now();
		state.history.push({
			version: state.version,
			action,
			actorId: options.actorId ?? "system",
			at,
			params,
		});
		// Configuration snapshot of this version for rollback (CUST-06).
		// Records/values are data, not configuration, and stay untouched.
		state.configSnapshots.push({
			version: state.version,
			at,
			actorId: options.actorId ?? "system",
			action,
			params,
			fields: JSON.parse(
				JSON.stringify(state.fields),
			) as CustomFieldDefinition[],
			objects: JSON.parse(
				JSON.stringify(state.objects),
			) as CustomObjectDefinition[],
			rules: JSON.parse(
				JSON.stringify(state.rules),
			) as CustomRuleDefinition[],
		});
		if (state.configSnapshots.length > 50) {
			state.configSnapshots.splice(0, state.configSnapshots.length - 50);
		}
	}

	/**
	 * Fills formula defaults and computed fields in place, iterating
	 * so computed fields can build on other computed fields. A
	 * formula whose inputs are missing leaves the field empty.
	 */
	private applyFormulas(
		definitions: readonly {
			key: string;
			type: CustomFieldType;
			formula?: string;
			defaultFormula?: string;
		}[],
		values: Record<string, unknown>,
	): void {
		for (let pass = 0; pass < definitions.length + 1; pass += 1) {
			let changed = false;
			for (const definition of definitions) {
				const source =
					definition.type === "computed"
						? definition.formula
						: definition.key in values
							? undefined
							: definition.defaultFormula;
				if (!source) continue;
				let parsed: ParsedFormula;
				try {
					parsed = parseFormula(source);
				} catch {
					continue;
				}
				const result = evaluateFormula(parsed, values);
				if (result !== null && values[definition.key] !== result) {
					values[definition.key] = result;
					changed = true;
				}
			}
			if (!changed) break;
		}
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "customization-engine",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}

/**
 * DASHFIX-2212: legacy history rows stored a hard-coded sentence;
 * parse it into structured params on read (never echo it back).
 */
function parseLegacyCustomizationSummary(
	action: string,
	summary: string,
): Record<string, string | number | boolean> {
	const text = (summary ?? "").trim();
	let m: RegExpMatchArray | null;
	switch (action) {
		case "field-created":
			m = text.match(/^Add field (\S+) \((\S+)\) to (\S+)$/);
			return m ? { fieldKey: m[1]!, fieldType: m[2]!, objectType: m[3]! } : {};
		case "field-deleted":
			m = text.match(
				/^Delete field definition (\S+) from (\S+) \(keeping (\d+) orphan values\)$/,
			);
			return m
				? { fieldKey: m[1]!, objectType: m[2]!, orphanValues: Number(m[3]) }
				: {};
		case "defaults-merged":
			m = text.match(
				/^Upgrade core\/blueprint: added (\d+) default fields, kept (\d+), conflicts (\d+)$/,
			);
			return m
				? { added: Number(m[1]), kept: Number(m[2]), conflicts: Number(m[3]) }
				: {};
		case "object-defined":
			m = text.match(/^Define object (\S+) \((\d+) fields\)$/);
			return m ? { objectCode: m[1]!, fieldCount: Number(m[2]) } : {};
		case "rule-defined":
			m = text.match(/^Add rule (\S+) cho (\S+)$/);
			return m ? { trigger: m[1]!, objectCode: m[2]! } : {};
		case "rule-deleted":
			m = text.match(/^Delete rule (\S+) of (\S+)$/);
			return m ? { trigger: m[1]!, objectCode: m[2]! } : {};
		case "config-imported":
			m = text.match(
				/^Import configuration \((\S+)\): (\d+) fields, (\d+) object, (\d+) rules$/,
			);
			return m
				? { mode: m[1]!, fields: Number(m[2]), objects: Number(m[3]), rules: Number(m[4]) }
				: {};
		case "config-rollback":
			m = text.match(/^Roll back configuration to version (\d+)$/);
			return m ? { version: Number(m[1]) } : {};
		default:
			return {};
	}
}
