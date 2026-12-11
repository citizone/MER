// ─────────────────────────────────────────────────────────────────────────────
// Localising system-generated strings returned by the backend.
//
// Backend surfaces that compose user-facing text (executive briefings,
// seeded report/KPI definitions, industry templates, handover/setup
// checklists, alert notifications) return a stable locale key
// (mer.system.*) plus interpolation params alongside the legacy
// verbatim string. These helpers render the key through en/vi
// resources when present and fall back to the verbatim string
// otherwise — user-entered data has no key and always renders exactly
// as entered, in every language.
// ─────────────────────────────────────────────────────────────────────────────

/** react-i18next `t`, narrowed to what these helpers need. */
export type TranslateFn = (
  key: string,
  params?: Record<string, string | number>
) => string;

/** A record whose display name may be system-seeded (name/title/label). */
export interface SystemNamedRecord {
  name?: string;
  nameKey?: string;
  title?: string;
  titleKey?: string;
  label?: string;
  labelKey?: string;
  category?: string;
  categoryKey?: string;
}

/**
 * Render a system-composed message: locale key + {{v0}}.. params when
 * the backend provided them, else the verbatim fallback string.
 */
export function localizeSystemMessage(
  t: TranslateFn,
  key: string | undefined,
  params: Record<string, string | number> | undefined,
  fallback: string
): string {
  if (!key) return fallback;
  const rendered = t(key, params ?? {});
  // react-i18next returns the key itself when it is missing.
  return rendered && rendered !== key ? rendered : fallback;
}

/**
 * Display name for a record that may be system-seeded: the localised
 * name when a nameKey/titleKey/labelKey/categoryKey is present, else
 * the verbatim user-entered name/title/label/category.
 */
export function localizeSystemName(
  t: TranslateFn,
  record: SystemNamedRecord
): string {
  const verbatim =
    record.name ?? record.title ?? record.label ?? record.category ?? "";
  const key =
    record.nameKey ?? record.titleKey ?? record.labelKey ?? record.categoryKey;
  return localizeSystemMessage(t, key, undefined, verbatim);
}

/** One executive-briefing line as returned by the backend. */
export interface BriefingLineItem {
  key: string;
  params: Record<string, string | number>;
  text: string;
}

/** Render one briefing line in the selected language. */
export function localizeBriefingLine(
  t: TranslateFn,
  line: BriefingLineItem
): string {
  return localizeSystemMessage(t, line.key, line.params, line.text);
}
