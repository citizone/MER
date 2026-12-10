"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  listOrders,
  listReceipts,
  listSuppliers,
  purOrgId,
  type PurchaseOrderStatus,
} from "@/lib/mer/purchasing";

// Module dashboard (Velzon KPI cards + ApexCharts): live aggregates
// from suppliers, purchase orders and goods receipts. Order sums
// cover the 100 newest orders and say so when there are more.
// Rendered above every purchasing submenu until the menu gains a
// dashboard entry.

const STATUS_ORDER: PurchaseOrderStatus[] = [
  "draft",
  "approved",
  "partially-received",
  "received",
  "cancelled",
];

interface DashData {
  suppliers: number;
  activeSuppliers: number;
  draftOrders: number;
  awaitingReceipt: number;
  orderValue: number;
  receipts: number;
  capped: boolean;
  byStatus: { status: PurchaseOrderStatus; value: number }[];
  topSuppliers: { label: string; value: number }[];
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
    <Col xl={3} md={6}>
      <Card className="h-100">
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1">
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12">
                {label}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2">{value}</h4>
              {hint && <p className="text-muted mb-0 fs-12 mt-1">{hint}</p>}
            </div>
            <div className="avatar-sm flex-shrink-0">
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

export default function PurchasingDashboard() {
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const t = (vi: string, eng: string) => (en ? eng : vi);
  const statusLabel = (s: PurchaseOrderStatus) =>
    ({
      draft: t("Nháp", "Draft"),
      approved: t("Đã duyệt", "Approved"),
      "partially-received": t("Nhận một phần", "Partially received"),
      received: t("Đã nhận đủ", "Received"),
      cancelled: t("Đã huỷ", "Cancelled"),
    })[s];
  const [data, setData] = useState<DashData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const orgId = purOrgId();
    Promise.allSettled([
      listSuppliers(orgId, {}, 1, 100),
      listOrders(orgId, {}, 1, 100),
      listReceipts(orgId, {}, 1, 1),
    ]).then(results => {
      if (cancelled) return;
      if (results.every(r => r.status === "rejected")) {
        setFailed(true);
        return;
      }
      const suppliers =
        results[0].status === "fulfilled"
          ? results[0].value
          : { items: [], total: 0 };
      const orders =
        results[1].status === "fulfilled"
          ? results[1].value
          : { items: [], total: 0 };
      const receipts =
        results[2].status === "fulfilled" ? results[2].value.total : 0;
      const supplierName = new Map(
        suppliers.items.map(s => [s.id, `${s.code} — ${s.name}`])
      );
      const bySupplier = new Map<string, number>();
      for (const order of orders.items) {
        if (order.status === "cancelled") continue;
        const label = supplierName.get(order.supplierId) ?? order.supplierId;
        bySupplier.set(label, (bySupplier.get(label) ?? 0) + order.total);
      }
      setData({
        suppliers: suppliers.total,
        activeSuppliers: suppliers.items.filter(s => s.active).length,
        draftOrders: orders.items.filter(o => o.status === "draft").length,
        awaitingReceipt: orders.items.filter(
          o => o.status === "approved" || o.status === "partially-received"
        ).length,
        orderValue: orders.items
          .filter(o => o.status !== "cancelled")
          .reduce((s, o) => s + o.total, 0),
        receipts,
        capped: orders.total > orders.items.length,
        byStatus: STATUS_ORDER.map(status => ({
          status,
          value: orders.items.filter(o => o.status === status).length,
        })),
        topSuppliers: [...bySupplier.entries()]
          .map(([label, value]) => ({ label, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 6),
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const bar = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: {
          bar: { horizontal: true, columnWidth: "45%", borderRadius: 4 },
        },
        dataLabels: { enabled: false },
        xaxis: {
          categories: data?.topSuppliers.map(s => s.label) ?? [],
          labels: {
            formatter: (v: string) =>
              `${(Number(v) / 1_000_000).toLocaleString(en ? "en-US" : "vi-VN")} tr`,
          },
        },
        colors: ["#405189"],
        grid: { strokeDashArray: 3 },
        tooltip: {
          y: {
            formatter: (v: number) =>
              `${v.toLocaleString(en ? "en-US" : "vi-VN")} ₫`,
          },
        },
      },
      series: [
        {
          name: t("Giá trị PO", "PO value"),
          data: data?.topSuppliers.map(s => s.value) ?? [],
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, en]
  );

  if (failed) return null;
  const donutTotal = data?.byStatus.reduce((s, x) => s + x.value, 0) ?? 0;
  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        <Kpi
          icon="ri-truck-line"
          color="primary"
          label={t("Nhà cung cấp", "Suppliers")}
          value={data ? String(data.suppliers) : "…"}
          hint={
            data
              ? `${data.activeSuppliers} ${t("đang giao dịch", "active")}`
              : undefined
          }
        />
        <Kpi
          icon="ri-file-list-3-line"
          color="warning"
          label={t("PO chờ duyệt (nháp)", "Draft POs awaiting approval")}
          value={data ? String(data.draftOrders) : "…"}
        />
        <Kpi
          icon="ri-inbox-archive-line"
          color="info"
          label={t("PO chờ nhận hàng", "POs awaiting receipt")}
          value={data ? String(data.awaitingReceipt) : "…"}
          hint={
            data
              ? `${data.receipts} ${t("phiếu nhập đã ghi", "receipts recorded")}`
              : undefined
          }
        />
        <Kpi
          icon="ri-money-dollar-circle-line"
          color="success"
          label={t("Giá trị mua hàng", "Purchase value")}
          value={
            data
              ? `${data.orderValue.toLocaleString(en ? "en-US" : "vi-VN")} ₫`
              : "…"
          }
          hint={
            data?.capped
              ? t(
                  "100 đơn mới nhất, trừ đơn huỷ",
                  "Latest 100 orders, excl. cancelled"
                )
              : t("Trừ đơn đã huỷ", "Excl. cancelled orders")
          }
        />
      </Row>
      <Row className="g-3 mb-3">
        <Col xl={8}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("Giá trị PO theo nhà cung cấp", "PO value by supplier")}
              </h5>
              {!data ? (
                <Spinner size="sm" />
              ) : data.topSuppliers.length === 0 ? (
                <p className="text-muted mb-0">
                  {t("Chưa có đơn mua hàng nào.", "No purchase orders yet.")}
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
                {t("Đơn mua theo trạng thái", "Purchase orders by status")}
              </h5>
              {!data ? (
                <Spinner size="sm" />
              ) : donutTotal === 0 ? (
                <p className="text-muted mb-0">
                  {t("Chưa có đơn mua hàng nào.", "No purchase orders yet.")}
                </p>
              ) : (
                <ReactApexChart
                  options={{
                    chart: { type: "donut" as const },
                    labels: data.byStatus.map(s => statusLabel(s.status)),
                    colors: [
                      "#f7b84b",
                      "#299cdb",
                      "#405189",
                      "#0ab39c",
                      "#f06548",
                    ],
                    legend: { position: "bottom" as const },
                    dataLabels: { enabled: false },
                  }}
                  series={data.byStatus.map(s => s.value)}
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
