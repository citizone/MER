/**
 * Settings service (Muse 009: hardcode -> Setting -> DB).
 *
 * Owns the effective value of every key declared in the settings
 * registry: branch override > org override > global override >
 * registry default (the former hard-coded value). Overrides live in
 * the platform-core snapshot store (write-through Postgres, hydrated
 * at boot) and every set/reset is mirrored into the normalized
 * mer_settings / mer_settings_history tables (migration 020) when a
 * database is wired, plus an audit event with before/after per key.
 *
 * Fail-closed: an undeclared key cannot be set, a value that fails
 * the definition's validation is refused whole (nothing written),
 * secret-shaped keys are refused, and a stored value that no longer
 * validates (registry bounds tightened) resolves to the default
 * instead of leaking into money math.
 */
import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	isSecretSettingKey,
	validateSettingDefinition,
	validateSettingValue,
	type AuditStore,
	type EffectiveSetting,
	type SettingDefinition,
	type SettingScope,
	type SettingValue,
} from "@mer/backend-platform";
import {
	SETTINGS_REGISTRY,
	settingDefinition,
} from "../domain/settings-registry";
import type {
	PlatformCoreStore,
	SettingHistoryEntry,
	SettingRecord,
} from "./platform-core-store";

export interface SettingsCallOptions {
	actorId?: string;
	correlationId?: string;
	/** Branch the caller acts for; enables branch-scope overrides. */
	branchId?: string;
}

export interface SettingChange {
	record: SettingRecord | null;
	history: SettingHistoryEntry;
	effective: EffectiveSetting;
}

/** Mirrors one change into mer_settings (+ history); fire-and-forget. */
export type SettingsMirrorSink = (change: SettingChange) => void;

export interface SettingsServiceDeps {
	audit?: AuditStore;
	definitions?: readonly SettingDefinition[];
	mirror?: SettingsMirrorSink;
	now?: () => number;
}

const SCOPE_RANK: Record<SettingScope, number> = {
	global: 0,
	org: 1,
	branch: 2,
};

export class SettingsService {
	private readonly definitions: readonly SettingDefinition[];
	private readonly byKey: Map<string, SettingDefinition>;

	constructor(
		private readonly store: PlatformCoreStore,
		private readonly deps: SettingsServiceDeps = {},
	) {
		this.definitions = deps.definitions ?? SETTINGS_REGISTRY;
		this.byKey = new Map();
		for (const definition of this.definitions) {
			const problems = validateSettingDefinition(definition);
			if (problems.length > 0) {
				throw new ApiError(
					"SETTING_DEFINITION_INVALID",
					`Setting ${definition.key} is invalid: ${problems.join("; ")}`,
					500,
					{ key: definition.key, problems },
				);
			}
			if (this.byKey.has(definition.key)) {
				throw new ApiError(
					"SETTING_DEFINITION_DUPLICATE",
					`Setting ${definition.key} is declared twice`,
					500,
					{ key: definition.key },
				);
			}
			this.byKey.set(definition.key, definition);
		}
	}

	/** Reader registered into @mer/backend-platform for services. */
	reader = (
		orgId: string,
		key: string,
		branchId?: string,
	): EffectiveSetting | undefined => {
		if (!this.byKey.has(key)) return undefined;
		return this.getEffective(orgId, key, branchId);
	};

	listDefinitions(module?: string): SettingDefinition[] {
		return this.definitions
			.filter((d) => !module || d.module === module)
			.map((d) => structuredClone(d));
	}

	/** Effective settings for an org, optionally one module only. */
	listEffective(
		orgId: string,
		options: { module?: string; branchId?: string } = {},
	): EffectiveSetting[] {
		const org = assertNonEmptyString(orgId, "orgId").toLowerCase();
		return this.definitions
			.filter((d) => !options.module || d.module === options.module)
			.map((d) => this.resolve(org, d, options.branchId));
	}

	getEffective(
		orgId: string,
		key: string,
		branchId?: string,
	): EffectiveSetting {
		const org = assertNonEmptyString(orgId, "orgId").toLowerCase();
		return this.resolve(org, this.definition(key), branchId);
	}

	/**
	 * Stores an override at the requested scope (default: the widest
	 * scope the definition allows for this caller — branch when a
	 * branchId is given and the definition allows it, else org, else
	 * global). Validation failure writes nothing.
	 */
	setSetting(
		orgId: string,
		key: string,
		value: unknown,
		options: SettingsCallOptions & { scope?: SettingScope } = {},
	): EffectiveSetting {
		const org = assertNonEmptyString(orgId, "orgId").toLowerCase();
		const definition = this.definition(key);
		const scope = this.resolveWriteScope(definition, options);
		const problem = validateSettingValue(definition, value);
		if (problem) {
			throw new ApiError("VALIDATION_FAILED", problem, 400, {
				fields: [{ field: key, code: "INVALID_SETTING_VALUE", message: problem }],
			});
		}
		const scopeId = this.scopeId(scope, org, options.branchId);
		const previous = this.store.getSetting(scope, scopeId, key);
		const now = this.now();
		const record: SettingRecord = {
			scopeType: scope,
			scopeId,
			orgId: scope === "branch" ? org : undefined,
			module: definition.module,
			key,
			value: structuredClone(value) as SettingValue,
			version: (previous?.version ?? 0) + 1,
			updatedBy: options.actorId,
			updatedAt: now,
		};
		this.store.putSetting(record);
		const history: SettingHistoryEntry = {
			id: randomUUID(),
			scopeType: scope,
			scopeId,
			orgId: record.orgId,
			module: definition.module,
			key,
			action: "set",
			before: previous ? structuredClone(previous.value) : null,
			after: structuredClone(record.value),
			actorId: options.actorId,
			version: record.version,
			createdAt: now,
		};
		this.store.appendSettingHistory(history);
		const effective = this.resolve(org, definition, options.branchId);
		this.audit(options, org, "platform.setting-updated", definition, scope, history);
		this.deps.mirror?.({ record, history, effective });
		return effective;
	}

	/** Removes an override; the next wider scope/default takes over. */
	resetSetting(
		orgId: string,
		key: string,
		options: SettingsCallOptions & { scope?: SettingScope } = {},
	): EffectiveSetting {
		const org = assertNonEmptyString(orgId, "orgId").toLowerCase();
		const definition = this.definition(key);
		const scope = this.resolveWriteScope(definition, options);
		const scopeId = this.scopeId(scope, org, options.branchId);
		const previous = this.store.getSetting(scope, scopeId, key);
		const now = this.now();
		if (previous) this.store.deleteSetting(scope, scopeId, key);
		const history: SettingHistoryEntry = {
			id: randomUUID(),
			scopeType: scope,
			scopeId,
			orgId: scope === "branch" ? org : undefined,
			module: definition.module,
			key,
			action: "reset",
			before: previous ? structuredClone(previous.value) : null,
			after: null,
			actorId: options.actorId,
			version: (previous?.version ?? 0) + 1,
			createdAt: now,
		};
		this.store.appendSettingHistory(history);
		const effective = this.resolve(org, definition, options.branchId);
		this.audit(options, org, "platform.setting-reset", definition, scope, history);
		this.deps.mirror?.({ record: null, history, effective });
		return effective;
	}

	/** Change history for one key (or all), newest first. */
	listHistory(
		orgId: string,
		options: { key?: string; limit?: number } = {},
	): SettingHistoryEntry[] {
		const org = assertNonEmptyString(orgId, "orgId").toLowerCase();
		if (options.key) this.definition(options.key);
		const limit = Math.min(Math.max(options.limit ?? 100, 1), 500);
		return this.store
			.listSettingHistory(options.key)
			.map((entry, index) => ({ entry, index }))
			.filter(
				({ entry }) =>
					entry.scopeType === "global" ||
					entry.scopeId === org ||
					entry.orgId === org,
			)
			.sort(
				(a, b) =>
					b.entry.createdAt - a.entry.createdAt || b.index - a.index,
			)
			.slice(0, limit)
			.map(({ entry }) => entry);
	}

	private definition(key: string): SettingDefinition {
		if (typeof key === "string" && isSecretSettingKey(key)) {
			throw new ApiError(
				"SETTING_SECRET_FORBIDDEN",
				`Setting ${key} names a secret; secrets are never settings`,
				400,
				{ key },
			);
		}
		const definition =
			typeof key === "string" ? this.byKey.get(key) : undefined;
		if (!definition) {
			throw new ApiError(
				"SETTING_NOT_DECLARED",
				`Setting ${String(key)} is not declared in the registry`,
				404,
				{ key },
			);
		}
		return definition;
	}

	private resolveWriteScope(
		definition: SettingDefinition,
		options: SettingsCallOptions & { scope?: SettingScope },
	): SettingScope {
		const scope =
			options.scope ??
			(options.branchId && definition.scope === "branch"
				? "branch"
				: definition.scope === "global"
					? "global"
					: "org");
		if (SCOPE_RANK[scope] > SCOPE_RANK[definition.scope]) {
			throw new ApiError(
				"SETTING_SCOPE_NOT_ALLOWED",
				`Setting ${definition.key} allows at most ${definition.scope} scope`,
				400,
				{ key: definition.key, scope },
			);
		}
		if (scope === "branch" && !options.branchId?.trim()) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"branchId is required for branch-scope settings",
				400,
				{
					fields: [
						{
							field: "branchId",
							code: "REQUIRED",
							message: "branchId is required for branch-scope settings",
						},
					],
				},
			);
		}
		return scope;
	}

	private scopeId(
		scope: SettingScope,
		orgId: string,
		branchId?: string,
	): string {
		if (scope === "global") return "";
		if (scope === "branch") return (branchId ?? "").trim().toLowerCase();
		return orgId;
	}

	private resolve(
		orgId: string,
		definition: SettingDefinition,
		branchId?: string,
	): EffectiveSetting {
		const candidates: { scope: SettingScope; scopeId: string }[] = [];
		if (branchId && definition.scope === "branch") {
			candidates.push({ scope: "branch", scopeId: branchId.trim().toLowerCase() });
		}
		if (definition.scope !== "global") {
			candidates.push({ scope: "org", scopeId: orgId });
		}
		candidates.push({ scope: "global", scopeId: "" });
		for (const candidate of candidates) {
			const record = this.store.getSetting(
				candidate.scope,
				candidate.scopeId,
				definition.key,
			);
			if (!record) continue;
			if (validateSettingValue(definition, record.value) !== null) {
				// Stored value no longer validates: fail closed to the
				// registry default rather than leak it into money math.
				break;
			}
			return this.effective(definition, record.value, candidate.scope, record);
		}
		return this.effective(
			definition,
			structuredClone(definition.defaultValue),
			"default",
		);
	}

	private effective(
		definition: SettingDefinition,
		value: SettingValue,
		source: EffectiveSetting["source"],
		record?: SettingRecord,
	): EffectiveSetting {
		return {
			key: definition.key,
			module: definition.module,
			scope: definition.scope,
			type: definition.type,
			value: structuredClone(value),
			defaultValue: structuredClone(definition.defaultValue),
			source,
			version: record?.version ?? 0,
			updatedBy: record?.updatedBy,
			updatedAt: record?.updatedAt,
			labelVi: definition.labelVi,
			labelEn: definition.labelEn,
			min: definition.min,
			max: definition.max,
			integer: definition.integer,
			options: definition.options,
		};
	}

	private audit(
		options: SettingsCallOptions,
		orgId: string,
		action: string,
		definition: SettingDefinition,
		scope: SettingScope,
		history: SettingHistoryEntry,
	): void {
		this.deps.audit?.append({
			tenantId: orgId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "platform-setting",
			objectId: definition.key,
			objectName: definition.key,
			module: definition.module,
			correlationId: options.correlationId,
			grantedById: options.actorId,
			before: { key: definition.key, scope, value: history.before },
			after: { key: definition.key, scope, value: history.after },
		});
	}

	private now(): number {
		return this.deps.now?.() ?? Date.now();
	}
}

export { settingDefinition };
