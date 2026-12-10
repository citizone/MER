"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CountUp from "react-countup";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Collapse,
  Row,
  Spinner,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  MENU_GROUP_LABELS,
  MENU_GROUP_ORDER,
  MODULE_MENUS,
  menuSubmenus,
} from "@/config/module-menus";
import {
  DASHBOARD_CHART_DAYS,
  loadDashboard,
  overviewOrgId,
  type DashboardData,
  type WidgetResult,
} from "@/lib/mer/overview";
import {
  isMoneyMetric,
  lowStockRows,
  metricLabel,
  seriesWindowStart,
  topProducts,
  type DailySalesPoint,
} from "@/lib/mer/dashboardSeries";
import { getStoredSession } from "@/lib/mer/api";
import {
  loadOnboardingChecklist,
  onboardingOrgId,
} from "@/lib/mer/onboarding";
import OnboardingChecklist from "@/components/mer/onboarding/OnboardingChecklist";
import WorkQueueWidget from "@/components/mer/executive/WorkQueueWidget";
import RevenueOrdersChart from "@/components/mer/dashboard/RevenueOrdersChart";

// MER admin home — business-health dashboard in the Velzon ecommerce
// dashboard pattern (template_admin DashboardEcommerce: card-animate
// stat widgets, Revenue ApexChart card, BestSellingProducts /
// RecentOrders tables), wired to real APIs only via
// src/lib/mer/overview.ts. No figure is invented: every widget shows
// its own loading / empty (with seed hint) / Vietnamese error state.
// Revenue & orders KPIs are the reporting 30-day window totals; the
// chart is the reporting read-only daily sales time-series (real POS
// orders, returned excluded). The page leads with KPI + chart +
// business widgets; the onboarding checklist sits below them,
// collapsible and dismissible, and hides itself once setup completes.
// No UUIDs, step codes or technical source strings are shown.
// The module hub at the bottom still comes from
// src/config/module-menus.ts (generated from ROUTE_INVENTORY).

const fmtVnd = (v: number) => `${Math.round(v).toLocaleString("vi-VN")} ₫`;
const fmtNum = (v: number) => v.toLocaleString("vi-VN");
const fmtMetric = (metric: string, value: number): string =>
  isMoneyMetric(metric) ? fmtVnd(value) : fmtNum(value);
const fmtTime = (ms: number): string =>
  new Date(ms).toLocaleString("vi-VN", { hour12: false });

const SEED_HINT =
  "Số liệu sẽ xuất hiện tại đây khi cửa hàng bắt đầu ghi nhận bán hàng và tồn kho.";

const ORDER_STATUS: Record<string, { label: string; color: string }> = {
  completed: { label: "Hoàn tất", color: "success" },
  "partially-returned": { label: "Trả một phần", color: "warning" },
  returned: { label: "Đã trả toàn bộ", color: "secondary" },
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Tiền mặt",
  "bank-transfer": "Chuyển khoản",
  card: "Thẻ",
};

const SEVERITY: Record<string, { label: string; color: string }> = {
  info: { label: "Thông tin", color: "info" },
  warning: { label: "Cảnh báo", color: "warning" },
  critical: { label: "Nghiêm trọng", color: "danger" },
};

function WidgetLoading() {
  return (
    <div className="d-flex align-items-center gap-2 text-muted py-4">
      <Spinner size="sm" /> Đang tải số liệu…
    </div>
  );
}

function WidgetError({ error }: { error: string }) {
  return (
    <Alert color="danger" className="py-2 mb-0">
      <i className="ri-error-warning-line me-1 align-middle"></i>
      {error}
    </Alert>
  );
}

function WidgetEmpty({ message }: { message: string }) {
  return (
    <div className="text-center text-muted py-4">
      <i className="ri-inbox-line fs-24 d-block mb-2"></i>
      <p className="mb-1">{message}</p>
      <p className="fs-12 mb-0">{SEED_HINT}</p>
    </div>
  );
}

function WidgetCard({
  title,
  linkHref,
  linkLabel,
  children,
}: {
  title: string;
  linkHref?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="h-100 mb-0">
      <CardHeader className="align-items-center d-flex">
        <h4 className="card-title mb-0 flex-grow-1">{title}</h4>
        {linkHref && (
          <div className="flex-shrink-0">
            <Link href={linkHref} className="btn btn-soft-primary btn-sm">
              {linkLabel ?? "Xem tất cả"}
            </Link>
          </div>
        )}
      </CardHeader>
      <CardBody>{children}</CardBody>
    </Card>
  );
}

/** Velzon DashboardEcommerce/Widgets stat card, real value or error. */
function StatCard({
  label,
  icon,
  bgcolor,
  value,
  money,
  sub,
  subDanger,
  linkHref,
  linkLabel,
  loading,
  error,
}: {
  label: string;
  icon: string;
  bgcolor: string;
  value: number | null;
  money?: boolean;
  sub?: string;
  subDanger?: boolean;
  linkHref: string;
  linkLabel: string;
  loading: boolean;
  error: string | null;
}) {
  return (
    <Col xl={3} md={6} className="mb-3">
      <Card className="card-animate mb-0 h-100">
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1 overflow-hidden">
              <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                {label}
              </p>
            </div>
          </div>
          <div className="d-flex align-items-end justify-content-between mt-4">
            <div className="overflow-hidden">
              {loading ? (
                <h4 className="fs-22 fw-semibold ff-secondary mb-4 text-muted">
                  <Spinner size="sm" />
                </h4>
              ) : error ? (
                <p className="text-danger fs-13 mb-4">
                  <i className="ri-error-warning-line me-1 align-middle"></i>
                  {error}
                </p>
              ) : (
                <h4 className="fs-22 fw-semibold ff-secondary mb-4 text-truncate">
                  <CountUp
                    start={0}
                    end={value ?? 0}
                    duration={1.2}
                    separator="."
                    suffix={money ? " ₫" : ""}
                  />
                </h4>
              )}
              {sub && !loading && !error && (
                <p
                  className={`fs-12 mb-1 text-truncate ${subDanger ? "text-danger" : "text-muted"}`}
                >
                  {sub}
                </p>
              )}
              <Link href={linkHref} className="text-decoration-underline">
                {linkLabel}
              </Link>
            </div>
            <div className="avatar-sm flex-shrink-0">
              <span
                className={`avatar-title rounded fs-3 bg-${bgcolor}-subtle`}
              >
                <i className={`text-${bgcolor} ${icon}`}></i>
              </span>
            </div>
          </div>
        </CardBody>
      </Card>
    </Col>
  );
}

const ONBOARDING_DISMISS_KEY = "mer-onboarding-dismissed-at";
const ONBOARDING_DISMISS_DAYS = 7;

/**
 * Onboarding checklist placement: below the business widgets,
 * collapsible and dismissible (reappears after a week while setup is
 * still incomplete), and auto-hidden once every flow is complete.
 * Completion is pre-checked read-only so no empty shell renders; the
 * checklist itself still owns progress sync.
 */
function OnboardingPlacement() {
  const [complete, setComplete] = useState<boolean | null>(null);
  const [open, setOpen] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const at = Number(localStorage.getItem(ONBOARDING_DISMISS_KEY) ?? 0);
      if (at && Date.now() - at < ONBOARDING_DISMISS_DAYS * 86_400_000) {
        setDismissed(true);
      }
    } catch {
      // Storage unavailable: checklist simply stays visible.
    }
    let cancelled = false;
    const permissions = getStoredSession()?.permissions as
      string[] | undefined;
    loadOnboardingChecklist(onboardingOrgId(), permissions)
      .then(checklist => {
        if (!cancelled) {
          setComplete(checklist.flows.every(flow => flow.nextStep === null));
        }
      })
      .catch(() => {
        if (!cancelled) setComplete(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (complete !== false) return null;
  if (dismissed) {
    return (
      <div className="mb-3">
        <Button
          color="link"
          size="sm"
          className="p-0 text-muted"
          onClick={() => {
            try {
              localStorage.removeItem(ONBOARDING_DISMISS_KEY);
            } catch {
              // ignore
            }
            setDismissed(false);
          }}
        >
          <i className="ri-list-check-2 me-1 align-middle"></i>
          Hiện hướng dẫn thiết lập
        </Button>
      </div>
    );
  }
  return (
    <Card className="mb-3">
      <CardHeader className="align-items-center d-flex py-2">
        <h4 className="card-title mb-0 flex-grow-1 fs-15">
          <i className="ri-list-check-2 me-2 align-middle"></i>
          Hướng dẫn thiết lập cửa hàng
        </h4>
        <div className="flex-shrink-0 d-flex gap-1">
          <Button
            color="light"
            size="sm"
            aria-expanded={open}
            onClick={() => setOpen(v => !v)}
          >
            <i
              className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} align-middle`}
            ></i>
            {open ? "Thu gọn" : "Mở rộng"}
          </Button>
          <Button
            color="light"
            size="sm"
            onClick={() => {
              try {
                localStorage.setItem(
                  ONBOARDING_DISMISS_KEY,
                  String(Date.now())
                );
              } catch {
                // ignore
              }
              setDismissed(true);
            }}
          >
            <i className="ri-close-line align-middle"></i> Ẩn
          </Button>
        </div>
      </CardHeader>
      <Collapse isOpen={open}>
        <CardBody className="pb-0">
          <OnboardingChecklist />
        </CardBody>
      </Collapse>
    </Card>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadDashboard(overviewOrgId())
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

  const overview = data?.overview.data ?? null;
  const overviewError = data?.overview.error ?? null;

  const chartPoints = useMemo<DailySalesPoint[]>(
    () =>
      (data?.series.data?.points ?? []).map(point => ({
        dateKey: point.date,
        label: `${point.date.slice(8, 10)}/${point.date.slice(5, 7)}`,
        revenue: point.revenue,
        orders: point.orders,
      })),
    [data]
  );
  const chartHasSales = chartPoints.some(p => p.orders > 0);
  const top = useMemo(
    () =>
      data?.orders.data
        ? topProducts(
            data.orders.data.window,
            6,
            seriesWindowStart(DASHBOARD_CHART_DAYS, Date.now())
          )
        : [],
    [data]
  );
  const lowStock = useMemo(
    () => (data?.balances.data ? lowStockRows(data.balances.data.items, 8) : []),
    [data]
  );

  const widgetBody = <T,>(
    result: WidgetResult<T> | undefined,
    render: (value: T) => React.ReactNode
  ): React.ReactNode => {
    if (loading || !result) return <WidgetLoading />;
    if (result.error) return <WidgetError error={result.error} />;
    if (result.data === null)
      return <WidgetEmpty message="Chưa có dữ liệu." />;
    return render(result.data);
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Tổng quan" pageTitle="MER Admin" />

      <Row>
        <StatCard
          label="Doanh thu (30 ngày)"
          icon="bx bx-dollar-circle"
          bgcolor="success"
          money
          value={overview?.revenue.value ?? null}
          sub="Từ đơn hàng bán lẻ đã ghi nhận"
          linkHref="/modules/reporting-alerts/metrics"
          linkLabel="Xem chỉ số báo cáo"
          loading={loading}
          error={overviewError}
        />
        <StatCard
          label="Đơn hàng (30 ngày)"
          icon="bx bx-shopping-bag"
          bgcolor="info"
          value={overview?.orders.value ?? null}
          sub="Đơn đã trả toàn bộ không tính"
          linkHref="/modules/pos-sales/orders"
          linkLabel="Xem đơn hàng POS"
          loading={loading}
          error={overviewError}
        />
        <StatCard
          label="Công nợ phải thu"
          icon="bx bx-wallet"
          bgcolor="warning"
          money
          value={overview?.receivables.total ?? null}
          sub={
            overview
              ? `Quá hạn: ${fmtVnd(overview.receivables.overdue)}`
              : undefined
          }
          subDanger={!!overview && overview.receivables.overdue > 0}
          linkHref="/modules/finance-receivables/aging"
          linkLabel="Xem tuổi nợ"
          loading={loading}
          error={overviewError}
        />
        <StatCard
          label="SKU dưới ngưỡng tồn"
          icon="bx bx-package"
          bgcolor="danger"
          value={overview?.inventoryAlerts.lowStockCount ?? null}
          sub={
            overview
              ? `Cảnh báo tồn kho đang mở: ${fmtNum(overview.inventoryAlerts.openAlertInstances)}`
              : undefined
          }
          linkHref="/modules/catalog-inventory/balances"
          linkLabel="Xem tồn kho"
          loading={loading}
          error={overviewError}
        />
      </Row>

      <Row>
        <Col xl={8} className="mb-3">
          <WidgetCard
            title={`Doanh thu & đơn hàng ${DASHBOARD_CHART_DAYS} ngày qua`}
            linkHref="/modules/reporting-alerts/revenue"
            linkLabel="Phân tích doanh thu"
          >
            {widgetBody(data?.series, series =>
              !chartHasSales ? (
                <WidgetEmpty
                  message={`Chưa có đơn hàng nào trong ${DASHBOARD_CHART_DAYS} ngày qua.`}
                />
              ) : (
                <React.Fragment>
                  <RevenueOrdersChart points={chartPoints} />
                  <p className="text-muted fs-12 mb-0">
                    Doanh thu {fmtVnd(series.totalRevenue)} ·{" "}
                    {fmtNum(series.totalOrders)} đơn trong{" "}
                    {DASHBOARD_CHART_DAYS} ngày qua (đơn đã trả toàn bộ
                    không tính).
                  </p>
                </React.Fragment>
              )
            )}
          </WidgetCard>
        </Col>
        <Col xl={4} className="mb-3">
          <WidgetCard
            title="Cảnh báo đang mở"
            linkHref="/modules/reporting-alerts/alerts"
          >
            {widgetBody(data?.alerts, alerts =>
              alerts.items.length === 0 ? (
                <div className="text-center text-muted py-4">
                  <i className="ri-checkbox-circle-line fs-24 d-block mb-2 text-success"></i>
                  <p className="mb-0">Không có cảnh báo nào đang mở.</p>
                </div>
              ) : (
                <React.Fragment>
                  {alerts.items.map(alert => {
                    const sev = SEVERITY[alert.severity] ?? {
                      label: alert.severity,
                      color: "secondary",
                    };
                    return (
                      <div
                        key={alert.id}
                        className="d-flex align-items-start gap-2 py-2 border-bottom"
                      >
                        <Badge
                          color={sev.color}
                          className={`bg-${sev.color}-subtle text-${sev.color}`}
                        >
                          {sev.label}
                        </Badge>
                        <div className="flex-grow-1 overflow-hidden">
                          <p className="mb-0 fs-13 fw-medium text-truncate">
                            {metricLabel(alert.metric)}:{" "}
                            {fmtMetric(alert.metric, alert.value)}
                            <span className="text-muted fw-normal">
                              {" "}
                              (ngưỡng {fmtMetric(alert.metric, alert.limit)})
                            </span>
                          </p>
                          <p className="mb-0 fs-12 text-muted">
                            {fmtTime(alert.lastSeenAt)}
                            {alert.occurrenceCount > 1 &&
                              ` · ${fmtNum(alert.occurrenceCount)} lần`}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  {alerts.total > alerts.items.length && (
                    <p className="text-muted fs-12 mt-2 mb-0">
                      Còn {fmtNum(alerts.total - alerts.items.length)} cảnh
                      báo đang mở khác.
                    </p>
                  )}
                </React.Fragment>
              )
            )}
          </WidgetCard>
        </Col>
      </Row>

      <WorkQueueWidget />

      <Row>
        <Col xl={6} className="mb-3">
          <WidgetCard
            title={`Sản phẩm bán chạy (${DASHBOARD_CHART_DAYS} ngày)`}
            linkHref="/modules/pos-sales/orders"
            linkLabel="Xem đơn hàng"
          >
            {widgetBody(data?.orders, () =>
              top.length === 0 ? (
                <WidgetEmpty
                  message={`Chưa có dòng hàng nào bán ra trong ${DASHBOARD_CHART_DAYS} ngày qua.`}
                />
              ) : (
                <div className="table-responsive table-card">
                  <table className="table table-hover table-centered align-middle table-nowrap mb-0">
                    <thead className="text-muted table-light">
                      <tr>
                        <th scope="col">Sản phẩm</th>
                        <th scope="col" className="text-end">Số lượng</th>
                        <th scope="col" className="text-end">Đơn</th>
                        <th scope="col" className="text-end">Doanh thu dòng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {top.map(row => (
                        <tr key={row.sku}>
                          <td>
                            <h5 className="fs-14 my-1">{row.name}</h5>
                            <span className="text-muted fs-12">{row.sku}</span>
                          </td>
                          <td className="text-end">{fmtNum(row.quantity)}</td>
                          <td className="text-end">{fmtNum(row.orderCount)}</td>
                          <td className="text-end fw-medium">
                            {fmtVnd(row.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </WidgetCard>
        </Col>
        <Col xl={6} className="mb-3">
          <WidgetCard
            title="Tồn kho thấp"
            linkHref="/modules/catalog-inventory/balances"
            linkLabel="Xem tồn kho"
          >
            {widgetBody(data?.balances, balances =>
              lowStock.length === 0 ? (
                <div className="text-center text-muted py-4">
                  <i className="ri-checkbox-circle-line fs-24 d-block mb-2 text-success"></i>
                  <p className="mb-1">
                    Không có SKU nào ở hoặc dưới ngưỡng tồn đã cấu hình.
                  </p>
                  <p className="fs-12 mb-0">
                    SKU chưa đặt ngưỡng tồn sẽ không xuất hiện tại đây.{" "}
                    {SEED_HINT}
                  </p>
                </div>
              ) : (
                <React.Fragment>
                  <div className="table-responsive table-card">
                    <table className="table table-hover table-centered align-middle table-nowrap mb-0">
                      <thead className="text-muted table-light">
                        <tr>
                          <th scope="col">SKU</th>
                          <th scope="col" className="text-end">Khả dụng</th>
                          <th scope="col" className="text-end">Ngưỡng</th>
                          <th scope="col" className="text-end">Đang giữ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lowStock.map(row => (
                          <tr key={`${row.warehouseId}:${row.sku}`}>
                            <td className="fw-medium">{row.sku}</td>
                            <td className="text-end">
                              <Badge
                                color="danger"
                                className="bg-danger-subtle text-danger"
                              >
                                {fmtNum(row.available)}
                              </Badge>
                            </td>
                            <td className="text-end">
                              {fmtNum(row.lowStockThreshold ?? 0)}
                            </td>
                            <td className="text-end">{fmtNum(row.reserved)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {balances.truncated && (
                    <p className="text-muted fs-12 mt-2 mb-0">
                      Đã kiểm tra {fmtNum(balances.items.length)}/
                      {fmtNum(balances.total)} dòng tồn kho; danh sách có thể
                      chưa đầy đủ.
                    </p>
                  )}
                </React.Fragment>
              )
            )}
          </WidgetCard>
        </Col>
      </Row>

      <Row>
        <Col xl={8} className="mb-3">
          <WidgetCard
            title="Đơn hàng gần đây"
            linkHref="/modules/pos-sales/orders"
          >
            {widgetBody(data?.orders, orders =>
              orders.recent.length === 0 ? (
                <WidgetEmpty message="Chưa có đơn hàng POS nào." />
              ) : (
                <div className="table-responsive table-card">
                  <table className="table table-borderless table-centered align-middle table-nowrap mb-0">
                    <thead className="text-muted table-light">
                      <tr>
                        <th scope="col">Thời gian</th>
                        <th scope="col">Sản phẩm</th>
                        <th scope="col" className="text-end">Dòng hàng</th>
                        <th scope="col" className="text-end">Tổng tiền</th>
                        <th scope="col">Thanh toán</th>
                        <th scope="col">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.recent.map(order => {
                        const status = ORDER_STATUS[order.status] ?? {
                          label: order.status,
                          color: "secondary",
                        };
                        return (
                          <tr key={order.id}>
                            <td>
                              <Link
                                href="/modules/pos-sales/orders"
                                className="fw-medium link-primary"
                              >
                                {fmtTime(order.createdAt)}
                              </Link>
                            </td>
                            <td className="text-muted fs-12">
                              {order.lines[0]?.name ?? order.lines[0]?.sku ?? "—"}
                              {order.lines.length > 1 &&
                                ` +${order.lines.length - 1} dòng khác`}
                            </td>
                            <td className="text-end">
                              {fmtNum(order.lines.length)}
                            </td>
                            <td className="text-end fw-medium">
                              {fmtVnd(order.total)}
                            </td>
                            <td>
                              {PAYMENT_LABELS[order.paymentMethod] ??
                                order.paymentMethod}
                            </td>
                            <td>
                              <span
                                className={`badge bg-${status.color}-subtle text-${status.color}`}
                              >
                                {status.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </WidgetCard>
        </Col>
        <Col xl={4} className="mb-3">
          <WidgetCard
            title="KPI & chỉ số chính"
            linkHref="/modules/bi-budgeting/kpis"
            linkLabel="Mở BI & Ngân sách"
          >
            {widgetBody(data?.kpis, kpis => (
              <React.Fragment>
                {kpis.length === 0 ? (
                  <p className="text-muted fs-13">
                    Chưa có KPI nào trong từ điển KPI. {SEED_HINT}
                  </p>
                ) : (
                  kpis.map(k => (
                    <div
                      key={k.key}
                      className="d-flex justify-content-between align-items-center fs-13 mb-2"
                    >
                      <span>{k.name}</span>
                      <span className="fw-medium">
                        {fmtMetric(k.key, k.value.value)}
                        {k.value.deltaPct !== null && (
                          <span
                            className={
                              k.value.deltaPct >= 0
                                ? "text-success"
                                : "text-danger"
                            }
                          >
                            {" "}
                            <i
                              className={
                                k.value.deltaPct >= 0
                                  ? "ri-arrow-right-up-line"
                                  : "ri-arrow-right-down-line"
                              }
                            ></i>{" "}
                            {Math.abs(k.value.deltaPct)}%
                          </span>
                        )}
                      </span>
                    </div>
                  ))
                )}
                {data?.metrics.error ? (
                  <WidgetError error={data.metrics.error} />
                ) : (
                  (data?.metrics.data ?? []).map(m => (
                    <div
                      key={m.id}
                      className="d-flex justify-content-between fs-13 mb-2"
                    >
                      <span className="text-muted">{metricLabel(m.metric)}</span>
                      <span>{fmtMetric(m.metric, m.value)}</span>
                    </div>
                  ))
                )}
                <div className="d-flex justify-content-between fs-13 mt-3 pt-2 border-top">
                  <span>Chờ duyệt</span>
                  {overviewError ? (
                    <span className="text-danger">{overviewError}</span>
                  ) : (
                    <Badge
                      color={
                        overview && overview.pendingApprovals > 0
                          ? "warning"
                          : "success"
                      }
                    >
                      {overview ? fmtNum(overview.pendingApprovals) : "—"}
                    </Badge>
                  )}
                </div>
                <div className="d-flex gap-2 mt-3 flex-wrap">
                  <Link
                    href="/modules/executive-workspace/approvals"
                    className="btn btn-sm btn-light"
                  >
                    Hộp phê duyệt
                  </Link>
                  <Link
                    href="/modules/executive-workspace/overview"
                    className="btn btn-sm btn-light"
                  >
                    Không gian điều hành
                  </Link>
                </div>
              </React.Fragment>
            ))}
          </WidgetCard>
        </Col>
      </Row>

      <OnboardingPlacement />

      {MENU_GROUP_ORDER.map(group => {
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
                        {menuSubmenus(mod).length} mục
                        chức năng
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
