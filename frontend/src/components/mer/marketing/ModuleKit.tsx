"use client";

// Shared building blocks for the sprint-2 group-7 modules
// (marketing-automation, social-live-commerce, growth-ai, ai-copilot),
// following the Velzon template_admin dashboard/list patterns: KPI
// cards with soft icon avatars, an ApexCharts bar chart (same library
// and palette as the main dashboard), and a detail modal. All numbers
// come from real API records passed in by the caller — no sample data.

import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { matchesSearch } from "@/lib/mer/text";
import { numberLocale } from "@/components/mer/shared";
import ReactApexChart from "react-apexcharts";
import {
  Button,
  Card,
  CardBody,
  Col,
  Row,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import { formatDecimalTrim, formatGroupedNumber } from "@/lib/mer/money";

/** vi (default) / en only, following the admin language switcher. */
export const isEn = (): boolean =>
  typeof window !== "undefined" &&
  window.localStorage.getItem("I18N_LANGUAGE") === "en";
export const t = (vi: string, en: string): string => (isEn() ? en : vi);

export const newestFirst = <T,>(rows: T[], at: (r: T) => number): T[] =>
  [...rows].sort((a, b) => at(b) - at(a));

export const matches = (
  query: string,
  ...parts: (string | number | undefined | null)[]
): boolean => matchesSearch(query, ...parts);

/** Client paging over an already newest-first, search-filtered list. */
export function pageSlice<T>(rows: T[], page: number, pageSize = 10): T[] {
  const safe = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)));
  return rows.slice((safe - 1) * pageSize, safe * pageSize);
}

export interface Kpi {
  label: string;
  value: string;
  icon: string;
  color: string;
  hint?: string;
}

export function KpiRow({ kpis }: { kpis: Kpi[] }) {
  return (
    <Row className="g-3 mb-3">
      {kpis.map(kpi => (
        <Col xl={3} md={6} sm={6} key={kpi.label} className="d-flex">
          <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
            <CardBody>
              <div className="d-flex align-items-center">
                <div className="flex-grow-1 overflow-hidden">
                  <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={kpi.label}>
                    {kpi.label}
                  </p>
                  <h4 className="fs-22 fw-semibold ff-secondary mb-0 mt-2 mer-kpi-value" title={kpi.value}>
                    {kpi.value}
                  </h4>
                  <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                    {kpi.hint || "\u00a0"}
                  </p>
                </div>
                <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
                  <span
                    className={`avatar-title bg-${kpi.color}-subtle text-${kpi.color} rounded fs-3`}
                  >
                    <i className={kpi.icon}></i>
                  </span>
                </div>
              </div>
            </CardBody>
          </Card>
        </Col>
      ))}
    </Row>
  );
}

/** Velzon bar chart over real aggregates (labels + values from API data). */
export function BarChartCard({
  title,
  labels,
  values,
  seriesName,
  format,
}: {
  title: string;
  labels: string[];
  values: number[];
  seriesName: string;
  format?: (v: number) => string;
}) {
  const { t, i18n } = useTranslation();
  const { options, series } = useMemo(() => {
    const opts: any = {
      chart: { type: "bar", height: 260, toolbar: { show: false } },
      plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
      dataLabels: { enabled: false },
      xaxis: {
        categories: labels,
        axisTicks: { show: false },
        axisBorder: { show: false },
      },
      yaxis: {
        labels: {
          formatter: (v: number) =>
            format ? format(v) : formatGroupedNumber(v, numberLocale()),
        },
      },
      grid: { strokeDashArray: 3, yaxis: { lines: { show: false } } },
      colors: ["#5a3418"],
      tooltip: {
        y: {
          formatter: (v: number) =>
            format ? format(v) : formatDecimalTrim(v, numberLocale()),
        },
      },
    };
    return { options: opts, series: [{ name: seriesName, data: values }] };
  }, [labels, values, seriesName, format, i18n.language]);

  return (
    <Card>
      <CardBody>
        <h5 className="card-title mb-3">{title}</h5>
        {values.length === 0 || values.every(v => v === 0) ? (
          <p className="text-muted text-center py-5 mb-0">
            {t("mer.marketing.noDataToChartYet")}
          </p>
        ) : (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={series}
              type="bar"
              height={260}
              className="apex-charts"
            />
          </div>
        )}
      </CardBody>
    </Card>
  );
}

/** Count records per day for the last `days` days (real createdAt). */
export function lastDaysSeries<T>(
  rows: T[],
  at: (r: T) => number,
  days = 14
): { labels: string[]; values: number[] } {
  const labels: string[] = [];
  const values: number[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(today.getTime() - i * 86400000);
    labels.push(`${day.getDate()}/${day.getMonth() + 1}`);
    values.push(
      rows.filter(r => {
        const d = new Date(at(r));
        d.setHours(0, 0, 0, 0);
        return d.getTime() === day.getTime();
      }).length
    );
  }
  return { labels, values };
}

export function DetailPage({
  isOpen,
  title,
  onClose,
  children,
  footer,
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <EntityPage isOpen={isOpen} title={<>{title}</>} mode="view" onClose={onClose} footer={<>
        {footer}
        <Button color="light" onClick={onClose}>
          {t("mer.marketing.close")}
        </Button>

    </>}>
{children}
    </EntityPage>
  );
}

export function FieldList({
  fields,
}: {
  fields: { label: string; value: React.ReactNode }[];
}) {
  return (
    <Row>
      {fields.map(f => (
        <Col md={6} key={f.label} className="mb-3">
          <div className="text-muted fs-12 text-uppercase">{f.label}</div>
          <div className="fw-medium">{f.value ?? "—"}</div>
        </Col>
      ))}
    </Row>
  );
}
