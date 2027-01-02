"use client";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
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
  cancelBuildOrder,
  checkoutOrder,
  closeShift,
  completeBuildOrder,
  createBuildOrder,
  createBuyBack,
  createExchange,
  createReturn,
  getBuildOrder,
  getComboAvailability,
  getDisplayState,
  getReceipt,
  getShift,
  getUpsellSuggestions,
  listBuildOrders,
  listBuyBacks,
  listOrderExchanges,
  listOrderReturns,
  listOrders,
  listShifts,
  openShift,
  posOrgId,
  type BuildOrderStatus,
  type ComboAvailability,
  type OrderDisplayState,
  type OrderReceipt,
  type PaymentMethod,
  type PosBuildOrder,
  type PosBuyBack,
  type PosExchange,
  type PosOrder,
  type PosReturn,
  type Shift,
  type ShiftStatus,
  type UpsellSuggestion,
} from "@/lib/mer/pos";
import {
  ErrorNotice, PanelErrorNotice,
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
import { formatDecimalTrim, formatGroupedNumber } from "@/lib/mer/money";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { roundTo } from "@/lib/mer/core";
import { MoneyText } from "@/components/mer/shared/Money";

// ─────────────────────────────────────────────────────────────────────────────
// POS — point of sale (sprint 2 professionalization).
// Velzon views via the shared CRUD components: per-module dashboard
// (KPI cards + revenue/orders chart from real orders), list tables with
// auto-search (debounced, server-side) newest-first, detail panels and
// modal create/action forms with inline validation while typing.
// No API/permission/technical codes are shown; vi + en labels follow
// the admin language switch. Checkout/return/exchange/build-order
// mutations run through the same backend pipeline as the terminal.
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

const shortId = (id?: string) => (id ? `${id.slice(0, 8)}…` : "—");
/** Business order code (DH-000123); truncated UUID only as a last resort. */
const orderCode = (order: { id: string; code?: string }) =>
  order.code ?? shortId(order.id);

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
    return opts.required ? t("mer.pos.valueIsRequired") : null;
  const n = Number(value);
  if (Number.isNaN(n)) return t("mer.pos.mustBeANumber");
  if (opts.min !== undefined && n < opts.min)
    return t("mer.pos.mustBeAtLeast", { v1: opts.min });
  if (opts.max !== undefined && n > opts.max)
    return t("mer.pos.mustBeAtMost", { v1: opts.max });
  return null;
}
const reqError = (t: TFunction, value: string) =>
  value.trim().replace(/\s+/g, " ") === ""
    ? t("mer.pos.thisFieldIsRequired")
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
            {t("mer.pos.cancel")}
          </Button>
          <Button color="primary" type="submit" disabled={busy || !canSubmit}>
            {busy ? <Spinner size="sm" /> : submitLabel}
          </Button>

      </div>
    </Form>
    </EntityPage>
  );
}

// ── Shared labels ───────────────────────────────────────────────────────────
const orderStatus = (
  t: TFunction
): Record<PosOrder["status"], { label: string; color: CrudBadgeColor }> => ({
  completed: { label: t("mer.pos.completed"), color: "success" },
  "partially-returned": {
    label: t("mer.pos.partiallyReturned"),
    color: "warning",
  },
  returned: {
    label: t("mer.pos.fullyReturned"),
    color: "secondary",
  },
});
const paymentLabel = (t: TFunction, method: string) =>
  method === "cash"
    ? t("mer.pos.cash")
    : method === "bank-transfer"
      ? t("mer.pos.bankTransfer")
      : method === "card"
        ? t("mer.pos.card")
        : method;
const paymentOptions = (t: TFunction) => [
  { value: "cash", label: t("mer.pos.cash") },
  { value: "bank-transfer", label: t("mer.pos.bankTransfer") },
  { value: "card", label: t("mer.pos.card") },
];

function OrderLinesTable({ t, order }: { t: TFunction; order: PosOrder }) {
  return (
    <div className="table-responsive">
      <Table className="align-middle table-nowrap mb-0" hover>
        <thead className="table-light text-muted">
          <tr>
            <th>SKU</th>
            <th>{t("mer.pos.item")}</th>
            <th className="text-end">{t("mer.pos.qty")}</th>
            <th className="text-end">{t("mer.pos.unitPrice")}</th>
            <th className="text-end">{t("mer.pos.discount")}</th>
            <th className="text-end">{t("mer.pos.amount")}</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line, i) => (
            <tr key={`${line.sku}-${i}`}>
              <td>
                <span className="fw-medium font-monospace fs-12">
                  {line.sku}
                </span>
                {line.lineType && line.lineType !== "goods" && (
                  <span className="ms-2">
                    <StatusBadge color="info">
                      {line.lineType === "agency-collection"
                        ? t("mer.pos.agencyCollection")
                        : t("mer.pos.digitalService")}
                    </StatusBadge>
                  </span>
                )}
              </td>
              <td>{line.name || "—"}</td>
              <td className="text-end">{fmtNum(line.quantity)}</td>
              <td className="text-end">{fmtVnd(line.unitPrice)}</td>
              <td className="text-end">{fmtVnd(line.discountAmount)}</td>
              <td className="text-end fw-medium">{fmtVnd(line.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

// ── Module dashboard (on the orders screen): KPI + daily chart from
// the most recent 100 real orders, open shifts and pending builds. ────────
function PosDashboard({
  t,
  orgId,
  refreshKey,
}: {
  t: TFunction;
  orgId: string;
  refreshKey: number;
}) {
  const [orders, setOrders] = useState<PosOrder[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [openShifts, setOpenShifts] = useState(0);
  const [reservedBuilds, setReservedBuilds] = useState(0);
  const [buyBacks, setBuyBacks] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      listOrders(orgId, {}, 1, 100),
      listShifts(orgId, { status: "open" }, 1, 1),
      listBuildOrders(orgId, { status: "reserved" }, 1, 1),
      listBuyBacks(orgId, {}, 1, 1),
    ]).then(([o, s, b, bb]) => {
      if (!alive) return;
      if (o.status === "fulfilled") {
        setOrders(o.value.items);
        setTotalOrders(o.value.total);
      }
      if (s.status === "fulfilled") setOpenShifts(s.value.total);
      if (b.status === "fulfilled") setReservedBuilds(b.value.total);
      if (bb.status === "fulfilled") setBuyBacks(bb.value.total);
    });
    return () => {
      alive = false;
    };
  }, [orgId, refreshKey]);

  const revenue = orders.reduce((sum, o) => sum + o.total, 0);
  const avg = orders.length ? roundTo(revenue / orders.length) : 0;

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
            title: { text: t("mer.pos.revenue") },
            labels: {
              formatter: (v: number) =>
                Math.abs(v) >= 1_000_000
                  ? `${formatDecimalTrim((v / 1_000_000), numberLocale())} ${t("mer.pos.millionSuffix")}`
                  : formatDecimalTrim(v, numberLocale()),
            },
          },
          {
            opposite: true,
            title: { text: t("mer.pos.orders") },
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
                  : `${Math.round(y)} ${t("mer.pos.orders2")}`,
            },
          ],
        },
      } as any,
      series: [
        {
          name: t("mer.pos.revenue2"),
          type: "bar",
          data: days.map(d => d.revenue),
        },
        {
          name: t("mer.pos.orders"),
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
            label={t("mer.pos.totalPosOrders")}
            value={fmtNum(totalOrders)}
            sub={t("mer.pos.allTime")}
            icon="ri-shopping-basket-2-line"
            color="primary"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.revenueLatest100Orders")}
            value={fmtVnd(revenue)}
            sub={`${t("mer.pos.average")} ${fmtVnd(avg)}/${t("mer.pos.order")}`}
            icon="ri-money-dollar-circle-line"
            color="success"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.openShifts")}
            value={fmtNum(openShifts)}
            sub={t("mer.pos.cashiersCurrentlySelling")}
            icon="ri-time-line"
            color="info"
          />
        </Col>
        <Col xl={3} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.buildOrdersReservingParts")}
            value={fmtNum(reservedBuilds)}
            sub={`${fmtNum(buyBacks)} ${t("mer.pos.buyBacksRecorded")}`}
            icon="ri-tools-line"
            color="warning"
          />
        </Col>
      </Row>
      <Card>
        <CardBody>
          <h5 className="card-title mb-0">
            {t("mer.pos.revenueOrdersLast14Days")}
          </h5>
          <p className="text-muted fs-12 mb-2">
            {t("mer.pos.computedFromTheLatest100OrdersIn")}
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

// ── Orders: dashboard + list + detail + checkout/return/exchange ───────────
interface SaleLine {
  sku: string;
  quantity: string;
  unitPrice: string;
  discountAmount: string;
}
const emptyLine = (): SaleLine => ({
  sku: "",
  quantity: "1",
  unitPrice: "",
  discountAmount: "0",
});

function SaleLinesEditor({
  t,
  lines,
  setLines,
  submitted,
}: {
  t: TFunction;
  lines: SaleLine[];
  setLines: (l: SaleLine[]) => void;
  submitted: boolean;
}) {
  const update = (i: number, patch: Partial<SaleLine>) =>
    setLines(lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  return (
    <Col md={12}>
      <div className="d-flex align-items-center mb-2">
        <Label className="mb-0 flex-grow-1">
          {t("mer.pos.items")} <span className="text-danger">*</span>
        </Label>
        <Button
          size="sm"
          color="light"
          onClick={() => setLines([...lines, emptyLine()])}
        >
          <i className="ri-add-line align-bottom me-1"></i>
          {t("mer.pos.addItem")}
        </Button>
      </div>
      {lines.map((line, i) => {
        const lineTotal =
          Number(line.quantity || 0) * Number(line.unitPrice || 0) -
          Number(line.discountAmount || 0);
        return (
          <Row key={i} className="g-2 align-items-start">
            <TextField
              label="SKU"
              col={3}
              required
              value={line.sku}
              onChange={v => update(i, { sku: v })}
              error={reqError(t, line.sku)}
              showError={submitted}
            />
            <NumField
              label={t("mer.pos.quantity")}
              col={2}
              required
              value={line.quantity}
              onChange={v => update(i, { quantity: v })}
              error={numError(t, line.quantity, { required: true, min: 1 })}
              showError={submitted || line.quantity !== ""}
            />
            <NumField
              label={t("mer.pos.unitPriceVnd")}
              col={3}
              required
              value={line.unitPrice}
              onChange={v => update(i, { unitPrice: v })}
              error={numError(t, line.unitPrice, { required: true, min: 0 })}
              showError={submitted}
            />
            <NumField
              label={t("mer.pos.discountVnd")}
              col={2}
              value={line.discountAmount}
              onChange={v => update(i, { discountAmount: v })}
              error={
                lineTotal < 0
                  ? t("mer.pos.discountExceedsLineAmount")
                  : numError(t, line.discountAmount, { min: 0 })
              }
              showError={submitted || line.discountAmount !== ""}
            />
            <Col md={2}>
              <FormGroup className="mb-3">
                <Label>{t("mer.pos.amount")}</Label>
                <div
                  className="d-flex align-items-center gap-2"
                  style={{ minHeight: 38 }}
                >
                  <span className="fw-medium">
                    {fmtVnd(Math.max(0, lineTotal))}
                  </span>
                  {lines.length > 1 && (
                    <Button
                      size="sm"
                      color="light"
                      className="text-danger"
                      aria-label={t("mer.pos.removeItem")}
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
  );
}
const saleLinesValid = (lines: SaleLine[]) =>
  lines.length > 0 &&
  lines.every(
    l =>
      l.sku.trim() !== "" &&
      Number(l.quantity) >= 1 &&
      l.unitPrice !== "" &&
      Number(l.unitPrice) >= 0 &&
      Number(l.discountAmount || 0) <= Number(l.quantity) * Number(l.unitPrice)
  );
const toSaleLines = (lines: SaleLine[]) =>
  lines.map(l => ({
    sku: l.sku.trim(),
    quantity: Number(l.quantity),
    unitPrice: Number(l.unitPrice),
    discountAmount: Number(l.discountAmount || 0),
  }));

function OrdersSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(posOrgId);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [status, setStatus] = useState<"" | PosOrder["status"]>("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<PosOrder> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [returns, setReturns] = useState<PosReturn[]>([]);
  const [exchanges, setExchanges] = useState<PosExchange[]>([]);
  const [display, setDisplay] = useState<OrderDisplayState | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [panelErrors, setPanelErrors] = useState<Record<string,string>>({});

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listOrders(
      orgId,
      { search: debouncedSearch || undefined, status: status || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e => setError(errText(e, t("mer.pos.couldNotLoadPosOrders"))))
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, status, page, t]);
  useEffect(load, [load]);

  const openDetail = useCallback(
    (orderId: string) => {
      setSelectedId(orderId);
      setDetailError(null);
      void settlePanelLoads([
        { key: "receipt", load: () => getReceipt(orgId, orderId), apply: setReceipt },
        { key: "returns", load: () => listOrderReturns(orgId, orderId), apply: setReturns },
        { key: "exchanges", load: () => listOrderExchanges(orgId, orderId), apply: setExchanges },
        { key: "display", load: () => getDisplayState(orgId, orderId), apply: setDisplay },
      ]).then(({errors}) => {
        const texts = panelErrorTexts(errors, e => errText(e, t("mer.pos.couldNotLoadOrderDetail")));
        if (texts.receipt) setDetailError(texts.receipt);
        const {receipt: _r, ...rest} = texts; setPanelErrors(rest);
      });
    },
    [orgId, t]
  );

  // Checkout modal
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [openShifts, setOpenShifts] = useState<Shift[]>([]);
  const [shiftId, setShiftId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [vatPercent, setVatPercent] = useState("10");
  const [lines, setLines] = useState<SaleLine[]>([emptyLine()]);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const openCheckout = () => {
    setSubmitted(false);
    setLines([emptyLine()]);
    setCheckoutOpen(true);
    listShifts(orgId, { status: "open" }, 1, 100)
      .then(r => {
        setOpenShifts(r.items);
        setShiftId(r.items[0]?.id ?? "");
      })
      .catch(() => setOpenShifts([]));
  };
  const checkoutValid =
    shiftId !== "" &&
    warehouseId.trim() !== "" &&
    !numError(t, vatPercent, { required: true, min: 0, max: 100 }) &&
    saleLinesValid(lines);
  const submitCheckout = async () => {
    setSubmitted(true);
    if (!checkoutValid) return;
    setBusy(true);
    try {
      const order = await checkoutOrder(orgId, {
        shiftId,
        warehouseId: warehouseId.trim(),
        customerId: customerId.trim() || undefined,
        lines: toSaleLines(lines),
        paymentMethod: payment,
        vatRate: Number(vatPercent) / 100,
      });
      notifySuccess(t("mer.pos.posOrderCreated"));
      setCheckoutOpen(false);
      setRefreshKey(k => k + 1);
      load();
      if (order?.id) openDetail(order.id);
    } catch (e) {
      notifyError(e, t("mer.pos.couldNotCreateTheOrder"));
    } finally {
      setBusy(false);
    }
  };

  // Return / exchange modals (from the detail panel)
  const [returnOpen, setReturnOpen] = useState(false);
  const [exchangeOpen, setExchangeOpen] = useState(false);
  const [returnQty, setReturnQty] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [newLines, setNewLines] = useState<SaleLine[]>([emptyLine()]);
  const [actionSubmitted, setActionSubmitted] = useState(false);

  const returnedBySku = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of returns)
      for (const l of r.lines)
        map.set(l.sku, (map.get(l.sku) ?? 0) + l.quantity);
    return map;
  }, [returns]);

  const openReturn = () => {
    setActionSubmitted(false);
    setReason("");
    setReturnQty({});
    setReturnOpen(true);
  };
  const openExchange = () => {
    setActionSubmitted(false);
    setReason("");
    setReturnQty({});
    setNewLines([emptyLine()]);
    setExchangeOpen(true);
  };
  const pickedReturnLines = () =>
    (receipt?.order.lines ?? [])
      .map(l => ({ sku: l.sku, quantity: Number(returnQty[l.sku] || 0) }))
      .filter(l => l.quantity > 0);
  const returnValid =
    !!receipt &&
    reason.trim() !== "" &&
    pickedReturnLines().length > 0 &&
    receipt.order.lines.every(l => {
      const q = Number(returnQty[l.sku] || 0);
      const remaining = l.quantity - (returnedBySku.get(l.sku) ?? 0);
      return q >= 0 && q <= remaining;
    });

  const submitReturn = async () => {
    setActionSubmitted(true);
    if (!returnValid || !receipt) return;
    setBusy(true);
    try {
      await createReturn(orgId, receipt.order.id, {
        lines: pickedReturnLines(),
        reason: reason.trim(),
      });
      notifySuccess(t("mer.pos.returnRecordedAndRefunded"));
      setReturnOpen(false);
      setRefreshKey(k => k + 1);
      load();
      openDetail(receipt.order.id);
    } catch (e) {
      notifyError(e, t("mer.pos.couldNotRecordTheReturn"));
    } finally {
      setBusy(false);
    }
  };
  const submitExchange = async () => {
    setActionSubmitted(true);
    if (!returnValid || !saleLinesValid(newLines) || !receipt) return;
    setBusy(true);
    try {
      await createExchange(orgId, receipt.order.id, {
        returnedLines: pickedReturnLines(),
        newLines: toSaleLines(newLines),
        reason: reason.trim(),
      });
      notifySuccess(t("mer.pos.exchangeRecorded"));
      setExchangeOpen(false);
      setRefreshKey(k => k + 1);
      load();
      openDetail(receipt.order.id);
    } catch (e) {
      notifyError(e, t("mer.pos.couldNotRecordTheExchange"));
    } finally {
      setBusy(false);
    }
  };

  const returnQtyFields = receipt?.order.lines.map(line => {
    const remaining = line.quantity - (returnedBySku.get(line.sku) ?? 0);
    const value = returnQty[line.sku] ?? "";
    return (
      <NumField
        key={line.sku}
        label={`${line.sku}${line.name ? ` — ${line.name}` : ""} (${t("mer.pos.returnable")}: ${remaining})`}
        col={6}
        value={value}
        placeholder="0"
        onChange={v => setReturnQty(prev => ({ ...prev, [line.sku]: v }))}
        error={numError(t, value, { min: 0, max: Math.max(0, remaining) })}
        showError={actionSubmitted || value !== ""}
      />
    );
  });

  const statuses = orderStatus(t);
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.pos.orders")}
        pageTitle={t("mer.pos.pageTitle")}
      />
      <PosDashboard t={t} orgId={orgId} refreshKey={refreshKey} />
      <ErrorNotice error={error} />
      <CrudDataTable<PosOrder>
        title={t("mer.pos.orderList")}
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
        searchPlaceholder={t("mer.pos.searchOrderCustomerSku")}
        toolbar={
          <Input
            type="select"
            style={{ width: 190 }}
            value={status}
            aria-label={t("mer.pos.filterByStatus")}
            onChange={e => {
              setStatus(e.target.value as "" | PosOrder["status"]);
              setPage(1);
            }}
          >
            <option value="">{t("mer.pos.allStatuses")}</option>
            {Object.entries(statuses).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Input>
        }
        onAdd={openCheckout}
        addLabel={t("mer.pos.newSale")}
        emptyTitle={t("mer.pos.noOrdersYet")}
        emptyHint={t("mer.pos.createTheFirstSaleOrChangeThe")}
        selectedKey={selectedId}
        onRowClick={o => openDetail(o.id)}
        columns={[
          {
            key: "time",
            header: t("mer.pos.time"),
            render: o => fmtTime(o.createdAt),
          },
          {
            key: "id",
            header: t("mer.pos.order2"),
            render: o => (
              <span
                className="fw-medium font-monospace fs-12 text-nowrap"
                title={o.id}
              >
                {orderCode(o)}
              </span>
            ),
          },
          {
            key: "customer",
            header: t("mer.pos.customer"),
            render: o =>
              o.customerId
                ? t("mer.pos.registeredCustomer")
                : t("mer.pos.walkIn"),
          },
          {
            key: "items",
            header: t("mer.pos.items2"),
            render: o => o.lines.map(l => `${l.sku} ×${l.quantity}`).join(", "),
          },
          {
            key: "payment",
            header: t("mer.pos.payment"),
            render: o => paymentLabel(t, o.paymentMethod),
          },
          {
            key: "status",
            header: t("mer.pos.status"),
            render: o => (
              <StatusBadge color={statuses[o.status].color}>
                {statuses[o.status].label}
              </StatusBadge>
            ),
          },
          {
            key: "total",
            header: t("mer.pos.total"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: o => fmtVnd(o.total),
          },
          {
            key: "actions",
            header: t("mer.pos.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: o => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.pos.viewDetail"),
                    icon: "ri-eye-line",
                    onClick: () => openDetail(o.id),
                  },
                ]}
              />
            ),
          },
        ]}
      />

      {selectedId && (
        <Card>
          <CardBody>
            <div className="d-flex align-items-center flex-wrap gap-2 mb-3">
              <h5 className="card-title mb-0 flex-grow-1">
                {t("mer.pos.orderDetail")}{" "}
                <span
                  className="font-monospace fs-13 text-nowrap"
                  title={selectedId}
                >
                  {receipt ? orderCode(receipt.order) : shortId(selectedId)}
                </span>
              </h5>
              {receipt && receipt.order.status !== "returned" && (
                <React.Fragment>
                  <Button size="sm" color="light" onClick={openReturn}>
                    <i className="ri-arrow-go-back-line align-bottom me-1"></i>
                    {t("mer.pos.return")}
                  </Button>
                  <Button size="sm" color="light" onClick={openExchange}>
                    <i className="ri-exchange-line align-bottom me-1"></i>
                    {t("mer.pos.exchange")}
                  </Button>
                </React.Fragment>
              )}
            </div>
            <ErrorNotice error={detailError} />{Object.entries(panelErrors).map(([key,message]) => <PanelErrorNotice key={key} error={message} />)}
            {receipt && (
              <React.Fragment>
                <Row className="mb-3">
                  {[
                    [t("mer.pos.subtotal"), fmtVnd(receipt.order.subtotal)],
                    [
                      t("mer.pos.discount2"),
                      fmtVnd(receipt.order.discountTotal),
                    ],
                    [
                      `VAT (${roundTo(receipt.order.vatRate * 100)}%)`,
                      fmtVnd(receipt.order.vatAmount),
                    ],
                    [t("mer.pos.totalPaid"), fmtVnd(receipt.order.total)],
                  ].map(([label, value]) => (
                    <Col md={3} key={label}>
                      <div className="text-muted fs-13">{label}</div>
                      <div className="fw-semibold">{value}</div>
                    </Col>
                  ))}
                </Row>
                <OrderLinesTable t={t} order={receipt.order} />
                <p className="text-muted mt-3 mb-0 fs-13">
                  {t("mer.pos.cashierShift")}: {receipt.shift.cashierId} ·{" "}
                  {t("mer.pos.opened")} {fmtTime(receipt.shift.openedAt)}
                  {display &&
                    ` · ${t("mer.pos.customerDisplayUpdated")} ${fmtTime(display.updatedAt)}`}
                </p>
              </React.Fragment>
            )}
            {returns.length > 0 && (
              <React.Fragment>
                <h6 className="mt-4">
                  {t("mer.pos.returns")} ({returns.length})
                </h6>
                <div className="table-responsive">
                  <Table className="align-middle table-nowrap mb-0" hover>
                    <thead className="table-light text-muted">
                      <tr>
                        <th>{t("mer.pos.time")}</th>
                        <th>{t("mer.pos.returnedItems")}</th>
                        <th>{t("mer.pos.reason")}</th>
                        <th className="text-end">{t("mer.pos.refund")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {returns.map(r => (
                        <tr key={r.id}>
                          <td>{fmtTime(r.createdAt)}</td>
                          <td>
                            {r.lines
                              .map(l => `${l.sku} ×${l.quantity}`)
                              .join(", ")}
                          </td>
                          <td>{r.reason}</td>
                          <td className="text-end fw-medium">
                            {fmtVnd(r.refundTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </React.Fragment>
            )}
            {exchanges.length > 0 && (
              <React.Fragment>
                <h6 className="mt-4">
                  {t("mer.pos.exchanges")} ({exchanges.length})
                </h6>
                <div className="table-responsive">
                  <Table className="align-middle table-nowrap mb-0" hover>
                    <thead className="table-light text-muted">
                      <tr>
                        <th>{t("mer.pos.time")}</th>
                        <th>{t("mer.pos.returnedNewItems")}</th>
                        <th>{t("mer.pos.reason")}</th>
                        <th className="text-end">{t("mer.pos.difference")}</th>
                        <th>{t("mer.pos.settlement")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exchanges.map(x => (
                        <tr key={x.id}>
                          <td>{fmtTime(x.createdAt)}</td>
                          <td>
                            {x.returnedLines
                              .map(l => `${l.sku} ×${l.quantity}`)
                              .join(", ")}
                            {" → "}
                            {x.newLines
                              .map(l => `${l.sku} ×${l.quantity}`)
                              .join(", ")}
                          </td>
                          <td>{x.reason}</td>
                          <td className="text-end fw-medium">
                            {fmtVnd(x.priceDifference)}
                          </td>
                          <td>
                            {x.settlement === "customer-pays"
                              ? t("mer.pos.customerPays")
                              : x.settlement === "refund-due"
                                ? t("mer.pos.refundDue")
                                : t("mer.pos.even")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </React.Fragment>
            )}
          </CardBody>
        </Card>
      )}

      <LiveFormPage
        t={t}
        isOpen={checkoutOpen}
        title={t("mer.pos.newPosSale")}
        submitLabel={t("mer.pos.chargeCreateOrder")}
        busy={busy}
        canSubmit={checkoutValid}
        onClose={() => setCheckoutOpen(false)}
        onSubmit={submitCheckout}
        size="xl"
      >
        <SelectField
          label={t("mer.pos.openShift")}
          col={4}
          required
          value={shiftId}
          onChange={setShiftId}
          options={
            openShifts.length
              ? openShifts.map(s => ({
                  value: s.id,
                  label: `${s.cashierId} · ${t("mer.pos.opened2")} ${fmtTime(s.openedAt)}`,
                }))
              : [
                  {
                    value: "",
                    label: t("mer.pos.noOpenShiftOpenOneFirst"),
                  },
                ]
          }
          error={reqError(t, shiftId)}
          showError={submitted}
        />
        <TextField
          label={t("mer.pos.warehouseCode")}
          col={4}
          required
          value={warehouseId}
          onChange={setWarehouseId}
          error={reqError(t, warehouseId)}
          showError={submitted}
        />
        <TextField
          label={t("mer.pos.customerCodeOptional")}
          col={4}
          value={customerId}
          onChange={setCustomerId}
          help={t("mer.pos.leaveEmptyForWalkInCustomers")}
        />
        <SelectField
          label={t("mer.pos.paymentMethod")}
          col={4}
          value={payment}
          onChange={v => setPayment(v as PaymentMethod)}
          options={paymentOptions(t)}
        />
        <NumField
          label="VAT (%)"
          col={4}
          required
          decimal
          value={vatPercent}
          onChange={setVatPercent}
          error={numError(t, vatPercent, { required: true, min: 0, max: 100 })}
          showError={submitted || vatPercent !== ""}
        />
        <Col md={4}>
          <FormGroup className="mb-3">
            <Label>{t("mer.pos.estimatedTotalInclVat")}</Label>
            <div className="fw-semibold fs-16" style={{ minHeight: 38 }}>
              <MoneyText
                value={roundTo(
                  toSaleLines(lines).reduce(
                    (s, l) =>
                      s + l.quantity * l.unitPrice - (l.discountAmount ?? 0),
                    0
                  ) *
                    (1 + Number(vatPercent || 0) / 100)
                )}
              />
            </div>
          </FormGroup>
        </Col>
        <SaleLinesEditor
          t={t}
          lines={lines}
          setLines={setLines}
          submitted={submitted}
        />
      </LiveFormPage>

      <LiveFormPage
        t={t}
        isOpen={returnOpen}
        title={t("mer.pos.returnRefund")}
        submitLabel={t("mer.pos.recordReturn")}
        busy={busy}
        canSubmit={returnValid}
        onClose={() => setReturnOpen(false)}
        onSubmit={submitReturn}
      >
        {returnQtyFields}
        <TextField
          label={t("mer.pos.returnReason")}
          required
          value={reason}
          onChange={setReason}
          error={reqError(t, reason)}
          showError={actionSubmitted}
        />
      </LiveFormPage>

      <LiveFormPage
        t={t}
        isOpen={exchangeOpen}
        title={t("mer.pos.exchangeItems")}
        submitLabel={t("mer.pos.recordExchange")}
        busy={busy}
        canSubmit={returnValid && saleLinesValid(newLines)}
        onClose={() => setExchangeOpen(false)}
        onSubmit={submitExchange}
        size="xl"
      >
        {returnQtyFields}
        <SaleLinesEditor
          t={t}
          lines={newLines}
          setLines={setNewLines}
          submitted={actionSubmitted}
        />
        <TextField
          label={t("mer.pos.exchangeReason")}
          required
          value={reason}
          onChange={setReason}
          error={reqError(t, reason)}
          showError={actionSubmitted}
        />
      </LiveFormPage>
    </React.Fragment>
  );
}

// ── Shifts ──────────────────────────────────────────────────────────────────
function ShiftsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(posOrgId);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [status, setStatus] = useState<"" | ShiftStatus>("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<Shift> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Shift | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listShifts(
      orgId,
      { search: debouncedSearch || undefined, status: status || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e => setError(errText(e, t("mer.pos.couldNotLoadShifts"))))
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, status, page, t]);
  useEffect(load, [load]);

  const openDetail = (id: string) =>
    getShift(orgId, id)
      .then(setSelected)
      .catch(e => notifyError(e, t("mer.pos.couldNotLoadShiftDetail")));

  // Open shift modal
  const [openModal, setOpenModal] = useState(false);
  const [cashier, setCashier] = useState("");
  const [openingCash, setOpeningCash] = useState("2000000");
  const [employee, setEmployee] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const openValid =
    cashier.trim() !== "" &&
    !numError(t, openingCash, { required: true, min: 0 });
  const submitOpen = async () => {
    setSubmitted(true);
    if (!openValid) return;
    setBusy(true);
    try {
      await openShift(orgId, {
        cashierId: cashier.trim(),
        openingCash: Number(openingCash),
        employeeId: employee.trim() || undefined,
      });
      notifySuccess(t("mer.pos.shiftOpened"));
      setOpenModal(false);
      setCashier("");
      load();
    } catch (e) {
      notifyError(e, t("mer.pos.couldNotOpenTheShiftTheCashier"));
    } finally {
      setBusy(false);
    }
  };

  // Close shift modal
  const [closing, setClosing] = useState<Shift | null>(null);
  const [countedCash, setCountedCash] = useState("");
  const submitClose = async () => {
    if (!closing) return;
    setBusy(true);
    try {
      const closed = await closeShift(orgId, closing.id, {
        countedCash: countedCash === "" ? undefined : Number(countedCash),
        closingCash: countedCash === "" ? undefined : Number(countedCash),
      });
      notifySuccess(t("mer.pos.shiftClosedAndCashReconciled"));
      setClosing(null);
      setCountedCash("");
      setSelected(closed);
      load();
    } catch (e) {
      notifyError(e, t("mer.pos.couldNotCloseTheShift"));
    } finally {
      setBusy(false);
    }
  };

  const openCount = (result?.items ?? []).filter(
    s => s.status === "open"
  ).length;
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.pos.shifts")}
        pageTitle={t("mer.pos.pageTitle")}
      />
      <Row className="g-3 mb-3">
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.totalShifts")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-time-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.openShiftsThisPage")}
            value={fmtNum(openCount)}
            icon="ri-play-circle-line"
            color="success"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.openingCashThisPage")}
            value={fmtVnd(
              (result?.items ?? []).reduce((s, x) => s + x.openingCash, 0)
            )}
            icon="ri-safe-2-line"
            color="info"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<Shift>
        title={t("mer.pos.shiftList")}
        rows={result?.items ?? []}
        rowKey={s => s.id}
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
        searchPlaceholder={t("mer.pos.searchCashier")}
        toolbar={
          <Input
            type="select"
            style={{ width: 170 }}
            value={status}
            aria-label={t("mer.pos.filterByStatus")}
            onChange={e => {
              setStatus(e.target.value as "" | ShiftStatus);
              setPage(1);
            }}
          >
            <option value="">{t("mer.pos.allStatuses")}</option>
            <option value="open">{t("mer.pos.open")}</option>
            <option value="closed">{t("mer.pos.closed")}</option>
          </Input>
        }
        onAdd={() => {
          setSubmitted(false);
          setOpenModal(true);
        }}
        addLabel={t("mer.pos.openShift2")}
        emptyTitle={t("mer.pos.noShiftsYet")}
        emptyHint={t("mer.pos.openTheFirstShiftToStartSelling")}
        selectedKey={selected?.id ?? null}
        onRowClick={s => openDetail(s.id)}
        columns={[
          {
            key: "cashier",
            header: t("mer.pos.cashier"),
            render: s => <span className="fw-medium">{s.cashierId}</span>,
          },
          {
            key: "opened",
            header: t("mer.pos.opened3"),
            render: s => fmtTime(s.openedAt),
          },
          {
            key: "status",
            header: t("mer.pos.status"),
            render: s => (
              <StatusBadge
                color={s.status === "open" ? "success" : "secondary"}
              >
                {s.status === "open" ? t("mer.pos.open") : t("mer.pos.closed")}
              </StatusBadge>
            ),
          },
          {
            key: "opening",
            header: t("mer.pos.openingCash"),
            headerClassName: "text-end",
            className: "text-end",
            render: s => fmtVnd(s.openingCash),
          },
          {
            key: "expected",
            header: t("mer.pos.expectedCash"),
            headerClassName: "text-end",
            className: "text-end",
            render: s => fmtVnd(s.expectedCash),
          },
          {
            key: "variance",
            header: t("mer.pos.countVariance"),
            headerClassName: "text-end",
            className: "text-end",
            render: s =>
              s.cashVariance === undefined ? (
                "—"
              ) : (
                <span
                  className={
                    s.cashVariance < 0
                      ? "text-danger fw-medium"
                      : "text-success fw-medium"
                  }
                >
                  {fmtVnd(s.cashVariance)}
                </span>
              ),
          },
          {
            key: "actions",
            header: t("mer.pos.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: s => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.pos.viewDetail"),
                    icon: "ri-eye-line",
                    onClick: () => openDetail(s.id),
                  },
                  {
                    label: t("mer.pos.closeReconcile"),
                    icon: "ri-lock-line",
                    hidden: s.status !== "open",
                    onClick: () => setClosing(s),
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
              {t("mer.pos.shiftDetailFor")} {selected.cashierId}
            </h5>
            <Row className="mb-3">
              {[
                [t("mer.pos.opened3"), fmtTime(selected.openedAt)],
                [t("mer.pos.closed2"), fmtTime(selected.closedAt)],
                [t("mer.pos.openingCash"), fmtVnd(selected.openingCash)],
                [t("mer.pos.expectedCash"), fmtVnd(selected.expectedCash)],
                [
                  t("mer.pos.countedCash"),
                  fmtVnd(selected.countedCash ?? selected.closingCash),
                ],
                [t("mer.pos.variance"), fmtVnd(selected.cashVariance)],
              ].map(([label, value]) => (
                <Col md={2} key={label}>
                  <div className="text-muted fs-13">{label}</div>
                  <div className="fw-semibold">{value}</div>
                </Col>
              ))}
            </Row>
            {selected.paymentReconciliation &&
              selected.paymentReconciliation.length > 0 && (
                <div className="table-responsive">
                  <Table className="align-middle table-nowrap mb-0" hover>
                    <thead className="table-light text-muted">
                      <tr>
                        <th>{t("mer.pos.method")}</th>
                        <th className="text-end">{t("mer.pos.orders3")}</th>
                        <th className="text-end">{t("mer.pos.gross")}</th>
                        <th className="text-end">{t("mer.pos.refunds")}</th>
                        <th className="text-end">{t("mer.pos.net")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.paymentReconciliation.map(r => (
                        <tr key={r.method}>
                          <td>{paymentLabel(t, r.method)}</td>
                          <td className="text-end">{fmtNum(r.orderCount)}</td>
                          <td className="text-end">{fmtVnd(r.gross)}</td>
                          <td className="text-end">{fmtVnd(r.refunds)}</td>
                          <td className="text-end fw-medium">
                            {fmtVnd(r.net)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
          </CardBody>
        </Card>
      )}

      <LiveFormPage
        t={t}
        isOpen={openModal}
        title={t("mer.pos.openShift3")}
        submitLabel={t("mer.pos.openShift4")}
        busy={busy}
        canSubmit={openValid}
        onClose={() => setOpenModal(false)}
        onSubmit={submitOpen}
        size="sm"
      >
        <TextField
          label={t("mer.pos.cashier")}
          required
          value={cashier}
          onChange={setCashier}
          placeholder={t("mer.pos.cashierNameOrCode")}
          error={reqError(t, cashier)}
          showError={submitted}
        />
        <NumField
          label={t("mer.pos.openingCashVnd")}
          required
          value={openingCash}
          onChange={setOpeningCash}
          error={numError(t, openingCash, { required: true, min: 0 })}
          showError={submitted || openingCash !== ""}
          help={openingCash ? fmtVnd(Number(openingCash)) : undefined}
        />
        <TextField
          label={t("mer.pos.employeeCodeOptional")}
          value={employee}
          onChange={setEmployee}
          help={t("mer.pos.whenProvidedShiftEligibilityIsChecked")}
        />
      </LiveFormPage>

      <LiveFormPage
        t={t}
        isOpen={!!closing}
        title={t("mer.pos.closeShiftReconcileCash")}
        submitLabel={t("mer.pos.closeShift")}
        busy={busy}
        canSubmit={!numError(t, countedCash, { min: 0 })}
        onClose={() => setClosing(null)}
        onSubmit={submitClose}
        size="sm"
      >
        <Col md={12}>
          <p className="text-muted fs-13">
            {t("mer.pos.cashier")}:{" "}
            <span className="fw-medium text-body">{closing?.cashierId}</span> ·{" "}
            {t("mer.pos.openingCash2")} {fmtVnd(closing?.openingCash)}
          </p>
        </Col>
        <NumField
          label={t("mer.pos.countedCashAtCloseVnd")}
          value={countedCash}
          onChange={setCountedCash}
          error={numError(t, countedCash, { min: 0 })}
          showError={countedCash !== ""}
          help={t("mer.pos.optionalExpectedCashIsStillComputed")}
        />
      </LiveFormPage>
    </React.Fragment>
  );
}

// ── Buy-backs ───────────────────────────────────────────────────────────────
function BuyBacksSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(posOrgId);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<PosBuyBack> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [warehouse, setWarehouse] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [amount, setAmount] = useState("");
  const [customer, setCustomer] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listBuyBacks(orgId, { search: debouncedSearch || undefined }, page, 20)
      .then(setResult)
      .catch(e => setError(errText(e, t("mer.pos.couldNotLoadBuyBacks"))))
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, page, t]);
  useEffect(load, [load]);

  const valid =
    warehouse.trim() !== "" &&
    sku.trim() !== "" &&
    !numError(t, quantity, { required: true, min: 1 }) &&
    !numError(t, amount, { required: true, min: 0 });
  const submit = async () => {
    setSubmitted(true);
    if (!valid) return;
    setBusy(true);
    try {
      await createBuyBack(orgId, {
        warehouseId: warehouse.trim(),
        sku: sku.trim(),
        quantity: Number(quantity),
        amount: Number(amount),
        customerId: customer.trim() || undefined,
      });
      notifySuccess(t("mer.pos.buyBackRecordedAndReceivedIntoStock"));
      setModal(false);
      setSku("");
      setAmount("");
      load();
    } catch (e) {
      notifyError(e, t("mer.pos.couldNotRecordTheBuyBack"));
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.items ?? [];
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.pos.buyBacks")}
        pageTitle={t("mer.pos.pageTitle")}
      />
      <Row className="g-3 mb-3">
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.totalBuyBacks")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-arrow-go-back-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.unitsBoughtBackThisPage")}
            value={fmtNum(rows.reduce((s, r) => s + r.quantity, 0))}
            icon="ri-smartphone-line"
            color="info"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.paidToCustomersThisPage")}
            value={fmtVnd(rows.reduce((s, r) => s + r.amount, 0))}
            icon="ri-money-dollar-circle-line"
            color="warning"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<PosBuyBack>
        title={t("mer.pos.buyBackRecords")}
        rows={rows}
        rowKey={b => b.id}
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
        searchPlaceholder={t("mer.pos.searchBoughtBackSku")}
        onAdd={() => {
          setSubmitted(false);
          setModal(true);
        }}
        addLabel={t("mer.pos.recordBuyBack")}
        emptyTitle={t("mer.pos.noBuyBacksYet")}
        emptyHint={t("mer.pos.recordTheFirstBuyBackFromA")}
        columns={[
          {
            key: "time",
            header: t("mer.pos.time"),
            render: b => fmtTime(b.createdAt),
          },
          {
            key: "sku",
            header: "SKU",
            render: b => (
              <span className="fw-medium font-monospace fs-12">{b.sku}</span>
            ),
          },
          {
            key: "qty",
            header: t("mer.pos.quantity"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => fmtNum(b.quantity),
          },
          {
            key: "customer",
            header: t("mer.pos.customer"),
            render: b =>
              b.customerId
                ? t("mer.pos.registeredCustomer")
                : t("mer.pos.walkIn"),
          },
          {
            key: "amount",
            header: t("mer.pos.paidToCustomer"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: b => fmtVnd(b.amount),
          },
        ]}
      />
      <LiveFormPage
        t={t}
        isOpen={modal}
        title={t("mer.pos.recordBuyBack")}
        submitLabel={t("mer.pos.record")}
        busy={busy}
        canSubmit={valid}
        onClose={() => setModal(false)}
        onSubmit={submit}
      >
        <TextField
          label={t("mer.pos.receivingWarehouseCode")}
          col={6}
          required
          value={warehouse}
          onChange={setWarehouse}
          error={reqError(t, warehouse)}
          showError={submitted}
        />
        <TextField
          label={t("mer.pos.boughtBackSku")}
          col={6}
          required
          value={sku}
          onChange={setSku}
          placeholder="USED-IP13-128-BLU"
          error={reqError(t, sku)}
          showError={submitted}
        />
        <NumField
          label={t("mer.pos.quantity")}
          col={4}
          required
          value={quantity}
          onChange={setQuantity}
          error={numError(t, quantity, { required: true, min: 1 })}
          showError={submitted || quantity !== ""}
        />
        <NumField
          label={t("mer.pos.paidToCustomerVnd")}
          col={8}
          required
          value={amount}
          onChange={setAmount}
          error={numError(t, amount, { required: true, min: 0 })}
          showError={submitted}
          help={amount ? fmtVnd(Number(amount)) : undefined}
        />
        <TextField
          label={t("mer.pos.customerCodeOptional")}
          value={customer}
          onChange={setCustomer}
        />
      </LiveFormPage>
    </React.Fragment>
  );
}

// ── Product tools: upsell suggestions + combo availability ─────────────────
function ProductsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(posOrgId);
  const [productId, setProductId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [suggestions, setSuggestions] = useState<UpsellSuggestion[] | null>(
    null
  );
  const [combo, setCombo] = useState<ComboAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const runUpsell = async () => {
    setSubmitted(true);
    if (!productId.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setSuggestions(
        await getUpsellSuggestions(orgId, productId.trim(), {
          warehouseId: warehouseId.trim() || undefined,
          limit: 10,
        })
      );
    } catch (e) {
      setError(errText(e, t("mer.pos.couldNotLoadCrossSellSuggestions")));
    } finally {
      setBusy(false);
    }
  };
  const runCombo = async () => {
    setSubmitted(true);
    if (!productId.trim() || !warehouseId.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setCombo(
        await getComboAvailability(orgId, productId.trim(), warehouseId.trim())
      );
    } catch (e) {
      setError(errText(e, t("mer.pos.couldNotCheckComboStock")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.pos.products")}
        pageTitle={t("mer.pos.pageTitle")}
      />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.pos.counterProductLookup")}
          </h5>
          <Row>
            <TextField
              label={t("mer.pos.productCode")}
              col={6}
              required
              value={productId}
              onChange={setProductId}
              error={reqError(t, productId)}
              showError={submitted}
              help={t("mer.pos.usedForBothCrossSellSuggestionsAnd")}
            />
            <TextField
              label={t("mer.pos.warehouseCode2")}
              col={6}
              value={warehouseId}
              onChange={setWarehouseId}
              help={t("mer.pos.requiredForComboStockOptionalForSuggestions")}
            />
          </Row>
          <div className="d-flex gap-2 flex-wrap">
            <Button
              color="primary"
              disabled={busy || !productId.trim()}
              onClick={runUpsell}
            >
              {busy ? (
                <Spinner size="sm" />
              ) : (
                <i className="ri-lightbulb-line align-bottom me-1"></i>
              )}
              {t("mer.pos.crossSellSuggestions")}
            </Button>
            <Button
              color="light"
              disabled={busy || !productId.trim() || !warehouseId.trim()}
              onClick={runCombo}
            >
              <i className="ri-archive-line align-bottom me-1"></i>
              {t("mer.pos.checkComboStock")}
            </Button>
          </div>
        </CardBody>
      </Card>
      {combo && (
        <Row className="g-3 mb-3">
          <Col xl={4} md={6} sm={6} className="d-flex">
            <KpiCard
              label={t("mer.pos.combosSellableAtWarehouse")}
              value={fmtNum(combo.available)}
              sub={
                combo.limitingComponents?.length
                  ? `${t("mer.pos.limitedBy")}: ${combo.limitingComponents
                      .map(
                        c =>
                          `${c.sku} (${t("mer.pos.stock")} ${c.available}, ${t("mer.pos.needs")} ${c.required}/combo)`
                      )
                      .join(", ")}`
                  : undefined
              }
              icon="ri-archive-line"
              color="success"
            />
          </Col>
        </Row>
      )}
      {suggestions && (
        <CrudDataTable<UpsellSuggestion>
          title={t("mer.pos.crossSellSuggestions")}
          rows={suggestions}
          rowKey={s => s.productId}
          total={suggestions.length}
          emptyTitle={t("mer.pos.noSuggestionsForThisProduct")}
          emptyHint={t("mer.pos.tryAnotherCatalogProduct")}
          columns={[
            {
              key: "sku",
              header: "SKU",
              render: s => (
                <span className="fw-medium font-monospace fs-12">{s.sku}</span>
              ),
            },
            {
              key: "name",
              header: t("mer.pos.product"),
              render: s => s.name,
            },
            {
              key: "reason",
              header: t("mer.pos.reason2"),
              render: s => (
                <StatusBadge color="info">
                  {s.reason === "same-category"
                    ? t("mer.pos.sameCategory")
                    : s.reason === "same-brand"
                      ? t("mer.pos.sameBrand")
                      : t("mer.pos.sameCategoryBrand")}
                </StatusBadge>
              ),
            },
            {
              key: "available",
              header: t("mer.pos.availableStock"),
              headerClassName: "text-end",
              className: "text-end",
              render: s =>
                s.available === undefined ? "—" : fmtNum(s.available),
            },
          ]}
        />
      )}
    </React.Fragment>
  );
}

// ── Build orders ────────────────────────────────────────────────────────────
const buildStatus = (
  t: TFunction
): Record<BuildOrderStatus, { label: string; color: CrudBadgeColor }> => ({
  reserved: { label: t("mer.pos.partsReserved"), color: "info" },
  completed: { label: t("mer.pos.completed2"), color: "success" },
  cancelled: { label: t("mer.pos.cancelled"), color: "secondary" },
});

function BuildOrdersSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(posOrgId);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [status, setStatus] = useState<"" | BuildOrderStatus>("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<PosBuildOrder> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<PosBuildOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState<PosBuildOrder | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listBuildOrders(
      orgId,
      { search: debouncedSearch || undefined, status: status || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e => setError(errText(e, t("mer.pos.couldNotLoadBuildOrders"))))
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, status, page, t]);
  useEffect(load, [load]);

  const openDetail = (id: string) =>
    getBuildOrder(orgId, id)
      .then(setSelected)
      .catch(e => notifyError(e, t("mer.pos.couldNotLoadBuildOrderDetail")));

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [buildProduct, setBuildProduct] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [customer, setCustomer] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [selections, setSelections] = useState<
    { slotKey: string; sku: string }[]
  >([{ slotKey: "", sku: "" }]);
  const createValid =
    buildProduct.trim() !== "" &&
    warehouse.trim() !== "" &&
    !numError(t, quantity, { required: true, min: 1 }) &&
    selections.length > 0 &&
    selections.every(s => s.slotKey.trim() !== "" && s.sku.trim() !== "");
  const submitCreate = async () => {
    setSubmitted(true);
    if (!createValid) return;
    setBusy(true);
    try {
      const created = await createBuildOrder(orgId, {
        buildProductId: buildProduct.trim(),
        selections: selections.map(s => ({
          slotKey: s.slotKey.trim(),
          sku: s.sku.trim(),
        })),
        warehouseId: warehouse.trim(),
        customerId: customer.trim() || undefined,
        quantity: Number(quantity),
      });
      notifySuccess(t("mer.pos.buildOrderCreatedAndPartsReserved"));
      setCreateOpen(false);
      setSelected(created);
      load();
    } catch (e) {
      notifyError(e, t("mer.pos.couldNotCreateTheBuildOrderCheck"));
    } finally {
      setBusy(false);
    }
  };

  // Complete modal
  const [completeOpen, setCompleteOpen] = useState(false);
  const [openShifts, setOpenShifts] = useState<Shift[]>([]);
  const [shiftId, setShiftId] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [serial, setSerial] = useState("");
  const openComplete = () => {
    setCompleteOpen(true);
    listShifts(orgId, { status: "open" }, 1, 100)
      .then(r => {
        setOpenShifts(r.items);
        setShiftId(r.items[0]?.id ?? "");
      })
      .catch(() => setOpenShifts([]));
  };
  const submitComplete = async () => {
    if (!selected || !shiftId) return;
    setBusy(true);
    try {
      const done = await completeBuildOrder(orgId, selected.id, {
        shiftId,
        paymentMethod: payment,
        unitSerial: serial.trim() || undefined,
      });
      notifySuccess(t("mer.pos.buildOrderCompletedAndSaleRecorded"));
      setCompleteOpen(false);
      if (done?.id) setSelected(done);
      load();
    } catch (e) {
      notifyError(e, t("mer.pos.couldNotCompleteTheBuildOrder"));
    } finally {
      setBusy(false);
    }
  };

  const statuses = buildStatus(t);
  const rows = result?.items ?? [];
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.pos.buildOrders")}
        pageTitle={t("mer.pos.pageTitle")}
      />
      <Row className="g-3 mb-3">
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.totalBuildOrders")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-tools-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.reservingPartsThisPage")}
            value={fmtNum(rows.filter(r => r.status === "reserved").length)}
            icon="ri-archive-line"
            color="info"
          />
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          <KpiCard
            label={t("mer.pos.orderValueThisPage")}
            value={fmtVnd(rows.reduce((s, r) => s + r.totalPrice, 0))}
            icon="ri-money-dollar-circle-line"
            color="success"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<PosBuildOrder>
        title={t("mer.pos.buildOrderList")}
        rows={rows}
        rowKey={b => b.id}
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
        searchPlaceholder={t("mer.pos.searchBuildNameSkuSerial")}
        toolbar={
          <Input
            type="select"
            style={{ width: 200 }}
            value={status}
            aria-label={t("mer.pos.filterByStatus")}
            onChange={e => {
              setStatus(e.target.value as "" | BuildOrderStatus);
              setPage(1);
            }}
          >
            <option value="">{t("mer.pos.allStatuses")}</option>
            {Object.entries(statuses).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Input>
        }
        onAdd={() => {
          setSubmitted(false);
          setSelections([{ slotKey: "", sku: "" }]);
          setCreateOpen(true);
        }}
        addLabel={t("mer.pos.newBuildOrder")}
        emptyTitle={t("mer.pos.noBuildOrdersYet")}
        emptyHint={t("mer.pos.createTheFirstBuildOrderToReserve")}
        selectedKey={selected?.id ?? null}
        onRowClick={b => openDetail(b.id)}
        columns={[
          {
            key: "time",
            header: t("mer.pos.time"),
            render: b => fmtTime(b.createdAt),
          },
          {
            key: "product",
            header: t("mer.pos.buildProduct"),
            render: b => (
              <React.Fragment>
                <span className="fw-medium">{b.buildProductName}</span>{" "}
                <span className="text-muted font-monospace fs-12">
                  ({b.buildProductSku})
                </span>
                {b.quantity > 1 && (
                  <span className="text-muted"> ×{b.quantity}</span>
                )}
              </React.Fragment>
            ),
          },
          {
            key: "status",
            header: t("mer.pos.status"),
            render: b => (
              <StatusBadge color={statuses[b.status].color}>
                {statuses[b.status].label}
              </StatusBadge>
            ),
          },
          {
            key: "parts",
            header: t("mer.pos.parts"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => fmtVnd(b.componentsTotal),
          },
          {
            key: "fee",
            header: t("mer.pos.assemblyFee"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => fmtVnd(b.assemblyFee),
          },
          {
            key: "total",
            header: t("mer.pos.total2"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: b => fmtVnd(b.totalPrice),
          },
          {
            key: "actions",
            header: t("mer.pos.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.pos.viewDetail"),
                    icon: "ri-eye-line",
                    onClick: () => openDetail(b.id),
                  },
                  {
                    label: t("mer.pos.completeSell"),
                    icon: "ri-check-line",
                    hidden: b.status !== "reserved",
                    onClick: () => {
                      setSelected(b);
                      openComplete();
                    },
                  },
                  {
                    label: t("mer.pos.cancelReleaseParts"),
                    icon: "ri-close-line",
                    color: "danger",
                    hidden: b.status !== "reserved",
                    onClick: () => setCancelling(b),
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
            <div className="d-flex align-items-center flex-wrap gap-2 mb-3">
              <h5 className="card-title mb-0 flex-grow-1">
                {t("mer.pos.componentsOf")} {selected.buildProductName} ×
                {selected.quantity}
              </h5>
              {selected.status === "reserved" && (
                <React.Fragment>
                  <Button
                    size="sm"
                    color="primary"
                    disabled={busy}
                    onClick={openComplete}
                  >
                    <i className="ri-check-line align-bottom me-1"></i>
                    {t("mer.pos.completeSell")}
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    className="text-danger"
                    disabled={busy}
                    onClick={() => setCancelling(selected)}
                  >
                    {t("mer.pos.cancelOrder")}
                  </Button>
                </React.Fragment>
              )}
            </div>
            <div className="table-responsive">
              <Table className="align-middle table-nowrap mb-0" hover>
                <thead className="table-light text-muted">
                  <tr>
                    <th>{t("mer.pos.slot")}</th>
                    <th>SKU</th>
                    <th className="text-end">{t("mer.pos.qtyUnit")}</th>
                    <th className="text-end">{t("mer.pos.unitPrice")}</th>
                    <th className="text-end">{t("mer.pos.warrantyMonths")}</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.components.map(c => (
                    <tr key={`${c.slotKey}-${c.sku}`}>
                      <td>{c.slotKey}</td>
                      <td>
                        <span className="fw-medium font-monospace fs-12">
                          {c.sku}
                        </span>
                      </td>
                      <td className="text-end">{fmtNum(c.quantity)}</td>
                      <td className="text-end">{fmtVnd(c.unitPrice)}</td>
                      <td className="text-end">{c.warrantyMonths ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            {(selected.unitSerial || selected.status === "completed") && (
              <p className="text-muted mt-3 mb-0 fs-13">
                {selected.unitSerial &&
                  `${t("mer.pos.unitSerial")}: ${selected.unitSerial}`}
              </p>
            )}
          </CardBody>
        </Card>
      )}

      <LiveFormPage
        t={t}
        isOpen={createOpen}
        title={t("mer.pos.newBuildOrder")}
        submitLabel={t("mer.pos.createReserveParts")}
        busy={busy}
        canSubmit={createValid}
        onClose={() => setCreateOpen(false)}
        onSubmit={submitCreate}
      >
        <TextField
          label={t("mer.pos.buildProductCode")}
          col={6}
          required
          value={buildProduct}
          onChange={setBuildProduct}
          error={reqError(t, buildProduct)}
          showError={submitted}
        />
        <TextField
          label={t("mer.pos.partsWarehouseCode")}
          col={6}
          required
          value={warehouse}
          onChange={setWarehouse}
          error={reqError(t, warehouse)}
          showError={submitted}
        />
        <NumField
          label={t("mer.pos.units")}
          col={4}
          required
          value={quantity}
          onChange={setQuantity}
          error={numError(t, quantity, { required: true, min: 1 })}
          showError={submitted || quantity !== ""}
        />
        <TextField
          label={t("mer.pos.customerCodeOptional")}
          col={8}
          value={customer}
          onChange={setCustomer}
        />
        <Col md={12}>
          <div className="d-flex align-items-center mb-2">
            <Label className="mb-0 flex-grow-1">
              {t("mer.pos.componentPerSlot")}{" "}
              <span className="text-danger">*</span>
            </Label>
            <Button
              size="sm"
              color="light"
              onClick={() =>
                setSelections([...selections, { slotKey: "", sku: "" }])
              }
            >
              <i className="ri-add-line align-bottom me-1"></i>
              {t("mer.pos.addSlot")}
            </Button>
          </div>
          {selections.map((sel, i) => (
            <Row key={i} className="g-2">
              <TextField
                label={t("mer.pos.slot")}
                col={5}
                required
                value={sel.slotKey}
                placeholder={t("mer.pos.eGCpuRamSsd")}
                onChange={v =>
                  setSelections(
                    selections.map((s, idx) =>
                      idx === i ? { ...s, slotKey: v } : s
                    )
                  )
                }
                error={reqError(t, sel.slotKey)}
                showError={submitted}
              />
              <TextField
                label="SKU"
                col={5}
                required
                value={sel.sku}
                onChange={v =>
                  setSelections(
                    selections.map((s, idx) =>
                      idx === i ? { ...s, sku: v } : s
                    )
                  )
                }
                error={reqError(t, sel.sku)}
                showError={submitted}
              />
              <Col md={2}>
                <FormGroup className="mb-3">
                  <Label>&nbsp;</Label>
                  <div style={{ minHeight: 38 }}>
                    {selections.length > 1 && (
                      <Button
                        size="sm"
                        color="light"
                        className="text-danger"
                        aria-label={t("mer.pos.removeSlot")}
                        onClick={() =>
                          setSelections(
                            selections.filter((_, idx) => idx !== i)
                          )
                        }
                      >
                        <i className="ri-delete-bin-line"></i>
                      </Button>
                    )}
                  </div>
                </FormGroup>
              </Col>
            </Row>
          ))}
        </Col>
      </LiveFormPage>

      <LiveFormPage
        t={t}
        isOpen={completeOpen}
        title={t("mer.pos.completeBuildOrder")}
        submitLabel={t("mer.pos.completeRecordSale")}
        busy={busy}
        canSubmit={shiftId !== ""}
        onClose={() => setCompleteOpen(false)}
        onSubmit={submitComplete}
        size="sm"
      >
        <SelectField
          label={t("mer.pos.openShift")}
          required
          value={shiftId}
          onChange={setShiftId}
          options={
            openShifts.length
              ? openShifts.map(s => ({
                  value: s.id,
                  label: `${s.cashierId} · ${t("mer.pos.opened2")} ${fmtTime(s.openedAt)}`,
                }))
              : [
                  {
                    value: "",
                    label: t("mer.pos.noOpenShiftOpenOneFirst"),
                  },
                ]
          }
          error={reqError(t, shiftId)}
          showError
        />
        <SelectField
          label={t("mer.pos.paymentMethod")}
          value={payment}
          onChange={v => setPayment(v as PaymentMethod)}
          options={paymentOptions(t)}
        />
        <TextField
          label={t("mer.pos.unitSerialOptional")}
          value={serial}
          onChange={setSerial}
          help={t("mer.pos.leaveEmptyToAutoGenerate")}
        />
      </LiveFormPage>

      <DeleteConfirmModal
        isOpen={!!cancelling}
        title={t("mer.pos.cancelBuildOrder")}
        message={
          cancelling
            ? t("mer.pos.cancelAndReleaseAllReservedParts", {
                v1: cancelling.buildProductName,
              })
            : ""
        }
        confirmLabel={t("mer.pos.cancelOrder")}
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          if (!cancelling) return;
          const updated = await cancelBuildOrder(orgId, cancelling.id);
          notifySuccess(t("mer.pos.buildOrderCancelledPartsReleased"));
          setSelected(updated);
          load();
        }}
      />
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function PosSection({ section }: { section: string }) {
  switch (section) {
    case "orders":
      return <OrdersSection />;
    case "shifts":
      return <ShiftsSection />;
    case "buy-backs":
      return <BuyBacksSection />;
    case "products":
      return <ProductsSection />;
    case "build-orders":
      return <BuildOrdersSection />;
    default:
      return <OrdersSection />;
  }
}
