"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  listAssignments,
  listBins,
  listCountSessions,
  listPickTasks,
  listZones,
  wmsOrgId,
} from "@/lib/mer/warehouse";

// Module dashboard (Velzon KPI cards + ApexCharts, same pattern as the
// main dashboard): every number is aggregated live from the warehouse
// API — zones/bins layout, SKU assignments, pick-task pipeline and
// open count sessions. No menu entry exists for a dashboard yet, so
// WarehouseSection renders this header above every submenu; move it
// to its own submenu once the menu generator gains one.

interface DashData {
  zones: number;
  bins: number;
  assignments: number;
  pendingPicks: number;
  openCounts: number;
  binsPerZone: { label: string; value: number }[];
  pickByStatus: { label: string; value: number }[];
}

function Kpi({
  icon,
  color,
  label,
  value,
}: {
  icon: string;
  color: string;
  label: string;
  value: string;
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
                {"\u00a0"}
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

export default function WarehouseDashboard() {
  const { t, i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const [data, setData] = useState<DashData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const orgId = wmsOrgId();
    Promise.allSettled([
      listZones(orgId),
      listBins(orgId),
      listAssignments(orgId, {}, 1, 1),
      listPickTasks(orgId, { status: "pending" }, 1, 1),
      listPickTasks(orgId, { status: "picked" }, 1, 1),
      listPickTasks(orgId, { status: "cancelled" }, 1, 1),
      listCountSessions(orgId, { status: "open" }, 1, 1),
    ]).then(results => {
      if (cancelled) return;
      const ok = <T,>(i: number): T | null =>
        results[i].status === "fulfilled"
          ? (results[i] as PromiseFulfilledResult<T>).value
          : null;
      const zones = ok<Awaited<ReturnType<typeof listZones>>>(0) ?? [];
      const bins = ok<Awaited<ReturnType<typeof listBins>>>(1) ?? [];
      if (results.every(r => r.status === "rejected")) setFailed(true);
      const perZone = new Map<string, number>();
      for (const bin of bins) {
        const zone = zones.find(z => z.id === bin.zoneId);
        const label = zone ? `${zone.code} — ${zone.name}` : bin.zoneId;
        perZone.set(label, (perZone.get(label) ?? 0) + 1);
      }
      setData({
        zones: zones.length,
        bins: bins.length,
        assignments: ok<{ total: number }>(2)?.total ?? 0,
        pendingPicks: ok<{ total: number }>(3)?.total ?? 0,
        openCounts: ok<{ total: number }>(6)?.total ?? 0,
        binsPerZone: [...perZone.entries()]
          .map(([label, value]) => ({ label, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8),
        pickByStatus: [
          {
            label: t("mer.warehouse.pending"),
            value: ok<{ total: number }>(3)?.total ?? 0,
          },
          {
            label: t("mer.warehouse.picked"),
            value: ok<{ total: number }>(4)?.total ?? 0,
          },
          {
            label: t("mer.warehouse.cancelled"),
            value: ok<{ total: number }>(5)?.total ?? 0,
          },
        ],
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [en]);

  const bar = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        xaxis: {
          categories: data?.binsPerZone.map(z => z.label) ?? [],
          labels: { rotate: -30, trim: true },
        },
        colors: ["#5a3418"],
        grid: { strokeDashArray: 3 },
      },
      series: [
        {
          name: t("mer.warehouse.bins"),
          data: data?.binsPerZone.map(z => z.value) ?? [],
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, en]
  );
  const donutTotal = data?.pickByStatus.reduce((s, x) => s + x.value, 0) ?? 0;

  if (failed) return null;
  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        <Kpi
          icon="ri-layout-grid-line"
          color="primary"
          label={t("mer.warehouse.warehouseZones")}
          value={data ? String(data.zones) : "…"}
        />
        <Kpi
          icon="ri-archive-line"
          color="info"
          label={t("mer.warehouse.storageBins")}
          value={data ? String(data.bins) : "…"}
        />
        <Kpi
          icon="ri-map-pin-line"
          color="success"
          label={t("mer.warehouse.assignedSkus")}
          value={data ? String(data.assignments) : "…"}
        />
        <Kpi
          icon="ri-hand-heart-line"
          color="warning"
          label={t("mer.warehouse.pendingPickTasks")}
          value={
            data
              ? `${data.pendingPicks} · ${data.openCounts} ${t("mer.warehouse.openCounts")}`
              : "…"
          }
        />
      </Row>
      <Row className="g-3 mb-3">
        <Col xl={8}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.warehouse.binsByZone")}
              </h5>
              {!data ? (
                <Spinner size="sm" />
              ) : data.binsPerZone.length === 0 ? (
                <p className="text-muted mb-0">
                  {t("mer.warehouse.noBinsYetCreateZonesAndBins")}
                </p>
              ) : (
                <ReactApexChart
                  options={bar.options}
                  series={bar.series}
                  type="bar"
                  height={260}
                />
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.warehouse.pickTasksByStatus")}
              </h5>
              {!data ? (
                <Spinner size="sm" />
              ) : donutTotal === 0 ? (
                <p className="text-muted mb-0">
                  {t("mer.warehouse.noPickTasksYet")}
                </p>
              ) : (
                <ReactApexChart
                  options={{
                    chart: { type: "donut" as const },
                    labels: data.pickByStatus.map(s => s.label),
                    colors: ["#d6a94f", "#2e7d4f", "#c2410c"],
                    legend: { position: "bottom" as const },
                    dataLabels: { enabled: false },
                  }}
                  series={data.pickByStatus.map(s => s.value)}
                  type="donut"
                  height={260}
                />
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}
