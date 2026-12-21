"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  inventoryOrgId,
  listBalancesPage,
  listMovementsPage,
  listWarehouses,
} from "@/lib/mer/inventory";

// Module dashboard (Velzon KPI cards + ApexCharts): live aggregates
// from warehouses, stock balances and the movement ledger. Balance
// sums cover the first 200 balance rows (server page cap) and are
// labelled as such when the tenant has more. Rendered above every
// inventory submenu until the menu gains a dashboard entry.

interface DashData {
  activeWarehouses: number;
  totalWarehouses: number;
  balanceRows: number;
  available: number;
  reserved: number;
  lowStock: number;
  capped: boolean;
  days: { label: string; inbound: number; outbound: number }[];
}

function Kpi({
  icon,
  color,
  label,
  value,
  hint,
}: {
  icon: string;
  color: string;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Col xl={3} md={6} sm={6} className="d-flex">
      <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1 overflow-hidden">
              <p
                className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                title={label}
              >
                {label}
              </p>
              <h4
                className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value"
                title={value}
              >
                {value}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                {hint || "\u00a0"}
              </p>
            </div>
            <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
              <span className={`avatar-title rounded fs-3 bg-${color}-subtle`}>
                <i className={`text-${color} ${icon}`}></i>
              </span>
            </div>
          </div>
        </CardBody>
      </Card>
    </Col>
  );
}

export default function InventoryDashboard() {
  const { t, i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const [data, setData] = useState<DashData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const orgId = inventoryOrgId();
    Promise.allSettled([
      listWarehouses(orgId),
      listBalancesPage(orgId, {}, 1, 200),
      listMovementsPage(orgId, {}, 1, 100),
    ]).then(results => {
      if (cancelled) return;
      if (results.every(r => r.status === "rejected")) {
        setFailed(true);
        return;
      }
      const warehouses =
        results[0].status === "fulfilled" ? results[0].value : [];
      const balances =
        results[1].status === "fulfilled"
          ? results[1].value
          : { items: [], total: 0 };
      const movements =
        results[2].status === "fulfilled" ? results[2].value.items : [];
      const days: DashData["days"] = [];
      for (let i = 6; i >= 0; i--) {
        const day = new Date();
        day.setHours(0, 0, 0, 0);
        day.setDate(day.getDate() - i);
        const next = day.getTime() + 86_400_000;
        let inbound = 0;
        let outbound = 0;
        for (const m of movements) {
          if (m.createdAt < day.getTime() || m.createdAt >= next) continue;
          if (m.quantityDelta > 0) inbound += m.quantityDelta;
          else outbound += -m.quantityDelta;
        }
        days.push({
          label: day.toLocaleDateString(en ? "en-GB" : "vi-VN", {
            day: "2-digit",
            month: "2-digit",
          }),
          inbound,
          outbound,
        });
      }
      setData({
        activeWarehouses: warehouses.filter(w => w.active).length,
        totalWarehouses: warehouses.length,
        balanceRows: balances.total,
        available: balances.items.reduce((s, b) => s + b.available, 0),
        reserved: balances.items.reduce((s, b) => s + b.reserved, 0),
        lowStock: balances.items.filter(
          b =>
            b.lowStockThreshold !== undefined &&
            b.available <= b.lowStockThreshold
        ).length,
        capped: balances.total > balances.items.length,
        days,
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [en]);

  const chart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        xaxis: { categories: data?.days.map(d => d.label) ?? [] },
        colors: ["#2e7d4f", "#c2410c"],
        grid: { strokeDashArray: 3 },
        legend: { position: "bottom" as const },
      },
      series: [
        {
          name: t("mer.inventory.inbound"),
          data: data?.days.map(d => d.inbound) ?? [],
        },
        {
          name: t("mer.inventory.outbound"),
          data: data?.days.map(d => d.outbound) ?? [],
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, en]
  );

  if (failed) return null;
  const num = (v?: number) =>
    v === undefined ? "…" : v.toLocaleString(en ? "en-US" : "vi-VN");
  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        <Kpi
          icon="ri-store-2-line"
          color="primary"
          label={t("mer.inventory.activeWarehouses")}
          value={
            data ? `${data.activeWarehouses}/${data.totalWarehouses}` : "…"
          }
        />
        <Kpi
          icon="ri-stack-line"
          color="info"
          label={t("mer.inventory.stockLinesSkuWarehouse")}
          value={num(data?.balanceRows)}
        />
        <Kpi
          icon="ri-checkbox-circle-line"
          color="success"
          label={t("mer.inventory.availableStock")}
          value={num(data?.available)}
          hint={
            data
              ? `${t("mer.inventory.reserved")}: ${num(data.reserved)}${data.capped ? ` · ${t("mer.inventory.first200Lines")}` : ""}`
              : undefined
          }
        />
        <Kpi
          icon="ri-alarm-warning-line"
          color="danger"
          label={t("mer.inventory.lowStock")}
          value={num(data?.lowStock)}
          hint={t("mer.inventory.availableAlertThreshold")}
        />
      </Row>
      <Card className="mb-3">
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.inventory.stockMovementsLast7DaysLatest100")}
          </h5>
          {!data ? (
            <Spinner size="sm" />
          ) : data.days.every(d => d.inbound === 0 && d.outbound === 0) ? (
            <p className="text-muted mb-0">
              {t("mer.inventory.noStockMovementsInTheLast7")}
            </p>
          ) : (
            <ReactApexChart
              options={chart.options}
              series={chart.series}
              type="bar"
              height={260}
            />
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}
