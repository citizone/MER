"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
  Table,
} from "reactstrap";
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
  ErrorNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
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

// ─────────────────────────────────────────────────────────────────────────────
// POS — Bán hàng tại quầy (sprint 2 professionalization).
// Velzon views via the shared CRUD components: per-module dashboard
// (KPI cards + revenue/orders chart from real orders), list tables with
// auto-search (debounced, server-side) newest-first, detail panels and
// modal create/action forms with inline validation while typing.
// No API/permission/technical codes are shown; vi + en labels follow
// the admin language switch. Checkout/return/exchange/build-order
// mutations run through the same backend pipeline as the terminal.
// ─────────────────────────────────────────────────────────────────────────────

function useLang() {
  const [lang] = useState(() =>
    typeof window !== "undefined" &&
    window.localStorage.getItem("I18N_LANGUAGE") === "en"
      ? "en"
      : "vi"
  );
  return useCallback(
    (vi: string, en: string) => (lang === "en" ? en : vi),
    [lang]
  );
}
type L = ReturnType<typeof useLang>;

function useDebounced(value: string, ms = 350): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value.trim()), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

const PAGE_TITLE = "POS — Bán hàng tại quầy";
const shortId = (id?: string) => (id ? `${id.slice(0, 8)}…` : "—");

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
    <Card className="card-animate">
      <CardBody>
        <div className="d-flex align-items-center">
          <div className="flex-grow-1">
            <p className="text-uppercase fw-medium text-muted mb-0 fs-12">
              {label}
            </p>
            <h4 className="fs-22 fw-semibold ff-secondary mb-0 mt-2">
              {value}
            </h4>
            {sub && <p className="text-muted mb-0 mt-1 fs-12">{sub}</p>}
          </div>
          <div className="avatar-sm flex-shrink-0">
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
  L: L,
  value: string,
  opts: { required?: boolean; min?: number; max?: number } = {}
): string | null {
  if (value.trim() === "")
    return opts.required
      ? L("Vui lòng nhập giá trị.", "Value is required.")
      : null;
  const n = Number(value);
  if (Number.isNaN(n)) return L("Phải là một số.", "Must be a number.");
  if (opts.min !== undefined && n < opts.min)
    return L(
      `Không được nhỏ hơn ${opts.min}.`,
      `Must be at least ${opts.min}.`
    );
  if (opts.max !== undefined && n > opts.max)
    return L(`Không được lớn hơn ${opts.max}.`, `Must be at most ${opts.max}.`);
  return null;
}
const reqError = (L: L, value: string) =>
  value.trim() === ""
    ? L("Vui lòng nhập thông tin này.", "This field is required.")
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

/** Velzon form modal shell; the caller owns fields + live validation. */
function LiveModal({
  L,
  isOpen,
  title,
  submitLabel,
  busy,
  canSubmit,
  onClose,
  onSubmit,
  size = "lg",
  children,
}: {
  L: L;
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
    <Modal
      isOpen={isOpen}
      toggle={busy ? undefined : onClose}
      centered
      size={size}
    >
      <ModalHeader toggle={busy ? undefined : onClose}>{title}</ModalHeader>
      <Form
        noValidate
        onSubmit={e => {
          e.preventDefault();
          if (canSubmit && !busy) onSubmit();
        }}
      >
        <ModalBody>
          <Row>{children}</Row>
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={onClose} disabled={busy}>
            {L("Hủy", "Cancel")}
          </Button>
          <Button color="primary" type="submit" disabled={busy || !canSubmit}>
            {busy ? <Spinner size="sm" /> : submitLabel}
          </Button>
        </ModalFooter>
      </Form>
    </Modal>
  );
}

// ── Shared labels ───────────────────────────────────────────────────────────
const orderStatus = (
  L: L
): Record<PosOrder["status"], { label: string; color: CrudBadgeColor }> => ({
  completed: { label: L("Hoàn tất", "Completed"), color: "success" },
  "partially-returned": {
    label: L("Trả một phần", "Partially returned"),
    color: "warning",
  },
  returned: {
    label: L("Đã trả toàn bộ", "Fully returned"),
    color: "secondary",
  },
});
const paymentLabel = (L: L, method: string) =>
  method === "cash"
    ? L("Tiền mặt", "Cash")
    : method === "bank-transfer"
      ? L("Chuyển khoản", "Bank transfer")
      : method === "card"
        ? L("Thẻ", "Card")
        : method;
const paymentOptions = (L: L) => [
  { value: "cash", label: L("Tiền mặt", "Cash") },
  { value: "bank-transfer", label: L("Chuyển khoản", "Bank transfer") },
  { value: "card", label: L("Thẻ", "Card") },
];

function OrderLinesTable({ L, order }: { L: L; order: PosOrder }) {
  return (
    <div className="table-responsive">
      <Table className="align-middle table-nowrap mb-0" hover>
        <thead className="table-light text-muted">
          <tr>
            <th>SKU</th>
            <th>{L("Tên hàng", "Item")}</th>
            <th className="text-end">{L("SL", "Qty")}</th>
            <th className="text-end">{L("Đơn giá", "Unit price")}</th>
            <th className="text-end">{L("Giảm", "Discount")}</th>
            <th className="text-end">{L("Thành tiền", "Amount")}</th>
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
                        ? L("Thu hộ", "Agency collection")
                        : L("Dịch vụ số", "Digital service")}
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
  L,
  orgId,
  refreshKey,
}: {
  L: L;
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
  const avg = orders.length ? Math.round(revenue / orders.length) : 0;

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
            title: { text: L("Doanh thu (₫)", "Revenue (₫)") },
            labels: {
              formatter: (v: number) =>
                Math.abs(v) >= 1_000_000
                  ? `${(v / 1_000_000).toLocaleString("vi-VN")} tr`
                  : v.toLocaleString("vi-VN"),
            },
          },
          {
            opposite: true,
            title: { text: L("Đơn hàng", "Orders") },
            labels: {
              formatter: (v: number) => Math.round(v).toLocaleString("vi-VN"),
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
        colors: ["#405189", "#0ab39c"],
        tooltip: {
          shared: true,
          y: [
            { formatter: (y: number) => (y === undefined ? y : fmtVnd(y)) },
            {
              formatter: (y: number) =>
                y === undefined ? y : `${Math.round(y)} ${L("đơn", "orders")}`,
            },
          ],
        },
      } as any,
      series: [
        {
          name: L("Doanh thu", "Revenue"),
          type: "bar",
          data: days.map(d => d.revenue),
        },
        {
          name: L("Đơn hàng", "Orders"),
          type: "line",
          data: days.map(d => d.orders),
        },
      ],
    };
  }, [orders, L]);

  return (
    <React.Fragment>
      <Row>
        <Col xl={3} md={6}>
          <KpiCard
            label={L("Tổng đơn POS", "Total POS orders")}
            value={fmtNum(totalOrders)}
            sub={L("Toàn bộ thời gian", "All time")}
            icon="ri-shopping-basket-2-line"
            color="primary"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L(
              "Doanh thu (100 đơn gần nhất)",
              "Revenue (latest 100 orders)"
            )}
            value={fmtVnd(revenue)}
            sub={`${L("Trung bình", "Average")} ${fmtVnd(avg)}/${L("đơn", "order")}`}
            icon="ri-money-dollar-circle-line"
            color="success"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L("Ca đang mở", "Open shifts")}
            value={fmtNum(openShifts)}
            sub={L("Thu ngân đang bán hàng", "Cashiers currently selling")}
            icon="ri-time-line"
            color="info"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L(
              "Đơn lắp ráp đang giữ linh kiện",
              "Build orders reserving parts"
            )}
            value={fmtNum(reservedBuilds)}
            sub={`${fmtNum(buyBacks)} ${L("phiếu mua lại đã ghi", "buy-backs recorded")}`}
            icon="ri-tools-line"
            color="warning"
          />
        </Col>
      </Row>
      <Card>
        <CardBody>
          <h5 className="card-title mb-0">
            {L(
              "Doanh thu & đơn hàng 14 ngày gần nhất",
              "Revenue & orders, last 14 days"
            )}
          </h5>
          <p className="text-muted fs-12 mb-2">
            {L(
              "Tính từ 100 đơn gần nhất trong hệ thống.",
              "Computed from the latest 100 orders in the system."
            )}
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
  L,
  lines,
  setLines,
  submitted,
}: {
  L: L;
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
          {L("Dòng hàng", "Items")} <span className="text-danger">*</span>
        </Label>
        <Button
          size="sm"
          color="light"
          onClick={() => setLines([...lines, emptyLine()])}
        >
          <i className="ri-add-line align-bottom me-1"></i>
          {L("Thêm dòng", "Add item")}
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
              error={reqError(L, line.sku)}
              showError={submitted}
            />
            <NumField
              label={L("Số lượng", "Quantity")}
              col={2}
              required
              value={line.quantity}
              onChange={v => update(i, { quantity: v })}
              error={numError(L, line.quantity, { required: true, min: 1 })}
              showError={submitted || line.quantity !== ""}
            />
            <NumField
              label={L("Đơn giá (VND)", "Unit price (VND)")}
              col={3}
              required
              value={line.unitPrice}
              onChange={v => update(i, { unitPrice: v })}
              error={numError(L, line.unitPrice, { required: true, min: 0 })}
              showError={submitted}
            />
            <NumField
              label={L("Giảm giá (VND)", "Discount (VND)")}
              col={2}
              value={line.discountAmount}
              onChange={v => update(i, { discountAmount: v })}
              error={
                lineTotal < 0
                  ? L(
                      "Giảm giá vượt thành tiền.",
                      "Discount exceeds line amount."
                    )
                  : numError(L, line.discountAmount, { min: 0 })
              }
              showError={submitted || line.discountAmount !== ""}
            />
            <Col md={2}>
              <FormGroup className="mb-3">
                <Label>{L("Thành tiền", "Amount")}</Label>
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
                      aria-label={L("Xóa dòng", "Remove item")}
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
  const L = useLang();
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
      .catch(e =>
        setError(
          errText(
            e,
            L("Không tải được danh sách đơn POS.", "Could not load POS orders.")
          )
        )
      )
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, status, page, L]);
  useEffect(load, [load]);

  const openDetail = useCallback(
    (orderId: string) => {
      setSelectedId(orderId);
      setDetailError(null);
      Promise.all([
        getReceipt(orgId, orderId),
        listOrderReturns(orgId, orderId),
        listOrderExchanges(orgId, orderId),
        getDisplayState(orgId, orderId),
      ])
        .then(([r, ret, exc, disp]) => {
          setReceipt(r);
          setReturns(ret);
          setExchanges(exc);
          setDisplay(disp);
        })
        .catch(e =>
          setDetailError(
            errText(
              e,
              L("Không tải được chi tiết đơn.", "Could not load order detail.")
            )
          )
        );
    },
    [orgId, L]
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
    !numError(L, vatPercent, { required: true, min: 0, max: 100 }) &&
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
      notifySuccess(L("Đã tạo đơn bán tại quầy.", "POS order created."));
      setCheckoutOpen(false);
      setRefreshKey(k => k + 1);
      load();
      if (order?.id) openDetail(order.id);
    } catch (e) {
      notifyError(
        e,
        L("Không tạo được đơn bán.", "Could not create the order.")
      );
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
      notifySuccess(
        L(
          "Đã ghi phiếu trả hàng và hoàn tiền.",
          "Return recorded and refunded."
        )
      );
      setReturnOpen(false);
      setRefreshKey(k => k + 1);
      load();
      openDetail(receipt.order.id);
    } catch (e) {
      notifyError(
        e,
        L("Không ghi được phiếu trả hàng.", "Could not record the return.")
      );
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
      notifySuccess(L("Đã ghi phiếu đổi hàng.", "Exchange recorded."));
      setExchangeOpen(false);
      setRefreshKey(k => k + 1);
      load();
      openDetail(receipt.order.id);
    } catch (e) {
      notifyError(
        e,
        L("Không ghi được phiếu đổi hàng.", "Could not record the exchange.")
      );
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
        label={`${line.sku}${line.name ? ` — ${line.name}` : ""} (${L("còn trả được", "returnable")}: ${remaining})`}
        col={6}
        value={value}
        placeholder="0"
        onChange={v => setReturnQty(prev => ({ ...prev, [line.sku]: v }))}
        error={numError(L, value, { min: 0, max: Math.max(0, remaining) })}
        showError={actionSubmitted || value !== ""}
      />
    );
  });

  const statuses = orderStatus(L);
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb title={L("Đơn hàng", "Orders")} pageTitle={PAGE_TITLE} />
      <PosDashboard L={L} orgId={orgId} refreshKey={refreshKey} />
      <ErrorNotice error={error} />
      <CrudDataTable<PosOrder>
        title={L("Danh sách đơn hàng", "Order list")}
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
        searchPlaceholder={L(
          "Tìm theo mã đơn, khách hàng, SKU…",
          "Search order, customer, SKU…"
        )}
        toolbar={
          <Input
            type="select"
            style={{ width: 190 }}
            value={status}
            aria-label={L("Lọc theo trạng thái", "Filter by status")}
            onChange={e => {
              setStatus(e.target.value as "" | PosOrder["status"]);
              setPage(1);
            }}
          >
            <option value="">{L("Mọi trạng thái", "All statuses")}</option>
            {Object.entries(statuses).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Input>
        }
        onAdd={openCheckout}
        addLabel={L("Tạo đơn bán", "New sale")}
        emptyTitle={L("Chưa có đơn hàng nào", "No orders yet")}
        emptyHint={L(
          "Tạo đơn bán đầu tiên hoặc đổi từ khóa tìm kiếm.",
          "Create the first sale or change the search."
        )}
        selectedKey={selectedId}
        onRowClick={o => openDetail(o.id)}
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
            render: o => fmtTime(o.createdAt),
          },
          {
            key: "id",
            header: L("Mã đơn", "Order"),
            render: o => (
              <span className="fw-medium font-monospace fs-12">
                {shortId(o.id)}
              </span>
            ),
          },
          {
            key: "customer",
            header: L("Khách hàng", "Customer"),
            render: o =>
              o.customerId
                ? L("Khách hàng thân thiết", "Registered customer")
                : L("Khách lẻ", "Walk-in"),
          },
          {
            key: "items",
            header: L("Hàng hóa", "Items"),
            render: o => o.lines.map(l => `${l.sku} ×${l.quantity}`).join(", "),
          },
          {
            key: "payment",
            header: L("Thanh toán", "Payment"),
            render: o => paymentLabel(L, o.paymentMethod),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: o => (
              <StatusBadge color={statuses[o.status].color}>
                {statuses[o.status].label}
              </StatusBadge>
            ),
          },
          {
            key: "total",
            header: L("Tổng tiền", "Total"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: o => fmtVnd(o.total),
          },
          {
            key: "actions",
            header: L("Thao tác", "Actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: o => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Xem chi tiết", "View detail"),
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
                {L("Chi tiết đơn", "Order detail")}{" "}
                <span className="font-monospace fs-13">
                  {shortId(selectedId)}
                </span>
              </h5>
              {receipt && receipt.order.status !== "returned" && (
                <React.Fragment>
                  <Button size="sm" color="light" onClick={openReturn}>
                    <i className="ri-arrow-go-back-line align-bottom me-1"></i>
                    {L("Trả hàng", "Return")}
                  </Button>
                  <Button size="sm" color="light" onClick={openExchange}>
                    <i className="ri-exchange-line align-bottom me-1"></i>
                    {L("Đổi hàng", "Exchange")}
                  </Button>
                </React.Fragment>
              )}
            </div>
            <ErrorNotice error={detailError} />
            {receipt && (
              <React.Fragment>
                <Row className="mb-3">
                  {[
                    [L("Tạm tính", "Subtotal"), fmtVnd(receipt.order.subtotal)],
                    [
                      L("Giảm giá", "Discount"),
                      fmtVnd(receipt.order.discountTotal),
                    ],
                    [
                      `VAT (${Math.round(receipt.order.vatRate * 100)}%)`,
                      fmtVnd(receipt.order.vatAmount),
                    ],
                    [
                      L("Tổng thanh toán", "Total paid"),
                      fmtVnd(receipt.order.total),
                    ],
                  ].map(([label, value]) => (
                    <Col md={3} key={label}>
                      <div className="text-muted fs-13">{label}</div>
                      <div className="fw-semibold">{value}</div>
                    </Col>
                  ))}
                </Row>
                <OrderLinesTable L={L} order={receipt.order} />
                <p className="text-muted mt-3 mb-0 fs-13">
                  {L("Ca bán của thu ngân", "Cashier shift")}:{" "}
                  {receipt.shift.cashierId} · {L("mở lúc", "opened")}{" "}
                  {fmtTime(receipt.shift.openedAt)}
                  {display &&
                    ` · ${L("màn hình khách cập nhật lúc", "customer display updated")} ${fmtTime(display.updatedAt)}`}
                </p>
              </React.Fragment>
            )}
            {returns.length > 0 && (
              <React.Fragment>
                <h6 className="mt-4">
                  {L("Phiếu trả hàng", "Returns")} ({returns.length})
                </h6>
                <div className="table-responsive">
                  <Table className="align-middle table-nowrap mb-0" hover>
                    <thead className="table-light text-muted">
                      <tr>
                        <th>{L("Thời gian", "Time")}</th>
                        <th>{L("Dòng trả", "Returned items")}</th>
                        <th>{L("Lý do", "Reason")}</th>
                        <th className="text-end">{L("Hoàn tiền", "Refund")}</th>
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
                  {L("Phiếu đổi hàng", "Exchanges")} ({exchanges.length})
                </h6>
                <div className="table-responsive">
                  <Table className="align-middle table-nowrap mb-0" hover>
                    <thead className="table-light text-muted">
                      <tr>
                        <th>{L("Thời gian", "Time")}</th>
                        <th>
                          {L("Hàng trả / hàng mới", "Returned / new items")}
                        </th>
                        <th>{L("Lý do", "Reason")}</th>
                        <th className="text-end">
                          {L("Chênh lệch", "Difference")}
                        </th>
                        <th>{L("Kết toán", "Settlement")}</th>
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
                              ? L("Khách trả thêm", "Customer pays")
                              : x.settlement === "refund-due"
                                ? L("Hoàn khách", "Refund due")
                                : L("Ngang giá", "Even")}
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

      <LiveModal
        L={L}
        isOpen={checkoutOpen}
        title={L("Tạo đơn bán tại quầy", "New POS sale")}
        submitLabel={L("Thanh toán & tạo đơn", "Charge & create order")}
        busy={busy}
        canSubmit={checkoutValid}
        onClose={() => setCheckoutOpen(false)}
        onSubmit={submitCheckout}
        size="xl"
      >
        <SelectField
          label={L("Ca bán hàng đang mở", "Open shift")}
          col={4}
          required
          value={shiftId}
          onChange={setShiftId}
          options={
            openShifts.length
              ? openShifts.map(s => ({
                  value: s.id,
                  label: `${s.cashierId} · ${L("mở", "opened")} ${fmtTime(s.openedAt)}`,
                }))
              : [
                  {
                    value: "",
                    label: L(
                      "Chưa có ca nào đang mở — hãy mở ca trước",
                      "No open shift — open one first"
                    ),
                  },
                ]
          }
          error={reqError(L, shiftId)}
          showError={submitted}
        />
        <TextField
          label={L("Mã kho xuất hàng", "Warehouse code")}
          col={4}
          required
          value={warehouseId}
          onChange={setWarehouseId}
          error={reqError(L, warehouseId)}
          showError={submitted}
        />
        <TextField
          label={L("Mã khách hàng (tuỳ chọn)", "Customer code (optional)")}
          col={4}
          value={customerId}
          onChange={setCustomerId}
          help={L(
            "Để trống nếu khách lẻ.",
            "Leave empty for walk-in customers."
          )}
        />
        <SelectField
          label={L("Phương thức thanh toán", "Payment method")}
          col={4}
          value={payment}
          onChange={v => setPayment(v as PaymentMethod)}
          options={paymentOptions(L)}
        />
        <NumField
          label="VAT (%)"
          col={4}
          required
          decimal
          value={vatPercent}
          onChange={setVatPercent}
          error={numError(L, vatPercent, { required: true, min: 0, max: 100 })}
          showError={submitted || vatPercent !== ""}
        />
        <Col md={4}>
          <FormGroup className="mb-3">
            <Label>
              {L("Tổng dự kiến (gồm VAT)", "Estimated total (incl. VAT)")}
            </Label>
            <div className="fw-semibold fs-16" style={{ minHeight: 38 }}>
              {fmtVnd(
                Math.round(
                  toSaleLines(lines).reduce(
                    (s, l) =>
                      s + l.quantity * l.unitPrice - (l.discountAmount ?? 0),
                    0
                  ) *
                    (1 + Number(vatPercent || 0) / 100)
                )
              )}
            </div>
          </FormGroup>
        </Col>
        <SaleLinesEditor
          L={L}
          lines={lines}
          setLines={setLines}
          submitted={submitted}
        />
      </LiveModal>

      <LiveModal
        L={L}
        isOpen={returnOpen}
        title={L("Trả hàng & hoàn tiền", "Return & refund")}
        submitLabel={L("Ghi phiếu trả", "Record return")}
        busy={busy}
        canSubmit={returnValid}
        onClose={() => setReturnOpen(false)}
        onSubmit={submitReturn}
      >
        {returnQtyFields}
        <TextField
          label={L("Lý do trả hàng", "Return reason")}
          required
          value={reason}
          onChange={setReason}
          error={reqError(L, reason)}
          showError={actionSubmitted}
        />
      </LiveModal>

      <LiveModal
        L={L}
        isOpen={exchangeOpen}
        title={L("Đổi hàng", "Exchange items")}
        submitLabel={L("Ghi phiếu đổi", "Record exchange")}
        busy={busy}
        canSubmit={returnValid && saleLinesValid(newLines)}
        onClose={() => setExchangeOpen(false)}
        onSubmit={submitExchange}
        size="xl"
      >
        {returnQtyFields}
        <SaleLinesEditor
          L={L}
          lines={newLines}
          setLines={setNewLines}
          submitted={actionSubmitted}
        />
        <TextField
          label={L("Lý do đổi hàng", "Exchange reason")}
          required
          value={reason}
          onChange={setReason}
          error={reqError(L, reason)}
          showError={actionSubmitted}
        />
      </LiveModal>
    </React.Fragment>
  );
}

// ── Shifts ──────────────────────────────────────────────────────────────────
function ShiftsSection() {
  const L = useLang();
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
      .catch(e =>
        setError(
          errText(
            e,
            L("Không tải được danh sách ca.", "Could not load shifts.")
          )
        )
      )
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, status, page, L]);
  useEffect(load, [load]);

  const openDetail = (id: string) =>
    getShift(orgId, id)
      .then(setSelected)
      .catch(e =>
        notifyError(
          e,
          L("Không tải được chi tiết ca.", "Could not load shift detail.")
        )
      );

  // Open shift modal
  const [openModal, setOpenModal] = useState(false);
  const [cashier, setCashier] = useState("");
  const [openingCash, setOpeningCash] = useState("2000000");
  const [employee, setEmployee] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const openValid =
    cashier.trim() !== "" &&
    !numError(L, openingCash, { required: true, min: 0 });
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
      notifySuccess(L("Đã mở ca mới.", "Shift opened."));
      setOpenModal(false);
      setCashier("");
      load();
    } catch (e) {
      notifyError(
        e,
        L(
          "Không mở được ca. Kiểm tra thu ngân đã có ca đang mở hoặc điều kiện ca của nhân viên.",
          "Could not open the shift. The cashier may already have an open shift."
        )
      );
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
      notifySuccess(
        L(
          "Đã đóng ca và đối soát tiền mặt.",
          "Shift closed and cash reconciled."
        )
      );
      setClosing(null);
      setCountedCash("");
      setSelected(closed);
      load();
    } catch (e) {
      notifyError(e, L("Không đóng được ca.", "Could not close the shift."));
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
      <BreadCrumb title={L("Ca bán hàng", "Shifts")} pageTitle={PAGE_TITLE} />
      <Row>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Tổng số ca", "Total shifts")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-time-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Ca đang mở (trang này)", "Open shifts (this page)")}
            value={fmtNum(openCount)}
            icon="ri-play-circle-line"
            color="success"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Tiền đầu ca (trang này)", "Opening cash (this page)")}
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
        title={L("Danh sách ca bán hàng", "Shift list")}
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
        searchPlaceholder={L("Tìm theo thu ngân…", "Search cashier…")}
        toolbar={
          <Input
            type="select"
            style={{ width: 170 }}
            value={status}
            aria-label={L("Lọc theo trạng thái", "Filter by status")}
            onChange={e => {
              setStatus(e.target.value as "" | ShiftStatus);
              setPage(1);
            }}
          >
            <option value="">{L("Mọi trạng thái", "All statuses")}</option>
            <option value="open">{L("Đang mở", "Open")}</option>
            <option value="closed">{L("Đã đóng", "Closed")}</option>
          </Input>
        }
        onAdd={() => {
          setSubmitted(false);
          setOpenModal(true);
        }}
        addLabel={L("Mở ca mới", "Open shift")}
        emptyTitle={L("Chưa có ca bán hàng nào", "No shifts yet")}
        emptyHint={L(
          "Mở ca đầu tiên để bắt đầu bán hàng tại quầy.",
          "Open the first shift to start selling."
        )}
        selectedKey={selected?.id ?? null}
        onRowClick={s => openDetail(s.id)}
        columns={[
          {
            key: "cashier",
            header: L("Thu ngân", "Cashier"),
            render: s => <span className="fw-medium">{s.cashierId}</span>,
          },
          {
            key: "opened",
            header: L("Mở lúc", "Opened"),
            render: s => fmtTime(s.openedAt),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: s => (
              <StatusBadge
                color={s.status === "open" ? "success" : "secondary"}
              >
                {s.status === "open"
                  ? L("Đang mở", "Open")
                  : L("Đã đóng", "Closed")}
              </StatusBadge>
            ),
          },
          {
            key: "opening",
            header: L("Tiền đầu ca", "Opening cash"),
            headerClassName: "text-end",
            className: "text-end",
            render: s => fmtVnd(s.openingCash),
          },
          {
            key: "expected",
            header: L("Tiền mặt dự kiến", "Expected cash"),
            headerClassName: "text-end",
            className: "text-end",
            render: s => fmtVnd(s.expectedCash),
          },
          {
            key: "variance",
            header: L("Chênh lệch đếm tiền", "Count variance"),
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
            header: L("Thao tác", "Actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: s => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Xem chi tiết", "View detail"),
                    icon: "ri-eye-line",
                    onClick: () => openDetail(s.id),
                  },
                  {
                    label: L("Đóng ca & đối soát", "Close & reconcile"),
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
              {L("Chi tiết ca của", "Shift detail for")} {selected.cashierId}
            </h5>
            <Row className="mb-3">
              {[
                [L("Mở lúc", "Opened"), fmtTime(selected.openedAt)],
                [L("Đóng lúc", "Closed"), fmtTime(selected.closedAt)],
                [
                  L("Tiền đầu ca", "Opening cash"),
                  fmtVnd(selected.openingCash),
                ],
                [
                  L("Tiền mặt dự kiến", "Expected cash"),
                  fmtVnd(selected.expectedCash),
                ],
                [
                  L("Tiền thực đếm", "Counted cash"),
                  fmtVnd(selected.countedCash ?? selected.closingCash),
                ],
                [L("Chênh lệch", "Variance"), fmtVnd(selected.cashVariance)],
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
                        <th>{L("Phương thức", "Method")}</th>
                        <th className="text-end">{L("Số đơn", "Orders")}</th>
                        <th className="text-end">{L("Thu", "Gross")}</th>
                        <th className="text-end">{L("Hoàn trả", "Refunds")}</th>
                        <th className="text-end">{L("Thực thu", "Net")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.paymentReconciliation.map(r => (
                        <tr key={r.method}>
                          <td>{paymentLabel(L, r.method)}</td>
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

      <LiveModal
        L={L}
        isOpen={openModal}
        title={L("Mở ca bán hàng", "Open shift")}
        submitLabel={L("Mở ca", "Open shift")}
        busy={busy}
        canSubmit={openValid}
        onClose={() => setOpenModal(false)}
        onSubmit={submitOpen}
        size="sm"
      >
        <TextField
          label={L("Thu ngân", "Cashier")}
          required
          value={cashier}
          onChange={setCashier}
          placeholder={L("Tên hoặc mã thu ngân", "Cashier name or code")}
          error={reqError(L, cashier)}
          showError={submitted}
        />
        <NumField
          label={L("Tiền đầu ca (VND)", "Opening cash (VND)")}
          required
          value={openingCash}
          onChange={setOpeningCash}
          error={numError(L, openingCash, { required: true, min: 0 })}
          showError={submitted || openingCash !== ""}
          help={openingCash ? fmtVnd(Number(openingCash)) : undefined}
        />
        <TextField
          label={L("Mã nhân viên (tuỳ chọn)", "Employee code (optional)")}
          value={employee}
          onChange={setEmployee}
          help={L(
            "Nếu nhập, hệ thống kiểm tra điều kiện ca làm việc của nhân viên.",
            "When provided, shift eligibility is checked."
          )}
        />
      </LiveModal>

      <LiveModal
        L={L}
        isOpen={!!closing}
        title={L("Đóng ca & đối soát tiền mặt", "Close shift & reconcile cash")}
        submitLabel={L("Đóng ca", "Close shift")}
        busy={busy}
        canSubmit={!numError(L, countedCash, { min: 0 })}
        onClose={() => setClosing(null)}
        onSubmit={submitClose}
        size="sm"
      >
        <Col md={12}>
          <p className="text-muted fs-13">
            {L("Thu ngân", "Cashier")}:{" "}
            <span className="fw-medium text-body">{closing?.cashierId}</span> ·{" "}
            {L("tiền đầu ca", "opening cash")} {fmtVnd(closing?.openingCash)}
          </p>
        </Col>
        <NumField
          label={L(
            "Tiền mặt thực đếm khi đóng ca (VND)",
            "Counted cash at close (VND)"
          )}
          value={countedCash}
          onChange={setCountedCash}
          error={numError(L, countedCash, { min: 0 })}
          showError={countedCash !== ""}
          help={L(
            "Để trống nếu chưa đếm; hệ thống vẫn tính tiền mặt dự kiến.",
            "Optional; expected cash is still computed."
          )}
        />
      </LiveModal>
    </React.Fragment>
  );
}

// ── Buy-backs ───────────────────────────────────────────────────────────────
function BuyBacksSection() {
  const L = useLang();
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
      .catch(e =>
        setError(
          errText(
            e,
            L("Không tải được danh sách mua lại.", "Could not load buy-backs.")
          )
        )
      )
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, page, L]);
  useEffect(load, [load]);

  const valid =
    warehouse.trim() !== "" &&
    sku.trim() !== "" &&
    !numError(L, quantity, { required: true, min: 1 }) &&
    !numError(L, amount, { required: true, min: 0 });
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
      notifySuccess(
        L(
          "Đã ghi phiếu mua lại; hàng đã nhập vào kho.",
          "Buy-back recorded and received into stock."
        )
      );
      setModal(false);
      setSku("");
      setAmount("");
      load();
    } catch (e) {
      notifyError(
        e,
        L("Không ghi được phiếu mua lại.", "Could not record the buy-back.")
      );
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.items ?? [];
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={L("Mua lại / đổi trả tại quầy", "Buy-backs")}
        pageTitle={PAGE_TITLE}
      />
      <Row>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Tổng phiếu mua lại", "Total buy-backs")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-arrow-go-back-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L(
              "Số lượng thu lại (trang này)",
              "Units bought back (this page)"
            )}
            value={fmtNum(rows.reduce((s, r) => s + r.quantity, 0))}
            icon="ri-smartphone-line"
            color="info"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L(
              "Tiền trả khách (trang này)",
              "Paid to customers (this page)"
            )}
            value={fmtVnd(rows.reduce((s, r) => s + r.amount, 0))}
            icon="ri-money-dollar-circle-line"
            color="warning"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<PosBuyBack>
        title={L("Phiếu mua lại", "Buy-back records")}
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
        searchPlaceholder={L(
          "Tìm theo SKU hàng thu lại…",
          "Search bought-back SKU…"
        )}
        onAdd={() => {
          setSubmitted(false);
          setModal(true);
        }}
        addLabel={L("Ghi phiếu mua lại", "Record buy-back")}
        emptyTitle={L("Chưa có phiếu mua lại nào", "No buy-backs yet")}
        emptyHint={L(
          "Ghi phiếu đầu tiên khi thu lại hàng của khách.",
          "Record the first buy-back from a customer."
        )}
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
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
            header: L("Số lượng", "Quantity"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => fmtNum(b.quantity),
          },
          {
            key: "customer",
            header: L("Khách hàng", "Customer"),
            render: b =>
              b.customerId
                ? L("Khách hàng thân thiết", "Registered customer")
                : L("Khách lẻ", "Walk-in"),
          },
          {
            key: "amount",
            header: L("Số tiền trả khách", "Paid to customer"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: b => fmtVnd(b.amount),
          },
        ]}
      />
      <LiveModal
        L={L}
        isOpen={modal}
        title={L("Ghi phiếu mua lại", "Record buy-back")}
        submitLabel={L("Ghi phiếu", "Record")}
        busy={busy}
        canSubmit={valid}
        onClose={() => setModal(false)}
        onSubmit={submit}
      >
        <TextField
          label={L("Mã kho nhập hàng", "Receiving warehouse code")}
          col={6}
          required
          value={warehouse}
          onChange={setWarehouse}
          error={reqError(L, warehouse)}
          showError={submitted}
        />
        <TextField
          label={L("SKU hàng thu lại", "Bought-back SKU")}
          col={6}
          required
          value={sku}
          onChange={setSku}
          placeholder="USED-IP13-128-BLU"
          error={reqError(L, sku)}
          showError={submitted}
        />
        <NumField
          label={L("Số lượng", "Quantity")}
          col={4}
          required
          value={quantity}
          onChange={setQuantity}
          error={numError(L, quantity, { required: true, min: 1 })}
          showError={submitted || quantity !== ""}
        />
        <NumField
          label={L("Số tiền trả khách (VND)", "Paid to customer (VND)")}
          col={8}
          required
          value={amount}
          onChange={setAmount}
          error={numError(L, amount, { required: true, min: 0 })}
          showError={submitted}
          help={amount ? fmtVnd(Number(amount)) : undefined}
        />
        <TextField
          label={L("Mã khách hàng (tuỳ chọn)", "Customer code (optional)")}
          value={customer}
          onChange={setCustomer}
        />
      </LiveModal>
    </React.Fragment>
  );
}

// ── Product tools: upsell suggestions + combo availability ─────────────────
function ProductsSection() {
  const L = useLang();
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
      setError(
        errText(
          e,
          L(
            "Không lấy được gợi ý bán kèm.",
            "Could not load cross-sell suggestions."
          )
        )
      );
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
      setError(
        errText(
          e,
          L("Không kiểm tra được tồn combo.", "Could not check combo stock.")
        )
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb title={L("Sản phẩm", "Products")} pageTitle={PAGE_TITLE} />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {L("Tra cứu sản phẩm tại quầy", "Counter product lookup")}
          </h5>
          <Row>
            <TextField
              label={L("Mã sản phẩm", "Product code")}
              col={6}
              required
              value={productId}
              onChange={setProductId}
              error={reqError(L, productId)}
              showError={submitted}
              help={L(
                "Dùng cho cả gợi ý bán kèm và kiểm tra tồn combo.",
                "Used for both cross-sell suggestions and combo stock."
              )}
            />
            <TextField
              label={L("Mã kho", "Warehouse code")}
              col={6}
              value={warehouseId}
              onChange={setWarehouseId}
              help={L(
                "Bắt buộc khi kiểm tra tồn combo; tuỳ chọn khi xem gợi ý.",
                "Required for combo stock; optional for suggestions."
              )}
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
              {L("Gợi ý bán kèm", "Cross-sell suggestions")}
            </Button>
            <Button
              color="light"
              disabled={busy || !productId.trim() || !warehouseId.trim()}
              onClick={runCombo}
            >
              <i className="ri-archive-line align-bottom me-1"></i>
              {L("Kiểm tra tồn combo", "Check combo stock")}
            </Button>
          </div>
        </CardBody>
      </Card>
      {combo && (
        <Row>
          <Col xl={4} md={6}>
            <KpiCard
              label={L(
                "Combo còn bán được tại kho",
                "Combos sellable at warehouse"
              )}
              value={fmtNum(combo.available)}
              sub={
                combo.limitingComponents?.length
                  ? `${L("Giới hạn bởi", "Limited by")}: ${combo.limitingComponents
                      .map(
                        c =>
                          `${c.sku} (${L("tồn", "stock")} ${c.available}, ${L("cần", "needs")} ${c.required}/combo)`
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
          title={L("Gợi ý bán kèm", "Cross-sell suggestions")}
          rows={suggestions}
          rowKey={s => s.productId}
          total={suggestions.length}
          emptyTitle={L(
            "Không có gợi ý cho sản phẩm này",
            "No suggestions for this product"
          )}
          emptyHint={L(
            "Thử một sản phẩm khác trong danh mục.",
            "Try another catalog product."
          )}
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
              header: L("Tên sản phẩm", "Product"),
              render: s => s.name,
            },
            {
              key: "reason",
              header: L("Lý do gợi ý", "Reason"),
              render: s => (
                <StatusBadge color="info">
                  {s.reason === "same-category"
                    ? L("Cùng danh mục", "Same category")
                    : s.reason === "same-brand"
                      ? L("Cùng thương hiệu", "Same brand")
                      : L(
                          "Cùng danh mục + thương hiệu",
                          "Same category + brand"
                        )}
                </StatusBadge>
              ),
            },
            {
              key: "available",
              header: L("Tồn khả dụng", "Available stock"),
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
  L: L
): Record<BuildOrderStatus, { label: string; color: CrudBadgeColor }> => ({
  reserved: { label: L("Đã giữ linh kiện", "Parts reserved"), color: "info" },
  completed: { label: L("Đã hoàn thành", "Completed"), color: "success" },
  cancelled: { label: L("Đã huỷ", "Cancelled"), color: "secondary" },
});

function BuildOrdersSection() {
  const L = useLang();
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
      .catch(e =>
        setError(
          errText(
            e,
            L(
              "Không tải được danh sách đơn lắp ráp.",
              "Could not load build orders."
            )
          )
        )
      )
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, status, page, L]);
  useEffect(load, [load]);

  const openDetail = (id: string) =>
    getBuildOrder(orgId, id)
      .then(setSelected)
      .catch(e =>
        notifyError(
          e,
          L(
            "Không tải được chi tiết đơn lắp ráp.",
            "Could not load build order detail."
          )
        )
      );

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
    !numError(L, quantity, { required: true, min: 1 }) &&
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
      notifySuccess(
        L(
          "Đã tạo đơn lắp ráp và giữ linh kiện.",
          "Build order created and parts reserved."
        )
      );
      setCreateOpen(false);
      setSelected(created);
      load();
    } catch (e) {
      notifyError(
        e,
        L(
          "Không tạo được đơn lắp ráp. Kiểm tra cấu hình lắp ráp và tồn linh kiện.",
          "Could not create the build order. Check the build configuration and parts stock."
        )
      );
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
      notifySuccess(
        L(
          "Đã hoàn thành đơn lắp ráp và ghi đơn bán.",
          "Build order completed and sale recorded."
        )
      );
      setCompleteOpen(false);
      if (done?.id) setSelected(done);
      load();
    } catch (e) {
      notifyError(
        e,
        L(
          "Không hoàn thành được đơn lắp ráp.",
          "Could not complete the build order."
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const statuses = buildStatus(L);
  const rows = result?.items ?? [];
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={L("Đơn lắp ráp", "Build orders")}
        pageTitle={PAGE_TITLE}
      />
      <Row>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Tổng đơn lắp ráp", "Total build orders")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-tools-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L(
              "Đang giữ linh kiện (trang này)",
              "Reserving parts (this page)"
            )}
            value={fmtNum(rows.filter(r => r.status === "reserved").length)}
            icon="ri-archive-line"
            color="info"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Giá trị đơn (trang này)", "Order value (this page)")}
            value={fmtVnd(rows.reduce((s, r) => s + r.totalPrice, 0))}
            icon="ri-money-dollar-circle-line"
            color="success"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<PosBuildOrder>
        title={L("Danh sách đơn lắp ráp", "Build order list")}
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
        searchPlaceholder={L(
          "Tìm theo tên máy, SKU, serial…",
          "Search build name, SKU, serial…"
        )}
        toolbar={
          <Input
            type="select"
            style={{ width: 200 }}
            value={status}
            aria-label={L("Lọc theo trạng thái", "Filter by status")}
            onChange={e => {
              setStatus(e.target.value as "" | BuildOrderStatus);
              setPage(1);
            }}
          >
            <option value="">{L("Mọi trạng thái", "All statuses")}</option>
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
        addLabel={L("Tạo đơn lắp ráp", "New build order")}
        emptyTitle={L("Chưa có đơn lắp ráp nào", "No build orders yet")}
        emptyHint={L(
          "Tạo đơn đầu tiên để giữ linh kiện cho khách.",
          "Create the first build order to reserve parts."
        )}
        selectedKey={selected?.id ?? null}
        onRowClick={b => openDetail(b.id)}
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
            render: b => fmtTime(b.createdAt),
          },
          {
            key: "product",
            header: L("Sản phẩm lắp ráp", "Build product"),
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
            header: L("Trạng thái", "Status"),
            render: b => (
              <StatusBadge color={statuses[b.status].color}>
                {statuses[b.status].label}
              </StatusBadge>
            ),
          },
          {
            key: "parts",
            header: L("Giá linh kiện", "Parts"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => fmtVnd(b.componentsTotal),
          },
          {
            key: "fee",
            header: L("Phí lắp", "Assembly fee"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => fmtVnd(b.assemblyFee),
          },
          {
            key: "total",
            header: L("Tổng", "Total"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: b => fmtVnd(b.totalPrice),
          },
          {
            key: "actions",
            header: L("Thao tác", "Actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Xem chi tiết", "View detail"),
                    icon: "ri-eye-line",
                    onClick: () => openDetail(b.id),
                  },
                  {
                    label: L("Hoàn thành & bán", "Complete & sell"),
                    icon: "ri-check-line",
                    hidden: b.status !== "reserved",
                    onClick: () => {
                      setSelected(b);
                      openComplete();
                    },
                  },
                  {
                    label: L(
                      "Huỷ & giải phóng giữ chỗ",
                      "Cancel & release parts"
                    ),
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
                {L("Linh kiện của", "Components of")}{" "}
                {selected.buildProductName} ×{selected.quantity}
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
                    {L("Hoàn thành & bán", "Complete & sell")}
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    className="text-danger"
                    disabled={busy}
                    onClick={() => setCancelling(selected)}
                  >
                    {L("Huỷ đơn", "Cancel order")}
                  </Button>
                </React.Fragment>
              )}
            </div>
            <div className="table-responsive">
              <Table className="align-middle table-nowrap mb-0" hover>
                <thead className="table-light text-muted">
                  <tr>
                    <th>{L("Vị trí lắp", "Slot")}</th>
                    <th>SKU</th>
                    <th className="text-end">{L("SL / máy", "Qty / unit")}</th>
                    <th className="text-end">{L("Đơn giá", "Unit price")}</th>
                    <th className="text-end">
                      {L("Bảo hành (tháng)", "Warranty (months)")}
                    </th>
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
                  `${L("Serial máy", "Unit serial")}: ${selected.unitSerial}`}
              </p>
            )}
          </CardBody>
        </Card>
      )}

      <LiveModal
        L={L}
        isOpen={createOpen}
        title={L("Tạo đơn lắp ráp", "New build order")}
        submitLabel={L("Tạo & giữ linh kiện", "Create & reserve parts")}
        busy={busy}
        canSubmit={createValid}
        onClose={() => setCreateOpen(false)}
        onSubmit={submitCreate}
      >
        <TextField
          label={L("Mã sản phẩm lắp ráp", "Build product code")}
          col={6}
          required
          value={buildProduct}
          onChange={setBuildProduct}
          error={reqError(L, buildProduct)}
          showError={submitted}
        />
        <TextField
          label={L("Mã kho linh kiện", "Parts warehouse code")}
          col={6}
          required
          value={warehouse}
          onChange={setWarehouse}
          error={reqError(L, warehouse)}
          showError={submitted}
        />
        <NumField
          label={L("Số máy", "Units")}
          col={4}
          required
          value={quantity}
          onChange={setQuantity}
          error={numError(L, quantity, { required: true, min: 1 })}
          showError={submitted || quantity !== ""}
        />
        <TextField
          label={L("Mã khách hàng (tuỳ chọn)", "Customer code (optional)")}
          col={8}
          value={customer}
          onChange={setCustomer}
        />
        <Col md={12}>
          <div className="d-flex align-items-center mb-2">
            <Label className="mb-0 flex-grow-1">
              {L("Linh kiện theo vị trí lắp", "Component per slot")}{" "}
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
              {L("Thêm vị trí", "Add slot")}
            </Button>
          </div>
          {selections.map((sel, i) => (
            <Row key={i} className="g-2">
              <TextField
                label={L("Vị trí lắp", "Slot")}
                col={5}
                required
                value={sel.slotKey}
                placeholder={L("Ví dụ: CPU, RAM, SSD…", "e.g. CPU, RAM, SSD…")}
                onChange={v =>
                  setSelections(
                    selections.map((s, idx) =>
                      idx === i ? { ...s, slotKey: v } : s
                    )
                  )
                }
                error={reqError(L, sel.slotKey)}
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
                error={reqError(L, sel.sku)}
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
                        aria-label={L("Xóa vị trí", "Remove slot")}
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
      </LiveModal>

      <LiveModal
        L={L}
        isOpen={completeOpen}
        title={L("Hoàn thành đơn lắp ráp", "Complete build order")}
        submitLabel={L("Hoàn thành & ghi đơn bán", "Complete & record sale")}
        busy={busy}
        canSubmit={shiftId !== ""}
        onClose={() => setCompleteOpen(false)}
        onSubmit={submitComplete}
        size="sm"
      >
        <SelectField
          label={L("Ca bán hàng đang mở", "Open shift")}
          required
          value={shiftId}
          onChange={setShiftId}
          options={
            openShifts.length
              ? openShifts.map(s => ({
                  value: s.id,
                  label: `${s.cashierId} · ${L("mở", "opened")} ${fmtTime(s.openedAt)}`,
                }))
              : [
                  {
                    value: "",
                    label: L(
                      "Chưa có ca nào đang mở — hãy mở ca trước",
                      "No open shift — open one first"
                    ),
                  },
                ]
          }
          error={reqError(L, shiftId)}
          showError
        />
        <SelectField
          label={L("Phương thức thanh toán", "Payment method")}
          value={payment}
          onChange={v => setPayment(v as PaymentMethod)}
          options={paymentOptions(L)}
        />
        <TextField
          label={L("Serial máy (tuỳ chọn)", "Unit serial (optional)")}
          value={serial}
          onChange={setSerial}
          help={L(
            "Để trống để hệ thống tự cấp serial.",
            "Leave empty to auto-generate."
          )}
        />
      </LiveModal>

      <DeleteConfirmModal
        isOpen={!!cancelling}
        title={L("Huỷ đơn lắp ráp?", "Cancel build order?")}
        message={
          cancelling
            ? L(
                `Huỷ đơn ${cancelling.buildProductName} và giải phóng toàn bộ linh kiện đang giữ?`,
                `Cancel ${cancelling.buildProductName} and release all reserved parts?`
              )
            : ""
        }
        confirmLabel={L("Huỷ đơn", "Cancel order")}
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          if (!cancelling) return;
          const updated = await cancelBuildOrder(orgId, cancelling.id);
          notifySuccess(
            L(
              "Đã huỷ đơn lắp ráp; giữ chỗ linh kiện đã được giải phóng.",
              "Build order cancelled; parts released."
            )
          );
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
