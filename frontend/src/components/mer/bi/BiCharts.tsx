"use client";

import React, { useMemo } from "react";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import i18n from "@/components/Common/data/i18n";
import type { BudgetVariance, ThreeScenarioForecast } from "@/lib/mer/bi";

// Velzon ApexCharts patterns (template_admin charts): grouped bars for
// budget vs actual, smooth lines for the three-scenario forecast.
// Series are real API figures; this file only renders them. Palette
// matches the Velzon variables used on the dashboard (#405189 navy,
// #0ab39c success, #f7b84b warning, #f06548 danger).

const fmtLocale = (): string =>
  i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
const fmtVnd = (v: number) =>
  `${Math.round(v).toLocaleString(fmtLocale())} ₫`;
const fmtAxis = (v: number) =>
  Math.abs(v) >= 1_000_000
    ? `${(v / 1_000_000).toLocaleString(fmtLocale())} ${i18n.t("mer.bi.millionSuffix")}`
    : v.toLocaleString(fmtLocale());

export function BudgetVarianceChart({
  variance,
  budgetLabel,
  actualLabel,
}: {
  variance: BudgetVariance;
  budgetLabel: string;
  actualLabel: string;
}) {
  useTranslation();
  const { options, series } = useMemo(() => {
    const lines = variance.lines.slice(0, 12);
    return {
      options: {
        chart: { height: 300, type: "bar", toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "55%", borderRadius: 3 } },
        dataLabels: { enabled: false },
        stroke: { show: true, width: 2, colors: ["transparent"] },
        xaxis: {
          categories: lines.map(l => l.category ?? l.accountCode),
          axisTicks: { show: false },
          axisBorder: { show: false },
        },
        yaxis: { labels: { formatter: fmtAxis } },
        grid: { strokeDashArray: 3 },
        legend: { show: true, horizontalAlign: "center" },
        colors: ["#405189", "#0ab39c"],
        tooltip: { y: { formatter: (y: number) => fmtVnd(y) } },
      } as any,
      series: [
        { name: budgetLabel, data: lines.map(l => l.budgetAmount) },
        { name: actualLabel, data: lines.map(l => l.actualAmount) },
      ],
    };
  }, [variance, budgetLabel, actualLabel]);

  return (
    <div dir="ltr">
      <ReactApexChart
        options={options}
        series={series}
        type="bar"
        height={300}
        className="apex-charts"
      />
    </div>
  );
}

export function ForecastChart({
  forecast,
  labels,
}: {
  forecast: ThreeScenarioForecast;
  labels: Record<string, string>;
}) {
  useTranslation();
  const { options, series } = useMemo(() => {
    const categories =
      forecast.scenarios[0]?.monthly.map(m => m.period) ?? [];
    return {
      options: {
        chart: { height: 320, type: "line", toolbar: { show: false }, zoom: { enabled: false } },
        stroke: { curve: "smooth", width: 2.5 },
        markers: { size: 0, hover: { size: 4 } },
        dataLabels: { enabled: false },
        xaxis: {
          categories,
          axisTicks: { show: false },
          axisBorder: { show: false },
        },
        yaxis: { labels: { formatter: fmtAxis } },
        grid: { strokeDashArray: 3 },
        legend: { show: true, horizontalAlign: "center" },
        colors: ["#f06548", "#405189", "#0ab39c"],
        tooltip: {
          shared: true,
          y: { formatter: (y: number) => fmtVnd(y) },
        },
      } as any,
      series: forecast.scenarios.map(s => ({
        name: labels[s.name] ?? s.name,
        data: s.monthly.map(m => m.cumulativeCash),
      })),
    };
  }, [forecast, labels]);

  return (
    <div dir="ltr">
      <ReactApexChart
        options={options}
        series={series}
        type="line"
        height={320}
        className="apex-charts"
      />
    </div>
  );
}
