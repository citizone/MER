"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Badge, Card, CardBody, Col, Row, Spinner } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { MENU_GROUP_LABELS, MODULE_MENUS } from "@/config/module-menus";
import { USE_MOCK, loadOverview, overviewOrgId, type OverviewData } from "@/lib/mer/overview";
import OnboardingChecklist from "@/components/mer/onboarding/OnboardingChecklist";
import WorkQueueWidget from "@/components/mer/executive/WorkQueueWidget";

// MER admin home (frontend Phase 6 — FE-05): a real overview dashboard
// on top of the module hub. The widgets aggregate cross-module summary
// figures through the owning modules' APIs (executive-workspace
// overview, reporting-alerts metrics + open alerts, bi-budgeting KPI
// values) via src/lib/mer/overview.ts — no figure is invented here.
// When a source fails, the widget area shows the error instead of a
// fake number; in NEXT_PUBLIC_USE_MOCK mode the composed fixtures of
// those same libs are used and the page says so. The module hub below
// still comes from src/config/module-menus.ts (generated from
// ROUTE_INVENTORY), so it can never drift from the real API surface.
const GROUP_ORDER = [
  "system",
  "ecommerce",
  "finance",
  "sales",
  "supply",
  "people",
  "operations",
  "industry",
];

const fmtVnd = (v: number) => `${Math.round(v).toLocaleString("vi-VN")} đ`;
const fmtNum = (v: number) => v.toLocaleString("vi-VN");
const fmtMetric = (metric: string, value: number): string =>
  metric.startsWith("sales.") || metric === "ledger.balance" || metric === "purchasing.openValue"
    ? fmtVnd(value)
    : fmtNum(value);
const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

export default function DashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadOverview(overviewOrgId())
      .then(result => {
        if (!cancelled) setData(result);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const overview = data?.overview ?? null;

  return (
    <React.Fragment>
      <BreadCrumb title="Tổng quan" pageTitle="MER Admin" />
      {USE_MOCK && (
        <Alert color="info" className="py-2">
          Đang ở chế độ dữ liệu mẫu (NEXT_PUBLIC_USE_MOCK) — các con số dưới đây là fixture của chính các module,
          không phải số liệu thật.
        </Alert>
      )}
      <OnboardingChecklist />
      <WorkQueueWidget />
      {loading && (
        <div className="d-flex align-items-center gap-2 text-muted mb-3">
          <Spinner size="sm" /> Đang tải số liệu tổng quan…
        </div>
      )}
      {data && data.errors.length > 0 && (
        <Alert color="warning" className="py-2">
          Một số nguồn số liệu chưa tải được: {data.errors.join(" · ")}. Các widget tương ứng hiển thị trống thay vì
          số liệu giả.
        </Alert>
      )}
      {overview && (
        <React.Fragment>
          <Row>
            <Col md={6} xl={3} className="mb-3">
              <Card className="mb-0 h-100">
                <CardBody>
                  <p className="text-muted fs-13 mb-1">Doanh thu</p>
                  <h4 className="mb-1">{fmtVnd(overview.revenue.value)}</h4>
                  <p className="text-muted fs-12 mb-0">Nguồn: {overview.revenue.source}</p>
                </CardBody>
              </Card>
            </Col>
            <Col md={6} xl={3} className="mb-3">
              <Card className="mb-0 h-100">
                <CardBody>
                  <p className="text-muted fs-13 mb-1">Đơn hàng</p>
                  <h4 className="mb-1">{fmtNum(overview.orders.value)}</h4>
                  <p className="text-muted fs-12 mb-0">Nguồn: {overview.orders.source}</p>
                </CardBody>
              </Card>
            </Col>
            <Col md={6} xl={3} className="mb-3">
              <Card className="mb-0 h-100">
                <CardBody>
                  <p className="text-muted fs-13 mb-1">Công nợ phải thu</p>
                  <h4 className="mb-1">{fmtVnd(overview.receivables.total)}</h4>
                  <p className="text-danger fs-12 mb-0">Quá hạn: {fmtVnd(overview.receivables.overdue)}</p>
                </CardBody>
              </Card>
            </Col>
            <Col md={6} xl={3} className="mb-3">
              <Card className="mb-0 h-100">
                <CardBody>
                  <p className="text-muted fs-13 mb-1">Chờ duyệt</p>
                  <h4 className="mb-1">{fmtNum(overview.pendingApprovals)}</h4>
                  <p className="text-muted fs-12 mb-0">Từ module Chứng từ &amp; Phê duyệt</p>
                </CardBody>
              </Card>
            </Col>
          </Row>
          <Row>
            <Col xl={4} className="mb-3">
              <Card className="h-100 mb-0">
                <CardBody>
                  <h5 className="card-title mb-3">Việc cần chú ý</h5>
                  <div className="d-flex justify-content-between fs-13 mb-2">
                    <span>Cảnh báo đang mở</span>
                    <Badge color={data && data.openAlerts > 0 ? "danger" : "success"}>{data?.openAlerts ?? 0}</Badge>
                  </div>
                  <div className="d-flex justify-content-between fs-13 mb-2">
                    <span>SKU dưới ngưỡng tồn</span>
                    <span className="fw-medium">{fmtNum(overview.inventoryAlerts.lowStockCount)}</span>
                  </div>
                  <div className="d-flex justify-content-between fs-13 mb-0">
                    <span>Cảnh báo tồn kho đang mở</span>
                    <span className="fw-medium">{fmtNum(overview.inventoryAlerts.openAlertInstances)}</span>
                  </div>
                  <div className="d-flex gap-2 mt-3 flex-wrap">
                    <Link href="/modules/reporting-alerts/alerts" className="btn btn-sm btn-light">
                      Xem cảnh báo
                    </Link>
                    <Link href="/modules/catalog-inventory/balances" className="btn btn-sm btn-light">
                      Xem tồn kho
                    </Link>
                    <Link href="/modules/executive-workspace/approvals" className="btn btn-sm btn-light">
                      Hộp phê duyệt
                    </Link>
                  </div>
                </CardBody>
              </Card>
            </Col>
            <Col xl={4} className="mb-3">
              <Card className="h-100 mb-0">
                <CardBody>
                  <h5 className="card-title mb-3">KPI chính</h5>
                  {(data?.kpis ?? []).map(k => (
                    <div key={k.key} className="d-flex justify-content-between align-items-center fs-13 mb-2">
                      <span>{k.name}</span>
                      <span className="fw-medium">
                        {fmtMetric(k.key, k.value.value)}
                        {k.value.deltaPct !== null && (
                          <span className={k.value.deltaPct >= 0 ? "text-success" : "text-danger"}>
                            {" "}
                            {k.value.deltaPct >= 0 ? "▲" : "▼"} {Math.abs(k.value.deltaPct)}%
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                  {(data?.kpis ?? []).length === 0 && (
                    <p className="text-muted fs-13 mb-0">Chưa có KPI nào trong từ điển KPI.</p>
                  )}
                  {(data?.metrics ?? []).slice(0, 3).map(m => (
                    <div key={m.id} className="d-flex justify-content-between fs-13 mb-2">
                      <span className="text-muted">{m.metric}</span>
                      <span>{fmtMetric(m.metric, m.value)}</span>
                    </div>
                  ))}
                  <Link href="/modules/bi-budgeting/kpis" className="btn btn-sm btn-light mt-2">
                    Mở BI &amp; Ngân sách
                  </Link>
                </CardBody>
              </Card>
            </Col>
            <Col xl={4} className="mb-3">
              <Card className="h-100 mb-0">
                <CardBody>
                  <h5 className="card-title mb-3">Điều hành</h5>
                  {overview.okrProgress ? (
                    <React.Fragment>
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <span className="fs-13 flex-grow-1">OKR chu kỳ {overview.okrProgress.cycleId}</span>
                        <div className="progress" style={{ height: 6, width: 110 }}>
                          <div
                            className="progress-bar bg-success"
                            style={{ width: `${Math.min(100, overview.okrProgress.progress * 100)}%` }}
                          />
                        </div>
                        <span className="fs-13">{pct(overview.okrProgress.progress)}</span>
                      </div>
                      <p className="text-muted fs-12">Nguồn: {overview.okrProgress.source}</p>
                    </React.Fragment>
                  ) : (
                    <p className="text-muted fs-13">Chưa có chu kỳ OKR đang chạy.</p>
                  )}
                  <div className="d-flex gap-2 mt-3 flex-wrap">
                    <Link href="/modules/executive-workspace/overview" className="btn btn-sm btn-light">
                      Không gian điều hành
                    </Link>
                    <Link href="/modules/platform-seo/settings" className="btn btn-sm btn-light">
                      Sức khoẻ SEO
                    </Link>
                  </div>
                </CardBody>
              </Card>
            </Col>
          </Row>
        </React.Fragment>
      )}
      {GROUP_ORDER.map(group => {
        const modules = MODULE_MENUS.filter(m => m.group === group);
        if (modules.length === 0) return null;
        return (
          <React.Fragment key={group}>
            <h5 className="mb-3 mt-2">{MENU_GROUP_LABELS[group] || group}</h5>
            <Row>
              {modules.map(mod => (
                <Col key={mod.slug} md={6} xl={3} className="mb-3">
                  <Card className="h-100 mb-0">
                    <CardBody>
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <span className="avatar-xs">
                          <span className="avatar-title rounded-circle bg-primary-subtle text-primary fs-16">
                            <i className={mod.icon}></i>
                          </span>
                        </span>
                        <h6 className="mb-0">
                          <Link href={`/modules/${mod.slug}`}>{mod.title}</Link>
                        </h6>
                      </div>
                      <p className="text-muted mb-0 fs-13">
                        {mod.routeCount} routes · {mod.submenus.length} mục chức năng
                      </p>
                    </CardBody>
                  </Card>
                </Col>
              ))}
            </Row>
          </React.Fragment>
        );
      })}
    </React.Fragment>
  );
}
