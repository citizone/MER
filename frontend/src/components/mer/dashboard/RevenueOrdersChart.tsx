"use client";

import React, { useMemo } from "react";
import ReactApexChart from "react-apexcharts";
import type { DailySalesPoint } from "@/lib/mer/dashboardSeries";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { formatDecimalTrim, formatGroupedNumber, formatVndAmount } from "@/lib/mer/money";

// Velzon ecommerce Revenue chart pattern (template_admin
// DashboardEcommerce/DashboardEcommerceCharts.tsx RevenueCharts):
// mixed bar + line, hidden toolbar, dashed grid, centered legend.
// Series are real daily aggregates of POS orders computed in
// lib/mer/dashboardSeries.ts — this component only renders them.
// Palette matches the MER admin tokens (wood #5a3418 primary,
// success #2e7d4f) defined in assets/scss/custom.scss.
const numberLocale = () =>
  i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
const fmtVnd = (v: number) =>
  formatVndAmount(v, numberLocale());

export default function RevenueOrdersChart({
  points,
}: {
  points: DailySalesPoint[];
}) {
  const { t, i18n: i18nInstance } = useTranslation();
  const { options, series } = useMemo(() => {
    const opts: any = {
      chart: {
        height: 320,
        type: "line",
        toolbar: { show: false },
        zoom: { enabled: false },
      },
      stroke: { curve: "smooth", width: [0, 2.5] },
      fill: { opacity: [0.85, 1] },
      markers: { size: [0, 0], hover: { size: 4 } },
      dataLabels: { enabled: false },
      xaxis: {
        categories: points.map(p => p.label),
        axisTicks: { show: false },
        axisBorder: { show: false },
      },
      yaxis: [
        {
          title: { text: t("mer.dashboard.chart.revenueVnd") },
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? t("mer.dashboard.chart.millionShort", {
                    value: formatDecimalTrim((v / 1_000_000), numberLocale()),
                  })
                : formatDecimalTrim(v, numberLocale()),
          },
        },
        {
          opposite: true,
          title: { text: t("mer.dashboard.chart.orders") },
          labels: {
            formatter: (v: number) =>
              formatGroupedNumber(v, numberLocale()),
          },
        },
      ],
      grid: {
        show: true,
        strokeDashArray: 3,
        xaxis: { lines: { show: true } },
        yaxis: { lines: { show: false } },
        padding: { top: 0, right: -2, bottom: 10, left: 10 },
      },
      legend: {
        show: true,
        horizontalAlign: "center",
        markers: { width: 9, height: 9, radius: 6 },
        itemMargin: { horizontal: 10, vertical: 0 },
      },
      plotOptions: { bar: { columnWidth: "45%" } },
      colors: ["#5a3418", "#2e7d4f"],
      tooltip: {
        shared: true,
        y: [
          { formatter: (y: number) => (y === undefined ? y : fmtVnd(y)) },
          {
            formatter: (y: number) =>
              y === undefined
                ? y
                : t("mer.dashboard.chart.ordersCount", {
                    value: formatGroupedNumber(y, numberLocale()),
                  }),
          },
        ],
      },
    };
    const srs = [
      {
        name: t("mer.dashboard.chart.revenue"),
        type: "bar",
        data: points.map(p => p.revenue),
      },
      {
        name: t("mer.dashboard.chart.orders"),
        type: "line",
        data: points.map(p => p.orders),
      },
    ];
    return { options: opts, series: srs };
  }, [points, i18nInstance.language]);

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
