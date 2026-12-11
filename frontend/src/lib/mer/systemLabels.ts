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
//
// Two defensive layers keep technical keys off the screen even when
// the backend (or stored legacy data) still embeds them:
//   1. Params that are themselves locale keys, metric keys
//      (inventory.lowStockCount), severities or source slugs
//      (reporting-alerts:sales.total) are resolved to en/vi labels
//      before interpolation — a template never shows the raw key.
//   2. Legacy verbatim titles composed by older backend versions
//      ("inventory.lowStockCount = 171 (limit 0)") are parsed and
//      re-rendered through the same locale templates.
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
  nameParams?: Record<string, string | number>;
  title?: string;
  titleKey?: string;
  titleParams?: Record<string, string | number>;
  label?: string;
  labelKey?: string;
  labelParams?: Record<string, string | number>;
  category?: string;
  categoryKey?: string;
  categoryParams?: Record<string, string | number>;
  description?: string;
  descriptionKey?: string;
  descriptionParams?: Record<string, string | number>;
}

/** Reporting-alerts metric keys → mer.dashboard.metric.* labels. */
const METRIC_KEYS: ReadonlySet<string> = new Set([
  "sales.total",
  "sales.orders",
  "sales.vat",
  "inventory.availableUnits",
  "inventory.lowStockCount",
  "ledger.balance",
  "purchasing.openOrders",
  "purchasing.openValue",
]);

const SEVERITIES: ReadonlySet<string> = new Set([
  "info",
  "warning",
  "critical",
  "major",
  "minor",
  "success",
  "error",
]);

/**
 * Verbatim names of system-seeded records (older rows may carry the
 * name without its nameKey). Exact matches only — a user record that
 * happens to share the name renders the same words either way.
 */
const SEEDED_NAME_KEYS: Record<string, string> = {
  "Cảnh báo sắp hết hàng": "mer.system.seeded.lowStockAlertRule",
  "Low-stock alert": "mer.system.seeded.lowStockAlertRule",
  "Mặt hàng sắp hết": "mer.system.seeded.lowStockReport",
  "Low-stock items": "mer.system.seeded.lowStockReport",
  "Doanh thu bán hàng": "mer.system.seeded.salesRevenueReport",
  "Sales revenue": "mer.system.seeded.salesRevenueReport",
  "Số đơn bán hàng": "mer.system.seeded.salesOrdersReport",
  "Sales orders": "mer.system.seeded.salesOrdersReport",
  "Tồn kho khả dụng": "mer.system.seeded.availableInventoryReport",
  "Available inventory": "mer.system.seeded.availableInventoryReport",
  "Seed mở rộng · Báo cáo tuần": "mer.system.seeded.seedExtWeeklyReport",
  "Seed mở rộng · Cảnh báo tồn kho": "mer.system.seeded.seedExtStockAlert",
  "Seed mở rộng · Cảnh báo tồn kho 2": "mer.system.seeded.seedExtStockAlert2",
  "Seed mở rộng · Cảnh báo tồn kho 3": "mer.system.seeded.seedExtStockAlert3",
  "Seed mở rộng · Doanh thu": "mer.system.seeded.seedExtRevenue",
  "Seed mở rộng · Sắp hết hàng": "mer.system.seeded.seedExtLowStock",
  "Seed mở rộng · Đơn mua đang mở":
    "mer.system.seeded.seedExtOpenPurchaseOrders",
};

/** Render `key` through t; null when the locale has no such key. */
function tryTranslate(
  t: TranslateFn,
  key: string,
  params?: Record<string, string | number>
): string | null {
  const rendered = t(key, params ?? {});
  return rendered && rendered !== key ? rendered : null;
}

/** snake_case form of an enum value (kebab/camel/space → snake). */
function snake(value: string): string {
  return value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[\s-]+/g, "_")
    .toLowerCase();
}

/** Readable words for an unknown enum/field: never the raw code. */
export function humanizeCode(value: string): string {
  const words = value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : value;
}

/** En/vi label for a reporting metric key; humanised when unknown. */
export function metricLabelText(t: TranslateFn, metric: string): string {
  return (
    tryTranslate(t, `mer.dashboard.metric.${metric}`) ?? humanizeCode(metric)
  );
}

/** En/vi label for a severity value; humanised when unknown. */
export function severityLabelText(t: TranslateFn, severity: string): string {
  return (
    tryTranslate(t, `mer.dashboard.severity.${snake(severity)}`) ??
    tryTranslate(t, `mer.system.enum.${snake(severity)}`) ??
    humanizeCode(severity)
  );
}

/**
 * En/vi label for a system enum value (status/type/kind/channel/
 * source/role/scope/tier/document type…). Known values resolve via
 * mer.system.enum.* / mer.status.*; unknown values are humanised so
 * snake_case, kebab-case and camelCase codes never reach the screen.
 * Do not use for user-entered names — those render verbatim.
 */
export function enumLabel(
  t: TranslateFn,
  value: string | null | undefined
): string {
  if (!value) return "—";
  const text = String(value).trim();
  if (!text) return "—";
  if (METRIC_KEYS.has(text)) return metricLabelText(t, text);
  if (text.startsWith("mer.")) return tryTranslate(t, text) ?? humanizeCode(text);
  const key = snake(text);
  return (
    tryTranslate(t, `mer.system.enum.${key}`) ??
    tryTranslate(t, `mer.status.${key}`) ??
    humanizeCode(text)
  );
}

/** En/vi label for a data-source slug (reporting-alerts:sales.total). */
export function sourceLabelText(t: TranslateFn, source: string): string {
  const text = String(source ?? "").trim();
  if (!text) return "—";
  const [head = "", ...rest] = text.split(":");
  const headLabel =
    tryTranslate(t, `mer.system.source.${snake(head)}`) ??
    enumLabel(t, head);
  if (rest.length === 0) return headLabel;
  const detail = rest.join(":");
  const detailLabel = METRIC_KEYS.has(detail)
    ? metricLabelText(t, detail)
    : enumLabel(t, detail);
  return (
    tryTranslate(t, "mer.system.sourceWithDetail", {
      v0: headLabel,
      v1: detailLabel,
    }) ?? `${headLabel} · ${detailLabel}`
  );
}

/**
 * En/vi label for an audit action code (crm.customer-created).
 * Composed from domain + word labels so new backend actions render
 * readably without a dedicated locale key per action.
 */
export function auditActionLabel(t: TranslateFn, action: string): string {
  const text = String(action ?? "").trim();
  if (!text) return "—";
  const dot = text.indexOf(".");
  if (dot < 0) return enumLabel(t, text);
  const domain = text.slice(0, dot);
  const domainLabel =
    tryTranslate(t, `mer.system.auditDomain.${snake(domain)}`) ??
    humanizeCode(domain);
  const words = text
    .slice(dot + 1)
    .split(/[-_.]+/)
    .filter(Boolean)
    .map(
      word =>
        tryTranslate(t, `mer.system.auditWord.${snake(word)}`) ??
        humanizeCode(word)
    )
    .filter(Boolean);
  const joined = words.join(" ");
  const actionText = joined
    ? joined.charAt(0).toUpperCase() + joined.slice(1)
    : joined;
  return (
    tryTranslate(t, "mer.system.auditAction", {
      v0: domainLabel,
      v1: actionText,
    }) ?? `${domainLabel}: ${actionText}`
  );
}

/** En/vi header label for a record field name (createdAt → Created). */
export function fieldLabel(t: TranslateFn, field: string): string {
  return tryTranslate(t, `mer.system.field.${field}`) ?? humanizeCode(field);
}

// ── Legacy verbatim text ────────────────────────────────────────────────────

const METRIC_PATTERN = [...METRIC_KEYS]
  .map(metric => metric.replace(/\./g, "\\."))
  .join("|");
const NUMBER_PATTERN = "-?[\\d.,]+";

/**
 * Capture groups 1..count of a match as a tuple, or null when the
 * text did not match or a required group is absent. Callers fall
 * through to the verbatim text in that case, so a legacy string is
 * only re-rendered when every value the template needs is present.
 */
function requiredGroups(
  match: RegExpMatchArray | null,
  count: 1
): [string] | null;
function requiredGroups(
  match: RegExpMatchArray | null,
  count: 2
): [string, string] | null;
function requiredGroups(
  match: RegExpMatchArray | null,
  count: 3
): [string, string, string] | null;
function requiredGroups(
  match: RegExpMatchArray | null,
  count: 5
): [string, string, string, string, string] | null;
function requiredGroups(
  match: RegExpMatchArray | null,
  count: number
): string[] | null {
  if (!match) return null;
  const groups = match.slice(1, count + 1);
  return groups.length === count &&
    groups.every(group => group !== undefined)
    ? (groups as string[])
    : null;
}

/**
 * Re-render a legacy system-composed string through locale templates.
 * Only exact technical shapes match (metric keys, known prefixes);
 * anything else — user-entered text included — returns unchanged.
 */
export function normalizeLegacySystemText(
  t: TranslateFn,
  text: string
): string {
  if (!text) return text;
  const trimmed = text.trim();

  const seededKey = SEEDED_NAME_KEYS[trimmed];
  if (seededKey) return tryTranslate(t, seededKey) ?? text;
  if (METRIC_KEYS.has(trimmed)) return metricLabelText(t, trimmed);
  if (trimmed.startsWith(["mer", "system", ""].join(".")))
    return tryTranslate(t, trimmed) ?? text;

  // inventory.lowStockCount = 171 (limit 0); occurrence 3, severity warning
  let match = trimmed.match(
    new RegExp(
      `^(${METRIC_PATTERN})\\s*=\\s*(${NUMBER_PATTERN})\\s*\\((?:limit|threshold|giới hạn|ngưỡng)\\s+(${NUMBER_PATTERN})\\)\\s*;\\s*(?:occurrence|lần xuất hiện)\\s+(\\d+),\\s*(?:severity|mức độ)\\s+(\\S+)$`,
      "i"
    )
  );
  const alertBody = requiredGroups(match, 5);
  if (alertBody) {
    const [metric, value, limit, occurrence, severity] = alertBody;
    return (
      tryTranslate(t, "mer.system.notification.alertBody", {
        v0: metricLabelText(t, metric),
        v1: value,
        v2: limit,
        v3: occurrence,
        v4: severityLabelText(t, severity),
      }) ?? text
    );
  }

  // [Attention required: ] inventory.lowStockCount = 171 (limit 0)
  // [Cần chú ý: ] … (ngưỡng 0, mức độ warning)
  match = trimmed.match(
    new RegExp(
      `^(?:(?:attention required|required:\\s*attention|cần chú ý):\\s*)?(${METRIC_PATTERN})\\s*=\\s*(${NUMBER_PATTERN})\\s*\\((?:limit|threshold|giới hạn|ngưỡng)\\s+(${NUMBER_PATTERN})(?:,\\s*(?:severity|mức độ)\\s+(\\S+))?\\)$`,
      "i"
    )
  );
  const alertTitle = requiredGroups(match, 3);
  if (match && alertTitle) {
    const [metric, value, limit] = alertTitle;
    const severity = match[4];
    const hasAttentionPrefix = /^(attention|required|cần chú ý)/i.test(trimmed);
    if (severity || hasAttentionPrefix) {
      return (
        tryTranslate(t, "mer.system.briefing.alertAttention", {
          v0: metricLabelText(t, metric),
          v1: value,
          v2: limit,
          v3: severityLabelText(t, severity ?? "warning"),
        }) ?? text
      );
    }
    return (
      tryTranslate(t, "mer.system.inbox.alertTitle", {
        v0: metricLabelText(t, metric),
        v1: value,
        v2: limit,
      }) ?? text
    );
  }

  // Alert: <rule name | metric> · Cảnh báo: <…>
  match = trimmed.match(/^(?:alert|cảnh báo):\s*(.+)$/i);
  const alertSubject = requiredGroups(match, 1);
  if (alertSubject) {
    const name = alertSubject[0].trim();
    const resolved = SEEDED_NAME_KEYS[name]
      ? (tryTranslate(t, SEEDED_NAME_KEYS[name]) ?? name)
      : METRIC_KEYS.has(name)
        ? metricLabelText(t, name)
        : name;
    return (
      tryTranslate(t, "mer.system.notification.alertSubject", {
        v0: resolved,
      }) ?? text
    );
  }

  // Scheduled report: <schedule name>
  match = trimmed.match(/^(?:scheduled report|báo cáo theo lịch):\s*(.+)$/i);
  const scheduledReport = requiredGroups(match, 1);
  if (scheduledReport) {
    const name = scheduledReport[0].trim();
    const resolved = SEEDED_NAME_KEYS[name]
      ? (tryTranslate(t, SEEDED_NAME_KEYS[name]) ?? name)
      : name;
    return (
      tryTranslate(t, "mer.system.notification.scheduledReportSubject", {
        v0: resolved,
      }) ?? text
    );
  }

  // Digest MER 7 days: 3 open alerts · Bản tin MER 7 ngày: 3 cảnh báo đang mở
  match = trimmed.match(
    /^(?:digest mer|mer digest|bản tin mer)\s+(\d+)\s+(?:days|ngày):\s*(\d+)\s+(?:open alerts|cảnh báo đang mở)$/i
  );
  const digestSubject = requiredGroups(match, 2);
  if (digestSubject) {
    const [days, openAlerts] = digestSubject;
    return (
      tryTranslate(t, "mer.system.notification.digestSubject", {
        v0: days,
        v1: openAlerts,
      }) ?? text
    );
  }

  // - inventory.lowStockCount: 171 (digest body line)
  match = trimmed.match(
    new RegExp(`^-\\s*(${METRIC_PATTERN}):\\s*(${NUMBER_PATTERN})$`)
  );
  const digestMetricLine = requiredGroups(match, 2);
  if (digestMetricLine) {
    const [metric, value] = digestMetricLine;
    return (
      tryTranslate(t, "mer.system.notification.digestMetricLine", {
        v0: metricLabelText(t, metric),
        v1: value,
      }) ?? text
    );
  }

  // Metrics for the last 7 last days: · Chỉ số 7 ngày gần nhất:
  match = trimmed.match(
    /^(?:metrics for the last|chỉ số)\s+(\d+)\s+(?:last\s+)?(?:days|ngày(?:\s+gần nhất)?):$/i
  );
  const digestBodyHeader = requiredGroups(match, 1);
  if (digestBodyHeader) {
    return (
      tryTranslate(t, "mer.system.notification.digestBodyHeader", {
        v0: digestBodyHeader[0],
      }) ?? text
    );
  }

  // Open alerts: 3 (critical: 1)
  match = trimmed.match(
    /^(?:open alerts|cảnh báo đang mở):\s*(\d+)\s*\((?:critical|nghiêm trọng):\s*(\d+)\)$/i
  );
  const digestOpenAlerts = requiredGroups(match, 2);
  if (digestOpenAlerts) {
    const [openAlerts, criticalAlerts] = digestOpenAlerts;
    return (
      tryTranslate(t, "mer.system.notification.digestOpenAlerts", {
        v0: openAlerts,
        v1: criticalAlerts,
      }) ?? text
    );
  }

  // Overdue receivables 31-60 days: 1200000 VND
  match = trimmed.match(
    /^(?:overdue receivables|công nợ quá hạn)\s+(\S+)\s+(?:days|ngày):\s*([\d.,]+)\s*VND$/i
  );
  const overdueReceivable = requiredGroups(match, 2);
  if (overdueReceivable) {
    const [ageBucket, amount] = overdueReceivable;
    return (
      tryTranslate(t, "mer.system.inbox.overdueReceivable", {
        v0: ageBucket,
        v1: amount,
      }) ?? text
    );
  }

  // Legacy briefing lines (pre-lineItems payloads).
  match = trimmed.match(
    /^(?:revenue|doanh thu) \(30 days\):\s*([\d.,]+)\s*—\s*(?:source|nguồn)\s+(\S+)$/i
  );
  const revenue30d = requiredGroups(match, 2);
  if (revenue30d) {
    const [amount, source] = revenue30d;
    return (
      tryTranslate(t, "mer.system.briefing.revenue30d", {
        v0: amount,
        v1: sourceLabelText(t, source),
      }) ?? text
    );
  }
  match = trimmed.match(
    /^(?:orders|đơn hàng) \(30 days\):\s*([\d.,]+)\s*—\s*(?:source|nguồn)\s+(\S+)$/i
  );
  const orders30d = requiredGroups(match, 2);
  if (orders30d) {
    const [count, source] = orders30d;
    return (
      tryTranslate(t, "mer.system.briefing.orders30d", {
        v0: count,
        v1: sourceLabelText(t, source),
      }) ?? text
    );
  }
  match = trimmed.match(
    /^(?:receivables|công nợ phải thu):\s*([\d.,]+),\s*(?:of which overdue|trong đó quá hạn)\s+([\d.,]+)\s*—\s*(?:source|nguồn)\s+(\S+)$/i
  );
  const receivables = requiredGroups(match, 3);
  if (receivables) {
    const [total, overdue, source] = receivables;
    return (
      tryTranslate(t, "mer.system.briefing.receivables", {
        v0: total,
        v1: overdue,
        v2: sourceLabelText(t, source),
      }) ?? text
    );
  }
  match = trimmed.match(
    /^(?:inventory|tồn kho):\s*(\d+)\s+(?:items low on stock|mặt hàng sắp hết),\s*(\d+)\s+(?:open alerts|cảnh báo đang mở)$/i
  );
  const briefingInventory = requiredGroups(match, 2);
  if (briefingInventory) {
    const [lowStock, openAlerts] = briefingInventory;
    return (
      tryTranslate(t, "mer.system.briefing.inventory", {
        v0: lowStock,
        v1: openAlerts,
      }) ?? text
    );
  }
  match = trimmed.match(
    /^(?:approval is pending|approvals pending|phê duyệt đang chờ):\s*(\d+)$/i
  );
  const pendingApprovals = requiredGroups(match, 1);
  if (pendingApprovals) {
    return (
      tryTranslate(t, "mer.system.briefing.pendingApprovals", {
        v0: pendingApprovals[0],
      }) ?? text
    );
  }
  match = trimmed.match(
    /^(?:okr progress|tiến độ okr)\s+\S+:\s*([\d.,]+)%$/i
  );
  const okrProgress = requiredGroups(match, 1);
  if (okrProgress) {
    return (
      tryTranslate(t, "mer.system.briefing.okrProgress", {
        v0: "",
        v1: okrProgress[0],
      }) ?? text
    );
  }

  return text;
}

// ── System message rendering ────────────────────────────────────────────────

/** Template params that carry a severity enum. */
const SEVERITY_PARAMS: Record<string, string> = {
  "mer.system.briefing.alertAttention": "v3",
  "mer.system.notification.alertBody": "v4",
};

/** Template params that carry a data-source slug. */
const SOURCE_PARAMS: Record<string, string> = {
  "mer.system.briefing.revenue30d": "v1",
  "mer.system.briefing.orders30d": "v1",
  "mer.system.briefing.receivables": "v2",
};

/** Resolve one interpolation param that may itself be a technical key. */
function resolveParam(
  t: TranslateFn,
  templateKey: string,
  paramName: string,
  value: string | number
): string | number {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (SEVERITY_PARAMS[templateKey] === paramName || SEVERITIES.has(text)) {
    if (SEVERITIES.has(text)) return severityLabelText(t, text);
  }
  if (SOURCE_PARAMS[templateKey] === paramName)
    return sourceLabelText(t, text);
  if (METRIC_KEYS.has(text)) return metricLabelText(t, text);
  if (text.startsWith("mer.")) return tryTranslate(t, text) ?? value;
  const seededKey = SEEDED_NAME_KEYS[text];
  if (seededKey) return tryTranslate(t, seededKey) ?? value;
  return value;
}

/**
 * Enum-like parts of a system template travel as sibling locale keys
 * (messageFieldKey, titleChannelKey, detailKindKey…) and land in the
 * template's named placeholders ({{field}}, {{channel}}, {{kind}}…).
 * Maps placeholder name → sibling locale key.
 */
export type SiblingKeys = Record<string, string | undefined>;

/** Named placeholders a sibling key can fill. */
const SIBLING_PLACEHOLDERS: ReadonlySet<string> = new Set([
  "field",
  "tier",
  "channel",
  "intent",
  "status",
  "kind",
  "event",
  "operator",
  "ruleKind",
]);

/**
 * Label for one sibling key (mer.system.<group>.<part>.<raw value>).
 * Known values resolve through the locale; unknown/free-form values
 * (a channel or event the locale has no entry for yet) fall back to a
 * humanised form of the raw value — never the raw key itself.
 */
export function siblingLabelText(
  t: TranslateFn,
  siblingKey: string
): string {
  const rendered = tryTranslate(t, siblingKey);
  if (rendered) return rendered;
  const segments = siblingKey.split(".");
  // mer.system.<group>.<part>.<raw…> — the raw value may itself
  // contain dots/hyphens (inventory.low-stock, purchase-order.create).
  const raw =
    segments.length > 4 ? segments.slice(4).join(".") : segments.join(".");
  if (!raw) return "—";
  if (METRIC_KEYS.has(raw)) return metricLabelText(t, raw);
  if (raw.includes(".")) return auditActionLabel(t, raw);
  return enumLabel(t, raw);
}

/**
 * Render a system-composed message: locale key + {{v0}}.. params when
 * the backend provided them, else the verbatim fallback string
 * (legacy technical titles are normalised, user text is untouched).
 * `siblingKeys` fills the named enum placeholders ({{field}}…) from
 * their sibling locale keys; a placeholder with no sibling key is
 * dropped rather than shown raw.
 */
export function localizeSystemMessage(
  t: TranslateFn,
  key: string | undefined,
  params: Record<string, string | number> | undefined,
  fallback: string,
  siblingKeys?: SiblingKeys
): string {
  if (!key) return normalizeLegacySystemText(t, fallback);
  const resolvedParams: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(params ?? {})) {
    resolvedParams[name] = resolveParam(t, key, name, value);
  }
  for (const [placeholder, siblingKey] of Object.entries(siblingKeys ?? {})) {
    if (siblingKey && resolvedParams[placeholder] === undefined) {
      resolvedParams[placeholder] = siblingLabelText(t, siblingKey);
    }
  }
  const rendered = tryTranslate(t, key, resolvedParams);
  if (!rendered) return normalizeLegacySystemText(t, fallback);
  // A template placeholder with no sibling key (older payload) would
  // leave a hole in the sentence; the verbatim string is complete.
  const missingSibling = [...rendered.matchAll(/\{\{(\w+)\}\}/g)].some(
    match => {
      const placeholder = match[1];
      return (
        placeholder !== undefined &&
        SIBLING_PLACEHOLDERS.has(placeholder) &&
        resolvedParams[placeholder] === undefined
      );
    }
  );
  if (missingSibling && fallback.trim()) {
    return normalizeLegacySystemText(t, fallback);
  }
  return rendered
    .replace(/\{\{(\w+)\}\}/g, (whole, name: string) =>
      SIBLING_PLACEHOLDERS.has(name) && resolvedParams[name] === undefined
        ? ""
        : whole
    )
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\(\s*\)/g, "")
    .trim();
}

/**
 * Render one text field of a backend record in the selected language:
 * `localizeRecordText(t, record, "message")` reads message /
 * messageKey / messageParams plus every sibling enum key the record
 * carries (messageFieldKey, messageTierKey, messageChannelKey,
 * messageStatusKey, messageKindKey, messageEventKey,
 * messageOperatorKey, messageRuleKindKey, messageIntentKey…) and
 * fills the template's {{field}}/{{tier}}/… placeholders from them.
 * Records without a key (user-entered data, older payloads) render
 * the verbatim string, legacy-normalised — never a raw locale key.
 */
export function localizeRecordText<T extends object>(
  t: TranslateFn,
  record: T | null | undefined,
  field: string
): string {
  if (!record) return "";
  const bag = record as Record<string, unknown>;
  const verbatim =
    typeof bag[field] === "string" ? (bag[field] as string) : "";
  // Blocker/briefing items carry { text, key, params } instead of
  // <field>Key/<field>Params; accept that shape for the text field.
  const key =
    typeof bag[`${field}Key`] === "string"
      ? (bag[`${field}Key`] as string)
      : field === "text" &&
          typeof bag.key === "string" &&
          (bag.key as string).startsWith("mer.")
        ? (bag.key as string)
        : undefined;
  if (!key) return normalizeLegacySystemText(t, verbatim);
  const rawParams = bag[`${field}Params`] ?? (field === "text" ? bag.params : undefined);
  const params =
    rawParams && typeof rawParams === "object" && !Array.isArray(rawParams)
      ? (rawParams as Record<string, string | number>)
      : undefined;
  const siblingKeys: SiblingKeys = {};
  const prefix = `${field}`;
  for (const name of Object.keys(bag)) {
    if (!name.startsWith(prefix) || !name.endsWith("Key")) continue;
    const middle = name.slice(prefix.length, -"Key".length);
    if (!middle) continue; // the main <field>Key itself
    const placeholder = middle.charAt(0).toLowerCase() + middle.slice(1);
    const value = bag[name];
    if (typeof value === "string" && value) siblingKeys[placeholder] = value;
  }
  return localizeSystemMessage(t, key, params, verbatim, siblingKeys);
}

/**
 * Display name for a record that may be system-seeded: the localised
 * name when a nameKey/titleKey/labelKey/categoryKey/descriptionKey is
 * present (with its params/sibling keys), else the verbatim
 * user-entered name/title/label/category.
 */
export function localizeSystemName(
  t: TranslateFn,
  record: SystemNamedRecord
): string {
  const fields = ["name", "title", "label", "category", "description"];
  const bag = record as Record<string, unknown>;
  // The first present verbatim field is the display field; its key
  // (when present) localises it. A key on a later field never
  // replaces an earlier user-entered name.
  const present = fields.find(
    field => typeof bag[field] === "string" && bag[field] !== ""
  );
  if (present) return localizeRecordText(t, record, present);
  const keyed = fields.find(field => typeof bag[`${field}Key`] === "string");
  if (keyed) return localizeRecordText(t, record, keyed);
  const verbatim =
    record.name ??
    record.title ??
    record.label ??
    record.category ??
    record.description ??
    "";
  return normalizeLegacySystemText(t, verbatim);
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
