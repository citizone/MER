"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Sprint-2 group-8 shared kit (documents / companies / b2b / industryPacks /
// integrations / assets / tradeIn / support / projects).
//
// It lives under documents/ because this sprint's ownership boundary forbids
// touching components/mer/shared/**; the integrator may promote it there.
// Everything here follows docs/admin-ui-principles.md + Velzon
// template_admin patterns: KPI widget cards (avatar-title bg-*-subtle),
// ApexCharts bar chart (DashboardEcommerce pattern), detail/confirm pages
// (no-popup standard: EntityPage, never a modal),
// auto-search matching, newest-first sorting, inline validation and
// vi/en labels driven by the shell i18next language (only vi + en exist).
// No API paths, permissions or fake data are ever rendered.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useMemo, useState } from "react";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import { WriteButton } from "@/components/mer/shared";
import {
  Button,
  Card,
  CardBody,
  Col,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
} from "reactstrap";
import { StatusBadge, type CrudBadgeColor } from "@/components/mer/shared/CrudDataTable";
import { errText, numberLocale } from "@/components/mer/shared";
import {
  EntityPage,
  type EntityPageMode,
} from "@/components/mer/shared/EntityPage";
import { matchesSearch } from "@/lib/mer/text";
import { formatGroupedNumber } from "@/lib/mer/money";

export type Lang = "vi" | "en";

/** Shell language, restricted to the two supported locales. */
export function useLang(): Lang {
  const { i18n } = useTranslation();
  return i18n.language?.toLowerCase().startsWith("en") ? "en" : "vi";
}

/** Pick a label for the active language. */
export const L = (lang: Lang, vi: string, en: string): string =>
  lang === "en" ? en : vi;

/** Newest first (createdAt, then updatedAt) — the admin default order. */
export function newestFirst<T extends { createdAt?: number; updatedAt?: number }>(
  rows: T[]
): T[] {
  return [...rows].sort(
    (a, b) =>
      (b.createdAt ?? b.updatedAt ?? 0) - (a.createdAt ?? a.updatedAt ?? 0)
  );
}

/** Case/diacritic-insensitive auto-search match over the given values. */
export function matchQuery(
  query: string,
  ...values: (string | number | undefined | null)[]
): boolean {
  return matchesSearch(query, ...values);
}

export function countBy<T>(rows: T[], key: (row: T) => string): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) map.set(key(row), (map.get(key(row)) ?? 0) + 1);
  return map;
}

export const sumBy = <T,>(rows: T[], value: (row: T) => number | undefined | null): number =>
  rows.reduce((acc, row) => acc + (value(row) ?? 0), 0);

// ── Inline validation patterns (block bad input as the user types) ─────────
export const PHONE_RE = /^[0-9+().\s-]{8,15}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TAX_CODE_RE = /^[0-9]{10}(-[0-9]{3})?$/;
export const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Strip characters that can never belong in a phone number, while typing. */
export const sanitizePhone = (v: string): string => v.replace(/[^0-9+().\s-]/g, "");
/** Strip non-digits (money / quantity fields), while typing. */
export const sanitizeDigits = (v: string): string => v.replace(/[^0-9]/g, "");

// ── KPI dashboard: Velzon widget cards + Apex bar chart of real aggregates ──
export interface KpiItem {
  label: string;
  value: React.ReactNode;
  icon: string;
  color: CrudBadgeColor;
  hint?: string;
}

export interface ChartPoint {
  label: string;
  value: number;
}

export function KpiDashboard({
  kpis,
  chartTitle,
  chart,
  chartUnit,
}: {
  kpis: KpiItem[];
  chartTitle: string;
  chart: ChartPoint[];
  chartUnit?: string;
}) {
  const { i18n } = useTranslation();
  const { options, series } = useMemo(() => {
    const opts: any = {
      chart: { height: 240, type: "bar", toolbar: { show: false }, zoom: { enabled: false } },
      plotOptions: { bar: { columnWidth: "45%", borderRadius: 4, distributed: true } },
      dataLabels: { enabled: false },
      legend: { show: false },
      colors: ["#5a3418", "#2e7d4f", "#d6a94f", "#c2410c", "#8a5a2b", "#7a4a21", "#6b5a48"],
      xaxis: {
        categories: chart.map(p => p.label),
        axisTicks: { show: false },
        axisBorder: { show: false },
      },
      yaxis: { labels: { formatter: (v: number) => formatGroupedNumber(v, numberLocale()) } },
      grid: { strokeDashArray: 3, xaxis: { lines: { show: true } }, yaxis: { lines: { show: false } } },
      tooltip: {
        y: {
          formatter: (y: number) =>
            `${formatGroupedNumber(y, numberLocale())}${chartUnit ? ` ${chartUnit}` : ""}`,
        },
      },
    };
    return { options: opts, series: [{ name: chartTitle, data: chart.map(p => p.value) }] };
  }, [chart, chartTitle, chartUnit, i18n.language]);

  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        {kpis.map(kpi => (
          <Col xl={3} md={6} sm={6} key={kpi.label} className="d-flex">
            <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
              <CardBody>
                <div className="d-flex align-items-center">
                  <div className="flex-grow-1 overflow-hidden">
                    <p
                      className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                      title={kpi.label}
                    >
                      {kpi.label}
                    </p>
                    <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                      {kpi.value}
                    </h4>
                    <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                      {kpi.hint || "\u00a0"}
                    </p>
                  </div>
                  <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
                    <span className={`avatar-title bg-${kpi.color}-subtle text-${kpi.color} rounded fs-3`}>
                      <i className={kpi.icon}></i>
                    </span>
                  </div>
                </div>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{chartTitle}</h5>
          {chart.length === 0 || chart.every(p => p.value === 0) ? (
            <p className="text-muted mb-0">—</p>
          ) : (
            <div dir="ltr">
              <ReactApexChart options={options} series={series} type="bar" height={240} className="apex-charts" />
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Detail page (row click; name kept for call-site compatibility) ─────────
export function DetailModal({
  isOpen,
  title,
  onClose,
  children,
  footer,
  size = "lg",
  entityId,
  mode = "view",
  nested,
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Page width hint (was modal size). */
  size?: "sm" | "lg" | "xl";
  entityId?: string;
  mode?: EntityPageMode;
  nested?: boolean;
}) {
  return (
    <EntityPage
      isOpen={isOpen}
      title={title}
      mode={mode}
      entityId={entityId}
      nested={nested}
      onClose={onClose}
      footer={footer}
    >
      <div
        style={{
          maxWidth: size === "sm" ? 640 : size === "lg" ? 960 : 1200,
          marginInline: "auto",
        }}
      >
        {children}
      </div>
    </EntityPage>
  );
}

/** Label/value rows for detail pages. */
/** Page-named alias (no-popup standard); same component as DetailModal. */
export const DetailPage = DetailModal;

export function DetailRows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <div className="table-responsive">
      <table className="table table-borderless align-middle mb-0">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <td className="text-muted fw-medium" style={{ width: 220 }}>
                {label}
              </td>
              <td>{value ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Workflow confirmation (approve / reject / retire / cancel …) ───────────
export interface ConfirmState {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  color?: string;
  /** Entity id for the action page URL (…/<id>/action). */
  entityId?: string;
  onConfirm: () => Promise<void>;
}

export function ConfirmModal({
  state,
  onClose,
}: {
  state: ConfirmState | null;
  /** @deprecated Labels now come from the locale files via t(). */
  lang?: Lang;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!state) return null;
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await state.onConfirm();
      onClose();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <EntityPage
      isOpen
      title={state.title}
      mode="action"
      entityId={state.entityId}
      onClose={onClose}
      footer={
        <React.Fragment>
          <Button color="light" onClick={onClose} disabled={busy}>
            {t("mer.documents.cancel")}
          </Button>
          <WriteButton color={state.color ?? "primary"} onClick={() => void run()} disabled={busy}>
            {busy ? <Spinner size="sm" /> : state.confirmLabel}
          </WriteButton>
        </React.Fragment>
      }
    >
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <p className="mb-0">{state.message}</p>
    </EntityPage>
  );
}

/** Page-named alias (no-popup standard); same component as ConfirmModal. */
export const ConfirmPage = ConfirmModal;

// ── Status pill with locale-file label ──────────────────────────────────────
// Entries carry a labelKey into en.json/vi.json; legacy { vi, en } entries
// from modules not yet migrated keep working.
export function StatusPill({
  status,
  map,
  lang,
}: {
  status: string;
  map: Record<
    string,
    { labelKey?: string; vi?: string; en?: string; color: CrudBadgeColor }
  >;
  /** @deprecated Labels now come from the locale files via t(). */
  lang?: Lang;
}) {
  const { t, i18n } = useTranslation();
  const entry = map[status];
  const activeLang: Lang =
    lang ?? (i18n.language?.toLowerCase().startsWith("en") ? "en" : "vi");
  return (
    <StatusBadge color={entry?.color ?? "secondary"}>
      {entry?.labelKey
        ? t(entry.labelKey)
        : entry
          ? L(activeLang, entry.vi ?? enumLabel(t, status), entry.en ?? enumLabel(t, status))
          : enumLabel(t, status)}
    </StatusBadge>
  );
}

// ── Inline-validated input for detail/custom forms ──────────────────────────
// Validates on every keystroke (not only on save) and can sanitize input
// (e.g. letters typed into a phone field never appear).
export function ValidatedInput({
  label,
  value,
  onChange,
  validate,
  sanitize,
  type = "text",
  placeholder,
  required,
  rows,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  validate?: (value: string) => string | null;
  sanitize?: (value: string) => string;
  type?: "text" | "email" | "tel" | "number" | "textarea" | "date";
  placeholder?: string;
  required?: boolean;
  rows?: number;
}) {
  const [touched, setTouched] = useState(false);
  const error = touched && validate ? validate(value) : null;
  return (
    <FormGroup className="mb-3">
      <Label>
        {label}
        {required && <span className="text-danger"> *</span>}
      </Label>
      <Input
        type={type}
        rows={rows}
        placeholder={placeholder}
        value={value}
        invalid={!!error}
        onBlur={() => setTouched(true)}
        onChange={e => {
          setTouched(true);
          onChange(sanitize ? sanitize(e.target.value) : e.target.value);
        }}
      />
      {error && <FormFeedback>{error}</FormFeedback>}
    </FormGroup>
  );
}

/** Never render a raw UUID: business codes pass, UUIDs become a label. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const displayCode = (
  value: string | undefined | null,
  fallback: string
): string => (!value || UUID_RE.test(value.trim()) ? fallback : value);
