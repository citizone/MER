/**
 * Shared settings registry seam (Muse 009: hardcode -> Setting -> DB).
 *
 * Operator/org-changeable values that used to be hard-coded constants
 * in service code (default VAT rate, checkout TTL, return window, ...)
 * are declared once in the settings registry owned by platform-core
 * (key, scope, type, default = the former hard-coded value, bounds)
 * and their effective values are stored in the database
 * (mer_settings, migration 020; snapshot store is the read source,
 * mirrored to the normalized table on every change).
 *
 * This module is only the low-level reader seam, mirroring
 * entitlements.ts: platform-core registers a reader at composition
 * time, and any service can then resolve a setting synchronously
 * without importing platform-core (which would create module cycles).
 *
 *   const vatRate = getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);
 *
 * Fail-closed contract: with no reader registered (unit tests,
 * worker, early boot) or a stored value that fails validation, the
 * caller's fallback (the registry default, i.e. the old hard-coded
 * value) is returned — a broken setting must never turn money into
 * NaN or change behaviour silently. Secrets are never settings:
 * keys matching secret/token/password/credential are refused by the
 * registry and by the database CHECK constraint.
 */

export type SettingScope = "global" | "org" | "branch";
export type SettingValueType = "number" | "string" | "boolean" | "select" | "json";
export type SettingValue = string | number | boolean | null | SettingValue[] | {
    [key: string]: SettingValue;
};

/** One declared setting. The registry in platform-core is the source. */
export interface SettingDefinition {
    /** Dotted key, e.g. "tax.defaultVatRate". Unique across modules. */
    key: string;
    /** Owning module slug, e.g. "commerce-shipping-tax". */
    module: string;
    /** Widest scope an override may be set at. */
    scope: SettingScope;
    type: SettingValueType;
    /** Former hard-coded value; used until an override is stored. */
    defaultValue: SettingValue;
    /** Numeric bounds (type number). */
    min?: number;
    max?: number;
    /** Integer-only numbers (days, minutes, VND amounts). */
    integer?: boolean;
    /** Allowed values (type select). */
    options?: readonly string[];
    /** Max length (type string). */
    maxLength?: number;
    labelVi: string;
    labelEn: string;
    descriptionVi?: string;
    descriptionEn?: string;
}

export type SettingSource = "branch" | "org" | "global" | "default";

export interface EffectiveSetting {
    key: string;
    module: string;
    scope: SettingScope;
    type: SettingValueType;
    value: SettingValue;
    defaultValue: SettingValue;
    source: SettingSource;
    version: number;
    updatedBy?: string;
    updatedAt?: number;
    labelVi: string;
    labelEn: string;
    min?: number;
    max?: number;
    integer?: boolean;
    options?: readonly string[];
}

const SECRET_KEY_PATTERN =
    /(secret|token|password|passwd|credential|api[-_]?key|private[-_]?key)/i;
const SETTING_KEY_PATTERN = /^[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*)+$/;

/** True when a key names a secret and must never become a setting. */
export function isSecretSettingKey(key: string): boolean {
    return SECRET_KEY_PATTERN.test(key);
}

export function isValidSettingKey(key: unknown): key is string {
    return (
        typeof key === "string" &&
        SETTING_KEY_PATTERN.test(key) &&
        !isSecretSettingKey(key)
    );
}

/**
 * Validates a candidate value against its definition.
 * Returns a problem message, or null when the value is acceptable.
 */
export function validateSettingValue(
    definition: SettingDefinition,
    value: unknown,
): string | null {
    switch (definition.type) {
        case "number": {
            if (typeof value !== "number" || !Number.isFinite(value)) {
                return `${definition.key} must be a finite number`;
            }
            if (definition.integer && !Number.isInteger(value)) {
                return `${definition.key} must be an integer`;
            }
            if (definition.min !== undefined && value < definition.min) {
                return `${definition.key} must be >= ${definition.min}`;
            }
            if (definition.max !== undefined && value > definition.max) {
                return `${definition.key} must be <= ${definition.max}`;
            }
            return null;
        }
        case "boolean":
            return typeof value === "boolean"
                ? null
                : `${definition.key} must be true or false`;
        case "string": {
            if (typeof value !== "string") {
                return `${definition.key} must be a string`;
            }
            const maxLength = definition.maxLength ?? 500;
            if (value.length > maxLength) {
                return `${definition.key} must be at most ${maxLength} characters`;
            }
            return null;
        }
        case "select": {
            if (
                typeof value !== "string" ||
                !(definition.options ?? []).includes(value)
            ) {
                return `${definition.key} must be one of: ${(definition.options ?? []).join(", ")}`;
            }
            return null;
        }
        case "json": {
            if (value === undefined || typeof value === "function") {
                return `${definition.key} must be a JSON value`;
            }
            try {
                const encoded = JSON.stringify(value);
                if (encoded === undefined || encoded.length > 65_536) {
                    return `${definition.key} must be JSON of at most 65536 characters`;
                }
            } catch {
                return `${definition.key} must be a JSON value`;
            }
            return null;
        }
    }
}

/** Structural problems of a definition; empty when registrable. */
export function validateSettingDefinition(
    definition: SettingDefinition,
): string[] {
    const problems: string[] = [];
    if (!isValidSettingKey(definition.key)) {
        problems.push(
            isSecretSettingKey(definition.key ?? "")
                ? `setting key ${definition.key} names a secret; secrets are never settings`
                : `setting key is invalid: ${definition.key}`,
        );
    }
    if (!definition.module?.trim()) problems.push("module is required");
    if (!["global", "org", "branch"].includes(definition.scope)) {
        problems.push(`scope is invalid: ${definition.scope}`);
    }
    if (definition.type === "select" && !(definition.options?.length)) {
        problems.push(`select setting ${definition.key} needs options`);
    }
    const defaultProblem = validateSettingValue(
        definition,
        definition.defaultValue,
    );
    if (defaultProblem) problems.push(`default: ${defaultProblem}`);
    return problems;
}

export type SettingsReader = (
    orgId: string,
    key: string,
    branchId?: string,
) => EffectiveSetting | undefined;

let reader: SettingsReader | null = null;

/** Called by platform-core at composition time; null unregisters. */
export function registerSettingsReader(next: SettingsReader | null): void {
    reader = next;
}

/**
 * Effective value of a setting for an org (branch override wins).
 * Returns the fallback when no reader is registered, the key is not
 * declared, or the stored value fails validation (fail-closed).
 */
export function getSetting<T>(
    orgId: string,
    key: string,
    fallback: T,
    branchId?: string,
): T {
    if (!reader || !orgId) return fallback;
    try {
        const effective = reader(orgId, key, branchId);
        if (!effective) return fallback;
        return effective.value as T;
    } catch {
        return fallback;
    }
}

/** Numeric convenience wrapper; non-numeric stored values fall back. */
export function getNumberSetting(
    orgId: string,
    key: string,
    fallback: number,
    branchId?: string,
): number {
    const value = getSetting(orgId, key, fallback, branchId);
    return typeof value === "number" && Number.isFinite(value)
        ? value
        : fallback;
}

/** Boolean convenience wrapper. */
export function getBooleanSetting(
    orgId: string,
    key: string,
    fallback: boolean,
    branchId?: string,
): boolean {
    const value = getSetting(orgId, key, fallback, branchId);
    return typeof value === "boolean" ? value : fallback;
}

/** String convenience wrapper. */
export function getStringSetting(
    orgId: string,
    key: string,
    fallback: string,
    branchId?: string,
): string {
    const value = getSetting(orgId, key, fallback, branchId);
    return typeof value === "string" ? value : fallback;
}

/**
 * Mock provider gate (Muse 009 wave 2). Deterministic mock adapters
 * (e-invoice, payment simulator, channel publisher, debt reminder)
 * are development/demo seams: in production they must fail closed
 * with a clear "provider not configured" error instead of reporting
 * fake success. An operator may explicitly re-enable them on a
 * production deployment only via MER_ALLOW_MOCK_PROVIDERS=on (demo
 * tenant), never through a database setting.
 */
export function mockProvidersAllowed(
	env: NodeJS.ProcessEnv = process.env,
): boolean {
	if (env.MER_ALLOW_MOCK_PROVIDERS?.trim().toLowerCase() === "on") {
		return true;
	}
	return env.NODE_ENV?.trim().toLowerCase() !== "production";
}
