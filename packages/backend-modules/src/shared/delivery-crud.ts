import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	hasControlChars,
	matchesSearch,
	sanitizeText,
	type AuditStore,
} from "@mer/backend-platform";

/**
 * Shared CRUD engine for the MER Platform delivery modules (group I:
 * customer-delivery, data-migration, frontend-delivery-kit,
 * product-insights). Each module declares its resources and fields;
 * this engine owns the cross-cutting contract every module must keep:
 *
 * - tenant isolation: records are keyed by tenant first, another
 *   tenant's record is simply not found (404), never leaked;
 * - validation at the service boundary with ALL field errors reported
 *   together (FieldValidator), dangerous keys rejected, unknown
 *   fields rejected instead of silently stored;
 * - select fields only accept their seeded option values and fall
 *   back to the seeded default when omitted, so a form can never
 *   submit an empty/invalid enum that breaks the flow;
 * - foreign keys (`fk`) must reference an existing record of the same
 *   tenant; deleting a parent that still has children is a 409;
 * - search normalizes Vietnamese diacritics/case/whitespace
 *   (matchesSearch), lists are newest-first;
 * - create is idempotent per (tenant, resource, idempotencyKey): a
 *   retried submit returns the original record, a key reused with a
 *   different payload is a 409;
 * - every mutation is audit-logged when an AuditStore is wired.
 *
 * Storage is an in-memory map registered through
 * registerPersistentStore by each module, so records survive API
 * restarts via the snapshot registry (same trade-off as the other
 * platform modules; hot modules can graduate to tables later).
 */

export type DeliveryFieldKind =
	| "text"
	| "select"
	| "number"
	| "boolean"
	| "date"
	| "url";

export interface DeliveryFieldDef {
	name: string;
	kind: DeliveryFieldKind;
	required?: boolean;
	/** Seeded option values for select fields (first is the default). */
	options?: readonly string[];
	/** Explicit default; defaults to options[0] for selects. */
	defaultValue?: string | number | boolean;
	/** Resource key this field references (same module, same tenant). */
	fk?: string;
	/** FK may be omitted/empty (stored as null). */
	fkOptional?: boolean;
	min?: number;
	max?: number;
	maxLength?: number;
}

export interface DeliveryResourceDef {
	key: string;
	fields: readonly DeliveryFieldDef[];
	/** Field that must be unique per tenant (e.g. metric code). */
	uniqueField?: string;
}

export interface DeliveryModuleDef {
	slug: string;
	resources: readonly DeliveryResourceDef[];
}

export type DeliveryRecord = Record<string, unknown> & {
	id: string;
	tenantId: string;
	createdAt: number;
	updatedAt: number;
};

export interface DeliveryListQuery {
	search?: string;
	status?: string;
	/** Exact-match filters on declared fields (e.g. projectId). */
	filters?: Record<string, string>;
}

export interface DeliveryCallOptions {
	actorId?: string;
	idempotencyKey?: string;
}

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SYSTEM_FIELDS = new Set([
	"id",
	"tenantId",
	"orgId",
	"createdAt",
	"updatedAt",
	"actorId",
	"idempotencyKey",
]);

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory store: tenant -> resource -> id -> record. */
export class InMemoryDeliveryStore {
	readonly records = new Map<
		string,
		Map<string, Map<string, DeliveryRecord>>
	>();
	readonly idempotency = new Map<string, string>();

	bucket(
		tenantId: string,
		resource: string,
	): Map<string, DeliveryRecord> {
		const key = tenantKey(tenantId);
		let byResource = this.records.get(key);
		if (!byResource) {
			byResource = new Map();
			this.records.set(key, byResource);
		}
		let byId = byResource.get(resource);
		if (!byId) {
			byId = new Map();
			byResource.set(resource, byId);
		}
		return byId;
	}

	peek(
		tenantId: string,
		resource: string,
	): Map<string, DeliveryRecord> | undefined {
		return this.records.get(tenantKey(tenantId))?.get(resource);
	}
}

export class DeliveryCrudService {
	constructor(
		private readonly def: DeliveryModuleDef,
		private readonly store: InMemoryDeliveryStore,
		private readonly deps: { audit?: AuditStore } = {},
	) {}

	private resourceDef(resource: string): DeliveryResourceDef {
		const found = this.def.resources.find((r) => r.key === resource);
		if (!found) {
			throw new ApiError(
				"RESOURCE_NOT_FOUND",
				`Unknown resource: ${resource}`,
				404,
			);
		}
		return found;
	}

	/** Seeded select options + defaults, for admin select auto-load. */
	options(): Record<string, Record<string, string[]>> {
		const out: Record<string, Record<string, string[]>> = {};
		for (const resource of this.def.resources) {
			out[resource.key] = {};
			for (const field of resource.fields) {
				if (field.kind === "select" && field.options) {
					out[resource.key]![field.name] = [...field.options];
				}
			}
		}
		return out;
	}

	list(
		tenantId: string,
		resource: string,
		query: DeliveryListQuery = {},
	): DeliveryRecord[] {
		const def = this.resourceDef(resource);
		const rows = [...(this.store.peek(tenantId, resource)?.values() ?? [])];
		const filtered = rows.filter((row) => {
			if (query.status && row.status !== query.status) return false;
			for (const [field, value] of Object.entries(query.filters ?? {})) {
				if (!def.fields.some((f) => f.name === field)) continue;
				if (String(row[field] ?? "") !== value) return false;
			}
			if (query.search) {
				const haystack = def.fields
					.filter((f) => f.kind === "text" || f.kind === "select")
					.map((f) => row[f.name]);
				if (!matchesSearch(query.search, ...haystack)) return false;
			}
			return true;
		});
		return filtered
			.sort((a, b) => b.createdAt - a.createdAt || b.updatedAt - a.updatedAt)
			.map(clone);
	}

	get(tenantId: string, resource: string, id: string): DeliveryRecord {
		this.resourceDef(resource);
		const found = this.store.peek(tenantId, resource)?.get(id);
		if (!found) {
			throw new ApiError(
				"RECORD_NOT_FOUND",
				`${resource} record not found`,
				404,
			);
		}
		return clone(found);
	}

	create(
		tenantId: string,
		resource: string,
		input: Record<string, unknown>,
		options: DeliveryCallOptions = {},
	): DeliveryRecord {
		const def = this.resourceDef(resource);
		const body = this.sanitizeInput(def, input);
		const values = this.validateValues(tenantId, def, body, undefined);
		const idemKey = options.idempotencyKey
			? `${tenantKey(tenantId)}:${resource}:${options.idempotencyKey}`
			: undefined;
		if (idemKey) {
			const existingId = this.store.idempotency.get(idemKey);
			if (existingId) {
				const existing = this.store.peek(tenantId, resource)?.get(existingId);
				if (existing) {
					const samePayload = def.fields.every(
						(field) =>
							JSON.stringify(existing[field.name] ?? null) ===
							JSON.stringify(values[field.name] ?? null),
					);
					if (!samePayload) {
						throw new ApiError(
							"IDEMPOTENCY_CONFLICT",
							"Idempotency key was already used with a different payload",
							409,
						);
					}
					return clone(existing);
				}
			}
		}
		this.assertUnique(tenantId, def, values, undefined);
		const now = Date.now();
		const record: DeliveryRecord = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			...values,
			createdAt: now,
			updatedAt: now,
		};
		this.store.bucket(tenantId, resource).set(record.id, clone(record));
		if (idemKey) this.store.idempotency.set(idemKey, record.id);
		this.audit(tenantId, options.actorId, "create", resource, record.id, undefined, record);
		return clone(record);
	}

	update(
		tenantId: string,
		resource: string,
		id: string,
		input: Record<string, unknown>,
		options: DeliveryCallOptions = {},
	): DeliveryRecord {
		const def = this.resourceDef(resource);
		const existing = this.get(tenantId, resource, id);
		const body = this.sanitizeInput(def, input, true);
		const merged: Record<string, unknown> = {};
		for (const field of def.fields) {
			merged[field.name] =
				field.name in body ? body[field.name] : existing[field.name];
		}
		const values = this.validateValues(tenantId, def, merged, existing);
		this.assertUnique(tenantId, def, values, id);
		const record: DeliveryRecord = {
			...existing,
			...values,
			id: existing.id,
			tenantId: existing.tenantId,
			createdAt: existing.createdAt,
			updatedAt: Date.now(),
		};
		this.store.bucket(tenantId, resource).set(id, clone(record));
		this.audit(tenantId, options.actorId, "update", resource, id, existing, record);
		return clone(record);
	}

	remove(
		tenantId: string,
		resource: string,
		id: string,
		options: DeliveryCallOptions = {},
	): { id: string; deleted: true } {
		this.resourceDef(resource);
		const existing = this.get(tenantId, resource, id);
		// FK restrict: a parent with children cannot disappear under them.
		for (const child of this.def.resources) {
			for (const field of child.fields) {
				if (field.fk !== resource) continue;
				const referencing = [
					...(this.store.peek(tenantId, child.key)?.values() ?? []),
				].filter((row) => row[field.name] === id);
				if (referencing.length > 0) {
					throw new ApiError(
						"RECORD_IN_USE",
						`${resource} record is referenced by ${referencing.length} ${child.key} record(s)`,
						409,
					);
				}
			}
		}
		this.store.bucket(tenantId, resource).delete(id);
		this.audit(tenantId, options.actorId, "delete", resource, id, existing, undefined);
		return { id, deleted: true };
	}

	/** Counts per resource + per status, for the module dashboard. */
	summary(tenantId: string): Record<string, unknown> {
		const resources: Record<string, unknown> = {};
		let total = 0;
		for (const def of this.def.resources) {
			const rows = [...(this.store.peek(tenantId, def.key)?.values() ?? [])];
			total += rows.length;
			const byStatus: Record<string, number> = {};
			for (const row of rows) {
				if (typeof row.status === "string") {
					byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
				}
			}
			resources[def.key] = { total: rows.length, byStatus };
		}
		return { module: this.def.slug, total, resources };
	}

	// ── internals ────────────────────────────────────────────────────────

	private sanitizeInput(
		def: DeliveryResourceDef,
		input: Record<string, unknown>,
		partial = false,
	): Record<string, unknown> {
		const validator = new FieldValidator();
		if (!input || typeof input !== "object" || Array.isArray(input)) {
			validator.add("body", "INVALID_BODY", "Request body must be an object");
			validator.throwIfInvalid();
		}
		const known = new Set(def.fields.map((f) => f.name));
		const body: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(input)) {
			if (DANGEROUS_KEYS.has(key)) {
				validator.add(key, "DANGEROUS_KEY", `Field ${key} is not allowed`);
				continue;
			}
			if (SYSTEM_FIELDS.has(key)) continue;
			if (!known.has(key)) {
				validator.add(key, "UNKNOWN_FIELD", `Unknown field: ${key}`);
				continue;
			}
			body[key] = value;
		}
		if (!partial && Object.keys(body).length === 0 && def.fields.some((f) => f.required)) {
			// Missing required fields are reported by validateValues.
		}
		validator.throwIfInvalid();
		return body;
	}

	private validateValues(
		tenantId: string,
		def: DeliveryResourceDef,
		body: Record<string, unknown>,
		existing: DeliveryRecord | undefined,
	): Record<string, unknown> {
		const validator = new FieldValidator();
		const values: Record<string, unknown> = {};
		for (const field of def.fields) {
			const raw = body[field.name];
			const empty =
				raw === undefined ||
				raw === null ||
				(typeof raw === "string" && raw.trim() === "");
			if (empty) {
				const fallback =
					field.defaultValue ??
					(field.kind === "select" ? field.options?.[0] : undefined) ??
					(field.kind === "boolean" ? false : undefined);
				if (fallback !== undefined && !existing) {
					values[field.name] = fallback;
				} else if (field.fk && field.fkOptional) {
					values[field.name] = null;
				} else if (field.required) {
					validator.add(
						field.name,
						"REQUIRED",
						`${field.name} is required`,
					);
				} else {
					values[field.name] = field.kind === "boolean" ? false : null;
				}
				continue;
			}
			switch (field.kind) {
				case "select": {
					const value = typeof raw === "string" ? raw.trim() : "";
					if (!field.options?.includes(value)) {
						validator.add(
							field.name,
							"INVALID_OPTION",
							`${field.name} must be one of: ${(field.options ?? []).join(", ")}`,
						);
					} else {
						values[field.name] = value;
					}
					break;
				}
				case "number": {
					const value = typeof raw === "number" ? raw : Number(raw);
					if (!Number.isFinite(value)) {
						validator.add(field.name, "INVALID_NUMBER", `${field.name} must be a number`);
					} else if (field.min !== undefined && value < field.min) {
						validator.add(field.name, "TOO_SMALL", `${field.name} must be at least ${field.min}`);
					} else if (field.max !== undefined && value > field.max) {
						validator.add(field.name, "TOO_LARGE", `${field.name} must be at most ${field.max}`);
					} else {
						values[field.name] = value;
					}
					break;
				}
				case "boolean": {
					if (typeof raw !== "boolean") {
						validator.add(field.name, "INVALID_BOOLEAN", `${field.name} must be true or false`);
					} else {
						values[field.name] = raw;
					}
					break;
				}
				case "date": {
					const value =
						typeof raw === "number" ? raw : Date.parse(String(raw));
					if (!Number.isFinite(value)) {
						validator.add(field.name, "INVALID_DATE", `${field.name} must be a valid date`);
					} else {
						values[field.name] = value;
					}
					break;
				}
				case "url": {
					const value = sanitizeText(raw, field.maxLength ?? 2_000);
					let ok = false;
					try {
						const parsed = new URL(value);
						ok = parsed.protocol === "http:" || parsed.protocol === "https:";
					} catch {
						ok = false;
					}
					if (!ok) {
						validator.add(field.name, "INVALID_URL", `${field.name} must be an http/https URL`);
					} else {
						values[field.name] = value;
					}
					break;
				}
				default: {
					if (typeof raw !== "string" || hasControlChars(raw)) {
						validator.add(field.name, "INVALID_TEXT", `${field.name} must be text`);
					} else {
						values[field.name] = sanitizeText(
							raw,
							field.maxLength ?? 2_000,
						);
					}
				}
			}
			// FK integrity: the referenced record must exist in this tenant.
			if (field.fk && typeof values[field.name] === "string") {
				const target = this.store
					.peek(tenantId, field.fk)
					?.get(values[field.name] as string);
				if (!target) {
					validator.add(
						field.name,
						"FK_NOT_FOUND",
						`${field.name} does not reference an existing ${field.fk} record`,
					);
				}
			}
		}
		validator.throwIfInvalid();
		return values;
	}

	private assertUnique(
		tenantId: string,
		def: DeliveryResourceDef,
		values: Record<string, unknown>,
		excludeId: string | undefined,
	): void {
		if (!def.uniqueField) return;
		const value = values[def.uniqueField];
		if (value === null || value === undefined) return;
		const clash = [...(this.store.peek(tenantId, def.key)?.values() ?? [])].find(
			(row) => row.id !== excludeId && row[def.uniqueField!] === value,
		);
		if (clash) {
			throw new ApiError(
				"DUPLICATE_VALUE",
				`${def.uniqueField} already exists: ${String(value)}`,
				409,
			);
		}
	}

	private audit(
		tenantId: string,
		actorId: string | undefined,
		action: string,
		resource: string,
		id: string,
		before: DeliveryRecord | undefined,
		after: DeliveryRecord | undefined,
	): void {
		this.deps.audit?.append({
			tenantId,
			actorId: actorId ?? "system",
			action: `${this.def.slug}.${resource}.${action}`,
			objectType: `${this.def.slug}/${resource}`,
			objectId: id,
			before: before as Record<string, unknown> | undefined,
			after: after as Record<string, unknown> | undefined,
		});
	}
}
