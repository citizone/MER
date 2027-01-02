"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import type { TFunction } from "i18next";
import {
  Button,
  Card,
  CardBody,
  Col,
  Form,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import ReactApexChart from "react-apexcharts";
import BreadCrumb from "@/components/Common/BreadCrumb";
import type { PageResult } from "@/lib/mer/api";
import {
  cancelPreOrder,
  confirmPickup,
  createChannel,
  createPreOrder,
  expireOverduePreOrders,
  getChannel,
  getChannelAvailability,
  getChannelOrder,
  getFeeReport,
  getPriceDrift,
  getPriceSyncPolicy,
  importChannelOrder,
  importFeeStatement,
  listChannelOrders,
  listChannelPrices,
  listChannels,
  listFeeStatements,
  listPreOrders,
  listPriceChangeLog,
  omniOrgId,
  reservePreOrder,
  runPriceSync,
  setChannelPrice,
  setPriceSyncPolicy,
  updateChannel,
  type ChannelAvailability,
  type ChannelFeeReport,
  type ChannelFeeStatement,
  type ChannelFeeStatus,
  type ChannelPrice,
  type ChannelType,
  type ImportedOrder,
  type PreOrder,
  type PreOrderStatus,
  type PriceChangeLogEntry,
  type PriceDriftEntry,
  type PriceSyncMode,
  type PriceSyncPolicy,
  type PriceSyncRun,
  type SalesChannel,
} from "@/lib/mer/omnichannel";
import { matchesSearch } from "@/lib/mer/text";
import { formatDecimalPlain, formatDecimalTrim, formatGroupedNumber } from "@/lib/mer/money";
import {
  ErrorNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  numberLocale,
  useOrgId,
} from "@/components/mer/shared";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { roundTo } from "@/lib/mer/core";
import { MoneyText } from "@/components/mer/shared/Money";

// ─────────────────────────────────────────────────────────────────────────────
// Omnichannel (sprint 2 professionalization).
// Velzon views via the shared CRUD components: per-module dashboard
// (KPI cards + channel revenue chart from real imported orders), list
// tables with auto-search (debounced, server-side) newest-first,
// detail panels and modal create/action forms with inline validation
// while typing. No API/permission/technical codes or raw record IDs
// are shown; vi + en labels follow the admin language switch.
// ─────────────────────────────────────────────────────────────────────────────

function useDebounced(value: string, ms = 350): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(
      () => setDebounced(value.trim().replace(/\s+/g, " ")),
      ms
    );
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

// ── Velzon KPI card (dashboard pattern) ────────────────────────────────────
function KpiCard({
  label,
  value,
  sub,
  icon,
  color,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon: string;
  color: string;
}) {
  return (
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
            <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
              {value}
            </h4>
            <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
              {sub || "\u00a0"}
            </p>
          </div>
          <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
            <span
              className={`avatar-title bg-${color}-subtle text-${color} rounded fs-3`}
            >
              <i className={icon}></i>
            </span>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

// ── Inline-validated fields: invalid characters are blocked while
// typing (e.g. letters in a money field never appear) and range /
// required errors show immediately, not only on save. ─────────────────────
const sanitizeInt = (v: string) => v.replace(/[^\d]/g, "");
const sanitizeDecimal = (v: string) => {
  const cleaned = v.replace(/[^\d.]/g, "");
  const [head, ...rest] = cleaned.split(".");
  return rest.length ? `${head}.${rest.join("")}` : head;
};

function numError(
  t: TFunction,
  value: string,
  opts: { required?: boolean; min?: number; max?: number } = {}
): string | null {
  if (value.trim().replace(/\s+/g, " ") === "")
    return opts.required ? t("mer.omnichannel.valueIsRequired") : null;
  const n = Number(value);
  if (Number.isNaN(n)) return t("mer.omnichannel.mustBeANumber");
  if (opts.min !== undefined && n < opts.min)
    return t("mer.omnichannel.mustBeAtLeast", { v1: opts.min });
  if (opts.max !== undefined && n > opts.max)
    return t("mer.omnichannel.mustBeAtMost", { v1: opts.max });
  return null;
}
const reqError = (t: TFunction, value: string) =>
  value.trim().replace(/\s+/g, " ") === ""
    ? t("mer.omnichannel.thisFieldIsRequired")
    : null;

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  showError?: boolean;
  required?: boolean;
  placeholder?: string;
  col?: number;
  help?: string;
  disabled?: boolean;
}

function TextField(p: FieldProps) {
  const invalid = !!(p.showError && p.error);
  return (
    <Col md={p.col ?? 12}>
      <FormGroup className="mb-3">
        <Label>
          {p.label}
          {p.required && <span className="text-danger"> *</span>}
        </Label>
        <Input
          value={p.value}
          placeholder={p.placeholder}
          invalid={invalid}
          disabled={p.disabled}
          onChange={e => p.onChange(e.target.value)}
        />
        {invalid && <FormFeedback>{p.error}</FormFeedback>}
        {!invalid && p.help && (
          <div className="text-muted fs-12 mt-1">{p.help}</div>
        )}
      </FormGroup>
    </Col>
  );
}

function NumField(p: FieldProps & { decimal?: boolean }) {
  const invalid = !!(p.showError && p.error);
  return (
    <Col md={p.col ?? 12}>
      <FormGroup className="mb-3">
        <Label>
          {p.label}
          {p.required && <span className="text-danger"> *</span>}
        </Label>
        <Input
          inputMode={p.decimal ? "decimal" : "numeric"}
          value={p.value}
          placeholder={p.placeholder}
          invalid={invalid}
          disabled={p.disabled}
          onChange={e =>
            p.onChange(
              p.decimal
                ? sanitizeDecimal(e.target.value)
                : sanitizeInt(e.target.value)
            )
          }
        />
        {invalid && <FormFeedback>{p.error}</FormFeedback>}
        {!invalid && p.help && (
          <div className="text-muted fs-12 mt-1">{p.help}</div>
        )}
      </FormGroup>
    </Col>
  );
}

function SelectField(
  p: FieldProps & { options: { value: string; label: string }[] }
) {
  const invalid = !!(p.showError && p.error);
  return (
    <Col md={p.col ?? 12}>
      <FormGroup className="mb-3">
        <Label>
          {p.label}
          {p.required && <span className="text-danger"> *</span>}
        </Label>
        <Input
          type="select"
          value={p.value}
          invalid={invalid}
          disabled={p.disabled}
          onChange={e => p.onChange(e.target.value)}
        >
          {p.options.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Input>
        {invalid && <FormFeedback>{p.error}</FormFeedback>}
        {!invalid && p.help && (
          <div className="text-muted fs-12 mt-1">{p.help}</div>
        )}
      </FormGroup>
    </Col>
  );
}

/** Velzon form page shell; the caller owns fields + live validation. */
function LiveFormPage({
  t,
  isOpen,
  title,
  submitLabel,
  busy,
  canSubmit,
  onClose,
  onSubmit,
  size: _size = "lg",
  children,
}: {
  t: TFunction;
  isOpen: boolean;
  title: string;
  submitLabel: string;
  busy: boolean;
  canSubmit: boolean;
  onClose: () => void;
  onSubmit: () => void;
  size?: "sm" | "lg" | "xl";
  children: React.ReactNode;
}) {
  return (
    <EntityPage isOpen={isOpen} title={<>{title}</>} mode="action" onClose={onClose}>
<Form
        noValidate
        onSubmit={e => {
          e.preventDefault();
          if (canSubmit && !busy) onSubmit();
        }}
      >
          <Row>{children}</Row>

      <div className="d-flex gap-2 justify-content-end mt-4 pt-3 border-top flex-wrap">          <Button color="light" onClick={onClose} disabled={busy}>
            {t("mer.omnichannel.cancel")}
          </Button>
          <Button color="primary" type="submit" disabled={busy || !canSubmit}>
            {busy ? <Spinner size="sm" /> : submitLabel}
          </Button>

      </div>
    </Form>
    </EntityPage>
  );
}

const channelTypeLabel = (t: TFunction, type: ChannelType) =>
  type === "web-storefront"
    ? t("mer.omnichannel.webStorefront")
    : type === "marketplace"
      ? t("mer.omnichannel.marketplace")
      : t("mer.omnichannel.social");
const preorderStatus = (
  t: TFunction
): Record<PreOrderStatus, { label: string; color: CrudBadgeColor }> => ({
  pending: {
    label: t("mer.omnichannel.awaitingReservation"),
    color: "warning",
  },
  reserved: { label: t("mer.omnichannel.reserved"), color: "info" },
  "ready-for-pickup": {
    label: t("mer.omnichannel.readyForPickup"),
    color: "primary",
  },
  "picked-up": { label: t("mer.omnichannel.pickedUp"), color: "success" },
  cancelled: { label: t("mer.omnichannel.cancelled"), color: "secondary" },
  expired: { label: t("mer.omnichannel.expired"), color: "dark" },
});
const driftStatus = (
  t: TFunction
): Record<string, { label: string; color: CrudBadgeColor }> => ({
  "in-sync": { label: t("mer.omnichannel.inSync"), color: "success" },
  drifted: { label: t("mer.omnichannel.drifted"), color: "danger" },
  corrected: {
    label: t("mer.omnichannel.correctedToMaster"),
    color: "info",
  },
  "no-master-price": {
    label: t("mer.omnichannel.noMasterPrice"),
    color: "secondary",
  },
});
const feeStatus = (
  t: TFunction
): Record<ChannelFeeStatus, { label: string; color: CrudBadgeColor }> => ({
  matched: { label: t("mer.omnichannel.matched"), color: "success" },
  discrepancy: { label: t("mer.omnichannel.discrepancy"), color: "danger" },
  unmatched: {
    label: t("mer.omnichannel.noMatchingOrder"),
    color: "warning",
  },
});

function useChannels(orgId: string) {
  const [channels, setChannels] = useState<SalesChannel[]>([]);
  const reload = useCallback(() => {
    listChannels(orgId, {}, 1, 100)
      .then(r => setChannels(r.items))
      .catch(() => setChannels([]));
  }, [orgId]);
  useEffect(reload, [reload]);
  return { channels, reload };
}
const channelName = (channels: SalesChannel[], id: string, t: TFunction) =>
  channels.find(c => c.id === id)?.name || t("mer.omnichannel.salesChannel");
const customerLabel = (t: TFunction, customerId?: string) =>
  customerId
    ? t("mer.omnichannel.registeredCustomer")
    : t("mer.omnichannel.walkIn");

// ── Module dashboard (on the orders screen) ────────────────────────────────
function OmniDashboard({
  t,
  orgId,
  channels,
  refreshKey,
}: {
  t: TFunction;
  orgId: string;
  channels: SalesChannel[];
  refreshKey: number;
}) {
  const [orders, setOrders] = useState<ImportedOrder[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [pendingPre, setPendingPre] = useState(0);
  const [drifted, setDrifted] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      listChannelOrders(orgId, {}, 1, 100),
      listPreOrders(orgId, { status: "pending" }, 1, 1),
      getPriceDrift(orgId),
    ]).then(([o, p, d]) => {
      if (!alive) return;
      if (o.status === "fulfilled") {
        setOrders(o.value.items);
        setTotalOrders(o.value.total);
      }
      if (p.status === "fulfilled") setPendingPre(p.value.total);
      if (d.status === "fulfilled")
        setDrifted(d.value.filter(x => x.status === "drifted").length);
    });
    return () => {
      alive = false;
    };
  }, [orgId, refreshKey]);

  const revenue = orders.reduce((s, o) => s + o.total, 0);
  const activeChannels = channels.filter(c => c.active).length;

  const chart = useMemo(() => {
    const days: { label: string; revenue: number; orders: number }[] = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      days.push({
        label: `${d.getDate()}/${d.getMonth() + 1}`,
        revenue: 0,
        orders: 0,
      });
    }
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 13
    ).getTime();
    for (const o of orders) {
      if (o.createdAt < start) continue;
      const idx = Math.floor((o.createdAt - start) / 86_400_000);
      if (days[idx]) {
        days[idx].revenue += o.total;
        days[idx].orders += 1;
      }
    }
    return {
      options: {
        chart: {
          height: 280,
          type: "line",
          toolbar: { show: false },
          zoom: { enabled: false },
        },
        stroke: { curve: "smooth", width: [0, 2.5] },
        fill: { opacity: [0.85, 1] },
        markers: { size: [0, 0], hover: { size: 4 } },
        dataLabels: { enabled: false },
        xaxis: {
          categories: days.map(d => d.label),
          axisTicks: { show: false },
          axisBorder: { show: false },
        },
        yaxis: [
          {
            title: { text: t("mer.omnichannel.revenue") },
            labels: {
              formatter: (v: number) =>
                Math.abs(v) >= 1_000_000
                  ? `${formatDecimalTrim((v / 1_000_000), numberLocale())} ${t("mer.omnichannel.millionSuffix")}`
                  : formatDecimalTrim(v, numberLocale()),
            },
          },
          {
            opposite: true,
            title: { text: t("mer.omnichannel.orders") },
            labels: {
              formatter: (v: number) => formatGroupedNumber(v, numberLocale()),
            },
          },
        ],
        grid: {
          show: true,
          strokeDashArray: 3,
          padding: { top: 0, right: -2, bottom: 10, left: 10 },
        },
        legend: { show: true, horizontalAlign: "center" },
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
                  : `${Math.round(y)} ${t("mer.omnichannel.orders2")}`,
            },
          ],
        },
      } as any,
      series: [
        {
          name: t("mer.omnichannel.channelRevenue"),
          type: "bar",
          data: days.map(d => d.revenue),
        },
        {
          name: t("mer.omnichannel.orders"),
          type: "line",
          data: days.map(d => d.orders),
        },
      ],
    };
  }, [orders, t]);

  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.activeChannels")}
            value={`${fmtNum(activeChannels)}/${fmtNum(channels.length)}`}
            sub={t("mer.omnichannel.webMarketplacesAndSocial")}
            icon="ri-global-line"
            color="primary"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.channelOrders")}
            value={fmtNum(totalOrders)}
            sub={t("mer.omnichannel.allTime")}
            icon="ri-shopping-bag-3-line"
            color="info"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.revenueLatest100Orders")}
            value={fmtVnd(revenue)}
            icon="ri-money-dollar-circle-line"
            color="success"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.needsAttention")}
            value={fmtNum(pendingPre + drifted)}
            sub={`${fmtNum(pendingPre)} ${t("mer.omnichannel.preOrdersAwaitingReservation")} · ${fmtNum(drifted)} ${t("mer.omnichannel.driftedChannelPrices")}`}
            icon="ri-alarm-warning-line"
            color="warning"
          />
        </Col>
      </Row>
      <Card>
        <CardBody>
          <h5 className="card-title mb-0">
            {t("mer.omnichannel.channelRevenueLast14Days")}
          </h5>
          <p className="text-muted fs-12 mb-2">
            {t("mer.omnichannel.computedFromTheLatest100OrdersIn")}
          </p>
          <div dir="ltr">
            <ReactApexChart
              options={chart.options}
              series={chart.series}
              type="line"
              height={280}
              className="apex-charts"
            />
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Channel orders + import + fee reconciliation ───────────────────────────
interface ImportLine {
  sku: string;
  quantity: string;
  unitPrice: string;
  vatPercent: string;
}
const emptyImportLine = (): ImportLine => ({
  sku: "",
  quantity: "1",
  unitPrice: "",
  vatPercent: "10",
});

function OrdersSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(omniOrgId);
  const { channels } = useChannels(orgId);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [channelId, setChannelId] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<ImportedOrder> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<ImportedOrder | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listChannelOrders(
      orgId,
      {
        channelId: channelId || undefined,
        search: debouncedSearch || undefined,
      },
      page,
      20
    )
      .then(setResult)
      .catch(e =>
        setError(errText(e, t("mer.omnichannel.couldNotLoadChannelOrders")))
      )
      .finally(() => setLoading(false));
  }, [orgId, channelId, debouncedSearch, page, t]);
  useEffect(load, [load]);

  const openDetail = (id: string) =>
    getChannelOrder(orgId, id)
      .then(setSelected)
      .catch(e => notifyError(e, t("mer.omnichannel.couldNotLoadOrderDetail")));

  // Import order modal
  const [importOpen, setImportOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [impChannel, setImpChannel] = useState("");
  const [externalId, setExternalId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [lines, setLines] = useState<ImportLine[]>([emptyImportLine()]);
  const phoneError =
    customerPhone !== "" && !/^0\d{8,10}$/.test(customerPhone)
      ? t("mer.omnichannel.phoneMustStartWith0AndHave")
      : null;
  const emailError =
    customerEmail !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)
      ? t("mer.omnichannel.emailFormatIsInvalid")
      : null;
  const importValid =
    impChannel !== "" &&
    externalId.trim() !== "" &&
    !phoneError &&
    !emailError &&
    lines.length > 0 &&
    lines.every(
      l =>
        l.sku.trim() !== "" &&
        Number(l.quantity) >= 1 &&
        l.unitPrice !== "" &&
        Number(l.unitPrice) >= 0 &&
        !numError(t, l.vatPercent, { required: true, min: 0, max: 100 })
    );
  const openImport = () => {
    setSubmitted(false);
    setLines([emptyImportLine()]);
    setImpChannel(channels.find(c => c.active)?.id ?? channels[0]?.id ?? "");
    setImportOpen(true);
  };
  const submitImport = async () => {
    setSubmitted(true);
    if (!importValid) return;
    setBusy(true);
    try {
      const res = await importChannelOrder(orgId, {
        channelId: impChannel,
        externalOrderId: externalId.trim(),
        customer:
          customerName.trim() !== ""
            ? {
                name: customerName.trim(),
                phone: customerPhone || undefined,
                email: customerEmail.trim() || undefined,
              }
            : undefined,
        lines: lines.map(l => ({
          sku: l.sku.trim(),
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
          vatRate: Number(l.vatPercent) / 100,
        })),
      });
      notifySuccess(
        res.duplicated
          ? t("mer.omnichannel.thisOrderWasAlreadyImportedNoDuplicate")
          : t("mer.omnichannel.channelOrderImported")
      );
      setImportOpen(false);
      setExternalId("");
      setRefreshKey(k => k + 1);
      load();
      loadFees();
      if (res.order?.id) setSelected(res.order);
    } catch (e) {
      notifyError(e, t("mer.omnichannel.couldNotImportTheOrderCheckThe"));
    } finally {
      setBusy(false);
    }
  };

  // Fee statement reconciliation
  const [fees, setFees] = useState<ChannelFeeStatement[]>([]);
  const [feeReport, setFeeReport] = useState<ChannelFeeReport | null>(null);
  const [feeSearch, setFeeSearch] = useState("");
  const [feeStatusFilter, setFeeStatusFilter] = useState<"" | ChannelFeeStatus>(
    ""
  );
  const [feePage, setFeePage] = useState(1);
  const loadFees = useCallback(() => {
    listFeeStatements(orgId, { status: feeStatusFilter || undefined })
      .then(setFees)
      .catch(() => setFees([]));
    getFeeReport(orgId)
      .then(setFeeReport)
      .catch(() => setFeeReport(null));
  }, [orgId, feeStatusFilter]);
  useEffect(loadFees, [loadFees]);

  const [feeOpen, setFeeOpen] = useState(false);
  const [feeSubmitted, setFeeSubmitted] = useState(false);
  const [feeChannel, setFeeChannel] = useState("");
  const [tolerance, setTolerance] = useState("1000");
  const [feeRows, setFeeRows] = useState<
    { externalOrderId: string; feeAmount: string; payoutAmount: string }[]
  >([{ externalOrderId: "", feeAmount: "", payoutAmount: "" }]);
  const feeValid =
    feeChannel !== "" &&
    !numError(t, tolerance, { min: 0 }) &&
    feeRows.length > 0 &&
    feeRows.every(
      r =>
        r.externalOrderId.trim() !== "" &&
        !numError(t, r.feeAmount, { required: true, min: 0 }) &&
        !numError(t, r.payoutAmount, { required: true, min: 0 })
    );
  const submitFees = async () => {
    setFeeSubmitted(true);
    if (!feeValid) return;
    setBusy(true);
    try {
      const res = await importFeeStatement(orgId, {
        channelId: feeChannel,
        toleranceAmount: tolerance === "" ? undefined : Number(tolerance),
        rows: feeRows.map(r => ({
          externalOrderId: r.externalOrderId.trim(),
          feeAmount: Number(r.feeAmount),
          payoutAmount: Number(r.payoutAmount),
        })),
      });
      notifySuccess(
        t("mer.omnichannel.reconciledRowsMatchedDiscrepanciesUnmatched", {
          v1: res.imported,
          v2: res.matched,
          v3: res.discrepancy,
          v4: res.unmatched,
        })
      );
      setFeeOpen(false);
      setFeeRows([{ externalOrderId: "", feeAmount: "", payoutAmount: "" }]);
      loadFees();
    } catch (e) {
      notifyError(e, t("mer.omnichannel.couldNotReconcileTheFeeStatement"));
    } finally {
      setBusy(false);
    }
  };

  const feeStatuses = feeStatus(t);
  const filteredFees = fees.filter(f =>
    matchesSearch(feeSearch, f.externalOrderId)
  );
  const feePageRows = filteredFees.slice((feePage - 1) * 10, feePage * 10);

  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.omnichannel.orders")}
        pageTitle={t("mer.omnichannel.pageTitle")}
      />
      <OmniDashboard
        t={t}
        orgId={orgId}
        channels={channels}
        refreshKey={refreshKey}
      />
      <ErrorNotice error={error} />
      <CrudDataTable<ImportedOrder>
        title={t("mer.omnichannel.ordersFromChannels")}
        rows={result?.items ?? []}
        rowKey={o => o.id}
        loading={loading}
        total={result?.total ?? 0}
        page={page}
        pageSize={20}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.omnichannel.searchChannelOrderCodeSku")}
        toolbar={
          <Input
            type="select"
            style={{ width: 200 }}
            value={channelId}
            aria-label={t("mer.omnichannel.filterByChannel")}
            onChange={e => {
              setChannelId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("mer.omnichannel.allChannels")}</option>
            {channels.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Input>
        }
        onAdd={openImport}
        addLabel={t("mer.omnichannel.importChannelOrder")}
        emptyTitle={t("mer.omnichannel.noChannelOrdersYet")}
        emptyHint={t("mer.omnichannel.importTheFirstOrderFromWebMarketplace")}
        selectedKey={selected?.id ?? null}
        onRowClick={o => openDetail(o.id)}
        columns={[
          {
            key: "time",
            header: t("mer.omnichannel.time"),
            render: o => fmtTime(o.createdAt),
          },
          {
            key: "external",
            header: t("mer.omnichannel.channelOrderCode"),
            render: o => (
              <span className="fw-medium font-monospace fs-12">
                {o.externalOrderId}
              </span>
            ),
          },
          {
            key: "channel",
            header: t("mer.omnichannel.channel"),
            render: o => channelName(channels, o.channelId, t),
          },
          {
            key: "customer",
            header: t("mer.omnichannel.customer"),
            render: o => customerLabel(t, o.customerId),
          },
          {
            key: "items",
            header: t("mer.omnichannel.items"),
            render: o => o.lines.map(l => `${l.sku} ×${l.quantity}`).join(", "),
          },
          {
            key: "status",
            header: t("mer.omnichannel.status"),
            render: () => (
              <StatusBadge color="success">
                {t("mer.omnichannel.imported")}
              </StatusBadge>
            ),
          },
          {
            key: "total",
            header: t("mer.omnichannel.total"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: o => fmtVnd(o.total),
          },
          {
            key: "actions",
            header: t("mer.omnichannel.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: o => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.omnichannel.viewDetail"),
                    icon: "ri-eye-line",
                    onClick: () => openDetail(o.id),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {selected && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {t("mer.omnichannel.order")}{" "}
              <span className="font-monospace fs-13">
                {selected.externalOrderId}
              </span>
              {" — "}
              {channelName(channels, selected.channelId, t)}
            </h5>
            <Row className="mb-3">
              {[
                [t("mer.omnichannel.subtotal"), fmtVnd(selected.subtotal)],
                ["VAT", fmtVnd(selected.vatAmount)],
                [t("mer.omnichannel.total"), fmtVnd(selected.total)],
                [
                  t("mer.omnichannel.customer"),
                  customerLabel(t, selected.customerId),
                ],
              ].map(([label, value]) => (
                <Col md={3} key={label}>
                  <div className="text-muted fs-13">{label}</div>
                  <div className="fw-semibold">{value}</div>
                </Col>
              ))}
            </Row>
            <div className="table-responsive">
              <Table className="align-middle table-nowrap mb-0" hover>
                <thead className="table-light text-muted">
                  <tr>
                    <th>SKU</th>
                    <th className="text-end">{t("mer.omnichannel.qty")}</th>
                    <th className="text-end">
                      {t("mer.omnichannel.unitPrice")}
                    </th>
                    <th className="text-end">VAT</th>
                    <th className="text-end">{t("mer.omnichannel.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.lines.map((line, i) => (
                    <tr key={`${line.sku}-${i}`}>
                      <td>
                        <span className="fw-medium font-monospace fs-12">
                          {line.sku}
                        </span>
                      </td>
                      <td className="text-end">{fmtNum(line.quantity)}</td>
                      <td className="text-end">{fmtVnd(line.unitPrice)}</td>
                      <td className="text-end">{fmtVnd(line.vatAmount)}</td>
                      <td className="text-end fw-medium">
                        {fmtVnd(line.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </CardBody>
        </Card>
      )}

      {feeReport && feeReport.statementCount > 0 && (
        <Row className="g-3 mb-3">
          <Col xl={3} md={6} sm={6} className="d-flex">
            <KpiCard
              label={t("mer.omnichannel.reconciledStatementRows")}
              value={fmtNum(feeReport.statementCount)}
              sub={`${fmtNum(feeReport.matchedCount)} ${t("mer.omnichannel.matched2")} · ${fmtNum(feeReport.discrepancyCount)} ${t("mer.omnichannel.discrepancies")} · ${fmtNum(feeReport.unmatchedCount)} ${t("mer.omnichannel.unmatched")}`}
              icon="ri-file-list-3-line"
              color="primary"
            />
          </Col>
          <Col xl={3} md={6} sm={6} className="d-flex">
            <KpiCard
              label={t("mer.omnichannel.totalChannelFees")}
              value={fmtVnd(feeReport.totalFees)}
              icon="ri-percent-line"
              color="warning"
            />
          </Col>
          <Col xl={3} md={6} sm={6} className="d-flex">
            <KpiCard
              label={t("mer.omnichannel.totalPayouts")}
              value={fmtVnd(feeReport.totalPayout)}
              sub={`${t("mer.omnichannel.expected")} ${fmtVnd(feeReport.totalExpectedPayout)}`}
              icon="ri-bank-card-line"
              color="success"
            />
          </Col>
          <Col xl={3} md={6} sm={6} className="d-flex">
            <KpiCard
              label={t("mer.omnichannel.discrepancyToResolve")}
              value={fmtVnd(feeReport.totalAbsoluteDiscrepancy)}
              icon="ri-alarm-warning-line"
              color="danger"
            />
          </Col>
        </Row>
      )}
      <CrudDataTable<ChannelFeeStatement>
        title={t("mer.omnichannel.marketplaceFeePayoutReconciliation")}
        rows={feePageRows}
        rowKey={f => f.id}
        total={filteredFees.length}
        page={feePage}
        pageSize={10}
        onPageChange={setFeePage}
        searchValue={feeSearch}
        onSearchChange={v => {
          setFeeSearch(v);
          setFeePage(1);
        }}
        searchPlaceholder={t("mer.omnichannel.searchChannelOrderCode")}
        toolbar={
          <Input
            type="select"
            style={{ width: 210 }}
            value={feeStatusFilter}
            aria-label={t("mer.omnichannel.filterByReconciliationResult")}
            onChange={e => {
              setFeeStatusFilter(e.target.value as "" | ChannelFeeStatus);
              setFeePage(1);
            }}
          >
            <option value="">{t("mer.omnichannel.allResults")}</option>
            {Object.entries(feeStatuses).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Input>
        }
        onAdd={() => {
          setFeeSubmitted(false);
          setFeeChannel(channels[0]?.id ?? "");
          setFeeOpen(true);
        }}
        addLabel={t("mer.omnichannel.importFeeStatement")}
        emptyTitle={t("mer.omnichannel.noFeeStatementsYet")}
        emptyHint={t(
          "mer.omnichannel.importAMarketplaceStatementToReconcileFees"
        )}
        columns={[
          {
            key: "time",
            header: t("mer.omnichannel.imported2"),
            render: f => fmtTime(f.importedAt),
          },
          {
            key: "external",
            header: t("mer.omnichannel.channelOrderCode"),
            render: f => (
              <span className="fw-medium font-monospace fs-12">
                {f.externalOrderId}
              </span>
            ),
          },
          {
            key: "channel",
            header: t("mer.omnichannel.channel"),
            render: f => channelName(channels, f.channelId, t),
          },
          {
            key: "orderTotal",
            header: t("mer.omnichannel.orderTotal"),
            headerClassName: "text-end",
            className: "text-end",
            render: f => fmtVnd(f.orderTotal),
          },
          {
            key: "fee",
            header: t("mer.omnichannel.channelFee"),
            headerClassName: "text-end",
            className: "text-end",
            render: f => fmtVnd(f.feeAmount),
          },
          {
            key: "payout",
            header: t("mer.omnichannel.payout"),
            headerClassName: "text-end",
            className: "text-end",
            render: f => fmtVnd(f.payoutAmount),
          },
          {
            key: "diff",
            header: t("mer.omnichannel.difference"),
            headerClassName: "text-end",
            className: "text-end",
            render: f =>
              f.discrepancyAmount === undefined ? (
                "—"
              ) : (
                <span
                  className={
                    f.discrepancyAmount === 0
                      ? "text-success fw-medium"
                      : "text-danger fw-medium"
                  }
                >
                  {fmtVnd(f.discrepancyAmount)}
                </span>
              ),
          },
          {
            key: "status",
            header: t("mer.omnichannel.result"),
            render: f => (
              <StatusBadge color={feeStatuses[f.status].color}>
                {feeStatuses[f.status].label}
              </StatusBadge>
            ),
          },
        ]}
      />

      <LiveFormPage
        t={t}
        isOpen={importOpen}
        title={t("mer.omnichannel.importChannelOrder2")}
        submitLabel={t("mer.omnichannel.importOrder")}
        busy={busy}
        canSubmit={importValid}
        onClose={() => setImportOpen(false)}
        onSubmit={submitImport}
        size="xl"
      >
        <SelectField
          label={t("mer.omnichannel.salesChannel")}
          col={4}
          required
          value={impChannel}
          onChange={setImpChannel}
          options={
            channels.length
              ? channels.map(c => ({
                  value: c.id,
                  label: c.active
                    ? c.name
                    : `${c.name} (${t("mer.omnichannel.paused")})`,
                }))
              : [
                  {
                    value: "",
                    label: t("mer.omnichannel.noChannelsYetCreateOneFirst"),
                  },
                ]
          }
          error={reqError(t, impChannel)}
          showError={submitted}
        />
        <TextField
          label={t("mer.omnichannel.orderCodeOnChannel")}
          col={4}
          required
          value={externalId}
          onChange={setExternalId}
          error={reqError(t, externalId)}
          showError={submitted}
          help={t("mer.omnichannel.reImportingTheSameCodeCreatesNo")}
        />
        <TextField
          label={t("mer.omnichannel.customerName")}
          col={4}
          value={customerName}
          onChange={setCustomerName}
        />
        <Col md={4}>
          <FormGroup className="mb-3">
            <Label>{t("mer.omnichannel.customerPhone")}</Label>
            <Input
              inputMode="tel"
              value={customerPhone}
              invalid={!!phoneError}
              onChange={e =>
                setCustomerPhone(
                  e.target.value.replace(/[^\d]/g, "").slice(0, 11)
                )
              }
            />
            {phoneError && <FormFeedback>{phoneError}</FormFeedback>}
          </FormGroup>
        </Col>
        <TextField
          label={t("mer.omnichannel.customerEmail")}
          col={4}
          value={customerEmail}
          onChange={setCustomerEmail}
          error={emailError}
          showError={customerEmail !== ""}
        />
        <Col md={4}>
          <FormGroup className="mb-3">
            <Label>{t("mer.omnichannel.estimatedTotalInclVat")}</Label>
            <div className="fw-semibold fs-16" style={{ minHeight: 38 }}>
              <MoneyText
                value={roundTo(
                  lines.reduce(
                    (s, l) =>
                      s +
                      Number(l.quantity || 0) *
                        Number(l.unitPrice || 0) *
                        (1 + Number(l.vatPercent || 0) / 100),
                    0
                  )
                )}
              />
            </div>
          </FormGroup>
        </Col>
        <Col md={12}>
          <div className="d-flex align-items-center mb-2">
            <Label className="mb-0 flex-grow-1">
              {t("mer.omnichannel.items2")}{" "}
              <span className="text-danger">*</span>
            </Label>
            <Button
              size="sm"
              color="light"
              onClick={() => setLines([...lines, emptyImportLine()])}
            >
              <i className="ri-add-line align-bottom me-1"></i>
              {t("mer.omnichannel.addItem")}
            </Button>
          </div>
          {lines.map((line, i) => {
            const update = (patch: Partial<ImportLine>) =>
              setLines(
                lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l))
              );
            return (
              <Row key={i} className="g-2">
                <TextField
                  label="SKU"
                  col={3}
                  required
                  value={line.sku}
                  onChange={v => update({ sku: v })}
                  error={reqError(t, line.sku)}
                  showError={submitted}
                />
                <NumField
                  label={t("mer.omnichannel.quantity")}
                  col={2}
                  required
                  value={line.quantity}
                  onChange={v => update({ quantity: v })}
                  error={numError(t, line.quantity, { required: true, min: 1 })}
                  showError={submitted || line.quantity !== ""}
                />
                <NumField
                  label={t("mer.omnichannel.unitPriceVnd")}
                  col={3}
                  required
                  value={line.unitPrice}
                  onChange={v => update({ unitPrice: v })}
                  error={numError(t, line.unitPrice, {
                    required: true,
                    min: 0,
                  })}
                  showError={submitted}
                />
                <NumField
                  label="VAT (%)"
                  col={2}
                  required
                  decimal
                  value={line.vatPercent}
                  onChange={v => update({ vatPercent: v })}
                  error={numError(t, line.vatPercent, {
                    required: true,
                    min: 0,
                    max: 100,
                  })}
                  showError={submitted || line.vatPercent !== ""}
                />
                <Col md={2}>
                  <FormGroup className="mb-3">
                    <Label>&nbsp;</Label>
                    <div style={{ minHeight: 38 }}>
                      {lines.length > 1 && (
                        <Button
                          size="sm"
                          color="light"
                          className="text-danger"
                          aria-label={t("mer.omnichannel.removeItem")}
                          onClick={() =>
                            setLines(lines.filter((_, idx) => idx !== i))
                          }
                        >
                          <i className="ri-delete-bin-line"></i>
                        </Button>
                      )}
                    </div>
                  </FormGroup>
                </Col>
              </Row>
            );
          })}
        </Col>
      </LiveFormPage>

      <LiveFormPage
        t={t}
        isOpen={feeOpen}
        title={t("mer.omnichannel.importMarketplaceFeeStatement")}
        submitLabel={t("mer.omnichannel.reconcileStatement")}
        busy={busy}
        canSubmit={feeValid}
        onClose={() => setFeeOpen(false)}
        onSubmit={submitFees}
        size="xl"
      >
        <SelectField
          label={t("mer.omnichannel.salesChannel")}
          col={6}
          required
          value={feeChannel}
          onChange={setFeeChannel}
          options={
            channels.length
              ? channels.map(c => ({ value: c.id, label: c.name }))
              : [
                  {
                    value: "",
                    label: t("mer.omnichannel.noChannelsYetCreateOneFirst"),
                  },
                ]
          }
          error={reqError(t, feeChannel)}
          showError={feeSubmitted}
        />
        <NumField
          label={t("mer.omnichannel.allowedDiscrepancyVnd")}
          col={6}
          value={tolerance}
          onChange={setTolerance}
          error={numError(t, tolerance, { min: 0 })}
          showError={tolerance !== ""}
          help={t("mer.omnichannel.differencesWithinThisAmountStillCountAs")}
        />
        <Col md={12}>
          <div className="d-flex align-items-center mb-2">
            <Label className="mb-0 flex-grow-1">
              {t("mer.omnichannel.statementRowsPerOrder")}{" "}
              <span className="text-danger">*</span>
            </Label>
            <Button
              size="sm"
              color="light"
              onClick={() =>
                setFeeRows([
                  ...feeRows,
                  { externalOrderId: "", feeAmount: "", payoutAmount: "" },
                ])
              }
            >
              <i className="ri-add-line align-bottom me-1"></i>
              {t("mer.omnichannel.addRow")}
            </Button>
          </div>
          {feeRows.map((row, i) => {
            const update = (patch: Partial<typeof row>) =>
              setFeeRows(
                feeRows.map((r, idx) => (idx === i ? { ...r, ...patch } : r))
              );
            return (
              <Row key={i} className="g-2">
                <TextField
                  label={t("mer.omnichannel.orderCodeOnChannel")}
                  col={4}
                  required
                  value={row.externalOrderId}
                  onChange={v => update({ externalOrderId: v })}
                  error={reqError(t, row.externalOrderId)}
                  showError={feeSubmitted}
                />
                <NumField
                  label={t("mer.omnichannel.channelFeeVnd")}
                  col={3}
                  required
                  value={row.feeAmount}
                  onChange={v => update({ feeAmount: v })}
                  error={numError(t, row.feeAmount, { required: true, min: 0 })}
                  showError={feeSubmitted}
                />
                <NumField
                  label={t("mer.omnichannel.payoutVnd")}
                  col={3}
                  required
                  value={row.payoutAmount}
                  onChange={v => update({ payoutAmount: v })}
                  error={numError(t, row.payoutAmount, {
                    required: true,
                    min: 0,
                  })}
                  showError={feeSubmitted}
                />
                <Col md={2}>
                  <FormGroup className="mb-3">
                    <Label>&nbsp;</Label>
                    <div style={{ minHeight: 38 }}>
                      {feeRows.length > 1 && (
                        <Button
                          size="sm"
                          color="light"
                          className="text-danger"
                          aria-label={t("mer.omnichannel.removeRow")}
                          onClick={() =>
                            setFeeRows(feeRows.filter((_, idx) => idx !== i))
                          }
                        >
                          <i className="ri-delete-bin-line"></i>
                        </Button>
                      )}
                    </div>
                  </FormGroup>
                </Col>
              </Row>
            );
          })}
        </Col>
      </LiveFormPage>
    </React.Fragment>
  );
}

// ── Pre-orders & click & collect ───────────────────────────────────────────
function PreOrdersSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(omniOrgId);
  const { channels } = useChannels(orgId);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [status, setStatus] = useState<"" | PreOrderStatus>("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<PreOrder> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<PreOrder | null>(null);
  const [cancelling, setCancelling] = useState<PreOrder | null>(null);
  const [pickupFor, setPickupFor] = useState<PreOrder | null>(null);
  const [pickupCode, setPickupCode] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listPreOrders(
      orgId,
      { search: debouncedSearch || undefined, status: status || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e =>
        setError(errText(e, t("mer.omnichannel.couldNotLoadPreOrders")))
      )
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, status, page, t]);
  useEffect(load, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string, fail: string) => {
    setBusy(true);
    try {
      await fn();
      notifySuccess(ok);
      load();
    } catch (e) {
      notifyError(e, fail);
    } finally {
      setBusy(false);
    }
  };

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [customer, setCustomer] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [deposit, setDeposit] = useState("0");
  const [fulfillment, setFulfillment] = useState<"store-pickup" | "delivery">(
    "store-pickup"
  );
  const [holdDays, setHoldDays] = useState("3");
  const [channelId, setChannelId] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const orderValue = Number(quantity || 0) * Number(unitPrice || 0);
  const depositError =
    numError(t, deposit, { min: 0 }) ||
    (Number(deposit || 0) > orderValue && orderValue > 0
      ? t("mer.omnichannel.depositCannotExceedTheOrderValue")
      : null);
  const createValid =
    customer.trim() !== "" &&
    sku.trim() !== "" &&
    !numError(t, quantity, { required: true, min: 1 }) &&
    !numError(t, unitPrice, { required: true, min: 0 }) &&
    !depositError &&
    !numError(t, holdDays, { required: true, min: 1, max: 90 });
  const submitCreate = async () => {
    setSubmitted(true);
    if (!createValid) return;
    setBusy(true);
    try {
      await createPreOrder(orgId, {
        customerId: customer.trim(),
        warehouseId: warehouse.trim() || undefined,
        channelId: channelId || undefined,
        sku: sku.trim(),
        quantity: Number(quantity),
        unitPrice: Number(unitPrice),
        depositAmount: Number(deposit || 0),
        fulfillment,
        holdDays: Number(holdDays),
      });
      notifySuccess(t("mer.omnichannel.preOrderCreated"));
      setCreateOpen(false);
      setSku("");
      load();
    } catch (e) {
      notifyError(e, t("mer.omnichannel.couldNotCreateThePreOrderCheck"));
    } finally {
      setBusy(false);
    }
  };

  const statuses = preorderStatus(t);
  const rows = result?.items ?? [];
  const overdue = rows.filter(
    r =>
      ["pending", "reserved", "ready-for-pickup"].includes(r.status) &&
      r.holdUntil < Date.now()
  ).length;
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.omnichannel.preOrders")}
        pageTitle={t("mer.omnichannel.pageTitle")}
      />
      <Row className="g-3 mb-3">
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.totalPreOrders")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-calendar-check-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.awaitingReservationThisPage")}
            value={fmtNum(rows.filter(r => r.status === "pending").length)}
            icon="ri-time-line"
            color="warning"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.pastHoldDeadlineThisPage")}
            value={fmtNum(overdue)}
            icon="ri-alarm-warning-line"
            color="danger"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<PreOrder>
        title={t("mer.omnichannel.preOrderList")}
        rows={rows}
        rowKey={p => p.id}
        loading={loading}
        total={result?.total ?? 0}
        page={page}
        pageSize={20}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.omnichannel.searchPreOrderSku")}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              style={{ width: 200 }}
              value={status}
              aria-label={t("mer.omnichannel.filterByStatus")}
              onChange={e => {
                setStatus(e.target.value as "" | PreOrderStatus);
                setPage(1);
              }}
            >
              <option value="">{t("mer.omnichannel.allStatuses")}</option>
              {Object.entries(statuses).map(([value, meta]) => (
                <option key={value} value={value}>
                  {meta.label}
                </option>
              ))}
            </Input>
            <Button
              color="light"
              disabled={busy}
              onClick={() =>
                act(
                  () => expireOverduePreOrders(orgId),
                  t("mer.omnichannel.overduePreOrdersHaveBeenExpired"),
                  t("mer.omnichannel.couldNotExpireOverduePreOrders")
                )
              }
            >
              <i className="ri-timer-line align-bottom me-1"></i>
              {t("mer.omnichannel.expireOverdueHolds")}
            </Button>
          </React.Fragment>
        }
        onAdd={() => {
          setSubmitted(false);
          setCreateOpen(true);
        }}
        addLabel={t("mer.omnichannel.newPreOrder")}
        emptyTitle={t("mer.omnichannel.noPreOrdersYet")}
        emptyHint={t("mer.omnichannel.createTheFirstPreOrderToHold")}
        selectedKey={selected?.id ?? null}
        onRowClick={p => setSelected(p)}
        columns={[
          {
            key: "time",
            header: t("mer.omnichannel.time"),
            render: p => fmtTime(p.createdAt),
          },
          {
            key: "sku",
            header: "SKU",
            render: p => (
              <span className="fw-medium font-monospace fs-12">{p.sku}</span>
            ),
          },
          {
            key: "qty",
            header: t("mer.omnichannel.qty"),
            headerClassName: "text-end",
            className: "text-end",
            render: p => fmtNum(p.quantity),
          },
          {
            key: "value",
            header: t("mer.omnichannel.valueDeposit"),
            headerClassName: "text-end",
            className: "text-end",
            render: p => (
              <React.Fragment>
                <span className="fw-medium">
                  {fmtVnd(p.quantity * p.unitPrice)}
                </span>
                <span className="text-muted fs-12 d-block">
                  {t("mer.omnichannel.deposit")} {fmtVnd(p.depositAmount)}
                </span>
              </React.Fragment>
            ),
          },
          {
            key: "fulfillment",
            header: t("mer.omnichannel.fulfillment"),
            render: p =>
              p.fulfillment === "store-pickup"
                ? t("mer.omnichannel.storePickup")
                : t("mer.omnichannel.delivery"),
          },
          {
            key: "status",
            header: t("mer.omnichannel.status"),
            render: p => (
              <StatusBadge color={statuses[p.status].color}>
                {statuses[p.status].label}
              </StatusBadge>
            ),
          },
          {
            key: "hold",
            header: t("mer.omnichannel.holdUntil"),
            render: p => fmtTime(p.holdUntil),
          },
          {
            key: "actions",
            header: t("mer.omnichannel.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.omnichannel.reserveStock"),
                    icon: "ri-archive-line",
                    hidden: p.status !== "pending",
                    disabled: busy,
                    onClick: () =>
                      act(
                        () => reservePreOrder(orgId, p.id),
                        t("mer.omnichannel.stockReservedForThePreOrder"),
                        t(
                          "mer.omnichannel.couldNotReserveStockCheckAvailability"
                        )
                      ),
                  },
                  {
                    label: t("mer.omnichannel.confirmPickup"),
                    icon: "ri-check-line",
                    hidden: p.status !== "ready-for-pickup",
                    onClick: () => {
                      setPickupCode("");
                      setPickupFor(p);
                    },
                  },
                  {
                    label: t("mer.omnichannel.cancelPreOrder"),
                    icon: "ri-close-line",
                    color: "danger",
                    hidden: !(
                      p.status === "pending" || p.status === "reserved"
                    ),
                    onClick: () => setCancelling(p),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {selected && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {t("mer.omnichannel.preOrderDetail")} —{" "}
              <span className="font-monospace fs-13">{selected.sku}</span>
            </h5>
            <Row>
              {[
                [t("mer.omnichannel.status"), statuses[selected.status].label],
                [
                  t("mer.omnichannel.customer"),
                  customerLabel(t, selected.customerId),
                ],
                [
                  t("mer.omnichannel.channel"),
                  selected.channelId
                    ? channelName(channels, selected.channelId, t)
                    : t("mer.omnichannel.inStore"),
                ],
                [t("mer.omnichannel.unitPrice"), fmtVnd(selected.unitPrice)],
                [t("mer.omnichannel.deposit2"), fmtVnd(selected.depositAmount)],
                [
                  t("mer.omnichannel.balanceDue"),
                  fmtVnd(
                    selected.quantity * selected.unitPrice -
                      selected.depositAmount
                  ),
                ],
                [t("mer.omnichannel.holdUntil"), fmtTime(selected.holdUntil)],
                [t("mer.omnichannel.created"), fmtTime(selected.createdAt)],
              ].map(([label, value]) => (
                <Col md={3} key={label} className="mb-3">
                  <div className="text-muted fs-13">{label}</div>
                  <div className="fw-semibold">{value}</div>
                </Col>
              ))}
            </Row>
          </CardBody>
        </Card>
      )}

      <LiveFormPage
        t={t}
        isOpen={createOpen}
        title={t("mer.omnichannel.newPreOrder")}
        submitLabel={t("mer.omnichannel.createPreOrder")}
        busy={busy}
        canSubmit={createValid}
        onClose={() => setCreateOpen(false)}
        onSubmit={submitCreate}
      >
        <TextField
          label={t("mer.omnichannel.customerCode")}
          col={6}
          required
          value={customer}
          onChange={setCustomer}
          error={reqError(t, customer)}
          showError={submitted}
        />
        <TextField
          label="SKU"
          col={6}
          required
          value={sku}
          onChange={setSku}
          error={reqError(t, sku)}
          showError={submitted}
        />
        <NumField
          label={t("mer.omnichannel.quantity")}
          col={3}
          required
          value={quantity}
          onChange={setQuantity}
          error={numError(t, quantity, { required: true, min: 1 })}
          showError={submitted || quantity !== ""}
        />
        <NumField
          label={t("mer.omnichannel.unitPriceVnd")}
          col={5}
          required
          value={unitPrice}
          onChange={setUnitPrice}
          error={numError(t, unitPrice, { required: true, min: 0 })}
          showError={submitted}
        />
        <NumField
          label={t("mer.omnichannel.depositVnd")}
          col={4}
          value={deposit}
          onChange={setDeposit}
          error={depositError}
          showError={submitted || deposit !== ""}
          help={
            orderValue > 0
              ? `${t("mer.omnichannel.orderValue")} ${fmtVnd(orderValue)}`
              : undefined
          }
        />
        <SelectField
          label={t("mer.omnichannel.fulfillment2")}
          col={4}
          value={fulfillment}
          onChange={v => setFulfillment(v as "store-pickup" | "delivery")}
          options={[
            {
              value: "store-pickup",
              label: t("mer.omnichannel.storePickup"),
            },
            { value: "delivery", label: t("mer.omnichannel.delivery") },
          ]}
        />
        <NumField
          label={t("mer.omnichannel.holdDays")}
          col={4}
          required
          value={holdDays}
          onChange={setHoldDays}
          error={numError(t, holdDays, { required: true, min: 1, max: 90 })}
          showError={submitted || holdDays !== ""}
        />
        <SelectField
          label={t("mer.omnichannel.salesChannelOptional")}
          col={4}
          value={channelId}
          onChange={setChannelId}
          options={[
            { value: "", label: t("mer.omnichannel.inStore") },
            ...channels.map(c => ({ value: c.id, label: c.name })),
          ]}
        />
        <TextField
          label={t("mer.omnichannel.holdingWarehouseCodeOptional")}
          value={warehouse}
          onChange={setWarehouse}
        />
      </LiveFormPage>

      <LiveFormPage
        t={t}
        isOpen={!!pickupFor}
        title={t("mer.omnichannel.confirmPickup")}
        submitLabel={t("mer.omnichannel.confirmPickup2")}
        busy={busy}
        canSubmit={pickupCode.trim() !== ""}
        onClose={() => setPickupFor(null)}
        onSubmit={() => {
          if (!pickupFor) return;
          const target = pickupFor;
          setPickupFor(null);
          act(
            () => confirmPickup(orgId, target.id, pickupCode.trim()),
            t("mer.omnichannel.pickupConfirmedStockIssuedExactlyOnce"),
            t("mer.omnichannel.pickupCodeIsIncorrectOrTheOrder")
          );
        }}
        size="sm"
      >
        <TextField
          label={t("mer.omnichannel.pickupCodeFromCustomer")}
          required
          value={pickupCode}
          onChange={setPickupCode}
          error={reqError(t, pickupCode)}
          showError={pickupCode !== ""}
          help={t("mer.omnichannel.enterTheCodeTheCustomerReceivedWhen")}
        />
      </LiveFormPage>

      <DeleteConfirmModal
        isOpen={!!cancelling}
        title={t("mer.omnichannel.cancelPreOrder2")}
        message={
          cancelling
            ? t("mer.omnichannel.cancelPreOrderAndReleaseHeldStock", {
                v1: cancelling.sku,
                v2: cancelling.quantity,
              })
            : ""
        }
        confirmLabel={t("mer.omnichannel.cancelPreOrder")}
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          if (!cancelling) return;
          await cancelPreOrder(orgId, cancelling.id);
          notifySuccess(t("mer.omnichannel.preOrderCancelled"));
          load();
        }}
      />
    </React.Fragment>
  );
}

// ── Channels (configuration + availability + channel prices) ───────────────
function ChannelsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(omniOrgId);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [typeFilter, setTypeFilter] = useState<"" | ChannelType>("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<SalesChannel> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<SalesChannel | null>(null);
  const [availability, setAvailability] = useState<ChannelAvailability[]>([]);
  const [availSearch, setAvailSearch] = useState("");
  const [prices, setPrices] = useState<PageResult<ChannelPrice> | null>(null);
  const [pricePage, setPricePage] = useState(1);
  const [priceSearch, setPriceSearch] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listChannels(
      orgId,
      { search: debouncedSearch || undefined, type: typeFilter || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e =>
        setError(errText(e, t("mer.omnichannel.couldNotLoadChannels")))
      )
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, typeFilter, page, t]);
  useEffect(load, [load]);

  const openChannel = useCallback(
    (id: string) => {
      setPricePage(1);
      getChannel(orgId, id)
        .then(setSelected)
        .catch(e =>
          notifyError(e, t("mer.omnichannel.couldNotLoadTheChannel"))
        );
      getChannelAvailability(orgId, id)
        .then(setAvailability)
        .catch(() => setAvailability([]));
    },
    [orgId, t]
  );
  useEffect(() => {
    if (!selected) return;
    listChannelPrices(orgId, selected.id, pricePage, 10)
      .then(setPrices)
      .catch(() => setPrices(null));
  }, [orgId, selected, pricePage]);

  // Create / edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SalesChannel | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [type, setType] = useState<ChannelType>("marketplace");
  const [name, setName] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [stockBuffer, setStockBuffer] = useState("0");
  const [active, setActive] = useState(true);
  const formValid =
    name.trim() !== "" &&
    warehouse.trim() !== "" &&
    !numError(t, stockBuffer, { required: true, min: 0 });
  const openCreate = () => {
    setEditing(null);
    setSubmitted(false);
    setType("marketplace");
    setName("");
    setWarehouse("");
    setStockBuffer("0");
    setActive(true);
    setFormOpen(true);
  };
  const openEdit = (c: SalesChannel) => {
    setEditing(c);
    setSubmitted(false);
    setType(c.type);
    setName(c.name);
    setWarehouse(c.warehouseId);
    setStockBuffer(String(c.stockBuffer));
    setActive(c.active);
    setFormOpen(true);
  };
  const submitForm = async () => {
    setSubmitted(true);
    if (!formValid) return;
    setBusy(true);
    try {
      if (editing) {
        const updated = await updateChannel(orgId, editing.id, {
          name: name.trim(),
          warehouseId: warehouse.trim(),
          stockBuffer: Number(stockBuffer),
          active,
        });
        notifySuccess(t("mer.omnichannel.channelUpdated"));
        setSelected(updated);
      } else {
        const created = await createChannel(orgId, {
          type,
          name: name.trim(),
          warehouseId: warehouse.trim(),
          stockBuffer: Number(stockBuffer),
        });
        notifySuccess(t("mer.omnichannel.channelCreated"));
        setSelected(created);
        getChannelAvailability(orgId, created.id)
          .then(setAvailability)
          .catch(() => setAvailability([]));
      }
      setFormOpen(false);
      load();
    } catch (e) {
      notifyError(e, t("mer.omnichannel.couldNotSaveTheChannel"));
    } finally {
      setBusy(false);
    }
  };
  const toggleActive = async (c: SalesChannel) => {
    setBusy(true);
    try {
      const updated = await updateChannel(orgId, c.id, { active: !c.active });
      notifySuccess(
        updated.active
          ? t("mer.omnichannel.channelResumedSelling")
          : t("mer.omnichannel.channelPaused")
      );
      if (selected?.id === c.id) setSelected(updated);
      load();
    } catch (e) {
      notifyError(e, t("mer.omnichannel.couldNotChangeChannelStatus"));
    } finally {
      setBusy(false);
    }
  };

  // Set channel price modal
  const [priceOpen, setPriceOpen] = useState(false);
  const [priceSubmitted, setPriceSubmitted] = useState(false);
  const [priceSku, setPriceSku] = useState("");
  const [priceValue, setPriceValue] = useState("");
  const priceValid =
    priceSku.trim() !== "" &&
    !numError(t, priceValue, { required: true, min: 0 });
  const submitPrice = async () => {
    setPriceSubmitted(true);
    if (!priceValid || !selected) return;
    setBusy(true);
    try {
      await setChannelPrice(orgId, selected.id, {
        sku: priceSku.trim(),
        price: Number(priceValue),
      });
      notifySuccess(t("mer.omnichannel.channelPriceSetAndLogged"));
      setPriceOpen(false);
      setPriceSku("");
      setPriceValue("");
      listChannelPrices(orgId, selected.id, pricePage, 10)
        .then(setPrices)
        .catch(() => undefined);
    } catch (e) {
      notifyError(e, t("mer.omnichannel.couldNotSetTheChannelPrice"));
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.items ?? [];
  const filteredAvail = availability.filter(a =>
    matchesSearch(availSearch, a.sku)
  );
  const filteredPrices = (prices?.items ?? []).filter(p =>
    matchesSearch(priceSearch, p.sku)
  );
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.omnichannel.salesChannels")}
        pageTitle={t("mer.omnichannel.pageTitle")}
      />
      <Row className="g-3 mb-3">
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.totalChannels")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-global-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.sellingThisPage")}
            value={fmtNum(rows.filter(c => c.active).length)}
            icon="ri-store-2-line"
            color="success"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.pausedThisPage")}
            value={fmtNum(rows.filter(c => !c.active).length)}
            icon="ri-pause-circle-line"
            color="warning"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<SalesChannel>
        title={t("mer.omnichannel.channelList")}
        rows={rows}
        rowKey={c => c.id}
        loading={loading}
        total={result?.total ?? 0}
        page={page}
        pageSize={20}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.omnichannel.searchChannelName")}
        toolbar={
          <Input
            type="select"
            style={{ width: 220 }}
            value={typeFilter}
            aria-label={t("mer.omnichannel.filterByChannelType")}
            onChange={e => {
              setTypeFilter(e.target.value as "" | ChannelType);
              setPage(1);
            }}
          >
            <option value="">{t("mer.omnichannel.allChannelTypes")}</option>
            <option value="web-storefront">
              {t("mer.omnichannel.webStorefront")}
            </option>
            <option value="marketplace">
              {t("mer.omnichannel.marketplace")}
            </option>
            <option value="social">{t("mer.omnichannel.social")}</option>
          </Input>
        }
        onAdd={openCreate}
        addLabel={t("mer.omnichannel.newChannel")}
        emptyTitle={t("mer.omnichannel.noChannelsYet")}
        emptyHint={t("mer.omnichannel.createTheFirstChannelForWebMarketplace")}
        selectedKey={selected?.id ?? null}
        onRowClick={c => openChannel(c.id)}
        columns={[
          {
            key: "name",
            header: t("mer.omnichannel.channel2"),
            render: c => <span className="fw-medium">{c.name}</span>,
          },
          {
            key: "type",
            header: t("mer.omnichannel.type"),
            render: c => (
              <StatusBadge color="info">
                {channelTypeLabel(t, c.type)}
              </StatusBadge>
            ),
          },
          {
            key: "buffer",
            header: t("mer.omnichannel.stockBuffer"),
            headerClassName: "text-end",
            className: "text-end",
            render: c => fmtNum(c.stockBuffer),
          },
          {
            key: "created",
            header: t("mer.omnichannel.created2"),
            render: c => fmtTime(c.createdAt),
          },
          {
            key: "status",
            header: t("mer.omnichannel.status"),
            render: c => (
              <StatusBadge color={c.active ? "success" : "secondary"}>
                {c.active
                  ? t("mer.omnichannel.selling")
                  : t("mer.omnichannel.paused2")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: t("mer.omnichannel.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.omnichannel.manageChannel"),
                    icon: "ri-settings-3-line",
                    onClick: () => openChannel(c.id),
                  },
                  {
                    label: t("mer.omnichannel.editSettings"),
                    icon: "ri-pencil-fill",
                    onClick: () => openEdit(c),
                  },
                  {
                    label: c.active
                      ? t("mer.omnichannel.pauseSelling")
                      : t("mer.omnichannel.resumeSelling"),
                    icon: c.active
                      ? "ri-pause-circle-line"
                      : "ri-play-circle-line",
                    disabled: busy,
                    onClick: () => toggleActive(c),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {selected && (
        <React.Fragment>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center flex-wrap gap-2">
                <h5 className="card-title mb-0 flex-grow-1">
                  {t("mer.omnichannel.channelSettings")} — {selected.name}
                </h5>
                <StatusBadge color={selected.active ? "success" : "secondary"}>
                  {selected.active
                    ? t("mer.omnichannel.selling")
                    : t("mer.omnichannel.paused2")}
                </StatusBadge>
                <Button
                  size="sm"
                  color="light"
                  onClick={() => openEdit(selected)}
                >
                  <i className="ri-pencil-fill align-bottom me-1"></i>
                  {t("mer.omnichannel.editSettings")}
                </Button>
              </div>
              <p className="text-muted fs-13 mt-2 mb-0">
                {channelTypeLabel(t, selected.type)} ·{" "}
                {t("mer.omnichannel.stockBuffer2")}{" "}
                {fmtNum(selected.stockBuffer)}{" "}
                {t(
                  "mer.omnichannel.unitsChannelStockIsWarehouseAvailabilityMinus"
                )}
              </p>
            </CardBody>
          </Card>
          <CrudDataTable<ChannelAvailability>
            title={t("mer.omnichannel.channelAvailability")}
            rows={filteredAvail}
            rowKey={a => a.sku}
            total={filteredAvail.length}
            searchValue={availSearch}
            onSearchChange={setAvailSearch}
            searchPlaceholder={t("mer.omnichannel.searchSku")}
            emptyTitle={t("mer.omnichannel.noStockDataForThisChannel")}
            emptyHint={t(
              "mer.omnichannel.receiveStockIntoTheChannelWarehouseTo"
            )}
            columns={[
              {
                key: "sku",
                header: "SKU",
                render: a => (
                  <span className="fw-medium font-monospace fs-12">
                    {a.sku}
                  </span>
                ),
              },
              {
                key: "onHand",
                header: t("mer.omnichannel.onHand"),
                headerClassName: "text-end",
                className: "text-end",
                render: a => fmtNum(a.onHand),
              },
              {
                key: "available",
                header: t("mer.omnichannel.available"),
                headerClassName: "text-end",
                className: "text-end",
                render: a => fmtNum(a.available),
              },
              {
                key: "buffer",
                header: t("mer.omnichannel.buffer"),
                headerClassName: "text-end",
                className: "text-end",
                render: a => fmtNum(a.buffer),
              },
              {
                key: "channelAvailable",
                header: t("mer.omnichannel.sellableOnChannel"),
                headerClassName: "text-end",
                className: "text-end fw-medium",
                render: a => (
                  <span
                    className={
                      a.channelAvailable <= 0 ? "text-danger" : "text-success"
                    }
                  >
                    {fmtNum(a.channelAvailable)}
                  </span>
                ),
              },
            ]}
          />
          <CrudDataTable<ChannelPrice>
            title={t("mer.omnichannel.channelPriceList")}
            rows={filteredPrices}
            rowKey={p => p.id}
            total={prices?.total ?? 0}
            page={pricePage}
            pageSize={10}
            onPageChange={setPricePage}
            searchValue={priceSearch}
            onSearchChange={setPriceSearch}
            searchPlaceholder={t("mer.omnichannel.searchSkuOnThisPage")}
            onAdd={() => {
              setPriceSubmitted(false);
              setPriceOpen(true);
            }}
            addLabel={t("mer.omnichannel.setChannelPrice")}
            emptyTitle={t("mer.omnichannel.noChannelSpecificPrices")}
            emptyHint={t("mer.omnichannel.setAChannelSpecificPricePerSku")}
            columns={[
              {
                key: "sku",
                header: "SKU",
                render: p => (
                  <span className="fw-medium font-monospace fs-12">
                    {p.sku}
                  </span>
                ),
              },
              {
                key: "price",
                header: t("mer.omnichannel.channelPrice"),
                headerClassName: "text-end",
                className: "text-end fw-medium",
                render: p => fmtVnd(p.price),
              },
              {
                key: "updated",
                header: t("mer.omnichannel.updated"),
                render: p => fmtTime(p.updatedAt),
              },
              {
                key: "actions",
                header: t("mer.omnichannel.actions"),
                headerClassName: "text-end",
                className: "text-end",
                render: p => (
                  <CrudRowActions
                    actions={[
                      {
                        label: t("mer.omnichannel.changePrice"),
                        icon: "ri-pencil-fill",
                        onClick: () => {
                          setPriceSku(p.sku);
                          setPriceValue(String(p.price));
                          setPriceSubmitted(false);
                          setPriceOpen(true);
                        },
                      },
                    ]}
                  />
                ),
              },
            ]}
          />
        </React.Fragment>
      )}

      <LiveFormPage
        t={t}
        isOpen={formOpen}
        title={
          editing
            ? t("mer.omnichannel.editChannelSettings")
            : t("mer.omnichannel.newSalesChannel")
        }
        submitLabel={
          editing
            ? t("mer.omnichannel.saveSettings")
            : t("mer.omnichannel.createChannel")
        }
        busy={busy}
        canSubmit={formValid}
        onClose={() => setFormOpen(false)}
        onSubmit={submitForm}
      >
        <SelectField
          label={t("mer.omnichannel.channelType")}
          col={6}
          value={type}
          onChange={v => setType(v as ChannelType)}
          disabled={!!editing}
          options={[
            {
              value: "marketplace",
              label: t("mer.omnichannel.marketplace"),
            },
            {
              value: "web-storefront",
              label: t("mer.omnichannel.webStorefront"),
            },
            { value: "social", label: t("mer.omnichannel.social") },
          ]}
          help={
            editing
              ? t("mer.omnichannel.channelTypeCannotChangeAfterCreation")
              : undefined
          }
        />
        <TextField
          label={t("mer.omnichannel.channelName")}
          col={6}
          required
          value={name}
          onChange={setName}
          placeholder={t("mer.omnichannel.eGShopeeMallMainWebsite")}
          error={reqError(t, name)}
          showError={submitted}
        />
        <TextField
          label={t("mer.omnichannel.sellingWarehouseCode")}
          col={6}
          required
          value={warehouse}
          onChange={setWarehouse}
          error={reqError(t, warehouse)}
          showError={submitted}
        />
        <NumField
          label={t("mer.omnichannel.stockBufferUnits")}
          col={6}
          required
          value={stockBuffer}
          onChange={setStockBuffer}
          error={numError(t, stockBuffer, { required: true, min: 0 })}
          showError={submitted || stockBuffer !== ""}
          help={t("mer.omnichannel.thisQuantityIsHeldBackFromChannel")}
        />
        {editing && (
          <Col md={12}>
            <FormGroup className="mb-3">
              <div className="form-check form-switch form-switch-md">
                <Input
                  type="checkbox"
                  className="form-check-input"
                  id="channel-active"
                  checked={active}
                  onChange={e => setActive(e.target.checked)}
                />
                <Label className="form-check-label" for="channel-active">
                  {t("mer.omnichannel.sellingOnThisChannel")}
                </Label>
              </div>
            </FormGroup>
          </Col>
        )}
      </LiveFormPage>

      <LiveFormPage
        t={t}
        isOpen={priceOpen}
        title={t("mer.omnichannel.setChannelPrice")}
        submitLabel={t("mer.omnichannel.setPrice")}
        busy={busy}
        canSubmit={priceValid}
        onClose={() => setPriceOpen(false)}
        onSubmit={submitPrice}
        size="sm"
      >
        <TextField
          label="SKU"
          required
          value={priceSku}
          onChange={setPriceSku}
          error={reqError(t, priceSku)}
          showError={priceSubmitted}
        />
        <NumField
          label={t("mer.omnichannel.channelPriceVnd")}
          required
          value={priceValue}
          onChange={setPriceValue}
          error={numError(t, priceValue, { required: true, min: 0 })}
          showError={priceSubmitted}
          help={priceValue ? fmtVnd(Number(priceValue)) : undefined}
        />
      </LiveFormPage>
    </React.Fragment>
  );
}

// ── Price sync settings + drift report + change log ────────────────────────
function PriceSyncSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(omniOrgId);
  const { channels } = useChannels(orgId);
  const [policy, setPolicy] = useState<PriceSyncPolicy | null>(null);
  const [mode, setMode] = useState<PriceSyncMode>("report-only");
  const [threshold, setThreshold] = useState("0");
  const [drift, setDrift] = useState<PriceDriftEntry[]>([]);
  const [driftChannel, setDriftChannel] = useState("");
  const [driftSearch, setDriftSearch] = useState("");
  const [driftPage, setDriftPage] = useState(1);
  const [run, setRun] = useState<PriceSyncRun | null>(null);
  const [logPage, setLogPage] = useState(1);
  const [logSearch, setLogSearch] = useState("");
  const debouncedLogSearch = useDebounced(logSearch);
  const [log, setLog] = useState<PageResult<PriceChangeLogEntry> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadDrift = useCallback(() => {
    getPriceDrift(orgId, driftChannel || undefined)
      .then(setDrift)
      .catch(e =>
        setError(
          errText(e, t("mer.omnichannel.couldNotLoadThePriceDriftReport"))
        )
      );
  }, [orgId, driftChannel, t]);

  useEffect(() => {
    getPriceSyncPolicy(orgId)
      .then(p => {
        setPolicy(p);
        setMode(p.mode);
        setThreshold(String(p.driftThresholdPercent));
      })
      .catch(e =>
        setError(
          errText(e, t("mer.omnichannel.couldNotLoadThePriceSyncPolicy"))
        )
      );
  }, [orgId, t]);
  useEffect(loadDrift, [loadDrift]);
  useEffect(() => {
    listPriceChangeLog(
      orgId,
      { search: debouncedLogSearch || undefined },
      logPage,
      10
    )
      .then(setLog)
      .catch(() => setLog(null));
  }, [orgId, debouncedLogSearch, logPage]);

  const thresholdError = numError(t, threshold, {
    required: true,
    min: 0,
    max: 100,
  });
  const submitPolicy = async () => {
    if (thresholdError) return;
    setBusy(true);
    try {
      const saved = await setPriceSyncPolicy(orgId, {
        mode,
        driftThresholdPercent: Number(threshold),
      });
      setPolicy(saved);
      notifySuccess(t("mer.omnichannel.priceSyncPolicySaved"));
      loadDrift();
    } catch (e) {
      notifyError(e, t("mer.omnichannel.couldNotSaveThePolicy"));
    } finally {
      setBusy(false);
    }
  };
  const doRun = async () => {
    setBusy(true);
    try {
      const result = await runPriceSync(orgId, {
        channelId: driftChannel || undefined,
      });
      setRun(result);
      notifySuccess(
        t("mer.omnichannel.syncFinishedCheckedDriftedCorrected", {
          v1: result.checked,
          v2: result.drifted,
          v3: result.corrected,
        })
      );
      loadDrift();
      setLogPage(1);
      listPriceChangeLog(orgId, {}, 1, 10)
        .then(setLog)
        .catch(() => undefined);
    } catch (e) {
      notifyError(e, t("mer.omnichannel.couldNotRunPriceSync"));
    } finally {
      setBusy(false);
    }
  };

  const driftRowsAll = run ? run.entries : drift;
  const driftRows = driftRowsAll.filter(d => matchesSearch(driftSearch, d.sku));
  const driftPageRows = driftRows.slice((driftPage - 1) * 10, driftPage * 10);
  const statuses = driftStatus(t);
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.omnichannel.channelPriceSync")}
        pageTitle={t("mer.omnichannel.pageTitle")}
      />
      <Row className="g-3 mb-3">
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.channelPricesChecked")}
            value={fmtNum(driftRowsAll.length)}
            icon="ri-price-tag-3-line"
            color="primary"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.driftedFromMaster")}
            value={fmtNum(
              driftRowsAll.filter(d => d.status === "drifted").length
            )}
            icon="ri-alarm-warning-line"
            color="danger"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.inSync2")}
            value={fmtNum(
              driftRowsAll.filter(d => d.status === "in-sync").length
            )}
            icon="ri-check-double-line"
            color="success"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.omnichannel.noMasterPrice")}
            value={fmtNum(
              driftRowsAll.filter(d => d.status === "no-master-price").length
            )}
            icon="ri-question-line"
            color="warning"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <Row>
        <Col lg={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.omnichannel.priceSyncSettings")}
              </h5>
              <Row>
                <SelectField
                  label={t("mer.omnichannel.syncMode")}
                  value={mode}
                  onChange={v => setMode(v as PriceSyncMode)}
                  options={[
                    {
                      value: "report-only",
                      label: t("mer.omnichannel.reportDriftOnly"),
                    },
                    {
                      value: "apply-master",
                      label: t("mer.omnichannel.autoCorrectToMasterPrice"),
                    },
                  ]}
                />
                <NumField
                  label={t("mer.omnichannel.allowedDrift")}
                  required
                  decimal
                  value={threshold}
                  onChange={setThreshold}
                  error={thresholdError}
                  showError={threshold !== ""}
                  help={t(
                    "mer.omnichannel.onlyDriftBeyondThisThresholdCountsAs"
                  )}
                />
              </Row>
              <Button
                color="primary"
                disabled={busy || !!thresholdError}
                onClick={submitPolicy}
              >
                {busy ? (
                  <Spinner size="sm" />
                ) : (
                  <i className="ri-save-line align-bottom me-1"></i>
                )}
                {t("mer.omnichannel.saveSettings2")}
              </Button>
              {policy && (
                <p className="text-muted mt-3 mb-0 fs-13">
                  {t("mer.omnichannel.currentlyApplied")}:{" "}
                  {policy.mode === "report-only"
                    ? t("mer.omnichannel.reportOnly")
                    : t("mer.omnichannel.autoCorrectToMaster")}
                  , {t("mer.omnichannel.threshold")}{" "}
                  {policy.driftThresholdPercent}%.{" "}
                  {t("mer.omnichannel.masterPricesLiveInTheProductCatalog")}
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg={8}>
          <CrudDataTable<PriceDriftEntry>
            title={t("mer.omnichannel.priceDriftReport")}
            rows={driftPageRows}
            rowKey={d => `${d.channelId}-${d.sku}`}
            total={driftRows.length}
            page={driftPage}
            pageSize={10}
            onPageChange={setDriftPage}
            searchValue={driftSearch}
            onSearchChange={v => {
              setDriftSearch(v);
              setDriftPage(1);
            }}
            searchPlaceholder={t("mer.omnichannel.searchSku")}
            toolbar={
              <React.Fragment>
                <Input
                  type="select"
                  style={{ width: 200 }}
                  value={driftChannel}
                  aria-label={t("mer.omnichannel.filterByChannel")}
                  onChange={e => {
                    setDriftChannel(e.target.value);
                    setRun(null);
                    setDriftPage(1);
                  }}
                >
                  <option value="">{t("mer.omnichannel.allChannels")}</option>
                  {channels.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Input>
                <Button color="primary" disabled={busy} onClick={doRun}>
                  {busy ? (
                    <Spinner size="sm" />
                  ) : (
                    <i className="ri-refresh-line align-bottom me-1"></i>
                  )}
                  {t("mer.omnichannel.runSync")}
                </Button>
              </React.Fragment>
            }
            emptyTitle={t("mer.omnichannel.noPriceDriftData")}
            emptyHint={t("mer.omnichannel.setChannelPricesFirstThenRunSync")}
            columns={[
              {
                key: "channel",
                header: t("mer.omnichannel.channel"),
                render: d => channelName(channels, d.channelId, t),
              },
              {
                key: "sku",
                header: "SKU",
                render: d => (
                  <span className="fw-medium font-monospace fs-12">
                    {d.sku}
                  </span>
                ),
              },
              {
                key: "channelPrice",
                header: t("mer.omnichannel.channelPrice"),
                headerClassName: "text-end",
                className: "text-end",
                render: d => fmtVnd(d.channelPrice),
              },
              {
                key: "masterPrice",
                header: t("mer.omnichannel.masterPrice"),
                headerClassName: "text-end",
                className: "text-end",
                render: d => fmtVnd(d.masterPrice),
              },
              {
                key: "drift",
                header: t("mer.omnichannel.drift"),
                headerClassName: "text-end",
                className: "text-end",
                render: d =>
                  d.driftPercent === undefined ? (
                    "—"
                  ) : (
                    <span
                      className={
                        d.status === "drifted" ? "text-danger fw-medium" : ""
                      }
                    >
                      {formatDecimalPlain(d.driftPercent, numberLocale(), 2)}
                    </span>
                  ),
              },
              {
                key: "status",
                header: t("mer.omnichannel.status"),
                render: d => (
                  <StatusBadge color={statuses[d.status]?.color ?? "secondary"}>
                    {statuses[d.status]?.label ?? enumLabel(t, d.status)}
                  </StatusBadge>
                ),
              },
            ]}
          />
        </Col>
      </Row>
      <CrudDataTable<PriceChangeLogEntry>
        title={t("mer.omnichannel.priceChangeLog")}
        rows={log?.items ?? []}
        rowKey={e => e.id}
        total={log?.total ?? 0}
        page={logPage}
        pageSize={10}
        onPageChange={setLogPage}
        searchValue={logSearch}
        onSearchChange={v => {
          setLogSearch(v);
          setLogPage(1);
        }}
        searchPlaceholder={t("mer.omnichannel.searchSku")}
        emptyTitle={t("mer.omnichannel.noPriceChangesYet")}
        emptyHint={t("mer.omnichannel.everyChannelPriceChangeIsRecordedHere")}
        columns={[
          {
            key: "time",
            header: t("mer.omnichannel.time"),
            render: e => fmtTime(e.createdAt),
          },
          {
            key: "channel",
            header: t("mer.omnichannel.channel"),
            render: e => channelName(channels, e.channelId, t),
          },
          {
            key: "sku",
            header: "SKU",
            render: e => (
              <span className="fw-medium font-monospace fs-12">{e.sku}</span>
            ),
          },
          {
            key: "old",
            header: t("mer.omnichannel.oldPrice"),
            headerClassName: "text-end",
            className: "text-end",
            render: e => fmtVnd(e.oldPrice),
          },
          {
            key: "new",
            header: t("mer.omnichannel.newPrice"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: e => fmtVnd(e.newPrice),
          },
          {
            key: "source",
            header: t("mer.omnichannel.source"),
            render: e => (
              <StatusBadge color={e.source === "manual" ? "info" : "primary"}>
                {e.source === "manual"
                  ? t("mer.omnichannel.manual")
                  : t("mer.omnichannel.priceSync")}
              </StatusBadge>
            ),
          },
        ]}
      />
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function OmnichannelSection({ section }: { section: string }) {
  switch (section) {
    case "orders":
      return <OrdersSection />;
    case "pre-orders":
      return <PreOrdersSection />;
    case "channels":
      return <ChannelsSection />;
    case "price-sync":
      return <PriceSyncSection />;
    default:
      return <OrdersSection />;
  }
}
