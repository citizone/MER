// Money/percent presentation + input parsing for MER admin, built on
// the one MER core (./core, byte-identical mirror of
// packages/i18n/src/core.ts — admin Docker context is frontend/ only).
// Screens pass the BCP-47 tag they already compute ("vi-VN"/"en-US");
// core only needs vi/en. Non-finite values format as "" so a broken
// number never renders as "NaN" (core formatMoney contract).

import {
  applyRate,
  formatMoney,
  parseMoney,
  roundTo,
  type CoreLocale,
} from "./core";

export type { CoreLocale };

export function coreLocale(localeTag?: string | null): CoreLocale {
  return localeTag?.startsWith("en") ? "en" : "vi";
}

/** Whole-VND amount: vi `1.290.000 ₫`, en `1,290,000 ₫`. */
export function formatVndAmount(
  value: number,
  localeTag?: string | null,
  currency = "₫"
): string {
  return formatMoney(value, { locale: coreLocale(localeTag), currency });
}

/** Grouped bare number at a fixed scale (counts, axis labels). */
export function formatGroupedNumber(
  value: number,
  localeTag?: string | null,
  scale = 0
): string {
  return formatMoney(value, {
    locale: coreLocale(localeTag),
    scale,
    currency: "",
  });
}

/**
 * Grouped number with up to `maxScale` fraction digits, trailing
 * zeros trimmed — the exact-decimal equivalent of the old
 * `value.toLocaleString(locale)` default (max 3 fraction digits),
 * used for scaled axis values like `(v / 1_000_000)` million labels.
 */
export function formatDecimalTrim(
  value: number,
  localeTag?: string | null,
  maxScale = 3
): string {
  const locale = coreLocale(localeTag);
  const text = formatMoney(value, { locale, scale: maxScale, currency: "" });
  if (!text || maxScale === 0) return text;
  const sep = locale === "vi" ? "," : ".";
  return text.includes(sep)
    ? text.replace(/0+$/, "").replace(new RegExp(`\\${sep}$`), "")
    : text;
}

/**
 * Ungrouped decimal at a fixed scale with the locale decimal mark —
 * the exact-decimal equivalent of `value.toFixed(scale)` plus vi
 * comma localisation. `trim` drops trailing fraction zeros.
 */
export function formatDecimalPlain(
  value: number,
  localeTag?: string | null,
  scale = 1,
  trim = false
): string {
  const locale = coreLocale(localeTag);
  const grouped = trim
    ? formatDecimalTrim(value, localeTag, scale)
    : formatGroupedNumber(value, localeTag, scale);
  const groupSep = locale === "vi" ? "." : ",";
  return grouped.split(groupSep).join("");
}

/**
 * Percent text for a value already in percent units (12.34 -> "12.3%").
 * `trim` drops a trailing ".0" (CEO dashboard style); without it the
 * scale is always shown (old `toFixed(scale)` style).
 */
export function formatPercent(
  value: number,
  localeTag?: string | null,
  scale = 1,
  trim = false
): string {
  if (!Number.isFinite(value)) return "";
  const body = trim
    ? formatDecimalTrim(value, localeTag, scale)
    : formatGroupedNumber(value, localeTag, scale);
  return body ? `${body}%` : "";
}

/** Percent text for a 0..1 ratio (0.1234 -> "12%"), exact decimal. */
export function formatRatioPercent(
  ratio: number,
  localeTag?: string | null,
  scale = 0
): string {
  if (!Number.isFinite(ratio)) return "";
  return formatPercent(applyRate(100, ratio, scale), localeTag, scale, true);
}

export interface MoneyInputParse {
  /** Plain digit string the form stores ("" when empty/invalid). */
  raw: string;
  valid: boolean;
}

/**
 * Parses what a user typed into a money field ("1.290.000", "1290000",
 * "1,290,000 ₫") into the plain whole-VND string existing forms store
 * and submit with Number(...). Empty text is valid (raw "") so
 * required-field validation stays with the caller.
 */
export function parseMoneyInputText(
  text: string,
  localeTag?: string | null
): MoneyInputParse {
  if (!text.trim()) return { raw: "", valid: true };
  const parsed = parseMoney(text, coreLocale(localeTag));
  if (!parsed.ok || !Number.isFinite(parsed.value))
    return { raw: "", valid: false };
  return { raw: String(roundTo(parsed.value)), valid: true };
}

/** Grouped display form of a stored raw money string ("" stays ""). */
export function moneyInputDisplay(
  raw: string,
  localeTag?: string | null
): string {
  if (!raw.trim()) return "";
  const parsed = parseMoney(raw, coreLocale(localeTag));
  return parsed.ok ? formatGroupedNumber(parsed.value, localeTag) : raw;
}
