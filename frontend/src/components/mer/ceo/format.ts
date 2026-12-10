// Presentation formatting for the CEO dashboard: compact VND
// (Tỷ / Triệu), Vietnamese numbers, percent/delta text and local
// date-range helpers. Pure functions over API numbers — no data here.

const trimZeros = (s: string): string =>
  s.includes(",") ? s.replace(/0+$/, "").replace(/,$/, "") : s;

const compact = (v: number, divisor: number, unit: string): string => {
  const scaled = v / divisor;
  const digits = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;
  return `${trimZeros(scaled.toFixed(digits).replace(".", ","))} ${unit}`;
};

/** 1_250_000_000 -> "1,25 Tỷ ₫"; 45_600_000 -> "45,6 Triệu ₫". */
export function fmtVndCompact(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `${compact(v, 1_000_000_000, "Tỷ")} ₫`;
  if (abs >= 1_000_000) return `${compact(v, 1_000_000, "Triệu")} ₫`;
  if (abs >= 1_000) return `${compact(v, 1_000, "Nghìn")} ₫`;
  return `${Math.round(v).toLocaleString("vi-VN")} ₫`;
}

/** Full VND for tooltips/titles: "1.250.000.000 ₫". */
export const fmtVndFull = (v: number): string =>
  Number.isFinite(v) ? `${Math.round(v).toLocaleString("vi-VN")} ₫` : "—";

export const fmtNum = (v: number): string =>
  Number.isFinite(v) ? Math.round(v).toLocaleString("vi-VN") : "—";

/** Percent value (already in percent units) with one decimal. */
export const fmtPct = (v: number): string =>
  Number.isFinite(v)
    ? `${trimZeros(v.toFixed(1).replace(".", ","))}%`
    : "—";

/** Signed delta percent vs previous range; null when there is no base. */
export const fmtDeltaPct = (v: number | null | undefined): string | null =>
  v === null || v === undefined || !Number.isFinite(v)
    ? null
    : `${v > 0 ? "+" : ""}${trimZeros(v.toFixed(1).replace(".", ","))}%`;

/** Signed percentage-point delta for rates. */
export const fmtDeltaPoints = (
  v: number | null | undefined
): string | null =>
  v === null || v === undefined || !Number.isFinite(v)
    ? null
    : `${v > 0 ? "+" : ""}${trimZeros(v.toFixed(1).replace(".", ","))} điểm %`;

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
  pos: "Tại quầy (POS)",
  store: "Cửa hàng",
  offline: "Cửa hàng",
  wholesale: "Bán sỉ",
  b2b: "B2B",
};

export const channelLabel = (channel: string): string =>
  CHANNEL_LABELS[channel.trim().toLowerCase()] ?? channel;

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
