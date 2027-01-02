"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardBody, Input, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { ErrorNotice, errText } from "@/components/mer/shared";
import {
  donutSlices,
  isEmptyBreakdown,
  type ApiBreakdown,
} from "@/lib/mer/chartSeries";

// Velzon ApexCharts donut card (template_admin pattern, same shell as
// TimeSeriesChartCard) fed by a real MER chart breakdown API
// (reporting/CRM/finance/purchasing share labels+series+items+total).
// The caller passes `load(groupBy)`; this card owns the group-by
// switcher, loading/error/empty states and VND/count formatting.
// Zero/negative slices are dropped by donutSlices — never invented.

const COLORS = [
  "#5a3418",
  "#2e7d4f",
  "#d6a94f",
  "#8a5a2b",
  "#c2410c",
  "#2563eb",
  "#7c3aed",
  "#0e7490",
];

export interface BreakdownGroupOption {
  value: string;
  labelKey: string;
}

export default function BreakdownChartCard({
  title,
  load,
  groupOptions,
  defaultGroupBy,
  unit = "count",
  labelKeys = {},
  reloadKey = "",
  height = 300,
}: {
  title: string;
  load: (groupBy: string) => Promise<ApiBreakdown>;
  groupOptions: BreakdownGroupOption[];
  defaultGroupBy?: string;
  unit?: "VND" | "count";
  /** Item key -> i18n key; unmapped keys use the API label. */
  labelKeys?: Record<string, string>;
  reloadKey?: string;
  height?: number;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
  const [groupBy, setGroupBy] = useState(
    defaultGroupBy ?? groupOptions[0]?.value ?? ""
  );
  const [data, setData] = useState<ApiBreakdown | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadRef
      .current(groupBy)
      .then(payload => {
        if (cancelled) return;
        setData(payload);
        setError(null);
      })
      .catch(e => {
        if (!cancelled) setError(errText(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [groupBy, reloadKey]);

  const fmt = useMemo(
    () =>
      (v: number): string =>
        unit === "VND"
          ? `${Math.round(v).toLocaleString(locale)} ₫`
          : Math.round(v).toLocaleString(locale),
    [unit, locale]
  );

  const chart = useMemo(() => {
    if (!data) return null;
    const slices = donutSlices(data, key =>
      labelKeys[key] ? t(labelKeys[key]) : undefined
    );
    const total = slices.reduce((acc, s) => acc + s.value, 0);
    return {
      series: slices.map(s => s.value),
      options: {
        chart: { type: "donut" as const, height },
        labels: slices.map(s => s.label),
        colors: COLORS,
        legend: { position: "bottom" as const },
        dataLabels: {
          formatter: (percent: number) =>
            `${percent.toLocaleString(locale, { maximumFractionDigits: 1 })}%`,
        },
        plotOptions: {
          pie: {
            donut: {
              labels: {
                show: true,
                total: {
                  show: true,
                  label: t("mer.chart.total"),
                  formatter: () => fmt(total),
                },
              },
            },
          },
        },
        tooltip: {
          y: {
            formatter: (v: number, opts: any) => {
              const slice = slices[opts?.seriesIndex ?? 0];
              const pct = slice
                ? ` (${slice.percent.toLocaleString(locale, {
                    maximumFractionDigits: 1,
                  })}%)`
                : "";
              return `${fmt(v)}${pct}`;
            },
          },
        },
      },
    };
  }, [data, labelKeys, t, locale, height, fmt]);

  return (
    <Card className="mb-3">
      <CardBody>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h5 className="card-title mb-0">{title}</h5>
          {groupOptions.length > 1 && (
            <div className="d-flex align-items-center gap-2">
              <label
                className="text-muted fs-12 mb-0"
                htmlFor={`chart-groupby-${title}`}
              >
                {t("mer.chart.groupBy")}
              </label>
              <Input
                id={`chart-groupby-${title}`}
                type="select"
                bsSize="sm"
                className="w-auto"
                value={groupBy}
                onChange={e => setGroupBy(e.target.value)}
              >
                {groupOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {t(option.labelKey)}
                  </option>
                ))}
              </Input>
            </div>
          )}
        </div>
        <ErrorNotice error={error} />
        {loading && !data ? (
          <Spinner size="sm" />
        ) : !data || isEmptyBreakdown(data) ? (
          <p className="text-muted mb-0">{t("mer.chart.noData")}</p>
        ) : (
          chart && (
            <div dir="ltr">
              <ReactApexChart
                options={chart.options}
                series={chart.series}
                type="donut"
                height={height}
                className="apex-charts"
              />
            </div>
          )
        )}
      </CardBody>
    </Card>
  );
}
