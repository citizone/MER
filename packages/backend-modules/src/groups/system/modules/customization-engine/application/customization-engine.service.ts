import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	CUSTOM_FIELD_TYPES,
	FIELD_KEY_PATTERN,
	OBJECT_TYPE_PATTERN,
	RESERVED_FIELD_KEYS,
	type CustomFieldDefinition,
	type CustomFieldType,
	type CustomValuesRecord,
	type CustomizationSnapshot,
} from "../domain/customization-engine";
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
	showInList?: unknown;
	showInForm?: unknown;
	order?: unknown;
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
			return typeof value === "string" ? null : "phải là chuỗi văn bản";
		case "number":
			return typeof value === "number" && Number.isFinite(value)
				? null
				: "phải là số";
		case "boolean":
			return typeof value === "boolean" ? null : "phải là true/false";
		case "date":
			return typeof value === "string" && isValidDateValue(value)
				? null
				: "phải là ngày hợp lệ (YYYY-MM-DD)";
		case "select":
			return typeof value === "string" &&
				(field.options ?? []).includes(value)
				? null
				: `phải là một trong: ${(field.options ?? []).join(", ")}`;
		case "media":
			return typeof value === "string" && isValidMediaUrl(value)
				? null
				: "phải là URL http/https";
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
				(f) => f.objectType === parsed.objectType && f.key === parsed.key,
			)
		) {
			throw new ApiError(
				"CUSTOM_FIELD_EXISTS",
				`Trường tùy biến ${parsed.key} đã tồn tại trên ${parsed.objectType}`,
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
			`Thêm trường ${field.key} (${field.type}) vào ${field.objectType}`,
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

	listFields(
		tenantId: string,
		objectType?: string,
	): CustomFieldDefinition[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (objectType !== undefined && !OBJECT_TYPE_PATTERN.test(objectType)) {
			const validator = new FieldValidator();
			validator.add(
				"objectType",
				"INVALID_SLUG",
				"objectType phải là slug chữ thường, số và dấu gạch ngang",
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
				"Trường tùy biến không tồn tại",
				404,
				{ fieldId },
			);
		}
		const deleted = state.fields.splice(index, 1)[0]!;
		const orphanedObjectIds = state.values
			.filter(
				(r) =>
					r.objectType === deleted.objectType && deleted.key in r.values,
			)
			.map((r) => r.objectId);
		this.bumpVersion(
			state,
			options,
			"field-deleted",
			`Xoá định nghĩa trường ${deleted.key} khỏi ${deleted.objectType} (giữ ${orphanedObjectIds.length} giá trị orphan)`,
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
				"objectType phải là slug chữ thường, số và dấu gạch ngang",
			);
		}
		if (typeof objectId !== "string" || !objectId.trim()) {
			validator.add("objectId", "REQUIRED", "objectId là bắt buộc");
		}
		if (!isRecord(values)) {
			validator.add("values", "INVALID_TYPE", "values phải là object");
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
					`Trường ${key} chưa được định nghĩa cho ${objectType}`,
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
				validator.add(key, "INVALID_VALUE", `${definition.label} ${error}`);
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
					`${definition.label} là bắt buộc`,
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
			if (!(definition.key in values) && definition.defaultValue !== undefined) {
				values[definition.key] = definition.defaultValue;
			}
		}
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
				"objectType phải là slug chữ thường, số và dấu gạch ngang",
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
			history: state.history,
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
			return { intact: false, differences: ["snapshot không hợp lệ"] };
		}
		if (snapshot.tenantId && snapshot.tenantId !== tenant) {
			differences.push(
				`snapshot thuộc tenant ${snapshot.tenantId}, không phải ${tenant}`,
			);
		}
		if (typeof snapshot.version === "number" && state.version < snapshot.version) {
			differences.push(
				`version cấu hình giảm từ ${snapshot.version} xuống ${state.version}`,
			);
		}
		for (const field of snapshot.fields) {
			const current = state.fields.find(
				(f) => f.objectType === field.objectType && f.key === field.key,
			);
			if (!current) {
				differences.push(
					`thiếu định nghĩa ${field.objectType}.${field.key}`,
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
						`định nghĩa ${field.objectType}.${field.key} đổi ${prop}: ${JSON.stringify(field[prop])} -> ${JSON.stringify(current[prop])}`,
					);
				}
			}
			if (
				JSON.stringify(current.options ?? null) !==
				JSON.stringify(field.options ?? null)
			) {
				differences.push(
					`định nghĩa ${field.objectType}.${field.key} đổi options`,
				);
			}
			if (
				JSON.stringify(current.defaultValue ?? null) !==
				JSON.stringify(field.defaultValue ?? null)
			) {
				differences.push(
					`định nghĩa ${field.objectType}.${field.key} đổi defaultValue`,
				);
			}
		}
		for (const record of snapshot.values ?? []) {
			const current = state.values.find(
				(r) =>
					r.objectType === record.objectType && r.objectId === record.objectId,
			);
			if (!current) {
				differences.push(
					`thiếu giá trị ${record.objectType}:${record.objectId}`,
				);
				continue;
			}
			for (const [key, value] of Object.entries(record.values ?? {})) {
				if (JSON.stringify(current.values[key] ?? null) !== JSON.stringify(value ?? null)) {
					differences.push(
						`giá trị ${record.objectType}:${record.objectId}.${key} đã thay đổi hoặc bị mất`,
					);
				}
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
			validator.add("defaults", "INVALID_TYPE", "defaults phải là mảng");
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
					`Mặc định ${id} bị khai báo trùng`,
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
				report.added.push({ objectType: field.objectType, key: field.key });
			} else if (existing.type !== field.type) {
				report.conflicts.push({
					objectType: field.objectType,
					key: field.key,
					coreType: field.type,
					customerType: existing.type,
				});
			} else {
				report.kept.push({ objectType: field.objectType, key: field.key });
			}
		}
		if (report.added.length > 0) {
			this.bumpVersion(
				state,
				options,
				"defaults-merged",
				`Nâng cấp lõi/blueprint: thêm ${report.added.length} trường mặc định, giữ ${report.kept.length}, xung đột ${report.conflicts.length}`,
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

	// ── Internals ───────────────────────────────────────────────────

	private parseFieldDefinition(
		input: CreateCustomFieldInput,
		validator: FieldValidator,
		prefix: string,
	): ParsedField {
		const objectType =
			typeof input.objectType === "string" ? input.objectType.trim() : "";
		if (!OBJECT_TYPE_PATTERN.test(objectType)) {
			validator.add(
				`${prefix}objectType`,
				"INVALID_SLUG",
				"objectType phải là slug chữ thường, số và dấu gạch ngang (ví dụ: product)",
			);
		}
		const key = typeof input.key === "string" ? input.key.trim() : "";
		if (
			RESERVED_FIELD_KEYS.some(
				(reserved) => reserved.toLowerCase() === key.toLowerCase(),
			)
		) {
			validator.add(
				`${prefix}key`,
				"RESERVED_KEY",
				`key "${key}" là trường lõi của đối tượng chuẩn, không được định nghĩa lại bằng tùy biến`,
			);
		} else if (!FIELD_KEY_PATTERN.test(key)) {
			validator.add(
				`${prefix}key`,
				"INVALID_SLUG",
				"key phải là slug chữ thường, số, dấu gạch ngang/gạch dưới",
			);
		}
		const label = typeof input.label === "string" ? input.label.trim() : "";
		if (!label) validator.add(`${prefix}label`, "REQUIRED", "label là bắt buộc");

		const type = input.type as CustomFieldType;
		if (!CUSTOM_FIELD_TYPES.includes(type)) {
			validator.add(
				`${prefix}type`,
				"INVALID_ENUM",
				`type phải là một trong: ${CUSTOM_FIELD_TYPES.join(", ")}`,
			);
		}
		const required = input.required ?? false;
		if (typeof required !== "boolean") {
			validator.add(
				`${prefix}required`,
				"INVALID_TYPE",
				"required phải là true/false",
			);
		}
		const showInList = input.showInList ?? false;
		if (typeof showInList !== "boolean") {
			validator.add(
				`${prefix}showInList`,
				"INVALID_TYPE",
				"showInList phải là true/false",
			);
		}
		const showInForm = input.showInForm ?? true;
		if (typeof showInForm !== "boolean") {
			validator.add(
				`${prefix}showInForm`,
				"INVALID_TYPE",
				"showInForm phải là true/false",
			);
		}
		const order = input.order ?? 0;
		if (typeof order !== "number" || !Number.isFinite(order)) {
			validator.add(`${prefix}order`, "INVALID_TYPE", "order phải là số");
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
					"options là bắt buộc và không rỗng cho trường select",
				);
			} else if (new Set(input.options).size !== input.options.length) {
				validator.add(
					`${prefix}options`,
					"DUPLICATE_OPTION",
					"options không được trùng nhau",
				);
			} else {
				options = [...(input.options as string[])];
			}
		} else if (input.options !== undefined) {
			validator.add(
				`${prefix}options`,
				"NOT_ALLOWED",
				"options chỉ dùng cho trường select",
			);
		}

		if (
			input.defaultValue !== undefined &&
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
			showInList: showInList === true,
			showInForm: showInForm !== false,
			order: typeof order === "number" && Number.isFinite(order) ? order : 0,
		};
	}

	private bumpVersion(
		state: TenantCustomizationState,
		options: CallOptions,
		action: string,
		summary: string,
	): void {
		state.version += 1;
		state.history.push({
			version: state.version,
			action,
			actorId: options.actorId ?? "system",
			at: Date.now(),
			summary,
		});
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
