"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardBody, Input, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { ErrorNotice, errText } from "@/components/mer/shared";
import { formatDecimalTrim, formatGroupedNumber, formatVndAmount } from "@/lib/mer/money";
import {
  apexSeries,
  axisUnits,
  CHART_GRANULARITIES,
  isEmptyTimeSeries,
  type ApiTimeSeries,
  type ChartGranularity,
} from "@/lib/mer/chartSeries";

// Velzon ApexCharts card (template_admin DashboardEcommerce revenue
// pattern) fed by a real MER chart API: the caller passes `load`, this
// card owns the day/week/month/quarter/year switcher (existing
// mer.chart.* i18n keys), loading/error/empty states and dual-axis
// rendering for mixed VND + count series. `reloadKey` refetches when
// caller filters change without remounting the card.

const COLORS = ["#5a3418", "#2e7d4f", "#d6a94f", "#8a5a2b", "#c2410c", "#2563eb"];

export default function TimeSeriesChartCard({
  title,
  load,
  labelKeys,
  defaultGranularity = "month",
  reloadKey = "",
  height = 300,
}: {
  title: string;
  load: (granularity: ChartGranularity) => Promise<ApiTimeSeries>;
  /** Series key -> i18n key; unmapped keys fall back to the raw key. */
  labelKeys: Record<string, string>;
  defaultGranularity?: ChartGranularity;
  reloadKey?: string;
  height?: number;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
  const [granularity, setGranularity] =
    useState<ChartGranularity>(defaultGranularity);
  const [data, setData] = useState<ApiTimeSeries | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadRef
      .current(granularity)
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
  }, [granularity, reloadKey]);

  const chart = useMemo(() => {
    if (!data) return null;
    const labelForKey = (key: string) =>
      labelKeys[key] ? t(labelKeys[key]) : key;
    const series = apexSeries(data, labelForKey);
    const units = axisUnits(data);
    const fmt = (unit: string) => (v: number) =>
      unit === "VND"
        ? Math.abs(v) >= 1_000_000
          ? `${formatDecimalTrim((v / 1_000_000), locale, 1)}m`
          : formatGroupedNumber(v, locale)
        : formatGroupedNumber(v, locale);
    const yaxis = units.map((unit, i) => ({
      seriesName: series[data.series.findIndex(s => s.unit === unit)]?.name,
      opposite: i > 0,
      labels: { formatter: fmt(unit) },
    }));
    return {
      series,
      options: {
        chart: {
          type: "line" as const,
          height,
          toolbar: { show: false },
          zoom: { enabled: false },
        },
        stroke: { curve: "smooth" as const, width: 2.5 },
        dataLabels: { enabled: false },
        colors: COLORS,
        xaxis: {
          categories: data.categories.map(c => c.label),
          axisTicks: { show: false },
          axisBorder: { show: false },
        },
        yaxis: yaxis.length === 1 ? yaxis[0] : yaxis,
        grid: { strokeDashArray: 3 },
        legend: { position: "bottom" as const },
        plotOptions: { bar: { columnWidth: "55%" } },
        tooltip: {
          shared: true,
          y: {
            formatter: (v: number, opts: any) => {
              const unit = data.series[opts?.seriesIndex ?? 0]?.unit;
              return unit === "VND"
                ? formatVndAmount(v, locale)
                : formatGroupedNumber(v, locale);
            },
          },
        },
      },
    };
  }, [data, labelKeys, t, locale, height]);

  return (
    <Card className="mb-3">
      <CardBody>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h5 className="card-title mb-0">{title}</h5>
          <div className="d-flex align-items-center gap-2">
            <label
              className="text-muted fs-12 mb-0"
              htmlFor={`chart-granularity-${title}`}
            >
              {t("mer.chart.granularity")}
            </label>
            <Input
              id={`chart-granularity-${title}`}
              type="select"
              bsSize="sm"
              className="w-auto"
              value={granularity}
              onChange={e =>
                setGranularity(e.target.value as ChartGranularity)
              }
            >
              {CHART_GRANULARITIES.map(g => (
                <option key={g} value={g}>
                  {t(`mer.chart.granularity.${g}`)}
                </option>
              ))}
            </Input>
          </div>
        </div>
        <ErrorNotice error={error} />
        {loading && !data ? (
          <Spinner size="sm" />
        ) : !data || isEmptyTimeSeries(data) ? (
          <p className="text-muted mb-0">{t("mer.chart.noData")}</p>
        ) : (
          chart && (
            <div dir="ltr">
              <ReactApexChart
                options={chart.options}
                series={chart.series}
                type="line"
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
