"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
import { useTranslation } from "react-i18next";

// ─────────────────────────────────────────────────────────────────────────────
// MER CEO dashboard (admin home) — dark CEO ecommerce multichannel
// layout built from Velzon views/components (template_admin
// DashboardEcommerce card-animate stat widgets, ApexCharts cards,
// progress-list widgets) with MER espresso/wood/gold accent colors. Every number comes
// from GET /executive/ceo-dashboard for the selected range/channel/
// branch; loading shows skeletons, failures a Vietnamese error with
// retry, and an empty range an honest empty state. No ids, codes or
// technical strings are rendered.
// ─────────────────────────────────────────────────────────────────────────────

const SEED_HINT_KEY = "mer.ceo.seedHint";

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
  const { t } = useTranslation();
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
              {linkLabel ?? t("mer.common.viewAll")}
            </Link>
          </div>
        )}
      </CardHeader>
      <CardBody>{children}</CardBody>
    </Card>
  );
}

function EmptyState({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <div className="text-center text-muted py-4">
      <i className="ri-inbox-line fs-24 d-block mb-2"></i>
      <p className="mb-1">{message}</p>
      <p className="fs-12 mb-0">{t(SEED_HINT_KEY)}</p>
    </div>
  );
}

/** Velzon placeholder skeleton while the first load is in flight. */
function DashboardSkeleton() {
  const { t } = useTranslation();
  return (
    <div aria-busy="true" aria-label={t("mer.ceo.loadingAria")}>
      <Row className="g-3 mb-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <Col key={i} xl={3} md={6} sm={6} className="d-flex">
            <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
              <CardBody>
                <p className="placeholder-glow mb-2">
                  <span className="placeholder col-6"></span>
                </p>
                <p className="placeholder-glow mb-2">
                  <span
                    className="placeholder col-8"
                    style={{ height: 26 }}
                  ></span>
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
                <span
                  className="placeholder col-12"
                  style={{ height: 260 }}
                ></span>
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={8} className="mb-3">
          <Card className="mb-0 h-100">
            <CardBody>
              <p className="placeholder-glow mb-0">
                <span
                  className="placeholder col-12"
                  style={{ height: 260 }}
                ></span>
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
  // Gold is a graphic accent; the icon glyph itself uses bronze so it
  // stays readable on the pale gold tint (contrast >= 4.5:1).
  const iconColor = kpi.color === CEO_COLORS.gold ? CEO_COLORS.bronze : kpi.color;
  const deltaValue = kpi.delta ? parseFloat(kpi.delta.replace(",", ".")) : 0;
  const good = kpi.invertDelta ? deltaValue <= 0 : deltaValue >= 0;
  return (
    <Col xl={3} md={6} sm={6} className="d-flex">
      <Card
        className="card-animate mer-kpi-card h-100 w-100 mb-0"
        style={{ borderTop: `3px solid ${kpi.color}` }}
      >
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1 overflow-hidden">
              <p
                className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                title={kpi.label}
              >
                {kpi.label}
              </p>
              <h4
                className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value"
                title={kpi.title ?? kpi.value}
              >
                {kpi.value}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                {kpi.delta || kpi.sub ? (
                  <React.Fragment>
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
                  </React.Fragment>
                ) : (
                  "\u00a0"
                )}
              </p>
            </div>
            <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
              <span
                className="avatar-title rounded fs-3"
                style={{ backgroundColor: `${kpi.color}22`, color: iconColor }}
              >
                <i className={kpi.icon}></i>
              </span>
            </div>
          </div>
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
  const { t } = useTranslation();
  if (rows.length === 0) return <EmptyState message={emptyMessage} />;
  const palette = [
    CEO_COLORS.wood,
    CEO_COLORS.gold,
    CEO_COLORS.green,
    CEO_COLORS.clay,
    CEO_COLORS.bronze,
    CEO_COLORS.red,
  ];
  return (
    <div>
      {rows.map((row, i) => (
        <div key={`${row.label}-${i}`} className={i > 0 ? "mt-3" : ""}>
          <div className="d-flex justify-content-between align-items-center fs-13 mb-1">
            <span className="fw-medium me-2" style={{ flex: "1 1 7rem", minWidth: 0 }}>{row.label}</span>
            <span className="text-muted flex-shrink-0">
              <span
                className="fw-medium text-body"
                title={fmtVndFull(row.revenue)}
              >
                {fmtVndCompact(row.revenue)}
              </span>{" "}
              · {t("mer.ceo.ordersUnit", { value: fmtNum(row.orders) })} ·{" "}
              {fmtPct(row.sharePct)}
            </span>
          </div>
          <Progress
            value={Math.min(Math.max(row.sharePct, 0), 100)}
            style={{
              height: 8,
              backgroundColor: `${palette[i % palette.length]}22`,
            }}
            barStyle={{ backgroundColor: palette[i % palette.length] }}
          />
        </div>
      ))}
    </div>
  );
}

export default function CeoDashboard() {
  const { t, i18n } = useTranslation();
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
      ? t("mer.ceo.rangeMissing")
      : range.from > range.to
        ? t("mer.ceo.rangeOrder")
        : range.to > toDateKey(new Date())
          ? t("mer.ceo.rangeFuture")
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
      setError(userFacingErrorText(e, t("mer.ceo.loadFailed")));
    } finally {
      if (requestSeq.current === seq) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [range.from, range.to, channel, branchId, rangeError, t]);

  useEffect(() => {
    void load();
  }, [load, reloadTick, i18n.language]);

  const applyPreset = (days: 7 | 30 | 90) => {
    setPreset(days);
    setRange(presetRange(days));
  };

  const kpis = useMemo<KpiSpec[]>(() => {
    if (!data) return [];
    const k = data.kpis;
    const prevSub = t("mer.ceo.vsPrevious");
    return [
      {
        label: t("mer.ceo.kpi.grossRevenue"),
        icon: "bx bx-bar-chart-alt-2",
        color: CEO_COLORS.gold,
        value: fmtVndCompact(k.grossRevenue),
        title: fmtVndFull(k.grossRevenue),
        delta: fmtDeltaPct(k.deltas.grossRevenuePct),
        sub: prevSub,
      },
      {
        label: t("mer.ceo.kpi.grossProfit"),
        icon: "bx bx-trending-up",
        color: CEO_COLORS.bronze,
        value: fmtVndCompact(k.grossProfit),
        title: fmtVndFull(k.grossProfit),
        delta: fmtDeltaPct(k.deltas.grossProfitPct),
        sub: prevSub,
      },
      {
        label: t("mer.ceo.kpi.expenses"),
        icon: "bx bx-receipt",
        color: CEO_COLORS.clay,
        value: fmtVndCompact(k.expenses),
        title: fmtVndFull(k.expenses),
        delta: fmtDeltaPct(k.deltas.expensesPct),
        invertDelta: true,
        sub: prevSub,
      },
      {
        label: t("mer.ceo.kpi.netRevenue"),
        icon: "bx bx-wallet",
        color: CEO_COLORS.green,
        value: fmtVndCompact(k.netRevenue),
        title: fmtVndFull(k.netRevenue),
        delta: fmtDeltaPct(k.deltas.netRevenuePct),
        sub: prevSub,
      },
      {
        label: t("mer.ceo.kpi.totalOrders"),
        icon: "bx bx-shopping-bag",
        color: CEO_COLORS.gold,
        value: fmtNum(k.totalOrders),
        delta: fmtDeltaPct(k.deltas.totalOrdersPct),
        sub: t("mer.ceo.aovSub") + " " + fmtVndCompact(k.aov),
      },
      {
        label: t("mer.ceo.kpi.actualOrders"),
        icon: "bx bx-check-shield",
        color: CEO_COLORS.green,
        value: fmtNum(k.actualOrders),
        delta: fmtDeltaPct(k.deltas.actualOrdersPct),
        sub:
          k.totalOrders > 0
            ? t("mer.ceo.ofTotalOrders", {
                pct: fmtPct((k.actualOrders / k.totalOrders) * 100),
              })
            : t("mer.ceo.noOrdersInPeriod"),
      },
      {
        label: t("mer.ceo.summary.cancelled"),
        icon: "bx bx-undo",
        color: CEO_COLORS.red,
        value: fmtNum(k.cancelledOrders),
        delta: fmtDeltaPct(k.deltas.cancelledOrdersPct),
        invertDelta: true,
        sub: t("mer.ceo.summary.returned") + " " + fmtNum(k.returnedOrders),
      },
      {
        label: t("mer.ceo.kpi.cancelRefundRate"),
        icon: "bx bx-pie-chart-alt-2",
        color: CEO_COLORS.clay,
        value: fmtPct(k.cancelRefundRate),
        delta: fmtDeltaPoints(k.deltas.cancelRefundRatePoints),
        invertDelta: true,
        sub: prevSub,
      },
    ];
  }, [data, t]);

  const isEmpty =
    !!data && data.kpis.totalOrders === 0 && data.kpis.grossRevenue === 0;
  const today = toDateKey(new Date());

  const costRows = data
    ? [
        {
          label: t("mer.ceo.cost.cogs"),
          value: data.costStructure.cogs,
          color: CEO_COLORS.wood,
        },
        {
          label: t("mer.ceo.cost.platformFees"),
          value: data.costStructure.platformFees,
          color: CEO_COLORS.gold,
        },
        {
          label: t("mer.ceo.cost.affiliate"),
          value: data.costStructure.affiliateCommission,
          color: CEO_COLORS.clay,
        },
        {
          label: t("mer.ceo.cost.ads"),
          value: data.costStructure.adsCost,
          color: CEO_COLORS.red,
        },
        {
          label: t("mer.ceo.cost.shipping"),
          value: data.costStructure.shippingCost,
          color: CEO_COLORS.bronze,
        },
      ]
    : [];
  const costTotal = costRows.reduce((sum, r) => sum + Math.max(r.value, 0), 0);
  const costMax = Math.max(...costRows.map(r => r.value), 0);

  const actionItems = data
    ? [
        {
          label: t("mer.ceo.action.cancelledRevenue"),
          value: fmtVndCompact(data.actionQueue.cancelledRevenue),
          title: fmtVndFull(data.actionQueue.cancelledRevenue),
          raw: data.actionQueue.cancelledRevenue,
          icon: "ri-close-circle-line",
          color: CEO_COLORS.red,
          href: "/modules/omnichannel/orders",
          linkLabel: t("mer.ceo.action.viewOmnichannelOrders"),
        },
        {
          label: t("mer.ceo.summary.cancelled"),
          value: t("mer.ceo.ordersUnit", {
            value: fmtNum(data.actionQueue.cancelledOrders ?? data.kpis.cancelledOrders),
          }),
          title: undefined,
          raw: data.actionQueue.cancelledOrders ?? data.kpis.cancelledOrders,
          icon: "ri-close-circle-line",
          color: CEO_COLORS.red,
          href: "/modules/commerce-orders/orders",
          linkLabel: t("mer.ceo.viewOrders"),
        },
        {
          label: t("mer.ceo.action.unsettled"),
          value: t("mer.ceo.ordersUnit", {
            value: fmtNum(data.actionQueue.unsettledOrders),
          }),
          title: undefined,
          raw: data.actionQueue.unsettledOrders,
          icon: "ri-scales-3-line",
          color: CEO_COLORS.gold,
          href: "/modules/finance-receivables/omnichannel",
          linkLabel: t("mer.ceo.action.reconcileOmnichannel"),
        },
        {
          label: t("mer.ceo.action.skuMissingCost"),
          value: `${fmtNum(data.actionQueue.skuMissingCost)} SKU`,
          title: undefined,
          raw: data.actionQueue.skuMissingCost,
          icon: "ri-price-tag-3-line",
          color: CEO_COLORS.clay,
          href: "/modules/catalog/products",
          linkLabel: t("mer.ceo.action.addCost"),
        },
        {
          label: t("mer.ceo.action.refundPending"),
          value: fmtVndCompact(data.actionQueue.refundAmount),
          title: fmtVndFull(data.actionQueue.refundAmount),
          raw: data.actionQueue.refundAmount,
          icon: "ri-refund-2-line",
          color: CEO_COLORS.wood,
          href: "/modules/finance-receivables/payments",
          linkLabel: t("mer.ceo.action.processRefunds"),
        },
        {
          label: t("mer.ceo.action.adsUnassigned"),
          value: fmtVndCompact(data.actionQueue.adsUnassigned),
          title: fmtVndFull(data.actionQueue.adsUnassigned),
          raw: data.actionQueue.adsUnassigned,
          icon: "ri-advertisement-line",
          color: CEO_COLORS.bronze,
          href: "/modules/marketing-automation/campaigns",
          linkLabel: t("mer.ceo.action.linkCampaign"),
        },
      ]
    : [];

  const ratioItems = data
    ? [
        {
          label: t("mer.ceo.ratio.grossProfitOnNet"),
          value: data.ratios.grossProfitOnNetPct,
          color: CEO_COLORS.green,
        },
        {
          label: t("mer.ceo.ratio.expensesOnNet"),
          value: data.ratios.expensesOnNetPct,
          color: CEO_COLORS.gold,
        },
        {
          label: t("mer.ceo.ratio.platformFee"),
          value: data.ratios.platformFeePct,
          color: CEO_COLORS.clay,
        },
        {
          label: t("mer.ceo.kpi.cancelRefundRate"),
          value: data.ratios.cancelRefundRate,
          color: CEO_COLORS.red,
        },
        {
          label: t("mer.ceo.ratio.affiliate"),
          value: data.ratios.affiliatePct,
          color: CEO_COLORS.wood,
        },
        {
          label: t("mer.ceo.ratio.cogs"),
          value: data.ratios.cogsPct,
          color: CEO_COLORS.bronze,
        },
      ]
    : [];

  const exportCsv = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      [t("mer.ceo.reportTitle"), `${range.from} - ${range.to}`],
      [t("mer.ceo.kpi.grossRevenue"), data.kpis.grossRevenue],
      [t("mer.ceo.kpi.grossProfit"), data.kpis.grossProfit],
      [t("mer.ceo.kpi.expenses"), data.kpis.expenses],
      [t("mer.ceo.kpi.netRevenue"), data.kpis.netRevenue],
      [t("mer.ceo.kpi.totalOrders"), data.kpis.totalOrders],
      [t("mer.ceo.kpi.actualOrders"), data.kpis.actualOrders],
      [t("mer.ceo.summary.cancelled"), data.kpis.cancelledOrders],
      [t("mer.ceo.kpi.cancelRefundRate"), data.kpis.cancelRefundRate],
      [],
      [t("mer.ceo.revenueByChannel"), t("mer.ceo.kpi.netRevenue"), t("mer.dashboard.chart.orders"), "%"],
      ...data.byChannel.map(r => [channelLabel(r.channel), r.revenue, r.orders, r.sharePct]),
      [],
      [t("mer.ceo.revenueOrdersByDay"), t("mer.ceo.kpi.grossRevenue"), t("mer.dashboard.chart.orders")],
      ...data.timeSeries.map(r => [r.date, r.grossRevenue, r.orders]),
    ];
    const csv = rows
      .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(
      new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `mer-ceo-${range.from}-${range.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const overviewNav = [
    { label: t("mer.ceo.nav.ceo"), href: "/dashboard", icon: "ri-dashboard-3-line" },
    { label: t("mer.ceo.nav.finance"), href: "/modules/accounting/ledger", icon: "ri-bank-line" },
    { label: t("mer.ceo.nav.customers"), href: "/modules/customer-crm/customers", icon: "ri-team-line" },
    { label: t("mer.ceo.nav.products"), href: "/modules/catalog/products", icon: "ri-box-3-line" },
    { label: t("mer.ceo.nav.sales"), href: "/modules/omnichannel/orders", icon: "ri-shopping-cart-line" },
    { label: t("mer.ceo.nav.marketing"), href: "/modules/marketing-automation/campaigns", icon: "ri-megaphone-line" },
    { label: t("mer.ceo.nav.warehouse"), href: "/modules/catalog-inventory/warehouses", icon: "ri-store-2-line" },
    { label: t("mer.ceo.nav.shipping"), href: "/modules/logistics-fulfilment/shipments", icon: "ri-truck-line" },
    { label: t("mer.ceo.nav.returns"), href: "/modules/customer-self-service/returns", icon: "ri-arrow-go-back-line" },
    { label: t("mer.ceo.nav.customReports"), href: "/modules/reporting-alerts/reports", icon: "ri-file-chart-line" },
  ];
  const utilityNav = [
    { label: t("mer.ceo.nav.alerts"), href: "/modules/reporting-alerts/alerts", icon: "ri-notification-3-line" },
    { label: t("mer.ceo.nav.notes"), href: "/modules/executive-workspace/action-items", icon: "ri-sticky-note-line" },
    { label: t("mer.ceo.nav.settings"), href: "/modules/mer-platform/settings", icon: "ri-settings-3-line" },
  ];

  return (
    <div className="mer-ceo-board mb-3">
      {/* Header + filters */}
      <Card
        className="mb-3 border-0"
        style={{
          background:
            "linear-gradient(120deg, #17100a 0%, #3b2416 55%, #5a3418 100%)",
          color: "#fff",
        }}
      >
        <CardBody>
          <Row className="align-items-center g-3">
            <Col xl={4} lg={12}>
              <p
                className="mb-1 fs-11 fw-semibold text-uppercase"
                style={{ color: "#e8c98a", letterSpacing: "0.08em" }}
              >
                {t("mer.ceo.reportTitle")}
              </p>
              <h4 className="mb-1 text-white">
                <i className="ri-dashboard-3-line me-2 align-middle"></i>
                {t("mer.dashboard.title")}
              </h4>
              <p className="mb-0 fs-13" style={{ color: "#f3e3c2" }}>
                {t("mer.ceo.subtitle", {
                  from: fmtDateVN(range.from),
                  to: fmtDateVN(range.to),
                })}
                {data?.previousRange.from &&
                  t("mer.ceo.previousRange", {
                    from: fmtDateVN(data.previousRange.from),
                    to: fmtDateVN(data.previousRange.to),
                  })}
              </p>
            </Col>
            <Col xl={8} lg={12}>
              <div className="d-flex flex-wrap gap-2 justify-content-xl-end align-items-end">
                <div>
                  <Label className="fs-12 mb-1" style={{ color: "#f3e3c2" }}>
                    {t("mer.ceo.dateRange")}
                  </Label>
                  <div>
                    <ButtonGroup size="sm">
                      {([7, 30, 90] as const).map(days => (
                        <Button
                          key={days}
                          color={preset === days ? "warning" : "light"}
                          onClick={() => applyPreset(days)}
                        >
                          {t("mer.ceo.daysCount", { days })}
                        </Button>
                      ))}
                      <Button
                        color={preset === "custom" ? "warning" : "light"}
                        onClick={() => setPreset("custom")}
                      >
                        {t("mer.ceo.custom")}
                      </Button>
                    </ButtonGroup>
                  </div>
                </div>
                {preset === "custom" && (
                  <React.Fragment>
                    <div>
                      <Label
                        className="fs-12 mb-1"
                        style={{ color: "#f3e3c2" }}
                      >
                        {t("mer.ceo.fromDate")}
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
                      <Label
                        className="fs-12 mb-1"
                        style={{ color: "#f3e3c2" }}
                      >
                        {t("mer.ceo.toDate")}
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
                  <Label className="fs-12 mb-1" style={{ color: "#f3e3c2" }}>
                    {t("mer.ceo.salesChannel")}
                  </Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={channel}
                    onChange={e => setChannel(e.target.value)}
                    style={{ minWidth: 150 }}
                  >
                    <option value="">{t("mer.ceo.allChannels")}</option>
                    {(data?.filters.channels ?? []).map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Input>
                </div>
                <div>
                  <Label className="fs-12 mb-1" style={{ color: "#f3e3c2" }}>
                    {t("mer.ceo.branchStore")}
                  </Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={branchId}
                    onChange={e => setBranchId(e.target.value)}
                    style={{ minWidth: 170 }}
                  >
                    <option value="">{t("mer.ceo.allBranches")}</option>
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
                  {t("mer.common.refresh")}
                </Button>
              </div>
              {preset === "custom" && rangeError && (
                <p
                  className="fs-12 mb-0 mt-2 text-end"
                  style={{ color: "#f3d894" }}
                >
                  <i className="ri-error-warning-line me-1 align-middle"></i>
                  {rangeError}
                </p>
              )}
            </Col>
          </Row>
        </CardBody>
      </Card>

      <div className="mer-ceo-nav d-flex flex-wrap gap-2 mb-3" aria-label={t("mer.ceo.nav.overview")}>
        {overviewNav.map(item => (
          <Link key={item.href + item.label} href={item.href} className="btn btn-soft-primary btn-sm">
            <i className={`${item.icon} me-1 align-middle`}></i>
            {item.label}
          </Link>
        ))}
        <span className="flex-grow-1"></span>
        {utilityNav.map(item => (
          <Link key={item.href} href={item.href} className="btn btn-soft-primary btn-sm">
            <i className={`${item.icon} me-1 align-middle`}></i>
            {item.label}
          </Link>
        ))}
        <Button color="warning" size="sm" disabled={!data} onClick={exportCsv}>
          <i className="ri-download-2-line me-1 align-middle"></i>
          {t("mer.ceo.nav.export")}
        </Button>
      </div>
      {data && data.filters.channels.length > 0 && (
        <div className="mer-ceo-nav d-flex flex-wrap gap-2 mb-3" aria-label={t("mer.ceo.nav.channels")}>
          <span className="fs-12 text-uppercase fw-semibold align-self-center" style={{ color: "#f3d894" }}>
            {t("mer.ceo.nav.channels")}
          </span>
          <Button
            size="sm"
            color="light"
            className="mer-ceo-channel-chip"
            aria-pressed={channel === ""}
            onClick={() => setChannel("")}
          >
            {t("mer.ceo.allChannels")}
          </Button>
          {data.filters.channels.map(option => (
            <Button
              key={option.value}
              size="sm"
              color="light"
              className="mer-ceo-channel-chip"
              aria-pressed={channel === option.value}
              onClick={() => setChannel(option.value)}
            >
              {channelLabel(option.label)}
            </Button>
          ))}
        </div>
      )}

      {loading && !data ? (
        <DashboardSkeleton />
      ) : error && !data ? (
        <Alert color="danger" className="d-flex align-items-center gap-2">
          <i className="ri-error-warning-line fs-18"></i>
          <span className="flex-grow-1">{error}</span>
          <Button
            color="danger"
            size="sm"
            onClick={() => setReloadTick(t => t + 1)}
          >
            {t("mer.common.retry")}
          </Button>
        </Alert>
      ) : data ? (
        <div style={refreshing ? { opacity: 0.6 } : undefined}>
          {error && (
            <Alert color="warning" className="py-2">
              <i className="ri-error-warning-line me-1 align-middle"></i>
              {error} {t("mer.ceo.showingPrevious")}
            </Alert>
          )}
          {isEmpty && (
            <Alert color="info" className="py-2">
              <i className="ri-information-line me-1 align-middle"></i>
              {t("mer.ceo.noOrdersSelectedRange")} {t(SEED_HINT_KEY)}
            </Alert>
          )}

          {/* KPI cards */}
          <Row className="g-3 mb-3">
            {kpis.map(kpi => (
              <KpiCard key={kpi.label} kpi={kpi} />
            ))}
          </Row>

          {/* Composition donut + revenue/orders time series */}
          <Row>
            <Col xl={4} className="mb-3">
              <SectionCard
                title={t("mer.ceo.revenueComposition")}
                icon="ri-pie-chart-2-line"
              >
                {data.composition.netRevenue +
                  data.composition.cancelledRevenue +
                  data.composition.refundAmount <=
                0 ? (
                  <EmptyState message={t("mer.ceo.noRevenueComposition")} />
                ) : (
                  <CompositionDonut composition={data.composition} />
                )}
              </SectionCard>
            </Col>
            <Col xl={5} className="mb-3">
              <SectionCard
                title={t("mer.ceo.revenueOrdersByDay")}
                icon="ri-bar-chart-grouped-line"
                linkHref="/modules/reporting-alerts/revenue"
                linkLabel={t("mer.ceo.analyseRevenue")}
              >
                {data.timeSeries.length === 0 ||
                data.timeSeries.every(
                  p => p.orders === 0 && p.grossRevenue === 0
                ) ? (
                  <EmptyState message={t("mer.ceo.noDailyRevenue")} />
                ) : (
                  <RevenueOrdersMixed points={data.timeSeries} />
                )}
              </SectionCard>
            </Col>
            <Col xl={3} className="mb-3">
              <SectionCard
                title={t("mer.ceo.revenueByStore")}
                icon="ri-shop-line"
              >
                <ProgressRows
                  rows={data.byStore.map(row => ({
                    label: row.store,
                    revenue: row.revenue,
                    orders: row.orders,
                    sharePct: row.sharePct,
                  }))}
                  emptyMessage={t("mer.ceo.noStoreRevenue")}
                />
              </SectionCard>
            </Col>
          </Row>

          {/* Channel mix + cost structure */}
          <Row>
            <Col xl={6} md={6} className="mb-3">
              <SectionCard
                title={t("mer.ceo.revenueByChannel")}
                icon="ri-store-2-line"
                linkHref="/modules/omnichannel/channels"
                linkLabel={t("mer.ceo.manageChannels")}
              >
                <ProgressRows
                  rows={data.byChannel.map(row => ({
                    label: channelLabel(row.channel),
                    revenue: row.revenue,
                    orders: row.orders,
                    sharePct: row.sharePct,
                  }))}
                  emptyMessage={t("mer.ceo.noChannelRevenue")}
                />
              </SectionCard>
            </Col>
            <Col xl={6} className="mb-3">
              <SectionCard
                title={t("mer.ceo.costStructure")}
                icon="ri-money-dollar-circle-line"
                linkHref="/modules/accounting/ledger"
                linkLabel={t("mer.ceo.accountingLedger")}
              >
                {costTotal <= 0 ? (
                  <EmptyState message={t("mer.ceo.noCosts")} />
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
                            ·{" "}
                            {fmtPct((Math.max(row.value, 0) / costTotal) * 100)}
                          </span>
                        </div>
                        <Progress
                          value={
                            costMax > 0
                              ? (Math.max(row.value, 0) / costMax) * 100
                              : 0
                          }
                          style={{
                            height: 8,
                            backgroundColor: `${row.color}22`,
                          }}
                          barStyle={{ backgroundColor: row.color }}
                        />
                      </div>
                    ))}
                    <p className="text-muted fs-12 mt-3 mb-0">
                      {t("mer.ceo.costTotal")}{" "}
                      <span
                        className="fw-medium text-body"
                        title={fmtVndFull(costTotal)}
                      >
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
                title={t("mer.ceo.orderSummary")}
                icon="ri-file-list-3-line"
                linkHref="/modules/omnichannel/orders"
                linkLabel={t("mer.ceo.viewOrders")}
              >
                {data.orderSummary.total === 0 ? (
                  <EmptyState message={t("mer.ceo.noOrdersPeriod")} />
                ) : (
                  <div>
                    {[
                      {
                        label: t("mer.ceo.summary.total"),
                        value: data.orderSummary.total,
                        color: "primary",
                      },
                      {
                        label: t("mer.ceo.kpi.actualOrders"),
                        value: data.orderSummary.actual,
                        color: "success",
                      },
                      {
                        label: t("mer.ceo.summary.cancelled"),
                        value: data.orderSummary.cancelled,
                        color: "danger",
                      },
                      {
                        label: t("mer.ceo.summary.returned"),
                        value: data.orderSummary.returned,
                        color: "warning",
                      },
                    ].map(row => (
                      <div
                        key={row.label}
                        className="d-flex justify-content-between align-items-center py-2 border-bottom fs-13"
                      >
                        <span>{row.label}</span>
                        <span>
                          <Badge
                            color={row.color}
                            className={`bg-${row.color}-subtle text-${row.color} me-2`}
                          >
                            {fmtPct(
                              (row.value / data.orderSummary.total) * 100
                            )}
                          </Badge>
                          <span className="fw-semibold">
                            {t("mer.ceo.ordersUnit", {
                              value: fmtNum(row.value),
                            })}
                          </span>
                        </span>
                      </div>
                    ))}
                    <div className="d-flex justify-content-between align-items-center py-2 fs-13">
                      <span>{t("mer.ceo.avgOrderValue")}</span>
                      <span
                        className="fw-semibold"
                        title={fmtVndFull(data.orderSummary.aov)}
                      >
                        {fmtVndCompact(data.orderSummary.aov)}
                      </span>
                    </div>
                  </div>
                )}
              </SectionCard>
            </Col>
            <Col xl={8} md={6} className="mb-3">
              <SectionCard
                title={t("mer.ceo.actionQueue")}
                icon="ri-alarm-warning-line"
              >
                {actionItems.every(item => item.raw <= 0) ? (
                  <div className="text-center text-muted py-4">
                    <i className="ri-checkbox-circle-line fs-24 d-block mb-2 text-success"></i>
                    <p className="mb-0">{t("mer.ceo.noBacklog")}</p>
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
                            {item.raw > 0 ? item.value : t("mer.ceo.done")}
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
                  <Col
                    key={ratio.label}
                    xl={2}
                    md={4}
                    xs={6}
                    className="d-flex"
                  >
                    <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
                      <CardBody>
                        <div className="flex-grow-1 overflow-hidden">
                          <p
                            className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                            title={ratio.label}
                          >
                            {ratio.label}
                          </p>
                          <h4
                            className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value"
                            style={{ color: ratio.color }}
                            title={fmtPct(ratio.value)}
                          >
                            {fmtPct(ratio.value)}
                          </h4>
                          <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                            {"\u00a0"}
                          </p>
                        </div>
                      </CardBody>
                    </Card>
                  </Col>
                ))}
              </Row>
            </CardBody>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
