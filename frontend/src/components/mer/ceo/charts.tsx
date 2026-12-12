"use client";

import React, { useEffect, useMemo, useState } from "react";
import ReactApexChart from "react-apexcharts";
import { fmtDateShort, fmtNum, fmtVndCompact, fmtVndFull } from "./format";
import type { CeoComposition, CeoTimePoint } from "./types";
import { useTranslation } from "react-i18next";

// ApexCharts in the Velzon dashboard pattern (template_admin
// DashboardEcommerce charts: hidden toolbar, dashed grid, centered
// legend), with the MER espresso/wood/gold palette. Series come only from
// the CEO dashboard API response.

// MER series palette, shared with the public MER Platform frontend
// (espresso / wood / gold / cream) plus warm semantic accents.
// Gold is a graphic accent only; text on gold uses espresso ink.
export const CEO_COLORS = {
  wood: "#5a3418",
  gold: "#d6a94f",
  green: "#2e7d4f",
  clay: "#a15c48",
  red: "#c2410c",
  bronze: "#96650f",
} as const;

/** Follow the Velzon light/dark mode so axes/legends stay readable. */
function useChartTheme(): "light" | "dark" {
  const [mode, setMode] = useState<"light" | "dark">("light");
  useEffect(() => {
    const read = () =>
      setMode(
        document.documentElement.getAttribute("data-bs-theme") === "dark"
          ? "dark"
          : "light"
      );
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-bs-theme"],
    });
    return () => observer.disconnect();
  }, []);
  return mode;
}

const foreColor = (mode: "light" | "dark") =>
  mode === "dark" ? "#d9c8a6" : "#6b5a48";

export function CompositionDonut({
  composition,
}: {
  composition: CeoComposition;
}) {
  const { t, i18n } = useTranslation();
  const mode = useChartTheme();
  const labels = [
    t("mer.ceo.kpi.netRevenue"),
    t("mer.ceo.chart.cancelledRevenue"),
    t("mer.ceo.chart.refunds"),
  ];
  const values = [
    composition.netRevenue,
    composition.cancelledRevenue,
    composition.refundAmount,
  ];
  const total = values.reduce((sum, v) => sum + Math.max(v, 0), 0);

  const options: any = useMemo(
    () => ({
      chart: { type: "donut", toolbar: { show: false } },
      labels,
      colors: [CEO_COLORS.green, CEO_COLORS.red, CEO_COLORS.clay],
      legend: {
        position: "bottom",
        horizontalAlign: "center",
        labels: { colors: foreColor(mode) },
        markers: { width: 9, height: 9, radius: 6 },
        itemMargin: { horizontal: 10, vertical: 4 },
        formatter: (label: string, opts: any) =>
          `${label}: ${fmtVndCompact(values[opts.seriesIndex] ?? 0)}`,
      },
      dataLabels: {
        enabled: true,
        formatter: (pct: number) =>
          `${pct.toFixed(1).replace(".", i18n.language?.startsWith("en") ? "." : ",")}%`,
        style: { fontSize: "11px" },
        dropShadow: { enabled: false },
      },
      plotOptions: {
        pie: {
          donut: {
            size: "68%",
            labels: {
              show: true,
              name: { show: true, color: foreColor(mode), fontSize: "12px" },
              value: {
                show: true,
                color: mode === "dark" ? "#fff8ec" : "#2a1706",
                fontSize: "17px",
                fontWeight: 600,
                formatter: () => fmtVndCompact(total),
              },
              total: {
                show: true,
                label: t("mer.ceo.chart.totalRevenue"),
                color: foreColor(mode),
                formatter: () => fmtVndCompact(total),
              },
            },
          },
        },
      },
      stroke: { width: 2, colors: [mode === "dark" ? "#241408" : "#fffdf6"] },
      tooltip: {
        theme: mode,
        y: { formatter: (v: number) => fmtVndFull(v) },
      },
    }),
    // labels/values/total derive from composition; mode restyles only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [composition, mode, i18n.language]
  );

  return (
    <div dir="ltr">
      <ReactApexChart
        options={options}
        series={values}
        type="donut"
        height={300}
        className="apex-charts"
      />
    </div>
  );
}

export function RevenueOrdersMixed({ points }: { points: CeoTimePoint[] }) {
  const { t, i18n } = useTranslation();
  const mode = useChartTheme();
  const { options, series } = useMemo(() => {
    const opts: any = {
      chart: {
        height: 320,
        type: "line",
        toolbar: { show: false },
        zoom: { enabled: false },
        foreColor: foreColor(mode),
      },
      stroke: { curve: "smooth", width: [0, 3] },
      fill: {
        opacity: [0.9, 1],
        gradient: {
          shade: mode,
          type: "vertical",
          gradientToColors: [CEO_COLORS.gold, CEO_COLORS.red],
          stops: [0, 100],
        },
      },
      markers: { size: [0, 0], hover: { size: 4 } },
      dataLabels: { enabled: false },
      xaxis: {
        categories: points.map(p => fmtDateShort(p.date)),
        axisTicks: { show: false },
        axisBorder: { show: false },
        labels: { rotate: 0, hideOverlappingLabels: true },
      },
      yaxis: [
        {
          title: { text: t("mer.ceo.kpi.grossRevenue") },
          labels: {
            formatter: (v: number) => fmtVndCompact(v).replace(" ₫", ""),
          },
        },
        {
          opposite: true,
          title: { text: t("mer.dashboard.chart.orders") },
          labels: { formatter: (v: number) => fmtNum(v) },
        },
      ],
      grid: {
        show: true,
        borderColor: mode === "dark" ? "#5d4630" : "#eadfc6",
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
      plotOptions: { bar: { columnWidth: "45%", borderRadius: 3 } },
      colors: [CEO_COLORS.wood, CEO_COLORS.gold],
      tooltip: {
        theme: mode,
        shared: true,
        y: [
          { formatter: (y: number) => (y === undefined ? y : fmtVndFull(y)) },
          {
            formatter: (y: number) =>
              y === undefined
                ? y
                : t("mer.ceo.ordersUnit", { value: fmtNum(y) }),
          },
        ],
      },
    };
    const srs = [
      {
        name: t("mer.ceo.kpi.grossRevenue"),
        type: "column",
        data: points.map(p => p.grossRevenue),
      },
      {
        name: t("mer.dashboard.chart.orders"),
        type: "line",
        data: points.map(p => p.orders),
      },
    ];
    return { options: opts, series: srs };
  }, [points, mode, i18n.language]);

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
