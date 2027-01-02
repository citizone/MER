import { merDelete, merGet, merPut } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// Database-backed settings (Muse 009): registry-declared keys served by
// platform-core. The admin Setting screen lists effective values
// (branch > org > global > registry default), edits one key on its
// detail view and resets overrides; every change is audited
// before/after server-side and mirrored to mer_settings.
// ─────────────────────────────────────────────────────────────────────────────

export type SettingScope = "global" | "org" | "branch";
export type SettingValueType =
  | "number"
  | "string"
  | "boolean"
  | "select"
  | "json";

export interface EffectiveSetting {
  key: string;
  module: string;
  scope: SettingScope;
  type: SettingValueType;
  value: unknown;
  defaultValue: unknown;
  source: SettingScope | "default";
  version: number;
  updatedBy: string | null;
  updatedAt: number | null;
  labelVi: string;
  labelEn: string;
  descriptionVi?: string;
  descriptionEn?: string;
  min?: number;
  max?: number;
  integer?: boolean;
  options?: string[];
}

export interface SettingHistoryEntry {
  id: string;
  scopeType: SettingScope;
  scopeId: string;
  key: string;
  action: "set" | "reset";
  before: unknown;
  after: unknown;
  actorId: string | null;
  version: number;
  createdAt: number;
}

const base = (orgId: string) =>
  `/orgs/${encodeURIComponent(orgId)}/platform-core`;

export async function listSettings(
  orgId: string,
  module?: string
): Promise<EffectiveSetting[]> {
  const query = module ? `?module=${encodeURIComponent(module)}` : "";
  const data = await merGet<EffectiveSetting[] | { items: EffectiveSetting[] }>(
    `${base(orgId)}/settings${query}`
  );
  return Array.isArray(data) ? data : (data.items ?? []);
}

export async function updateSetting(
  orgId: string,
  key: string,
  value: unknown,
  scope?: SettingScope
): Promise<EffectiveSetting> {
  return merPut<EffectiveSetting>(
    `${base(orgId)}/settings/${encodeURIComponent(key)}`,
    scope ? { value, scope } : { value }
  );
}

export async function resetSetting(
  orgId: string,
  key: string,
  scope?: SettingScope
): Promise<EffectiveSetting> {
  const query = scope ? `?scope=${encodeURIComponent(scope)}` : "";
  return merDelete<EffectiveSetting>(
    `${base(orgId)}/settings/${encodeURIComponent(key)}${query}`
  );
}

export async function listSettingHistory(
  orgId: string,
  key: string
): Promise<SettingHistoryEntry[]> {
  const data = await merGet<
    SettingHistoryEntry[] | { items: SettingHistoryEntry[] }
  >(
    `${base(orgId)}/settings-history?key=${encodeURIComponent(key)}&limit=50`
  );
  return Array.isArray(data) ? data : (data.items ?? []);
}
