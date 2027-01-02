"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Shared per-module dashboard kit — Velzon (template_admin) patterns:
// KPI cards with avatar-title icon chips, ApexCharts cards, progress
// lists, activity feeds and action queues, using the template's own
// classes (card/card-body/avatar-*/bg-*-subtle/fs-*) and palette.
// Charts follow the admin light/dark theme (data-bs-theme on <html>).
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge, Card, CardBody, Col, Progress, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { DASHBOARD_COLORS, type ActionItem, type RecentItem } from "./types";
import { useTranslation } from "react-i18next";
import { formatDecimalTrim, formatGroupedNumber } from "@/lib/mer/money";
import { roundTo } from "@/lib/mer/core";

const useNumberLocale = (): string => {
  const { i18n } = useTranslation();
  return i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
};

function useDarkTheme(): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const read = () =>
      setDark(
        root.getAttribute("data-bs-theme") === "dark" ||
          root.getAttribute("data-layout-mode") === "dark"
      );
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-bs-theme", "data-layout-mode"],
    });
    return () => observer.disconnect();
  }, []);
  return dark;
}

/** Shell: section heading row + content, Velzon dashboard spacing. */
export function ModuleDashboardShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <React.Fragment>
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
        <div>
          <h5 className="mb-0">{title}</h5>
          {subtitle && <p className="text-muted fs-13 mb-0">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </React.Fragment>
  );
}

export interface KpiDelta {
  /** Signed percent vs the previous comparable window. */
  percent: number;
  label: string;
}

/**
 * Velzon KPI stat card: label, big value, optional delta badge and a
 * mini sparkline (real series only — pass undefined to omit).
 */
export function KpiStatCard({
  icon,
  color = "primary",
  label,
  value,
  hint,
  delta,
  sparkline,
  href,
}: {
  icon: string;
  color?: string;
  label: string;
  value: string;
  hint?: string;
  delta?: KpiDelta;
  sparkline?: number[];
  href?: string;
}) {
  const locale = useNumberLocale();
  const dark = useDarkTheme();
  const spark = useMemo(() => {
    if (!sparkline || sparkline.length < 2) return null;
    return {
      options: {
        chart: {
          type: "area" as const,
          sparkline: { enabled: true },
          animations: { enabled: false },
        },
        stroke: { curve: "smooth" as const, width: 2 },
        fill: { opacity: 0.18 },
        colors: [DASHBOARD_COLORS[1]],
        tooltip: { theme: dark ? "dark" : "light", fixed: { enabled: false } },
      },
      series: [{ name: label, data: sparkline }],
    };
  }, [sparkline, label, dark]);

  const body = (
    <CardBody>
      <div className="d-flex align-items-center">
        <div className="flex-grow-1 overflow-hidden">
          <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={label}>
            {label}
          </p>
          <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value" title={value}>{value}</h4>
          <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
              {delta && (
                <Badge
                  color={delta.percent >= 0 ? "success" : "danger"}
                  className="me-1"
                >
                  <i
                    className={`align-bottom ${
                      delta.percent >= 0
                        ? "ri-arrow-up-line"
                        : "ri-arrow-down-line"
                    }`}
                  ></i>{" "}
                  {formatDecimalTrim(Math.abs(delta.percent), locale, 1)}
                  %
                </Badge>
              )}
            {delta ? delta.label : hint || "\u00a0"}
          </p>
        </div>
        <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
          <span className={`avatar-title rounded fs-3 bg-${color}-subtle`}>
            <i className={`text-${color} ${icon}`}></i>
          </span>
        </div>
      </div>
      {spark && (
        <div dir="ltr" className="mt-2">
          <ReactApexChart
            options={spark.options}
            series={spark.series}
            type="area"
            height={36}
            className="apex-charts"
          />
        </div>
      )}
    </CardBody>
  );

  return (
    <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
      {href ? (
        <Link href={href} className="text-reset text-decoration-none d-block h-100 w-100">
          {body}
        </Link>
      ) : (
        body
      )}
    </Card>
  );
}

export type ChartKind = "donut" | "bar" | "area" | "line";

/**
 * ApexCharts card wrapper (Velzon dashboard chart pattern: hidden
 * toolbar, dashed grid, bottom legend). `categories` + one series for
 * bar/area/line; `labels` + flat values for donut.
 */
export function ChartCard({
  title,
  subtitle,
  kind,
  categories,
  series,
  height = 280,
  emptyText,
}: {
  title: string;
  subtitle?: string;
  kind: ChartKind;
  categories: string[];
  series: { name: string; data: number[] }[];
  height?: number;
  emptyText: string;
}) {
  const locale = useNumberLocale();
  const dark = useDarkTheme();
  const hasData = series.some(s => s.data.some(v => v > 0));

  const options = useMemo(() => {
    const base: Record<string, unknown> = {
      chart: {
        type: kind === "donut" ? "donut" : kind,
        height,
        toolbar: { show: false },
        zoom: { enabled: false },
        foreColor: dark ? "#adb5bd" : "#74788d",
        background: "transparent",
      },
      colors: [...DASHBOARD_COLORS],
      dataLabels: { enabled: false },
      legend: { position: "bottom", horizontalAlign: "center" },
      tooltip: { theme: dark ? "dark" : "light" },
      grid: { strokeDashArray: 3, borderColor: dark ? "#32383e" : "#e9ebec" },
    };
    if (kind === "donut") {
      return {
        ...base,
        labels: categories,
        plotOptions: {
          pie: {
            donut: {
              size: "68%",
              labels: {
                show: true,
                total: {
                  show: true,
                  label: title,
                  formatter: (w: any) =>
                    (w.globals.seriesTotals as number[])
                      .reduce((a: number, b: number) => a + b, 0)
                      .toLocaleString(locale),
                },
              },
            },
          },
        },
      };
    }
    return {
      ...base,
      stroke: { curve: "smooth", width: kind === "bar" ? 0 : 2.5 },
      fill: { opacity: kind === "area" ? 0.25 : 0.9 },
      plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
      xaxis: {
        categories,
        axisTicks: { show: false },
        axisBorder: { show: false },
      },
      yaxis: {
        labels: {
          formatter: (v: number) => formatGroupedNumber(v, locale),
        },
      },
    };
  }, [kind, categories, height, dark, title, locale]);

  return (
    <Card className="h-100 mb-0">
      <CardBody>
        <h5 className="card-title mb-0">{title}</h5>
        {subtitle && <p className="text-muted fs-13 mb-2">{subtitle}</p>}
        {hasData ? (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={kind === "donut" ? (series[0]?.data ?? []) : series}
              type={kind === "donut" ? "donut" : kind}
              height={height}
              className="apex-charts"
            />
          </div>
        ) : (
          <EmptyState text={emptyText} />
        )}
      </CardBody>
    </Card>
  );
}

/** Label + count + share bar list (status / top-N breakdowns). */
export function ProgressList({
  title,
  items,
  emptyText,
}: {
  title: string;
  items: { label: string; count: number; href?: string }[];
  emptyText: string;
}) {
  const locale = useNumberLocale();
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return (
    <Card className="h-100 mb-0">
      <CardBody>
        <h5 className="card-title mb-3">{title}</h5>
        {items.length === 0 || total === 0 ? (
          <EmptyState text={emptyText} />
        ) : (
          items.map((item, i) => {
            const share = roundTo((item.count / total) * 100);
            const label = <span className="text-truncate">{item.label}</span>;
            return (
              <div key={`${item.label}-${i}`} className="mb-3">
                <div className="d-flex align-items-center justify-content-between fs-13 mb-1">
                  {item.href ? (
                    <Link
                      href={item.href}
                      className="text-reset text-decoration-none text-truncate"
                    >
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                  <span className="text-muted flex-shrink-0 ms-2">
                    {item.count.toLocaleString(locale)} · {share}%
                  </span>
                </div>
                <Progress
                  value={share}
                  color={
                    [
                      "primary",
                      "success",
                      "warning",
                      "danger",
                      "info",
                      "secondary",
                    ][i % 6]
                  }
                  style={{ height: 6 }}
                />
              </div>
            );
          })
        )}
      </CardBody>
    </Card>
  );
}

/** Recent activity / logs feed, newest first. */
export function ActivityFeed({
  title,
  items,
  emptyText,
  en,
}: {
  title: string;
  items: RecentItem[];
  emptyText: string;
  en: boolean;
}) {
  return (
    <Card className="h-100 mb-0">
      <CardBody>
        <h5 className="card-title mb-3">{title}</h5>
        {items.length === 0 ? (
          <EmptyState text={emptyText} />
        ) : (
          <ul className="list-unstyled mb-0">
            {items.map((item, i) => (
              <li
                key={`${item.title}-${i}`}
                className="d-flex align-items-start gap-2 py-2 border-bottom border-light"
              >
                <div className="avatar-xs flex-shrink-0">
                  <span className="avatar-title rounded-circle bg-primary-subtle text-primary fs-13">
                    <i className="ri-history-line"></i>
                  </span>
                </div>
                <div className="flex-grow-1 overflow-hidden">
                  <Link
                    href={item.href}
                    className="text-reset text-decoration-none fw-medium fs-13 text-truncate d-block"
                  >
                    {item.title}
                  </Link>
                  <span className="text-muted fs-12">
                    {item.sourceLabel}
                    {item.at
                      ? ` · ${new Date(item.at).toLocaleString(
                          en ? "en-GB" : "vi-VN",
                          { hour12: false }
                        )}`
                      : ""}
                  </span>
                </div>
                {item.statusLabel && (
                  <Badge color="light" className="text-muted flex-shrink-0">
                    {item.statusLabel}
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

/** Alerts / things waiting on a human, with counts and deep links. */
export function ActionQueueCard({
  title,
  items,
  emptyText,
}: {
  title: string;
  items: ActionItem[];
  emptyText: string;
}) {
  const locale = useNumberLocale();
  return (
    <Card className="h-100 mb-0">
      <CardBody>
        <h5 className="card-title mb-3">{title}</h5>
        {items.length === 0 ? (
          <EmptyState text={emptyText} icon="ri-checkbox-circle-line" />
        ) : (
          <ul className="list-unstyled mb-0">
            {items.map((item, i) => (
              <li key={`${item.label}-${i}`} className="mb-2">
                <Link
                  href={item.href}
                  className="d-flex align-items-center justify-content-between text-reset text-decoration-none bg-light rounded px-3 py-2"
                >
                  <span className="fs-13 text-truncate">
                    <i
                      className={`ri-alert-line align-bottom me-2 text-${item.tone}`}
                    ></i>
                    {item.label}
                  </span>
                  <Badge color={item.tone} className="flex-shrink-0 ms-2">
                    {item.count.toLocaleString(locale)}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

export function EmptyState({
  text,
  icon = "ri-inbox-line",
}: {
  text: string;
  icon?: string;
}) {
  return (
    <div className="text-center py-4">
      <div className="avatar-md mx-auto mb-2">
        <span className="avatar-title rounded-circle bg-light text-muted fs-3">
          <i className={icon}></i>
        </span>
      </div>
      <p className="text-muted fs-13 mb-0">{text}</p>
    </div>
  );
}

export function DashboardLoading() {
  return (
    <Row>
      <Col lg={12}>
        <Card className="mb-0">
          <CardBody className="text-center py-5">
            <Spinner color="primary" />
          </CardBody>
        </Card>
      </Col>
    </Row>
  );
}
