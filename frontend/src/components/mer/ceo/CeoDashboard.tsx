"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Badge,
  Button,
  ButtonGroup,
  Card,
  CardBody,
  CardHeader,
  Col,
  Input,
  Label,
  Progress,
  Row,
  Spinner,
} from "reactstrap";
import { userFacingErrorText } from "@/lib/mer/api";
import { ceoOrgId, getCeoDashboard } from "./api";
import { CEO_COLORS, CompositionDonut, RevenueOrdersMixed } from "./charts";
import {
  channelLabel,
  fmtDateVN,
  fmtDeltaPct,
  fmtDeltaPoints,
  fmtNum,
  fmtPct,
  fmtVndCompact,
  fmtVndFull,
  presetRange,
  toDateKey,
} from "./format";
import type { CeoDashboardData } from "./types";

// ─────────────────────────────────────────────────────────────────────────────
// MER CEO dashboard (admin home) — dark CEO ecommerce multichannel
// layout built from Velzon views/components (template_admin
// DashboardEcommerce card-animate stat widgets, ApexCharts cards,
// progress-list widgets) with CEO accent colors. Every number comes
// from GET /executive/ceo-dashboard for the selected range/channel/
// branch; loading shows skeletons, failures a Vietnamese error with
// retry, and an empty range an honest empty state. No ids, codes or
// technical strings are rendered.
// ─────────────────────────────────────────────────────────────────────────────

const SEED_HINT =
  "Số liệu sẽ xuất hiện khi cửa hàng ghi nhận đơn hàng trên các kênh bán. Dữ liệu mẫu được nạp vào hệ thống qua dữ liệu khởi tạo, không hiển thị số giả.";

type Preset = 7 | 30 | 90 | "custom";

function SectionCard({
  title,
  icon,
  linkHref,
  linkLabel,
  children,
}: {
  title: string;
  icon: string;
  linkHref?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="h-100 mb-0">
      <CardHeader className="align-items-center d-flex">
        <h4 className="card-title mb-0 flex-grow-1">
          <i className={`${icon} me-2 align-middle text-primary`}></i>
          {title}
        </h4>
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

function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-center text-muted py-4">
      <i className="ri-inbox-line fs-24 d-block mb-2"></i>
      <p className="mb-1">{message}</p>
      <p className="fs-12 mb-0">{SEED_HINT}</p>
    </div>
  );
}

/** Velzon placeholder skeleton while the first load is in flight. */
function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Đang tải số liệu điều hành">
      <Row>
        {Array.from({ length: 8 }).map((_, i) => (
          <Col key={i} xl={3} md={6} className="mb-3">
            <Card className="mb-0 h-100">
              <CardBody>
                <p className="placeholder-glow mb-2">
                  <span className="placeholder col-6"></span>
                </p>
                <p className="placeholder-glow mb-2">
                  <span className="placeholder col-8" style={{ height: 26 }}></span>
                </p>
                <p className="placeholder-glow mb-0">
                  <span className="placeholder col-5"></span>
                </p>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
      <Row>
        <Col xl={4} className="mb-3">
          <Card className="mb-0 h-100">
            <CardBody>
              <p className="placeholder-glow mb-0">
                <span className="placeholder col-12" style={{ height: 260 }}></span>
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={8} className="mb-3">
          <Card className="mb-0 h-100">
            <CardBody>
              <p className="placeholder-glow mb-0">
                <span className="placeholder col-12" style={{ height: 260 }}></span>
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

interface KpiSpec {
  label: string;
  icon: string;
  color: string;
  value: string;
  title?: string;
  delta: string | null;
  /** True when a rise is bad news (expenses, cancel/refund rate). */
  invertDelta?: boolean;
  sub: string;
}

function KpiCard({ kpi }: { kpi: KpiSpec }) {
  const deltaValue = kpi.delta ? parseFloat(kpi.delta.replace(",", ".")) : 0;
  const good = kpi.invertDelta ? deltaValue <= 0 : deltaValue >= 0;
  return (
    <Col xl={3} md={6} className="mb-3">
      <Card
        className="card-animate mb-0 h-100"
        style={{ borderTop: `3px solid ${kpi.color}` }}
      >
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1 overflow-hidden">
              <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                {kpi.label}
              </p>
            </div>
            <div className="avatar-sm flex-shrink-0">
              <span
                className="avatar-title rounded fs-3"
                style={{ backgroundColor: `${kpi.color}22`, color: kpi.color }}
              >
                <i className={kpi.icon}></i>
              </span>
            </div>
          </div>
          <h4
            className="fs-22 fw-semibold ff-secondary mt-3 mb-2 text-truncate"
            title={kpi.title}
          >
            {kpi.value}
          </h4>
          <p className="fs-12 text-muted mb-0 text-truncate">
            {kpi.delta && (
              <span className={good ? "text-success" : "text-danger"}>
                <i
                  className={`${
                    deltaValue >= 0
                      ? "ri-arrow-right-up-line"
                      : "ri-arrow-right-down-line"
                  } align-middle me-1`}
                ></i>
                {kpi.delta}
              </span>
            )}{" "}
            {kpi.sub}
          </p>
        </CardBody>
      </Card>
    </Col>
  );
}

function ProgressRows({
  rows,
  emptyMessage,
}: {
  rows: { label: string; revenue: number; orders: number; sharePct: number }[];
  emptyMessage: string;
}) {
  if (rows.length === 0) return <EmptyState message={emptyMessage} />;
  const palette = [
    CEO_COLORS.blue,
    CEO_COLORS.orange,
    CEO_COLORS.green,
    CEO_COLORS.purple,
    CEO_COLORS.teal,
    CEO_COLORS.red,
  ];
  return (
    <div>
      {rows.map((row, i) => (
        <div key={`${row.label}-${i}`} className={i > 0 ? "mt-3" : ""}>
          <div className="d-flex justify-content-between align-items-center fs-13 mb-1">
            <span className="fw-medium text-truncate me-2">{row.label}</span>
            <span className="text-muted flex-shrink-0">
              <span className="fw-medium text-body" title={fmtVndFull(row.revenue)}>
                {fmtVndCompact(row.revenue)}
              </span>{" "}
              · {fmtNum(row.orders)} đơn · {fmtPct(row.sharePct)}
            </span>
          </div>
          <Progress
            value={Math.min(Math.max(row.sharePct, 0), 100)}
            style={{ height: 8, backgroundColor: `${palette[i % palette.length]}22` }}
            barStyle={{ backgroundColor: palette[i % palette.length] }}
          />
        </div>
      ))}
    </div>
  );
}

export default function CeoDashboard() {
  const [preset, setPreset] = useState<Preset>(30);
  const [range, setRange] = useState(() => presetRange(30));
  const [channel, setChannel] = useState("");
  const [branchId, setBranchId] = useState("");
  const [data, setData] = useState<CeoDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const requestSeq = useRef(0);

  const rangeError =
    !range.from || !range.to
      ? "Vui lòng chọn đủ ngày bắt đầu và ngày kết thúc."
      : range.from > range.to
        ? "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc."
        : range.to > toDateKey(new Date())
          ? "Ngày kết thúc không được ở tương lai."
          : null;

  const load = useCallback(async () => {
    if (rangeError) return;
    const seq = ++requestSeq.current;
    setRefreshing(true);
    try {
      const result = await getCeoDashboard(ceoOrgId(), {
        from: range.from,
        to: range.to,
        channel: channel || undefined,
        branchId: branchId || undefined,
      });
      if (requestSeq.current !== seq) return;
      setData(result);
      setError(null);
    } catch (e) {
      if (requestSeq.current !== seq) return;
      setError(
        userFacingErrorText(
          e,
          "Không tải được số liệu điều hành, vui lòng thử lại."
        )
      );
    } finally {
      if (requestSeq.current === seq) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [range.from, range.to, channel, branchId, rangeError]);

  useEffect(() => {
    void load();
  }, [load, reloadTick]);

  const applyPreset = (days: 7 | 30 | 90) => {
    setPreset(days);
    setRange(presetRange(days));
  };

  const kpis = useMemo<KpiSpec[]>(() => {
    if (!data) return [];
    const k = data.kpis;
    const prevSub = "so với kỳ trước";
    return [
      {
        label: "Doanh thu gộp",
        icon: "bx bx-dollar-circle",
        color: CEO_COLORS.blue,
        value: fmtVndCompact(k.grossRevenue),
        title: fmtVndFull(k.grossRevenue),
        delta: fmtDeltaPct(k.deltas.grossRevenuePct),
        sub: prevSub,
      },
      {
        label: "Doanh thu thuần",
        icon: "bx bx-wallet",
        color: CEO_COLORS.green,
        value: fmtVndCompact(k.netRevenue),
        title: fmtVndFull(k.netRevenue),
        delta: fmtDeltaPct(k.deltas.netRevenuePct),
        sub: prevSub,
      },
      {
        label: "Lợi nhuận gộp",
        icon: "bx bx-trending-up",
        color: CEO_COLORS.teal,
        value: fmtVndCompact(k.grossProfit),
        title: fmtVndFull(k.grossProfit),
        delta: fmtDeltaPct(k.deltas.grossProfitPct),
        sub: prevSub,
      },
      {
        label: "Chi phí",
        icon: "bx bx-receipt",
        color: CEO_COLORS.orange,
        value: fmtVndCompact(k.expenses),
        title: fmtVndFull(k.expenses),
        delta: fmtDeltaPct(k.deltas.expensesPct),
        invertDelta: true,
        sub: prevSub,
      },
      {
        label: "Tổng đơn hàng",
        icon: "bx bx-shopping-bag",
        color: CEO_COLORS.purple,
        value: fmtNum(k.totalOrders),
        delta: null,
        sub: `Đơn thực tế ${fmtNum(k.actualOrders)} đơn`,
      },
      {
        label: "Đơn thực tế",
        icon: "bx bx-check-shield",
        color: CEO_COLORS.green,
        value: fmtNum(k.actualOrders),
        delta: null,
        sub:
          k.totalOrders > 0
            ? `${fmtPct((k.actualOrders / k.totalOrders) * 100)} tổng đơn`
            : "Chưa có đơn trong kỳ",
      },
      {
        label: "Tỷ lệ hủy / hoàn",
        icon: "bx bx-undo",
        color: CEO_COLORS.red,
        value: fmtPct(k.cancelRefundRate),
        delta: fmtDeltaPoints(k.deltas.cancelRefundRatePoints),
        invertDelta: true,
        sub: `${fmtNum(k.cancelledOrders)} hủy · ${fmtNum(k.returnedOrders)} hoàn`,
      },
      {
        label: "Giá trị đơn TB",
        icon: "bx bx-cart",
        color: CEO_COLORS.blue,
        value: fmtVndCompact(k.aov),
        title: fmtVndFull(k.aov),
        delta: null,
        sub: "Giá trị trung bình mỗi đơn",
      },
    ];
  }, [data]);

  const isEmpty =
    !!data && data.kpis.totalOrders === 0 && data.kpis.grossRevenue === 0;
  const today = toDateKey(new Date());

  const costRows = data
    ? [
        { label: "Giá vốn hàng bán", value: data.costStructure.cogs, color: CEO_COLORS.blue },
        { label: "Phí sàn", value: data.costStructure.platformFees, color: CEO_COLORS.orange },
        { label: "Hoa hồng tiếp thị liên kết", value: data.costStructure.affiliateCommission, color: CEO_COLORS.purple },
        { label: "Chi phí quảng cáo", value: data.costStructure.adsCost, color: CEO_COLORS.red },
        { label: "Chi phí vận chuyển", value: data.costStructure.shippingCost, color: CEO_COLORS.teal },
      ]
    : [];
  const costTotal = costRows.reduce((sum, r) => sum + Math.max(r.value, 0), 0);
  const costMax = Math.max(...costRows.map(r => r.value), 0);

  const actionItems = data
    ? [
        {
          label: "Doanh thu đơn bị hủy cần rà soát",
          value: fmtVndCompact(data.actionQueue.cancelledRevenue),
          title: fmtVndFull(data.actionQueue.cancelledRevenue),
          raw: data.actionQueue.cancelledRevenue,
          icon: "ri-close-circle-line",
          color: CEO_COLORS.red,
          href: "/modules/omnichannel/orders",
          linkLabel: "Xem đơn đa kênh",
        },
        {
          label: "Đơn chưa đối soát",
          value: `${fmtNum(data.actionQueue.unsettledOrders)} đơn`,
          title: undefined,
          raw: data.actionQueue.unsettledOrders,
          icon: "ri-scales-3-line",
          color: CEO_COLORS.orange,
          href: "/modules/finance-receivables/omnichannel",
          linkLabel: "Đối soát đa kênh",
        },
        {
          label: "SKU bán ra chưa có giá vốn",
          value: `${fmtNum(data.actionQueue.skuMissingCost)} SKU`,
          title: undefined,
          raw: data.actionQueue.skuMissingCost,
          icon: "ri-price-tag-3-line",
          color: CEO_COLORS.purple,
          href: "/modules/catalog/products",
          linkLabel: "Bổ sung giá vốn",
        },
        {
          label: "Hoàn tiền chờ xử lý",
          value: fmtVndCompact(data.actionQueue.refundAmount),
          title: fmtVndFull(data.actionQueue.refundAmount),
          raw: data.actionQueue.refundAmount,
          icon: "ri-refund-2-line",
          color: CEO_COLORS.blue,
          href: "/modules/finance-receivables/payments",
          linkLabel: "Xử lý hoàn tiền",
        },
        {
          label: "Chi phí quảng cáo chưa gắn chiến dịch",
          value: fmtVndCompact(data.actionQueue.adsUnassigned),
          title: fmtVndFull(data.actionQueue.adsUnassigned),
          raw: data.actionQueue.adsUnassigned,
          icon: "ri-advertisement-line",
          color: CEO_COLORS.teal,
          href: "/modules/marketing-automation/campaigns",
          linkLabel: "Gắn chiến dịch",
        },
      ]
    : [];

  const ratioItems = data
    ? [
        { label: "Lợi nhuận gộp / Doanh thu thuần", value: data.ratios.grossProfitOnNetPct, color: CEO_COLORS.green },
        { label: "Chi phí / Doanh thu thuần", value: data.ratios.expensesOnNetPct, color: CEO_COLORS.orange },
        { label: "Phí sàn / Doanh thu", value: data.ratios.platformFeePct, color: CEO_COLORS.purple },
        { label: "Tỷ lệ hủy / hoàn", value: data.ratios.cancelRefundRate, color: CEO_COLORS.red },
        { label: "Hoa hồng liên kết / Doanh thu", value: data.ratios.affiliatePct, color: CEO_COLORS.blue },
        { label: "Giá vốn / Doanh thu", value: data.ratios.cogsPct, color: CEO_COLORS.teal },
      ]
    : [];

  return (
    <React.Fragment>
      {/* Header + filters */}
      <Card
        className="mb-3 border-0"
        style={{
          background:
            "linear-gradient(120deg, #0f1e3d 0%, #173a6b 55%, #1d4e89 100%)",
          color: "#fff",
        }}
      >
        <CardBody>
          <Row className="align-items-center g-3">
            <Col xl={4} lg={12}>
              <h4 className="mb-1 text-white">
                <i className="ri-dashboard-3-line me-2 align-middle"></i>
                Bảng điều hành CEO
              </h4>
              <p className="mb-0 fs-13" style={{ color: "#b9cbe8" }}>
                Kinh doanh đa kênh · {fmtDateVN(range.from)} –{" "}
                {fmtDateVN(range.to)}
                {data?.previousRange.from &&
                  ` · kỳ trước ${fmtDateVN(data.previousRange.from)} – ${fmtDateVN(data.previousRange.to)}`}
              </p>
            </Col>
            <Col xl={8} lg={12}>
              <div className="d-flex flex-wrap gap-2 justify-content-xl-end align-items-end">
                <div>
                  <Label className="fs-12 mb-1" style={{ color: "#b9cbe8" }}>
                    Khoảng thời gian
                  </Label>
                  <div>
                    <ButtonGroup size="sm">
                      {([7, 30, 90] as const).map(days => (
                        <Button
                          key={days}
                          color={preset === days ? "warning" : "light"}
                          onClick={() => applyPreset(days)}
                        >
                          {days} ngày
                        </Button>
                      ))}
                      <Button
                        color={preset === "custom" ? "warning" : "light"}
                        onClick={() => setPreset("custom")}
                      >
                        Tùy chọn
                      </Button>
                    </ButtonGroup>
                  </div>
                </div>
                {preset === "custom" && (
                  <React.Fragment>
                    <div>
                      <Label className="fs-12 mb-1" style={{ color: "#b9cbe8" }}>
                        Từ ngày
                      </Label>
                      <Input
                        type="date"
                        bsSize="sm"
                        max={today}
                        value={range.from}
                        invalid={!!rangeError}
                        onChange={e =>
                          setRange(r => ({ ...r, from: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <Label className="fs-12 mb-1" style={{ color: "#b9cbe8" }}>
                        Đến ngày
                      </Label>
                      <Input
                        type="date"
                        bsSize="sm"
                        max={today}
                        value={range.to}
                        invalid={!!rangeError}
                        onChange={e =>
                          setRange(r => ({ ...r, to: e.target.value }))
                        }
                      />
                    </div>
                  </React.Fragment>
                )}
                <div>
                  <Label className="fs-12 mb-1" style={{ color: "#b9cbe8" }}>
                    Kênh bán
                  </Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={channel}
                    onChange={e => setChannel(e.target.value)}
                    style={{ minWidth: 150 }}
                  >
                    <option value="">Tất cả kênh</option>
                    {(data?.filters.channels ?? []).map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Input>
                </div>
                <div>
                  <Label className="fs-12 mb-1" style={{ color: "#b9cbe8" }}>
                    Chi nhánh / cửa hàng
                  </Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={branchId}
                    onChange={e => setBranchId(e.target.value)}
                    style={{ minWidth: 170 }}
                  >
                    <option value="">Tất cả chi nhánh</option>
                    {(data?.filters.branches ?? []).map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Input>
                </div>
                <Button
                  color="light"
                  size="sm"
                  disabled={refreshing || !!rangeError}
                  onClick={() => setReloadTick(t => t + 1)}
                >
                  {refreshing ? (
                    <Spinner size="sm" className="me-1" />
                  ) : (
                    <i className="ri-refresh-line me-1 align-middle"></i>
                  )}
                  Làm mới
                </Button>
              </div>
              {preset === "custom" && rangeError && (
                <p className="fs-12 mb-0 mt-2 text-end" style={{ color: "#ffb4a2" }}>
                  <i className="ri-error-warning-line me-1 align-middle"></i>
                  {rangeError}
                </p>
              )}
            </Col>
          </Row>
        </CardBody>
      </Card>

      {loading && !data ? (
        <DashboardSkeleton />
      ) : error && !data ? (
        <Alert color="danger" className="d-flex align-items-center gap-2">
          <i className="ri-error-warning-line fs-18"></i>
          <span className="flex-grow-1">{error}</span>
          <Button color="danger" size="sm" onClick={() => setReloadTick(t => t + 1)}>
            Thử lại
          </Button>
        </Alert>
      ) : data ? (
        <div style={refreshing ? { opacity: 0.6 } : undefined}>
          {error && (
            <Alert color="warning" className="py-2">
              <i className="ri-error-warning-line me-1 align-middle"></i>
              {error} Đang hiển thị số liệu lần tải trước.
            </Alert>
          )}
          {isEmpty && (
            <Alert color="info" className="py-2">
              <i className="ri-information-line me-1 align-middle"></i>
              Chưa có đơn hàng nào trong khoảng thời gian đã chọn. {SEED_HINT}
            </Alert>
          )}

          {/* KPI cards */}
          <Row>
            {kpis.map(kpi => (
              <KpiCard key={kpi.label} kpi={kpi} />
            ))}
          </Row>

          {/* Composition donut + revenue/orders time series */}
          <Row>
            <Col xl={4} className="mb-3">
              <SectionCard title="Cơ cấu doanh thu" icon="ri-pie-chart-2-line">
                {data.composition.netRevenue +
                  data.composition.cancelledRevenue +
                  data.composition.refundAmount <=
                0 ? (
                  <EmptyState message="Chưa có doanh thu trong kỳ để phân tích cơ cấu." />
                ) : (
                  <CompositionDonut composition={data.composition} />
                )}
              </SectionCard>
            </Col>
            <Col xl={8} className="mb-3">
              <SectionCard
                title="Doanh thu & đơn hàng theo ngày"
                icon="ri-bar-chart-grouped-line"
                linkHref="/modules/reporting-alerts/revenue"
                linkLabel="Phân tích doanh thu"
              >
                {data.timeSeries.length === 0 ||
                data.timeSeries.every(p => p.orders === 0 && p.grossRevenue === 0) ? (
                  <EmptyState message="Chưa có doanh thu theo ngày trong kỳ đã chọn." />
                ) : (
                  <RevenueOrdersMixed points={data.timeSeries} />
                )}
              </SectionCard>
            </Col>
          </Row>

          {/* Channel / store mix + cost structure */}
          <Row>
            <Col xl={4} md={6} className="mb-3">
              <SectionCard
                title="Doanh thu theo kênh"
                icon="ri-store-2-line"
                linkHref="/modules/omnichannel/channels"
                linkLabel="Quản lý kênh"
              >
                <ProgressRows
                  rows={data.byChannel.map(row => ({
                    label: channelLabel(row.channel),
                    revenue: row.revenue,
                    orders: row.orders,
                    sharePct: row.sharePct,
                  }))}
                  emptyMessage="Chưa có doanh thu theo kênh trong kỳ."
                />
              </SectionCard>
            </Col>
            <Col xl={4} md={6} className="mb-3">
              <SectionCard title="Doanh thu theo cửa hàng" icon="ri-shop-line">
                <ProgressRows
                  rows={data.byStore.map(row => ({
                    label: row.store,
                    revenue: row.revenue,
                    orders: row.orders,
                    sharePct: row.sharePct,
                  }))}
                  emptyMessage="Chưa có doanh thu theo cửa hàng trong kỳ."
                />
              </SectionCard>
            </Col>
            <Col xl={4} className="mb-3">
              <SectionCard
                title="Cơ cấu chi phí"
                icon="ri-money-dollar-circle-line"
                linkHref="/modules/accounting/ledger"
                linkLabel="Sổ kế toán"
              >
                {costTotal <= 0 ? (
                  <EmptyState message="Chưa ghi nhận chi phí trong kỳ." />
                ) : (
                  <div>
                    {costRows.map((row, i) => (
                      <div key={row.label} className={i > 0 ? "mt-3" : ""}>
                        <div className="d-flex justify-content-between align-items-center fs-13 mb-1">
                          <span className="fw-medium text-truncate me-2">
                            {row.label}
                          </span>
                          <span className="text-muted flex-shrink-0">
                            <span
                              className="fw-medium text-body"
                              title={fmtVndFull(row.value)}
                            >
                              {fmtVndCompact(row.value)}
                            </span>{" "}
                            · {fmtPct((Math.max(row.value, 0) / costTotal) * 100)}
                          </span>
                        </div>
                        <Progress
                          value={costMax > 0 ? (Math.max(row.value, 0) / costMax) * 100 : 0}
                          style={{ height: 8, backgroundColor: `${row.color}22` }}
                          barStyle={{ backgroundColor: row.color }}
                        />
                      </div>
                    ))}
                    <p className="text-muted fs-12 mt-3 mb-0">
                      Tổng chi phí cơ cấu:{" "}
                      <span className="fw-medium text-body" title={fmtVndFull(costTotal)}>
                        {fmtVndCompact(costTotal)}
                      </span>
                    </p>
                  </div>
                )}
              </SectionCard>
            </Col>
          </Row>

          {/* Order summary + action queue */}
          <Row>
            <Col xl={4} md={6} className="mb-3">
              <SectionCard
                title="Tổng kết đơn hàng"
                icon="ri-file-list-3-line"
                linkHref="/modules/omnichannel/orders"
                linkLabel="Xem đơn hàng"
              >
                {data.orderSummary.total === 0 ? (
                  <EmptyState message="Chưa có đơn hàng nào trong kỳ." />
                ) : (
                  <div>
                    {[
                      { label: "Tổng đơn", value: data.orderSummary.total, color: "primary" },
                      { label: "Đơn thực tế", value: data.orderSummary.actual, color: "success" },
                      { label: "Đơn bị hủy", value: data.orderSummary.cancelled, color: "danger" },
                      { label: "Đơn hoàn / trả", value: data.orderSummary.returned, color: "warning" },
                    ].map(row => (
                      <div
                        key={row.label}
                        className="d-flex justify-content-between align-items-center py-2 border-bottom fs-13"
                      >
                        <span>{row.label}</span>
                        <span>
                          <Badge color={row.color} className={`bg-${row.color}-subtle text-${row.color} me-2`}>
                            {fmtPct((row.value / data.orderSummary.total) * 100)}
                          </Badge>
                          <span className="fw-semibold">{fmtNum(row.value)} đơn</span>
                        </span>
                      </div>
                    ))}
                    <div className="d-flex justify-content-between align-items-center py-2 fs-13">
                      <span>Giá trị đơn trung bình</span>
                      <span className="fw-semibold" title={fmtVndFull(data.orderSummary.aov)}>
                        {fmtVndCompact(data.orderSummary.aov)}
                      </span>
                    </div>
                  </div>
                )}
              </SectionCard>
            </Col>
            <Col xl={8} md={6} className="mb-3">
              <SectionCard title="Việc cần xử lý ngay" icon="ri-alarm-warning-line">
                {actionItems.every(item => item.raw <= 0) ? (
                  <div className="text-center text-muted py-4">
                    <i className="ri-checkbox-circle-line fs-24 d-block mb-2 text-success"></i>
                    <p className="mb-0">
                      Không có việc tồn đọng trong kỳ: đối soát, hoàn tiền và
                      giá vốn đều đã xử lý.
                    </p>
                  </div>
                ) : (
                  <div>
                    {actionItems.map((item, i) => (
                      <div
                        key={item.label}
                        className={`d-flex align-items-center gap-3 py-2 ${i < actionItems.length - 1 ? "border-bottom" : ""}`}
                      >
                        <span className="avatar-sm flex-shrink-0">
                          <span
                            className="avatar-title rounded fs-18"
                            style={{
                              backgroundColor: `${item.color}22`,
                              color: item.color,
                            }}
                          >
                            <i className={item.icon}></i>
                          </span>
                        </span>
                        <div className="flex-grow-1 overflow-hidden">
                          <p className="mb-0 fs-13 fw-medium text-truncate">
                            {item.label}
                          </p>
                          <p
                            className={`mb-0 fs-12 ${item.raw > 0 ? "text-danger" : "text-muted"}`}
                            title={item.title}
                          >
                            {item.raw > 0 ? item.value : "Đã xử lý xong"}
                          </p>
                        </div>
                        <Link
                          href={item.href}
                          className="btn btn-soft-primary btn-sm flex-shrink-0"
                        >
                          {item.linkLabel}
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </Col>
          </Row>

          {/* Bottom ratio strip */}
          <Card className="mb-3">
            <CardBody className="py-3">
              <Row className="g-3 text-center">
                {ratioItems.map(ratio => (
                  <Col key={ratio.label} xl={2} md={4} xs={6}>
                    <p
                      className="fs-20 fw-semibold ff-secondary mb-1"
                      style={{ color: ratio.color }}
                    >
                      {fmtPct(ratio.value)}
                    </p>
                    <p className="text-muted fs-12 mb-0">{ratio.label}</p>
                  </Col>
                ))}
              </Row>
            </CardBody>
          </Card>
        </div>
      ) : null}
    </React.Fragment>
  );
}
