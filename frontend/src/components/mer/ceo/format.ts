// Presentation formatting for the CEO dashboard: compact VND
// (bn / m in en, localized vi units), localised numbers, percent/delta
// text and local date-range helpers. Pure functions over API numbers —
// language follows the current i18next UI language (vi default).

import i18n from "i18next";
import { humanizeCode } from "@/lib/mer/systemLabels";

const isEn = (): boolean => i18n.language?.startsWith("en") ?? false;
const numberLocale = (): string => (isEn() ? "en-US" : "vi-VN");

const trimZeros = (s: string): string => {
  const sep = isEn() ? "." : ",";
  return s.includes(sep)
    ? s.replace(/0+$/, "").replace(new RegExp(`\\${sep}$`), "")
    : s;
};

const localDecimal = (s: string): string => (isEn() ? s : s.replace(".", ","));

const compact = (v: number, divisor: number, unitKey: string): string => {
  const scaled = v / divisor;
  const digits = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;
  const unit = i18n.isInitialized ? i18n.t(unitKey) : unitKey;
  return `${trimZeros(localDecimal(scaled.toFixed(digits)))} ${unit}`;
};

/** 1_250_000_000 -> localized billion format. */
export function fmtVndCompact(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000)
    return `${compact(v, 1_000_000_000, "mer.ceo.unit.billion")} ₫`;
  if (abs >= 1_000_000)
    return `${compact(v, 1_000_000, "mer.ceo.unit.million")} ₫`;
  if (abs >= 1_000) return `${compact(v, 1_000, "mer.ceo.unit.thousand")} ₫`;
  return `${Math.round(v).toLocaleString(numberLocale())} ₫`;
}

/** Full VND for tooltips/titles. */
export const fmtVndFull = (v: number): string =>
  Number.isFinite(v)
    ? `${Math.round(v).toLocaleString(numberLocale())} ₫`
    : "—";

export const fmtNum = (v: number): string =>
  Number.isFinite(v) ? Math.round(v).toLocaleString(numberLocale()) : "—";

/** Percent value (already in percent units) with one decimal. */
export const fmtPct = (v: number): string =>
  Number.isFinite(v) ? `${trimZeros(localDecimal(v.toFixed(1)))}%` : "—";

/** Signed delta percent vs previous range; null when there is no base. */
export const fmtDeltaPct = (v: number | null | undefined): string | null =>
  v === null || v === undefined || !Number.isFinite(v)
    ? null
    : `${v > 0 ? "+" : ""}${trimZeros(localDecimal(v.toFixed(1)))}%`;

/** Signed percentage-point delta for rates. */
export const fmtDeltaPoints = (v: number | null | undefined): string | null =>
  v === null || v === undefined || !Number.isFinite(v)
    ? null
    : `${v > 0 ? "+" : ""}${trimZeros(localDecimal(v.toFixed(1)))} ${
        i18n.isInitialized ? i18n.t("mer.ceo.pointsUnit") : "pts"
      }`;

// Known sales-channel codes get their proper business names; unknown
// values pass through unchanged (they are the tenant's own labels).
const CHANNEL_LABELS: Record<string, string> = {
  shopee: "Shopee",
  lazada: "Lazada",
  tiktok: "TikTok Shop",
  "tiktok-shop": "TikTok Shop",
  tiki: "Tiki",
  sendo: "Sendo",
  facebook: "Facebook",
  instagram: "Instagram",
  zalo: "Zalo",
  website: "Website",
  web: "Website",
  b2b: "B2B",
};

const CHANNEL_LABEL_KEYS: Record<string, string> = {
  pos: "mer.ceo.channel.pos",
  store: "mer.ceo.channel.store",
  offline: "mer.ceo.channel.store",
  wholesale: "mer.ceo.channel.wholesale",
};

export const channelLabel = (channel: string): string => {
  const code = channel.trim().toLowerCase();
  const key = CHANNEL_LABEL_KEYS[code];
  if (key && i18n.isInitialized) return i18n.t(key);
  return (
    CHANNEL_LABELS[code] ??
    (/^[a-z0-9_-]+$/.test(code) ? humanizeCode(code) : channel)
  );
};

/** Local YYYY-MM-DD (never UTC-shifted). */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Inclusive range of the last `days` days ending today (local). */
export function presetRange(days: number): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  from.setDate(from.getDate() - (days - 1));
  return { from: toDateKey(from), to: toDateKey(to) };
}

/** "2026-12-11" -> "11/12/2026"; anything else passes through. */
export function fmtDateVN(key: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(key ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : key;
}

/** "2026-12-11" -> "11/12" for chart axes. */
export function fmtDateShort(key: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(key ?? "");
  return m ? `${m[2]}/${m[1]}` : key;
}
