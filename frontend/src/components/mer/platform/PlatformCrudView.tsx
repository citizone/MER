"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  Row,
  Table,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, fmtTime, numberLocale, useOrgId } from "@/components/mer/shared";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
  type CrudColumn,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
  type CrudFormValues,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import { BulkActionPage } from "@/components/mer/shared/BulkActionPage";
import { ExportPage } from "@/components/mer/shared/ImportExportPage";
import { EntityHistory } from "@/components/mer/shared/EntityHistory";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { getDefaultOrgId } from "@/lib/mer/auth";
import {
  platformAction,
  platformCreate,
  platformDelete,
  platformList,
  platformStatusLabel,
  platformUpdate,
  type PlatformRow,
} from "@/lib/mer/platform";
import { useTranslation } from "react-i18next";
import i18n from "@/components/Common/data/i18n";
import { matchesSearch } from "@/lib/mer/text";
import { formatVndAmount } from "@/lib/mer/money";
import {
  auditActionLabel,
  containsTechnicalText,
  enumLabel,
  fieldLabel,
  groupConsecutiveHistory,
  localizeHistorySummary,
  localizeRecordText,
  localizeSystemName,
  normalizeLegacySystemText,
  scrubTechnicalText,
  type SystemNamedRecord,
} from "@/lib/mer/systemLabels";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// Dedicated screens for the MER Platform group (group H), built on the
// shared Velzon CRUD components: KPI cards + status donut from the real
// list data, auto-search newest-first table with pagination, detail
// popup, create/edit modal with inline validation, delete confirm and
// per-row business actions. Each module declares its sections as
// configuration (platform/configs.tsx); no API details are shown.
// ─────────────────────────────────────────────────────────────────────────────

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

export interface PlatformField extends CrudField {
  /** csv → string[] · lines → string[] (one entry per line, for
   *  textarea list fields) · builder → parsed value from a row
   *  editor (never raw JSON) · number by type. */
  kind?: "csv" | "lines" | "builder";
  /** Serialized empty value for builder fields ("[]" / "{}"). */
  emptyValue?: string;
  /** Dotted row path the edit form reads its initial value from
   *  (e.g. "data.coverImageUrl") when it differs from the field name. */
  valueFrom?: string;
  /** Select options loaded from a real list endpoint of the same
   *  module (e.g. the image library for an article cover picker).
   *  First present valueKey/labelKey on each row wins; a failed load
   *  leaves only the empty option instead of blocking the form. */
  optionsFrom?: {
    path: string;
    valueKeys: string[];
    labelKeys: string[];
    /** Prefixed to values starting with "/" (API-relative paths). */
    valuePrefix?: string;
  };
  /** Label of the prepended empty option for optionsFrom selects. */
  emptyOptionLabel?: string;
}

export interface PlatformAction {
  label: string;
  icon?: string;
  color?: "danger" | "warning" | "success";
  when?: (row: PlatformRow) => boolean;
  /** Path under the module base, e.g. `/sites/${row.id}/publish`. */
  path?: (row: PlatformRow) => string;
  body?: (row: PlatformRow, values: CrudFormValues) => Record<string, unknown>;
  /** Prompt for these fields before running (action page). */
  fields?: PlatformField[];
  confirm?: string;
  success: string;
}

export interface PlatformHeaderAction {
  label: string;
  icon?: string;
  fields: PlatformField[];
  path: string | ((values: CrudFormValues) => string);
  body?: (values: CrudFormValues) => Record<string, unknown>;
  success: string;
}

export interface PlatformSectionConfig {
  moduleSlug: string;
  moduleTitle: string;
  title: string;
  /** List path under the module base; omit for form-only sections. */
  listPath?: string;
  /** Keep only matching rows (e.g. articles = items kind=article),
   *  applied client-side so the screen is correct whether or not
   *  the list endpoint honours the same filter as a query param. */
  rowFilter?: (row: PlatformRow) => boolean;
  columns: { key: string; header: string; kind?: "status" | "time" | "money" | "bool" | "count" | "strong" }[];
  rowKey?: (row: PlatformRow) => string;
  /** Field used for KPI breakdown + donut (default "status"). */
  groupBy?: string;
  create?: {
    label: string;
    path: string;
    fields: PlatformField[];
    body?: (values: CrudFormValues) => Record<string, unknown>;
    /** Return a one-time secret to reveal (e.g. a new API key). */
    secretOf?: (result: unknown) => string | null;
    success: string;
  };
  edit?: {
    path: (row: PlatformRow) => string;
    method?: "PATCH" | "PUT";
    fields: PlatformField[];
    body?: (values: CrudFormValues, row: PlatformRow) => Record<string, unknown>;
    success: string;
  };
  remove?: {
    path: (row: PlatformRow) => string;
    label: (row: PlatformRow) => string;
    success: string;
  };
  actions?: PlatformAction[];
  headerActions?: PlatformHeaderAction[];
  /** Form-only section (provision, poster block/unblock…). */
  standalone?: {
    intro: string;
    fields: PlatformField[];
    submitLabel: string;
    path: string | ((values: CrudFormValues) => string);
    body?: (values: CrudFormValues) => Record<string, unknown>;
    success: string;
    secondary?: {
      submitLabel: string;
      path: string | ((values: CrudFormValues) => string);
      success: string;
    };
  };
  emptyHint?: string;
}

const FIELD_LABEL_KEYS: Record<string, string> = {
  id: "mer.platform.code",
  code: "mer.platform.code",
  slug: "mer.platform.code",
  name: "mer.platform.name",
  title: "mer.platform.title",
  status: "mer.platform.status",
  description: "mer.platform.description",
  version: "mer.platform.version",
  group: "mer.platform.group",
  tier: "mer.platform.tier",
  core: "mer.platform.coreModule",
  enabled: "mer.platform.enabled",
  autoEnabled: "mer.platform.enabledByDependency",
  domains: "mer.platform.domain",
  primaryDomain: "mer.platform.primaryDomain",
  locale: "mer.platform.language",
  timezone: "mer.platform.timeZone",
  modules: "Module",
  siteId: "Website",
  siteCode: "mer.platform.websiteCode",
  typeCode: "mer.platform.contentType",
  objectType: "mer.platform.object",
  objectCode: "mer.platform.object",
  key: "mer.platform.key",
  label: "mer.platform.label",
  type: "mer.platform.type",
  required: "mer.platform.required",
  blueprintCode: "mer.platform.websitePackage",
  customerName: "mer.platform.customer",
  contactEmail: "mer.platform.contactEmail",
  checklist: "mer.platform.handoverChecklist",
  targetVersion: "mer.platform.targetVersion",
  priceVnd: "mer.platform.price",
  province: "mer.platform.provinceCity",
  district: "mer.platform.district",
  phone: "mer.platform.phoneNumber",
  email: "Email",
  createdAt: "mer.platform.createdDate",
  updatedAt: "mer.platform.updated",
  publishedAt: "mer.platform.publishedDate",
  expiresAt: "mer.platform.expires",
  lastUsedAt: "mer.platform.lastUsed",
  revokedAt: "mer.platform.revoked",
  prefix: "mer.platform.keyPrefix",
  environment: "mer.platform.environment",
  scopes: "mer.platform.permissionScopes",
  rateLimitPerMinute: "mer.platform.limitMinute",
  categoryCode: "mer.platform.category",
  posterId: "mer.platform.poster",
  listingId: "mer.platform.listing",
  reason: "mer.platform.reason",
  priority: "mer.platform.priority",
  authorId: "mer.platform.author",
  editorId: "mer.platform.editor",
  dueAt: "mer.platform.deadline",
  scheduledAt: "mer.platform.scheduled",
  articleRef: "mer.platform.article",
  slot: "mer.platform.homepageSlot",
  items: "mer.platform.item",
  fields: "mer.platform.dataField",
  parentCode: "mer.platform.parentCategory",
  order: "mer.platform.order",
  active: "mer.platform.active",
  propertyCode: "mer.platform.property",
  kind: "mer.platform.listingType",
  areaM2: "mer.platform.areaM",
  bedrooms: "mer.platform.bedrooms",
  bathrooms: "mer.platform.bathrooms",
  legalStatus: "mer.platform.legalStatus",
  address: "mer.platform.address",
  developer: "mer.platform.developer",
  message: "mer.platform.content",
  rolloutPercent: "mer.platform.rolloutPercentage",
  defaultEnabled: "mer.platform.enabledByDefault",
  apiVersion: "mer.platform.compatibleVersion",
  hooks: "mer.platform.extensionPoints",
  permissions: "mer.platform.permissions",
};

const STATUS_COLORS: Record<string, CrudBadgeColor> = {
  published: "success",
  live: "success",
  active: "success",
  approved: "success",
  completed: "success",
  resolved: "success",
  enabled: "success",
  installed: "success",
  upgraded: "success",
  converted: "success",
  draft: "secondary",
  pending: "warning",
  in_review: "warning",
  scheduled: "info",
  assigned: "info",
  writing: "info",
  editing: "info",
  new: "primary",
  contacted: "info",
  closed: "success",
  cancelled: "danger",
  qualified: "primary",
  rejected: "danger",
  failed: "danger",
  expired: "danger",
  suspended: "danger",
  conflict: "warning",
  hidden: "secondary",
  archived: "dark",
  disabled: "secondary",
  core: "primary",
};

function cellValue(row: PlatformRow, key: string): unknown {
  if (key.includes(".")) {
    return key
      .split(".")
      .reduce<unknown>(
        (acc, part) =>
          acc && typeof acc === "object"
            ? (acc as PlatformRow)[part]
            : undefined,
        row
      );
  }
  return row[key];
}

const ENUM_VALUE_COLUMNS: ReadonlySet<string> = new Set([
  "status",
  "type",
  "kind",
  "category",
  "channel",
  "source",
  "severity",
  "role",
  "tier",
  "scope",
  "mode",
  "state",
  "frequency",
  "environment",
  "locale",
  "group",
]);

function displayValue(
  value: unknown,
  columnKey?: string,
  row?: Record<string, unknown>
): string {
  // History rows: the summary is a system sentence (summaryKey/Params
  // or legacy English/JSON), the action a code, the actor an id —
  // all render as readable vi/en, never raw.
  if (row && columnKey === "summary") {
    return localizeHistorySummary(t, row);
  }
  if (columnKey === "action" && typeof value === "string" && value) {
    return auditActionLabel(t, value);
  }
  if (columnKey === "actorId") {
    return value ? t("mer.audit.systemUser") : t("mer.audit.system");
  }
  if (columnKey === "objectType" && typeof value === "string" && value) {
    return enumLabel(t, value);
  }
  // System-composed text with a sibling <field>Key on the same row
  // renders through its locale template (enum siblings included).
  if (
    row &&
    columnKey &&
    typeof value === "string" &&
    typeof row[`${columnKey}Key`] === "string"
  ) {
    return localizeRecordText(t, row, columnKey);
  }
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? t("mer.platform.yes") : t("mer.platform.no");
  if (Array.isArray(value)) {
    if (value.length === 0) return "—";
    return (
      value
        .map(item => {
          if (!item || typeof item !== "object")
            return displayValue(item, columnKey);
          const row = item as PlatformRow;
          const named =
            localizeSystemName(t, item as SystemNamedRecord) ||
            String(row.label ?? row.name ?? row.key ?? row.field ?? row.code ?? "");
          const suffix =
            typeof row.type === "string"
              ? ` (${enumLabel(t, row.type)})`
              : typeof row.operator === "string"
                ? ` (${t(`mer.platform.builder.op.${row.operator}`)})`
                : "";
          return named ? `${named}${suffix}` : "";
        })
        .filter(Boolean)
        .join(", ") || "—"
    );
  }
  if (typeof value === "object") {
    const named = localizeSystemName(t, value as SystemNamedRecord);
    if (named) return named;
    const code = (value as PlatformRow).code;
    if (typeof code === "string") return code;
    const entries = Object.entries(value as PlatformRow).filter(
      ([key, entryValue]) =>
        !["id", "tenantId", "orgId", "actorId", "objectId"].includes(key) &&
        entryValue !== null &&
        entryValue !== undefined &&
        entryValue !== "" &&
        typeof entryValue !== "object" &&
        !(
          typeof entryValue === "string" &&
          containsTechnicalText(entryValue) &&
          !scrubTechnicalText(entryValue)
        )
    );
    return (
      entries
        .map(
          ([key, entryValue]) =>
            `${fieldLabel(t, key)}: ${displayValue(entryValue, key)}`
        )
        .join(" · ") || "—"
    );
  }
  if (typeof value === "string") {
    if (columnKey && ENUM_VALUE_COLUMNS.has(columnKey))
      return enumLabel(t, value);
    return normalizeLegacySystemText(t, value);
  }
  return String(value);
}

function toBody(
  fields: PlatformField[],
  values: CrudFormValues
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = values[field.name];
    if (field.type === "checkbox") {
      body[field.name] = raw === true;
      continue;
    }
    const text = typeof raw === "string" ? raw.trim() : "";
    if (text === "" && field.kind !== "builder") continue;
    if (field.kind === "builder") {
      body[field.name] = JSON.parse(text || field.emptyValue || "[]");
    } else if (field.kind === "csv") {
      body[field.name] = text.split(",").map(s => s.trim()).filter(Boolean);
    } else if (field.kind === "lines") {
      body[field.name] = text.split("\n").map(s => s.trim()).filter(Boolean);
    } else if (field.type === "number") {
      body[field.name] = Number(text);
    } else if (field.type === "date") {
      body[field.name] = new Date(text).getTime();
    } else {
      body[field.name] = text;
    }
  }
  return body;
}

function initialValues(
  fields: PlatformField[],
  row?: PlatformRow
): CrudFormValues {
  const values: CrudFormValues = {};
  for (const field of fields) {
    const value = row ? cellValue(row, field.valueFrom ?? field.name) : undefined;
    if (field.type === "checkbox") {
      values[field.name] = value === true;
    } else if (field.kind === "builder") {
      values[field.name] =
        value === undefined || value === null
          ? (field.emptyValue ?? "[]")
          : JSON.stringify(value);
    } else if (Array.isArray(value)) {
      values[field.name] = value.join(field.kind === "lines" ? "\n" : ", ");
    } else if (value && typeof value === "object") {
      values[field.name] = JSON.stringify(value, null, 2);
    } else if (field.type === "date" && typeof value === "number") {
      values[field.name] = new Date(value).toISOString().slice(0, 10);
    } else if (
      field.type === "select" &&
      (value === undefined || value === null || value === "")
    ) {
      // Seeded-default rule: a select never opens empty when options
      // exist — the first real option (static enum or the first row
      // loaded via optionsFrom) is assigned up front so the form can
      // never submit an empty enum/FK that breaks the flow.
      values[field.name] =
        field.options?.find(option => option.value !== "")?.value ?? "";
    } else {
      values[field.name] = value === undefined || value === null ? "" : String(value);
    }
  }
  return values;
}

export default function PlatformCrudView({
  config,
}: {
  config: PlatformSectionConfig;
}) {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [rows, setRows] = useState<PlatformRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<PlatformRow | null>(null);
  const [formMode, setFormMode] = useState<
    | { kind: "create" }
    | { kind: "edit"; row: PlatformRow }
    | { kind: "action"; action: PlatformAction; row: PlatformRow }
    | { kind: "header"; action: PlatformHeaderAction }
    | null
  >(null);
  const [deleteRow, setDeleteRow] = useState<PlatformRow | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    action: PlatformAction;
    row: PlatformRow;
  } | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const pageSize = 20;
  const [dynamicOptions, setDynamicOptions] = useState<
    Record<string, { value: string; label: string }[]>
  >({});

  // Load optionsFrom select options (real API rows) once per section.
  useEffect(() => {
    if (!orgId) return;
    const fields = [
      ...(config.create?.fields ?? []),
      ...(config.edit?.fields ?? []),
    ].filter(field => field.optionsFrom);
    if (fields.length === 0) return;
    let cancelled = false;
    void (async () => {
      const loaded: Record<string, { value: string; label: string }[]> = {};
      for (const field of fields) {
        try {
          const rows = await platformList(
            orgId,
            config.moduleSlug,
            field.optionsFrom!.path
          );
          loaded[field.name] = rows.flatMap(row => {
            const value = field
              .optionsFrom!.valueKeys.map(key => cellValue(row, key))
              .find(v => typeof v === "string" && v);
            if (typeof value !== "string") return [];
            const resolved =
              field.optionsFrom!.valuePrefix && value.startsWith("/")
                ? `${field.optionsFrom!.valuePrefix.replace(/\/$/, "")}${value}`
                : value;
            const label = field
              .optionsFrom!.labelKeys.map(key => cellValue(row, key))
              .find(v => typeof v === "string" && v);
            return [{ value: resolved, label: typeof label === "string" ? label : resolved }];
          });
        } catch {
          loaded[field.name] = [];
        }
      }
      if (!cancelled) setDynamicOptions(loaded);
    })();
    return () => {
      cancelled = true;
    };
    // Config factories rebuild field objects per render; key the load
    // on the section identity (module + list path) instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, config.moduleSlug, config.listPath]);

  const withDynamicOptions = (fields: PlatformField[]): PlatformField[] =>
    fields.map(field =>
      field.optionsFrom
        ? {
            ...field,
            options: [
              { value: "", label: field.emptyOptionLabel ?? "—" },
              ...(dynamicOptions[field.name] ?? []),
            ],
          }
        : field
    );

  const load = useCallback(async () => {
    if (!orgId || !config.listPath) return;
    setLoading(true);
    setError(null);
    try {
      const data = await platformList(orgId, config.moduleSlug, config.listPath);
      const stamp = (row: PlatformRow) =>
        Number(row.createdAt ?? row.updatedAt ?? row.at ?? 0);
      const visible = config.rowFilter ? data.filter(config.rowFilter) : data;
      setRows([...visible].sort((a, b) => stamp(b) - stamp(a)));
    } catch (e) {
      setError(errText(e, t("mer.platform.couldNotLoadDataForThisSection")));
    } finally {
      setLoading(false);
    }
  }, [orgId, config.listPath, config.moduleSlug]);

  useEffect(() => {
    void load();
  }, [load]);

  const isHistoryList =
    (config.listPath ?? "").includes("/history") &&
    config.columns.some(col => col.key === "summary");
  const filtered = useMemo(
    () =>
      rows.filter(row =>
        matchesSearch(
          search,
          JSON.stringify(row),
          isHistoryList ? localizeHistorySummary(t, row) : ""
        )
      ),
    [rows, search, isHistoryList, t]
  );

  // History lists collapse consecutive identical legacy lines (seed /
  // publish retries) into one row with the honest repeat count.
  const displayRows = useMemo(() => {
    if (!isHistoryList) return filtered;
    return groupConsecutiveHistory(filtered, row =>
      localizeHistorySummary(t, row)
    ).map(group => ({
      ...group.row,
      summary: group.text,
      _repeatCount: group.count,
      _firstAt: group.firstAt,
      _lastAt: group.lastAt,
    }));
  }, [filtered, isHistoryList, t]);

  const pageRows = displayRows.slice((page - 1) * pageSize, page * pageSize);
  const rowKeyOf = (row: PlatformRow): string =>
    config.rowKey
      ? config.rowKey(row)
      : String(row.id ?? row.code ?? row.slug ?? row.key ?? JSON.stringify(row));
  const selectedRows = rows.filter(row =>
    selectedKeys.includes(rowKeyOf(row))
  );

  const groupBy = config.groupBy ?? "status";
  const groupLabel = (key: string): string => {
    const statusKey = platformStatusLabel(key);
    return statusKey !== key ? t(statusKey) : enumLabel(t, key);
  };
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const value = cellValue(row, groupBy);
      if (value === undefined || value === null) continue;
      const key = String(value);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows, groupBy]);

  const runAction = async (action: PlatformAction, row: PlatformRow, values: CrudFormValues = {}) => {
    if (!action.path) return;
    await platformAction(
      orgId,
      config.moduleSlug,
      action.path(row),
      action.body ? action.body(row, values) : toBody(action.fields ?? [], values)
    );
    notifySuccess(action.success);
    await load();
  };

  const columns: CrudColumn<PlatformRow>[] = [
    ...config.columns.map(col => ({
      key: col.key,
      header: col.header,
      render: (row: PlatformRow) => {
        const value = cellValue(row, col.key);
        if (col.kind === "status") {
          if (value === undefined || value === null) return "—";
          return (
            <StatusBadge color={STATUS_COLORS[String(value)] ?? "secondary"}>
              {t(platformStatusLabel(value))}
            </StatusBadge>
          );
        }
        if (col.kind === "time") {
          const firstAt = Number(row._firstAt) || null;
          const lastAt = Number(row._lastAt) || Number(value) || null;
          return firstAt && lastAt && firstAt !== lastAt
            ? `${fmtTime(firstAt)} – ${fmtTime(lastAt)}`
            : fmtTime(lastAt);
        }
        if (col.kind === "money") {
          return typeof value === "number"
            ? formatVndAmount(value, numberLocale())
            : "—";
        }
        if (col.kind === "count") {
          return Array.isArray(value) ? value.length : "—";
        }
        if (col.kind === "strong") {
          const repeat = Number(row._repeatCount) || 1;
          return (
            <span className="fw-medium text-break mer-wrap-cell">
              {displayValue(value, col.key, row)}
              {repeat > 1 && (
                <span className="badge bg-light text-muted ms-2">
                  {t("mer.merPlatform.repeatedTimes", { count: repeat })}
                </span>
              )}
            </span>
          );
        }
        return displayValue(value, col.key, row);
      },
    })),
    {
      key: "__actions",
      header: "",
      render: (row: PlatformRow) => (
        <CrudRowActions
          actions={[
            {
              label: t("mer.platform.viewDetails"),
              icon: "ri-eye-line",
              onClick: () => setDetail(row),
            },
            ...(config.edit
              ? [
                  {
                    label: t("mer.platform.edit"),
                    icon: "ri-pencil-line",
                    onClick: () => setFormMode({ kind: "edit", row }),
                  },
                ]
              : []),
            ...(config.actions ?? [])
              .filter(action => !action.when || action.when(row))
              .map(action => ({
                label: action.label,
                icon: action.icon ?? "ri-play-line",
                color: action.color,
                onClick: () => {
                  if (action.fields?.length) {
                    setFormMode({ kind: "action", action, row });
                  } else if (action.confirm) {
                    setConfirmAction({ action, row });
                  } else {
                    void runAction(action, row).catch(e =>
                      notifyError(e, t("mer.platform.couldNotPerformThisAction"))
                    );
                  }
                },
              })),
            ...(config.remove
              ? [
                  {
                    label: t("mer.platform.delete"),
                    icon: "ri-delete-bin-line",
                    color: "danger" as const,
                    onClick: () => setDeleteRow(row),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  const activeForm = (() => {
    if (!formMode) return null;
    if (formMode.kind === "create" && config.create) {
      return {
        title: config.create.label,
        fields: withDynamicOptions(config.create.fields),
        initial: initialValues(withDynamicOptions(config.create.fields)),
        submit: async (values: CrudFormValues) => {
          const result = await platformCreate(
            orgId,
            config.moduleSlug,
            config.create!.path,
            config.create!.body
              ? config.create!.body(values)
              : toBody(config.create!.fields, values)
          );
          const revealed = config.create!.secretOf?.(result);
          if (revealed) setSecret(revealed);
          notifySuccess(config.create!.success);
          await load();
        },
      };
    }
    if (formMode.kind === "edit" && config.edit) {
      return {
        title: t("mer.platform.edit"),
        fields: withDynamicOptions(config.edit.fields),
        initial: initialValues(withDynamicOptions(config.edit.fields), formMode.row),
        submit: async (values: CrudFormValues) => {
          await platformUpdate(
            orgId,
            config.moduleSlug,
            config.edit!.path(formMode.row),
            config.edit!.body
              ? config.edit!.body(values, formMode.row)
              : toBody(config.edit!.fields, values),
            config.edit!.method ?? "PATCH"
          );
          notifySuccess(config.edit!.success);
          await load();
        },
      };
    }
    if (formMode.kind === "action") {
      return {
        title: formMode.action.label,
        fields: withDynamicOptions(formMode.action.fields ?? []),
        initial: initialValues(withDynamicOptions(formMode.action.fields ?? []), formMode.row),
        submit: async (values: CrudFormValues) => {
          await runAction(formMode.action, formMode.row, values);
        },
      };
    }
    if (formMode.kind === "header") {
      return {
        title: formMode.action.label,
        fields: withDynamicOptions(formMode.action.fields),
        initial: initialValues(withDynamicOptions(formMode.action.fields)),
        submit: async (values: CrudFormValues) => {
          await platformAction(
            orgId,
            config.moduleSlug,
            typeof formMode.action.path === "function"
              ? formMode.action.path(values)
              : formMode.action.path,
            formMode.action.body
              ? formMode.action.body(values)
              : toBody(formMode.action.fields, values)
          );
          notifySuccess(formMode.action.success);
          await load();
        },
      };
    }
    return null;
  })();

  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={config.title} pageTitle={config.moduleTitle} />
        <CrudToastContainer />
        <ErrorNotice error={error} />

        {config.listPath && (
          <Row className="g-3 mb-3">
            <Col xl={groups.length > 1 ? 8 : 12} className="d-flex">
              <Row className="g-3 w-100">
                <Col sm={6} md={6} lg={3} className="d-flex">
                  <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
                    <CardBody>
                      <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={t("mer.platform.total")}>
                        {t("mer.platform.total")}
                      </p>
                      <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                        {rows.length.toLocaleString(numberLocale())}
                      </h4>
                      <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
                    </CardBody>
                  </Card>
                </Col>
                {groups.slice(0, 3).map(([key, count]) => (
                  <Col sm={6} md={6} lg={3} key={key} className="d-flex">
                    <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
                      <CardBody>
                        <p
                          className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                          title={groupLabel(key)}
                        >
                          {groupLabel(key)}
                        </p>
                        <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                          {count.toLocaleString(numberLocale())}
                        </h4>
                        <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
                      </CardBody>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Col>
            {groups.length > 1 && rows.length > 0 && (
              <Col xl={4} className="d-flex">
                <Card className="h-100 w-100 mb-0">
                  <CardBody>
                    <h5 className="card-title mb-0">
                      {t(
                        groupBy === "status"
                          ? "mer.platform.distributionByStatus"
                          : "mer.platform.distribution"
                      )}
                    </h5>
                    <ReactApexChart
                      type="donut"
                      height={190}
                      series={groups.map(([, count]) => count)}
                      options={{
                        labels: groups.map(([key]) => groupLabel(key)),
                        legend: { position: "bottom" },
                        dataLabels: { enabled: false },
                        colors: [
                          "#5a3418",
                          "#2e7d4f",
                          "#d6a94f",
                          "#c2410c",
                          "#8a5a2b",
                          "#6b5a48",
                        ],
                      }}
                    />
                  </CardBody>
                </Card>
              </Col>
            )}
          </Row>
        )}

        {config.standalone ? (
          <Row>
            <Col lg={8}>
              <Card>
                <CardBody>
                  <h5 className="card-title">{config.title}</h5>
                  <p className="text-muted fs-13">{config.standalone.intro}</p>
                  <Button
                    color="primary"
                    onClick={() =>
                      setFormMode({
                        kind: "header",
                        action: {
                          label: config.standalone!.submitLabel,
                          fields: config.standalone!.fields,
                          path: config.standalone!.path,
                          body: config.standalone!.body,
                          success: config.standalone!.success,
                        },
                      })
                    }
                  >
                    <i className="ri-add-line align-bottom me-1"></i>
                    {config.standalone.submitLabel}
                  </Button>
                  {config.standalone.secondary && (
                    <Button
                      color="light"
                      className="ms-2"
                      onClick={() =>
                        setFormMode({
                          kind: "header",
                          action: {
                            label: config.standalone!.secondary!.submitLabel,
                            fields: config.standalone!.fields,
                            path: config.standalone!.secondary!.path,
                            body: config.standalone!.body,
                            success: config.standalone!.secondary!.success,
                          },
                        })
                      }
                    >
                      {config.standalone.secondary.submitLabel}
                    </Button>
                  )}
                </CardBody>
              </Card>
            </Col>
          </Row>
        ) : (
          <CrudDataTable
            title={config.title}
            columns={columns}
            rows={pageRows}
            rowKey={rowKeyOf}
            selectable={!!config.remove}
            selectedKeys={selectedKeys}
            onSelectionChange={setSelectedKeys}
            bulkBar={
              <Button
                size="sm"
                color="soft-danger"
                onClick={() => setBulkOpen(true)}
              >
                <i className="ri-stack-line align-bottom me-1"></i>
                {t("mer.adminOps.bulkOpen")}
              </Button>
            }
            loading={loading}
            total={displayRows.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            searchValue={search}
            onSearchChange={value => {
              setSearch(value);
              setPage(1);
            }}
            searchPlaceholder={t("mer.platform.searchValue", { v0: config.title.toLowerCase() })}
            onAdd={
              config.create ? () => setFormMode({ kind: "create" }) : undefined
            }
            addLabel={config.create?.label}
            toolbar={
              <>
                {(config.headerActions ?? []).map(action => (
                  <Button
                    key={action.label}
                    color="light"
                    onClick={() => setFormMode({ kind: "header", action })}
                  >
                    <i className={`${action.icon ?? "ri-settings-3-line"} align-bottom me-1`}></i>
                    {action.label}
                  </Button>
                ))}
                <Button color="light" onClick={() => setExportOpen(true)}>
                  <i className="ri-download-2-line align-bottom me-1"></i>
                  {t("mer.adminOps.exportOpen")}
                </Button>
                <Button color="light" disabled={loading} onClick={() => void load()}>
                  <i className="ri-refresh-line align-bottom me-1"></i>

                  {t("mer.platform.reload")}
                </Button>
              </>
            }
            emptyTitle={t("mer.platform.noDataYet")}
            emptyHint={config.emptyHint}
            onRowClick={setDetail}
          />
        )}

        {activeForm && (
          <CrudFormModal
            isOpen
            size={
              activeForm.fields.some(field => field.kind === "builder")
                ? "lg"
                : undefined
            }
            title={activeForm.title}
            fields={activeForm.fields}
            initialValues={activeForm.initial}
            onClose={() => setFormMode(null)}
            onSubmit={async values => {
              await activeForm.submit(values);
              setFormMode(null);
            }}
          />
        )}

        {deleteRow && config.remove && (
          <DeleteConfirmModal
            isOpen
            message={t("mer.platform.areYouSureYouWantToDelete", { v0: config.remove.label(deleteRow) })}
            onClose={() => setDeleteRow(null)}
            onConfirm={async () => {
              await platformDelete(
                orgId,
                config.moduleSlug,
                config.remove!.path(deleteRow)
              );
              notifySuccess(config.remove!.success);
              await load();
            }}
          />
        )}

        <EntityPage
          isOpen={confirmAction !== null}
          title={confirmAction?.action.label ?? ""}
          mode="action"
          entityId={confirmAction?.row.id ? String(confirmAction.row.id) : undefined}
          onClose={() => setConfirmAction(null)}
          footer={
            <>
              <Button color="light" onClick={() => setConfirmAction(null)}>
                {t("mer.common.cancel")}
              </Button>
              <Button
                color={confirmAction?.action.color ?? "primary"}
                onClick={() => {
                  const pending = confirmAction;
                  if (!pending) return;
                  setConfirmAction(null);
                  void runAction(pending.action, pending.row).catch(e =>
                    notifyError(e, t("mer.platform.couldNotPerformThisAction"))
                  );
                }}
              >
                {confirmAction?.action.label}
              </Button>
            </>
          }
        >
          <p className="mb-0">{confirmAction?.action.confirm}</p>
        </EntityPage>

        <EntityPage isOpen={!!detail} title={<>{t("mer.platform.details")} {config.title.toLowerCase()}</>} mode="view" entityId={detail?.id ? String(detail.id) : undefined} onClose={() => setDetail(null)} footer={<>
            <Button color="light" onClick={() => setDetail(null)}>

              {t("mer.platform.close")}
            </Button>

        </>}>
            {detail && (
              <Table className="align-middle mb-0" responsive>
                <tbody>
                  {Object.entries(detail)
                    .filter(
                      ([key, value]) =>
                        ![
                          "tenantId",
                          "keyHash",
                          "id",
                          "objectId",
                          "summaryParams",
                          "_repeatCount",
                          "_firstAt",
                          "_lastAt",
                        ].includes(key) &&
                        !/(nameKey|titleKey|labelKey|descriptionKey|categoryKey|summaryKey)$/.test(key) &&
                        !(
                          typeof value === "string" &&
                          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                            value
                          )
                        )
                    )
                    .map(([key, value]) => (
                      <tr key={key}>
                        <th style={{ width: 220 }}>
                          {FIELD_LABEL_KEYS[key] ? t(FIELD_LABEL_KEYS[key]) : fieldLabel(t, key)}
                        </th>
                        <td>
                          {key === "checklist" && Array.isArray(value) ? (
                            <ul className="list-unstyled mb-0">
                              {value.map((item, i) => {
                                const entry = item as PlatformRow;
                                return (
                                  <li key={i} className="py-1">
                                    <i
                                      className={
                                        entry.done
                                          ? "ri-checkbox-circle-fill text-success me-2"
                                          : "ri-checkbox-blank-circle-line text-muted me-2"
                                      }
                                    ></i>
                                    {localizeSystemName(t, entry as SystemNamedRecord) || enumLabel(t, String(entry.key ?? ""))}
                                  </li>
                                );
                              })}
                            </ul>
                          ) : key.endsWith("At") && typeof value === "number" ? (
                            fmtTime(value)
                          ) : key === "status" ? (
                            t(platformStatusLabel(value))
                          ) : (
                            displayValue(value, key, detail as Record<string, unknown>)
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </Table>
            )}
            {detail?.id ? (
              <div className="mt-3">
                <EntityHistory orgId={orgId} objectId={String(detail.id)} />
              </div>
            ) : null}

        </EntityPage>

        <BulkActionPage
          isOpen={bulkOpen}
          title={`${t("mer.adminOps.bulkTitle")} — ${config.title}`}
          items={selectedRows.map(row => ({
            id: rowKeyOf(row),
            label: config.remove
              ? config.remove.label(row)
              : rowKeyOf(row),
          }))}
          actions={
            config.remove
              ? [
                  {
                    key: "delete",
                    label: t("mer.common.delete"),
                    icon: "ri-delete-bin-line",
                    color: "danger" as const,
                    danger: true,
                    run: async item => {
                      const row = selectedRows.find(
                        entry => rowKeyOf(entry) === item.id
                      );
                      if (!row || !config.remove) return;
                      await platformDelete(
                        orgId,
                        config.moduleSlug,
                        config.remove.path(row)
                      );
                    },
                  },
                ]
              : []
          }
          onClose={() => setBulkOpen(false)}
          onDone={() => {
            setSelectedKeys([]);
            void load();
          }}
        />

        <ExportPage
          isOpen={exportOpen}
          title={`${t("mer.adminOps.exportTitle")} — ${config.title}`}
          filename={`${config.moduleSlug}-${config.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`}
          columns={config.columns.map(col => ({
            key: col.key,
            label: col.header,
            value: (row: PlatformRow) => {
              const value = cellValue(row, col.key);
              if (value === undefined || value === null) return "";
              if (col.kind === "time")
                return fmtTime(Number(value) || null);
              return displayValue(value, col.key, row);
            },
          }))}
          rows={displayRows}
          scopeNote={t("mer.adminOps.exportScope")}
          onClose={() => setExportOpen(false)}
        />

        <EntityPage isOpen={!!secret} title={<>{t("mer.platform.newAccessKey")}</>} mode="action" onClose={() => setSecret(null)} footer={<>
            <Button color="light" onClick={() => setSecret(null)}>

              {t("mer.platform.savedClose")}
            </Button>

        </>}>
            <Alert color="warning" className="py-2">

              {t("mer.platform.thisKeyIsShownOnlyOnceCopy")}
            </Alert>
            <div className="d-flex gap-2">
              <code className="flex-grow-1 p-2 bg-light rounded text-break">
                {secret}
              </code>
              <Button
                color="primary"
                onClick={() => {
                  if (secret) void navigator.clipboard?.writeText(secret);
                  notifySuccess(t("mer.platform.accessKeyCopied"));
                }}
              >

                {t("mer.platform.copy")}
              </Button>
            </div>

        </EntityPage>
      </div>
    </div>
  );
}
