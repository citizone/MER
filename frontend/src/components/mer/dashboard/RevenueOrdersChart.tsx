"use client";

import React, { useMemo } from "react";
import ReactApexChart from "react-apexcharts";
import type { DailySalesPoint } from "@/lib/mer/dashboardSeries";

// Velzon ecommerce Revenue chart pattern (template_admin
// DashboardEcommerce/DashboardEcommerceCharts.tsx RevenueCharts):
// mixed bar + line, hidden toolbar, dashed grid, centered legend.
// Series are real daily aggregates of POS orders computed in
// lib/mer/dashboardSeries.ts — this component only renders them.
// Palette matches the Velzon SCSS variables already in the frontend
// ($indigo #405189 primary, $green #0ab39c success).
const fmtVnd = (v: number) => `${Math.round(v).toLocaleString("vi-VN")} ₫`;

export default function RevenueOrdersChart({
  points,
}: {
  points: DailySalesPoint[];
}) {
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
          title: { text: "Doanh thu (₫)" },
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? `${(v / 1_000_000).toLocaleString("vi-VN")} tr`
                : v.toLocaleString("vi-VN"),
          },
        },
        {
          opposite: true,
          title: { text: "Đơn hàng" },
          labels: { formatter: (v: number) => Math.round(v).toLocaleString("vi-VN") },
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
      colors: ["#405189", "#0ab39c"],
      tooltip: {
        shared: true,
        y: [
          { formatter: (y: number) => (y === undefined ? y : fmtVnd(y)) },
          {
            formatter: (y: number) =>
              y === undefined ? y : `${Math.round(y).toLocaleString("vi-VN")} đơn`,
          },
        ],
      },
    };
    const srs = [
      { name: "Doanh thu", type: "bar", data: points.map(p => p.revenue) },
      { name: "Đơn hàng", type: "line", data: points.map(p => p.orders) },
    ];
    return { options: opts, series: srs };
  }, [points]);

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
