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
// Omnichannel — Đa kênh (sprint 2 professionalization).
// Velzon views via the shared CRUD components: per-module dashboard
// (KPI cards + channel revenue chart from real imported orders), list
// tables with auto-search (debounced, server-side) newest-first,
// detail panels and modal create/action forms with inline validation
// while typing. No API/permission/technical codes or raw record IDs
// are shown; vi + en labels follow the admin language switch.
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

const PAGE_TITLE = "Omnichannel — Đa kênh";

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

const channelTypeLabel = (L: L, type: ChannelType) =>
  type === "web-storefront"
    ? L("Website bán hàng", "Web storefront")
    : type === "marketplace"
      ? L("Sàn thương mại điện tử", "Marketplace")
      : L("Mạng xã hội", "Social");
const preorderStatus = (
  L: L
): Record<PreOrderStatus, { label: string; color: CrudBadgeColor }> => ({
  pending: {
    label: L("Chờ giữ hàng", "Awaiting reservation"),
    color: "warning",
  },
  reserved: { label: L("Đã giữ hàng", "Reserved"), color: "info" },
  "ready-for-pickup": {
    label: L("Sẵn sàng nhận", "Ready for pickup"),
    color: "primary",
  },
  "picked-up": { label: L("Đã nhận hàng", "Picked up"), color: "success" },
  cancelled: { label: L("Đã huỷ", "Cancelled"), color: "secondary" },
  expired: { label: L("Hết hạn giữ", "Expired"), color: "dark" },
});
const driftStatus = (
  L: L
): Record<string, { label: string; color: CrudBadgeColor }> => ({
  "in-sync": { label: L("Đồng bộ", "In sync"), color: "success" },
  drifted: { label: L("Lệch giá", "Drifted"), color: "danger" },
  corrected: {
    label: L("Đã sửa về giá gốc", "Corrected to master"),
    color: "info",
  },
  "no-master-price": {
    label: L("Chưa có giá gốc", "No master price"),
    color: "secondary",
  },
});
const feeStatus = (
  L: L
): Record<ChannelFeeStatus, { label: string; color: CrudBadgeColor }> => ({
  matched: { label: L("Khớp đối soát", "Matched"), color: "success" },
  discrepancy: { label: L("Chênh lệch", "Discrepancy"), color: "danger" },
  unmatched: {
    label: L("Chưa có đơn tương ứng", "No matching order"),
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
const channelName = (channels: SalesChannel[], id: string, L: L) =>
  channels.find(c => c.id === id)?.name || L("Kênh bán", "Sales channel");
const customerLabel = (L: L, customerId?: string) =>
  customerId
    ? L("Khách hàng thân thiết", "Registered customer")
    : L("Khách lẻ", "Walk-in");

// ── Module dashboard (on the orders screen) ────────────────────────────────
function OmniDashboard({
  L,
  orgId,
  channels,
  refreshKey,
}: {
  L: L;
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
          name: L("Doanh thu đa kênh", "Channel revenue"),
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
            label={L("Kênh đang bán", "Active channels")}
            value={`${fmtNum(activeChannels)}/${fmtNum(channels.length)}`}
            sub={L(
              "Website, sàn và mạng xã hội",
              "Web, marketplaces and social"
            )}
            icon="ri-global-line"
            color="primary"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L("Đơn đa kênh", "Channel orders")}
            value={fmtNum(totalOrders)}
            sub={L("Toàn bộ thời gian", "All time")}
            icon="ri-shopping-bag-3-line"
            color="info"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L(
              "Doanh thu (100 đơn gần nhất)",
              "Revenue (latest 100 orders)"
            )}
            value={fmtVnd(revenue)}
            icon="ri-money-dollar-circle-line"
            color="success"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L("Cần xử lý", "Needs attention")}
            value={fmtNum(pendingPre + drifted)}
            sub={`${fmtNum(pendingPre)} ${L("đơn đặt trước chờ giữ hàng", "pre-orders awaiting reservation")} · ${fmtNum(drifted)} ${L("giá kênh lệch giá gốc", "drifted channel prices")}`}
            icon="ri-alarm-warning-line"
            color="warning"
          />
        </Col>
      </Row>
      <Card>
        <CardBody>
          <h5 className="card-title mb-0">
            {L(
              "Doanh thu đa kênh 14 ngày gần nhất",
              "Channel revenue, last 14 days"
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
  const L = useLang();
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
        setError(
          errText(
            e,
            L(
              "Không tải được đơn hàng đa kênh.",
              "Could not load channel orders."
            )
          )
        )
      )
      .finally(() => setLoading(false));
  }, [orgId, channelId, debouncedSearch, page, L]);
  useEffect(load, [load]);

  const openDetail = (id: string) =>
    getChannelOrder(orgId, id)
      .then(setSelected)
      .catch(e =>
        notifyError(
          e,
          L("Không tải được chi tiết đơn.", "Could not load order detail.")
        )
      );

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
      ? L(
          "Số điện thoại phải bắt đầu bằng 0 và gồm 9–11 chữ số.",
          "Phone must start with 0 and have 9–11 digits."
        )
      : null;
  const emailError =
    customerEmail !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)
      ? L("Địa chỉ email chưa đúng định dạng.", "Email format is invalid.")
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
        !numError(L, l.vatPercent, { required: true, min: 0, max: 100 })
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
          ? L(
              "Đơn này đã được nhập trước đó; hệ thống không ghi trùng.",
              "This order was already imported; no duplicate was recorded."
            )
          : L("Đã nhập đơn từ kênh bán.", "Channel order imported.")
      );
      setImportOpen(false);
      setExternalId("");
      setRefreshKey(k => k + 1);
      load();
      loadFees();
      if (res.order?.id) setSelected(res.order);
    } catch (e) {
      notifyError(
        e,
        L(
          "Không nhập được đơn. Kiểm tra kênh đang bán và tồn khả dụng.",
          "Could not import the order. Check the channel is active and stock is available."
        )
      );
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
    !numError(L, tolerance, { min: 0 }) &&
    feeRows.length > 0 &&
    feeRows.every(
      r =>
        r.externalOrderId.trim() !== "" &&
        !numError(L, r.feeAmount, { required: true, min: 0 }) &&
        !numError(L, r.payoutAmount, { required: true, min: 0 })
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
        L(
          `Đã đối soát ${res.imported} dòng: ${res.matched} khớp, ${res.discrepancy} chênh lệch, ${res.unmatched} chưa có đơn.`,
          `Reconciled ${res.imported} rows: ${res.matched} matched, ${res.discrepancy} discrepancies, ${res.unmatched} unmatched.`
        )
      );
      setFeeOpen(false);
      setFeeRows([{ externalOrderId: "", feeAmount: "", payoutAmount: "" }]);
      loadFees();
    } catch (e) {
      notifyError(
        e,
        L(
          "Không đối soát được sao kê phí.",
          "Could not reconcile the fee statement."
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const feeStatuses = feeStatus(L);
  const filteredFees = fees.filter(
    f =>
      !feeSearch.trim() ||
      f.externalOrderId.toLowerCase().includes(feeSearch.trim().toLowerCase())
  );
  const feePageRows = filteredFees.slice((feePage - 1) * 10, feePage * 10);

  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb title={L("Đơn hàng", "Orders")} pageTitle={PAGE_TITLE} />
      <OmniDashboard
        L={L}
        orgId={orgId}
        channels={channels}
        refreshKey={refreshKey}
      />
      <ErrorNotice error={error} />
      <CrudDataTable<ImportedOrder>
        title={L("Đơn hàng từ các kênh", "Orders from channels")}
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
          "Tìm theo mã đơn kênh, SKU…",
          "Search channel order code, SKU…"
        )}
        toolbar={
          <Input
            type="select"
            style={{ width: 200 }}
            value={channelId}
            aria-label={L("Lọc theo kênh", "Filter by channel")}
            onChange={e => {
              setChannelId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{L("Mọi kênh", "All channels")}</option>
            {channels.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Input>
        }
        onAdd={openImport}
        addLabel={L("Nhập đơn từ kênh", "Import channel order")}
        emptyTitle={L("Chưa có đơn đa kênh nào", "No channel orders yet")}
        emptyHint={L(
          "Nhập đơn đầu tiên từ website, sàn hoặc mạng xã hội.",
          "Import the first order from web, marketplace or social."
        )}
        selectedKey={selected?.id ?? null}
        onRowClick={o => openDetail(o.id)}
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
            render: o => fmtTime(o.createdAt),
          },
          {
            key: "external",
            header: L("Mã đơn kênh", "Channel order code"),
            render: o => (
              <span className="fw-medium font-monospace fs-12">
                {o.externalOrderId}
              </span>
            ),
          },
          {
            key: "channel",
            header: L("Kênh", "Channel"),
            render: o => channelName(channels, o.channelId, L),
          },
          {
            key: "customer",
            header: L("Khách hàng", "Customer"),
            render: o => customerLabel(L, o.customerId),
          },
          {
            key: "items",
            header: L("Hàng hóa", "Items"),
            render: o => o.lines.map(l => `${l.sku} ×${l.quantity}`).join(", "),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: () => (
              <StatusBadge color="success">
                {L("Đã nhập", "Imported")}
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
      {selected && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {L("Đơn", "Order")}{" "}
              <span className="font-monospace fs-13">
                {selected.externalOrderId}
              </span>
              {" — "}
              {channelName(channels, selected.channelId, L)}
            </h5>
            <Row className="mb-3">
              {[
                [L("Tạm tính", "Subtotal"), fmtVnd(selected.subtotal)],
                ["VAT", fmtVnd(selected.vatAmount)],
                [L("Tổng tiền", "Total"), fmtVnd(selected.total)],
                [
                  L("Khách hàng", "Customer"),
                  customerLabel(L, selected.customerId),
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
                    <th className="text-end">{L("SL", "Qty")}</th>
                    <th className="text-end">{L("Đơn giá", "Unit price")}</th>
                    <th className="text-end">VAT</th>
                    <th className="text-end">{L("Thành tiền", "Amount")}</th>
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
        <Row>
          <Col xl={3} md={6}>
            <KpiCard
              label={L("Dòng sao kê đã đối soát", "Reconciled statement rows")}
              value={fmtNum(feeReport.statementCount)}
              sub={`${fmtNum(feeReport.matchedCount)} ${L("khớp", "matched")} · ${fmtNum(feeReport.discrepancyCount)} ${L("chênh lệch", "discrepancies")} · ${fmtNum(feeReport.unmatchedCount)} ${L("chưa có đơn", "unmatched")}`}
              icon="ri-file-list-3-line"
              color="primary"
            />
          </Col>
          <Col xl={3} md={6}>
            <KpiCard
              label={L("Tổng phí kênh", "Total channel fees")}
              value={fmtVnd(feeReport.totalFees)}
              icon="ri-percent-line"
              color="warning"
            />
          </Col>
          <Col xl={3} md={6}>
            <KpiCard
              label={L("Tổng tiền kênh thanh toán", "Total payouts")}
              value={fmtVnd(feeReport.totalPayout)}
              sub={`${L("Dự kiến", "Expected")} ${fmtVnd(feeReport.totalExpectedPayout)}`}
              icon="ri-bank-card-line"
              color="success"
            />
          </Col>
          <Col xl={3} md={6}>
            <KpiCard
              label={L("Chênh lệch cần xử lý", "Discrepancy to resolve")}
              value={fmtVnd(feeReport.totalAbsoluteDiscrepancy)}
              icon="ri-alarm-warning-line"
              color="danger"
            />
          </Col>
        </Row>
      )}
      <CrudDataTable<ChannelFeeStatement>
        title={L(
          "Đối soát phí & tiền thanh toán từ sàn",
          "Marketplace fee & payout reconciliation"
        )}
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
        searchPlaceholder={L(
          "Tìm theo mã đơn kênh…",
          "Search channel order code…"
        )}
        toolbar={
          <Input
            type="select"
            style={{ width: 210 }}
            value={feeStatusFilter}
            aria-label={L(
              "Lọc theo kết quả đối soát",
              "Filter by reconciliation result"
            )}
            onChange={e => {
              setFeeStatusFilter(e.target.value as "" | ChannelFeeStatus);
              setFeePage(1);
            }}
          >
            <option value="">{L("Mọi kết quả", "All results")}</option>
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
        addLabel={L("Nhập sao kê phí", "Import fee statement")}
        emptyTitle={L("Chưa có sao kê phí nào", "No fee statements yet")}
        emptyHint={L(
          "Nhập sao kê từ sàn để đối soát phí và tiền thanh toán theo từng đơn.",
          "Import a marketplace statement to reconcile fees and payouts per order."
        )}
        columns={[
          {
            key: "time",
            header: L("Ngày nhập", "Imported"),
            render: f => fmtTime(f.importedAt),
          },
          {
            key: "external",
            header: L("Mã đơn kênh", "Channel order code"),
            render: f => (
              <span className="fw-medium font-monospace fs-12">
                {f.externalOrderId}
              </span>
            ),
          },
          {
            key: "channel",
            header: L("Kênh", "Channel"),
            render: f => channelName(channels, f.channelId, L),
          },
          {
            key: "orderTotal",
            header: L("Giá trị đơn", "Order total"),
            headerClassName: "text-end",
            className: "text-end",
            render: f => fmtVnd(f.orderTotal),
          },
          {
            key: "fee",
            header: L("Phí kênh", "Channel fee"),
            headerClassName: "text-end",
            className: "text-end",
            render: f => fmtVnd(f.feeAmount),
          },
          {
            key: "payout",
            header: L("Tiền nhận", "Payout"),
            headerClassName: "text-end",
            className: "text-end",
            render: f => fmtVnd(f.payoutAmount),
          },
          {
            key: "diff",
            header: L("Chênh lệch", "Difference"),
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
            header: L("Kết quả", "Result"),
            render: f => (
              <StatusBadge color={feeStatuses[f.status].color}>
                {feeStatuses[f.status].label}
              </StatusBadge>
            ),
          },
        ]}
      />

      <LiveModal
        L={L}
        isOpen={importOpen}
        title={L("Nhập đơn từ kênh bán", "Import channel order")}
        submitLabel={L("Nhập đơn", "Import order")}
        busy={busy}
        canSubmit={importValid}
        onClose={() => setImportOpen(false)}
        onSubmit={submitImport}
        size="xl"
      >
        <SelectField
          label={L("Kênh bán", "Sales channel")}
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
                    : `${c.name} (${L("tạm dừng", "paused")})`,
                }))
              : [
                  {
                    value: "",
                    label: L(
                      "Chưa có kênh nào — hãy tạo kênh trước",
                      "No channels yet — create one first"
                    ),
                  },
                ]
          }
          error={reqError(L, impChannel)}
          showError={submitted}
        />
        <TextField
          label={L("Mã đơn trên kênh", "Order code on channel")}
          col={4}
          required
          value={externalId}
          onChange={setExternalId}
          error={reqError(L, externalId)}
          showError={submitted}
          help={L(
            "Nhập lại cùng mã sẽ không ghi trùng.",
            "Re-importing the same code creates no duplicate."
          )}
        />
        <TextField
          label={L("Tên khách hàng", "Customer name")}
          col={4}
          value={customerName}
          onChange={setCustomerName}
        />
        <Col md={4}>
          <FormGroup className="mb-3">
            <Label>{L("Số điện thoại khách", "Customer phone")}</Label>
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
          label={L("Email khách hàng", "Customer email")}
          col={4}
          value={customerEmail}
          onChange={setCustomerEmail}
          error={emailError}
          showError={customerEmail !== ""}
        />
        <Col md={4}>
          <FormGroup className="mb-3">
            <Label>
              {L("Tổng dự kiến (gồm VAT)", "Estimated total (incl. VAT)")}
            </Label>
            <div className="fw-semibold fs-16" style={{ minHeight: 38 }}>
              {fmtVnd(
                Math.round(
                  lines.reduce(
                    (s, l) =>
                      s +
                      Number(l.quantity || 0) *
                        Number(l.unitPrice || 0) *
                        (1 + Number(l.vatPercent || 0) / 100),
                    0
                  )
                )
              )}
            </div>
          </FormGroup>
        </Col>
        <Col md={12}>
          <div className="d-flex align-items-center mb-2">
            <Label className="mb-0 flex-grow-1">
              {L("Dòng hàng", "Items")} <span className="text-danger">*</span>
            </Label>
            <Button
              size="sm"
              color="light"
              onClick={() => setLines([...lines, emptyImportLine()])}
            >
              <i className="ri-add-line align-bottom me-1"></i>
              {L("Thêm dòng", "Add item")}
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
                  error={reqError(L, line.sku)}
                  showError={submitted}
                />
                <NumField
                  label={L("Số lượng", "Quantity")}
                  col={2}
                  required
                  value={line.quantity}
                  onChange={v => update({ quantity: v })}
                  error={numError(L, line.quantity, { required: true, min: 1 })}
                  showError={submitted || line.quantity !== ""}
                />
                <NumField
                  label={L("Đơn giá (VND)", "Unit price (VND)")}
                  col={3}
                  required
                  value={line.unitPrice}
                  onChange={v => update({ unitPrice: v })}
                  error={numError(L, line.unitPrice, {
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
                  error={numError(L, line.vatPercent, {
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
      </LiveModal>

      <LiveModal
        L={L}
        isOpen={feeOpen}
        title={L("Nhập sao kê phí từ sàn", "Import marketplace fee statement")}
        submitLabel={L("Đối soát sao kê", "Reconcile statement")}
        busy={busy}
        canSubmit={feeValid}
        onClose={() => setFeeOpen(false)}
        onSubmit={submitFees}
        size="xl"
      >
        <SelectField
          label={L("Kênh bán", "Sales channel")}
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
                    label: L(
                      "Chưa có kênh nào — hãy tạo kênh trước",
                      "No channels yet — create one first"
                    ),
                  },
                ]
          }
          error={reqError(L, feeChannel)}
          showError={feeSubmitted}
        />
        <NumField
          label={L(
            "Ngưỡng chênh lệch cho phép (VND)",
            "Allowed discrepancy (VND)"
          )}
          col={6}
          value={tolerance}
          onChange={setTolerance}
          error={numError(L, tolerance, { min: 0 })}
          showError={tolerance !== ""}
          help={L(
            "Chênh lệch trong ngưỡng này vẫn tính là khớp.",
            "Differences within this amount still count as matched."
          )}
        />
        <Col md={12}>
          <div className="d-flex align-items-center mb-2">
            <Label className="mb-0 flex-grow-1">
              {L("Dòng sao kê theo đơn", "Statement rows per order")}{" "}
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
              {L("Thêm dòng", "Add row")}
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
                  label={L("Mã đơn trên kênh", "Order code on channel")}
                  col={4}
                  required
                  value={row.externalOrderId}
                  onChange={v => update({ externalOrderId: v })}
                  error={reqError(L, row.externalOrderId)}
                  showError={feeSubmitted}
                />
                <NumField
                  label={L("Phí kênh (VND)", "Channel fee (VND)")}
                  col={3}
                  required
                  value={row.feeAmount}
                  onChange={v => update({ feeAmount: v })}
                  error={numError(L, row.feeAmount, { required: true, min: 0 })}
                  showError={feeSubmitted}
                />
                <NumField
                  label={L("Tiền kênh thanh toán (VND)", "Payout (VND)")}
                  col={3}
                  required
                  value={row.payoutAmount}
                  onChange={v => update({ payoutAmount: v })}
                  error={numError(L, row.payoutAmount, {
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
                          aria-label={L("Xóa dòng", "Remove row")}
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
      </LiveModal>
    </React.Fragment>
  );
}

// ── Pre-orders & click & collect ───────────────────────────────────────────
function PreOrdersSection() {
  const L = useLang();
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
        setError(
          errText(
            e,
            L("Không tải được đơn đặt trước.", "Could not load pre-orders.")
          )
        )
      )
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, status, page, L]);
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
    numError(L, deposit, { min: 0 }) ||
    (Number(deposit || 0) > orderValue && orderValue > 0
      ? L(
          "Tiền cọc không được vượt giá trị đơn.",
          "Deposit cannot exceed the order value."
        )
      : null);
  const createValid =
    customer.trim() !== "" &&
    sku.trim() !== "" &&
    !numError(L, quantity, { required: true, min: 1 }) &&
    !numError(L, unitPrice, { required: true, min: 0 }) &&
    !depositError &&
    !numError(L, holdDays, { required: true, min: 1, max: 90 });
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
      notifySuccess(L("Đã tạo đơn đặt trước.", "Pre-order created."));
      setCreateOpen(false);
      setSku("");
      load();
    } catch (e) {
      notifyError(
        e,
        L(
          "Không tạo được đơn đặt trước. Kiểm tra khách hàng và sản phẩm.",
          "Could not create the pre-order. Check the customer and product."
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const statuses = preorderStatus(L);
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
        title={L("Đơn đặt trước", "Pre-orders")}
        pageTitle={PAGE_TITLE}
      />
      <Row>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Tổng đơn đặt trước", "Total pre-orders")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-calendar-check-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L(
              "Chờ giữ hàng (trang này)",
              "Awaiting reservation (this page)"
            )}
            value={fmtNum(rows.filter(r => r.status === "pending").length)}
            icon="ri-time-line"
            color="warning"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L(
              "Quá hạn giữ (trang này)",
              "Past hold deadline (this page)"
            )}
            value={fmtNum(overdue)}
            icon="ri-alarm-warning-line"
            color="danger"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<PreOrder>
        title={L("Danh sách đơn đặt trước", "Pre-order list")}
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
        searchPlaceholder={L(
          "Tìm theo SKU đặt trước…",
          "Search pre-order SKU…"
        )}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              style={{ width: 200 }}
              value={status}
              aria-label={L("Lọc theo trạng thái", "Filter by status")}
              onChange={e => {
                setStatus(e.target.value as "" | PreOrderStatus);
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
            <Button
              color="light"
              disabled={busy}
              onClick={() =>
                act(
                  () => expireOverduePreOrders(orgId),
                  L(
                    "Đã quét và hết hạn các đơn quá thời gian giữ hàng.",
                    "Overdue pre-orders have been expired."
                  ),
                  L(
                    "Không quét được đơn quá hạn.",
                    "Could not expire overdue pre-orders."
                  )
                )
              }
            >
              <i className="ri-timer-line align-bottom me-1"></i>
              {L("Hết hạn đơn quá hạn giữ", "Expire overdue holds")}
            </Button>
          </React.Fragment>
        }
        onAdd={() => {
          setSubmitted(false);
          setCreateOpen(true);
        }}
        addLabel={L("Tạo đơn đặt trước", "New pre-order")}
        emptyTitle={L("Chưa có đơn đặt trước nào", "No pre-orders yet")}
        emptyHint={L(
          "Tạo đơn đầu tiên để giữ hàng cho khách.",
          "Create the first pre-order to hold stock for a customer."
        )}
        selectedKey={selected?.id ?? null}
        onRowClick={p => setSelected(p)}
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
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
            header: L("SL", "Qty"),
            headerClassName: "text-end",
            className: "text-end",
            render: p => fmtNum(p.quantity),
          },
          {
            key: "value",
            header: L("Giá trị / cọc", "Value / deposit"),
            headerClassName: "text-end",
            className: "text-end",
            render: p => (
              <React.Fragment>
                <span className="fw-medium">
                  {fmtVnd(p.quantity * p.unitPrice)}
                </span>
                <span className="text-muted fs-12 d-block">
                  {L("cọc", "deposit")} {fmtVnd(p.depositAmount)}
                </span>
              </React.Fragment>
            ),
          },
          {
            key: "fulfillment",
            header: L("Hình thức", "Fulfillment"),
            render: p =>
              p.fulfillment === "store-pickup"
                ? L("Nhận tại cửa hàng", "Store pickup")
                : L("Giao hàng", "Delivery"),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: p => (
              <StatusBadge color={statuses[p.status].color}>
                {statuses[p.status].label}
              </StatusBadge>
            ),
          },
          {
            key: "hold",
            header: L("Giữ tới", "Hold until"),
            render: p => fmtTime(p.holdUntil),
          },
          {
            key: "actions",
            header: L("Thao tác", "Actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Giữ hàng", "Reserve stock"),
                    icon: "ri-archive-line",
                    hidden: p.status !== "pending",
                    disabled: busy,
                    onClick: () =>
                      act(
                        () => reservePreOrder(orgId, p.id),
                        L(
                          "Đã giữ hàng cho đơn đặt trước.",
                          "Stock reserved for the pre-order."
                        ),
                        L(
                          "Không giữ được hàng. Kiểm tra tồn khả dụng.",
                          "Could not reserve stock. Check availability."
                        )
                      ),
                  },
                  {
                    label: L("Xác nhận khách nhận hàng", "Confirm pickup"),
                    icon: "ri-check-line",
                    hidden: p.status !== "ready-for-pickup",
                    onClick: () => {
                      setPickupCode("");
                      setPickupFor(p);
                    },
                  },
                  {
                    label: L("Huỷ đơn", "Cancel pre-order"),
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
              {L("Chi tiết đơn đặt trước", "Pre-order detail")} —{" "}
              <span className="font-monospace fs-13">{selected.sku}</span>
            </h5>
            <Row>
              {[
                [L("Trạng thái", "Status"), statuses[selected.status].label],
                [
                  L("Khách hàng", "Customer"),
                  customerLabel(L, selected.customerId),
                ],
                [
                  L("Kênh", "Channel"),
                  selected.channelId
                    ? channelName(channels, selected.channelId, L)
                    : L("Tại cửa hàng", "In store"),
                ],
                [L("Đơn giá", "Unit price"), fmtVnd(selected.unitPrice)],
                [L("Tiền cọc", "Deposit"), fmtVnd(selected.depositAmount)],
                [
                  L("Còn phải thu", "Balance due"),
                  fmtVnd(
                    selected.quantity * selected.unitPrice -
                      selected.depositAmount
                  ),
                ],
                [L("Giữ tới", "Hold until"), fmtTime(selected.holdUntil)],
                [L("Tạo lúc", "Created"), fmtTime(selected.createdAt)],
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

      <LiveModal
        L={L}
        isOpen={createOpen}
        title={L("Tạo đơn đặt trước", "New pre-order")}
        submitLabel={L("Tạo đơn đặt trước", "Create pre-order")}
        busy={busy}
        canSubmit={createValid}
        onClose={() => setCreateOpen(false)}
        onSubmit={submitCreate}
      >
        <TextField
          label={L("Mã khách hàng", "Customer code")}
          col={6}
          required
          value={customer}
          onChange={setCustomer}
          error={reqError(L, customer)}
          showError={submitted}
        />
        <TextField
          label="SKU"
          col={6}
          required
          value={sku}
          onChange={setSku}
          error={reqError(L, sku)}
          showError={submitted}
        />
        <NumField
          label={L("Số lượng", "Quantity")}
          col={3}
          required
          value={quantity}
          onChange={setQuantity}
          error={numError(L, quantity, { required: true, min: 1 })}
          showError={submitted || quantity !== ""}
        />
        <NumField
          label={L("Đơn giá (VND)", "Unit price (VND)")}
          col={5}
          required
          value={unitPrice}
          onChange={setUnitPrice}
          error={numError(L, unitPrice, { required: true, min: 0 })}
          showError={submitted}
        />
        <NumField
          label={L("Tiền cọc (VND)", "Deposit (VND)")}
          col={4}
          value={deposit}
          onChange={setDeposit}
          error={depositError}
          showError={submitted || deposit !== ""}
          help={
            orderValue > 0
              ? `${L("Giá trị đơn", "Order value")} ${fmtVnd(orderValue)}`
              : undefined
          }
        />
        <SelectField
          label={L("Hình thức nhận hàng", "Fulfillment")}
          col={4}
          value={fulfillment}
          onChange={v => setFulfillment(v as "store-pickup" | "delivery")}
          options={[
            {
              value: "store-pickup",
              label: L("Nhận tại cửa hàng", "Store pickup"),
            },
            { value: "delivery", label: L("Giao hàng", "Delivery") },
          ]}
        />
        <NumField
          label={L("Số ngày giữ hàng", "Hold days")}
          col={4}
          required
          value={holdDays}
          onChange={setHoldDays}
          error={numError(L, holdDays, { required: true, min: 1, max: 90 })}
          showError={submitted || holdDays !== ""}
        />
        <SelectField
          label={L("Kênh bán (tuỳ chọn)", "Sales channel (optional)")}
          col={4}
          value={channelId}
          onChange={setChannelId}
          options={[
            { value: "", label: L("Tại cửa hàng", "In store") },
            ...channels.map(c => ({ value: c.id, label: c.name })),
          ]}
        />
        <TextField
          label={L(
            "Mã kho giữ hàng (tuỳ chọn)",
            "Holding warehouse code (optional)"
          )}
          value={warehouse}
          onChange={setWarehouse}
        />
      </LiveModal>

      <LiveModal
        L={L}
        isOpen={!!pickupFor}
        title={L("Xác nhận khách nhận hàng", "Confirm pickup")}
        submitLabel={L("Xác nhận đã nhận", "Confirm pickup")}
        busy={busy}
        canSubmit={pickupCode.trim() !== ""}
        onClose={() => setPickupFor(null)}
        onSubmit={() => {
          if (!pickupFor) return;
          const target = pickupFor;
          setPickupFor(null);
          act(
            () => confirmPickup(orgId, target.id, pickupCode.trim()),
            L(
              "Đã xác nhận khách nhận hàng; tồn đã xuất đúng một lần.",
              "Pickup confirmed; stock issued exactly once."
            ),
            L(
              "Mã nhận hàng chưa đúng hoặc đơn không còn sẵn sàng.",
              "Pickup code is incorrect or the order is no longer ready."
            )
          );
        }}
        size="sm"
      >
        <TextField
          label={L("Mã nhận hàng khách cung cấp", "Pickup code from customer")}
          required
          value={pickupCode}
          onChange={setPickupCode}
          error={reqError(L, pickupCode)}
          showError={pickupCode !== ""}
          help={L(
            "Nhập mã khách nhận được khi đặt hàng.",
            "Enter the code the customer received when ordering."
          )}
        />
      </LiveModal>

      <DeleteConfirmModal
        isOpen={!!cancelling}
        title={L("Huỷ đơn đặt trước?", "Cancel pre-order?")}
        message={
          cancelling
            ? L(
                `Huỷ đơn đặt trước ${cancelling.sku} ×${cancelling.quantity} và giải phóng hàng đang giữ?`,
                `Cancel pre-order ${cancelling.sku} ×${cancelling.quantity} and release held stock?`
              )
            : ""
        }
        confirmLabel={L("Huỷ đơn", "Cancel pre-order")}
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          if (!cancelling) return;
          await cancelPreOrder(orgId, cancelling.id);
          notifySuccess(L("Đã huỷ đơn đặt trước.", "Pre-order cancelled."));
          load();
        }}
      />
    </React.Fragment>
  );
}

// ── Channels (configuration + availability + channel prices) ───────────────
function ChannelsSection() {
  const L = useLang();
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
        setError(
          errText(
            e,
            L("Không tải được danh sách kênh.", "Could not load channels.")
          )
        )
      )
      .finally(() => setLoading(false));
  }, [orgId, debouncedSearch, typeFilter, page, L]);
  useEffect(load, [load]);

  const openChannel = useCallback(
    (id: string) => {
      setPricePage(1);
      getChannel(orgId, id)
        .then(setSelected)
        .catch(e =>
          notifyError(
            e,
            L("Không tải được kênh.", "Could not load the channel.")
          )
        );
      getChannelAvailability(orgId, id)
        .then(setAvailability)
        .catch(() => setAvailability([]));
    },
    [orgId, L]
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
    !numError(L, stockBuffer, { required: true, min: 0 });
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
        notifySuccess(L("Đã cập nhật kênh bán.", "Channel updated."));
        setSelected(updated);
      } else {
        const created = await createChannel(orgId, {
          type,
          name: name.trim(),
          warehouseId: warehouse.trim(),
          stockBuffer: Number(stockBuffer),
        });
        notifySuccess(L("Đã tạo kênh bán.", "Channel created."));
        setSelected(created);
        getChannelAvailability(orgId, created.id)
          .then(setAvailability)
          .catch(() => setAvailability([]));
      }
      setFormOpen(false);
      load();
    } catch (e) {
      notifyError(
        e,
        L("Không lưu được kênh bán.", "Could not save the channel.")
      );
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
          ? L("Đã mở bán lại trên kênh.", "Channel resumed selling.")
          : L("Đã tạm dừng kênh bán.", "Channel paused.")
      );
      if (selected?.id === c.id) setSelected(updated);
      load();
    } catch (e) {
      notifyError(
        e,
        L("Không đổi được trạng thái kênh.", "Could not change channel status.")
      );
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
    !numError(L, priceValue, { required: true, min: 0 });
  const submitPrice = async () => {
    setPriceSubmitted(true);
    if (!priceValid || !selected) return;
    setBusy(true);
    try {
      await setChannelPrice(orgId, selected.id, {
        sku: priceSku.trim(),
        price: Number(priceValue),
      });
      notifySuccess(
        L(
          "Đã đặt giá kênh; thay đổi đã vào nhật ký giá.",
          "Channel price set and logged."
        )
      );
      setPriceOpen(false);
      setPriceSku("");
      setPriceValue("");
      listChannelPrices(orgId, selected.id, pricePage, 10)
        .then(setPrices)
        .catch(() => undefined);
    } catch (e) {
      notifyError(
        e,
        L("Không đặt được giá kênh.", "Could not set the channel price.")
      );
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.items ?? [];
  const filteredAvail = availability.filter(
    a =>
      !availSearch.trim() ||
      a.sku.toLowerCase().includes(availSearch.trim().toLowerCase())
  );
  const filteredPrices = (prices?.items ?? []).filter(
    p =>
      !priceSearch.trim() ||
      p.sku.toLowerCase().includes(priceSearch.trim().toLowerCase())
  );
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={L("Kênh bán", "Sales channels")}
        pageTitle={PAGE_TITLE}
      />
      <Row>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Tổng kênh bán", "Total channels")}
            value={fmtNum(result?.total ?? 0)}
            icon="ri-global-line"
            color="primary"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Đang bán (trang này)", "Selling (this page)")}
            value={fmtNum(rows.filter(c => c.active).length)}
            icon="ri-store-2-line"
            color="success"
          />
        </Col>
        <Col xl={4} md={6}>
          <KpiCard
            label={L("Tạm dừng (trang này)", "Paused (this page)")}
            value={fmtNum(rows.filter(c => !c.active).length)}
            icon="ri-pause-circle-line"
            color="warning"
          />
        </Col>
      </Row>
      <ErrorNotice error={error} />
      <CrudDataTable<SalesChannel>
        title={L("Danh sách kênh bán", "Channel list")}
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
        searchPlaceholder={L("Tìm theo tên kênh…", "Search channel name…")}
        toolbar={
          <Input
            type="select"
            style={{ width: 220 }}
            value={typeFilter}
            aria-label={L("Lọc theo loại kênh", "Filter by channel type")}
            onChange={e => {
              setTypeFilter(e.target.value as "" | ChannelType);
              setPage(1);
            }}
          >
            <option value="">{L("Mọi loại kênh", "All channel types")}</option>
            <option value="web-storefront">
              {L("Website bán hàng", "Web storefront")}
            </option>
            <option value="marketplace">
              {L("Sàn thương mại điện tử", "Marketplace")}
            </option>
            <option value="social">{L("Mạng xã hội", "Social")}</option>
          </Input>
        }
        onAdd={openCreate}
        addLabel={L("Tạo kênh bán", "New channel")}
        emptyTitle={L("Chưa có kênh bán nào", "No channels yet")}
        emptyHint={L(
          "Tạo kênh đầu tiên cho website, sàn hoặc mạng xã hội.",
          "Create the first channel for web, marketplace or social."
        )}
        selectedKey={selected?.id ?? null}
        onRowClick={c => openChannel(c.id)}
        columns={[
          {
            key: "name",
            header: L("Tên kênh", "Channel"),
            render: c => <span className="fw-medium">{c.name}</span>,
          },
          {
            key: "type",
            header: L("Loại kênh", "Type"),
            render: c => (
              <StatusBadge color="info">
                {channelTypeLabel(L, c.type)}
              </StatusBadge>
            ),
          },
          {
            key: "buffer",
            header: L("Đệm tồn an toàn", "Stock buffer"),
            headerClassName: "text-end",
            className: "text-end",
            render: c => fmtNum(c.stockBuffer),
          },
          {
            key: "created",
            header: L("Ngày tạo", "Created"),
            render: c => fmtTime(c.createdAt),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: c => (
              <StatusBadge color={c.active ? "success" : "secondary"}>
                {c.active ? L("Đang bán", "Selling") : L("Tạm dừng", "Paused")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: L("Thao tác", "Actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Quản lý kênh", "Manage channel"),
                    icon: "ri-settings-3-line",
                    onClick: () => openChannel(c.id),
                  },
                  {
                    label: L("Sửa cấu hình", "Edit settings"),
                    icon: "ri-pencil-fill",
                    onClick: () => openEdit(c),
                  },
                  {
                    label: c.active
                      ? L("Tạm dừng bán", "Pause selling")
                      : L("Mở bán lại", "Resume selling"),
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
                  {L("Cấu hình kênh", "Channel settings")} — {selected.name}
                </h5>
                <StatusBadge color={selected.active ? "success" : "secondary"}>
                  {selected.active
                    ? L("Đang bán", "Selling")
                    : L("Tạm dừng", "Paused")}
                </StatusBadge>
                <Button
                  size="sm"
                  color="light"
                  onClick={() => openEdit(selected)}
                >
                  <i className="ri-pencil-fill align-bottom me-1"></i>
                  {L("Sửa cấu hình", "Edit settings")}
                </Button>
              </div>
              <p className="text-muted fs-13 mt-2 mb-0">
                {channelTypeLabel(L, selected.type)} ·{" "}
                {L("đệm tồn an toàn", "stock buffer")}{" "}
                {fmtNum(selected.stockBuffer)}{" "}
                {L(
                  "đơn vị — tồn trên kênh bằng tồn khả dụng của kho trừ đệm an toàn.",
                  "units — channel stock is warehouse availability minus the buffer."
                )}
              </p>
            </CardBody>
          </Card>
          <CrudDataTable<ChannelAvailability>
            title={L("Tồn khả dụng trên kênh", "Channel availability")}
            rows={filteredAvail}
            rowKey={a => a.sku}
            total={filteredAvail.length}
            searchValue={availSearch}
            onSearchChange={setAvailSearch}
            searchPlaceholder={L("Tìm theo SKU…", "Search SKU…")}
            emptyTitle={L(
              "Chưa có dữ liệu tồn cho kênh này",
              "No stock data for this channel"
            )}
            emptyHint={L(
              "Nhập hàng vào kho bán của kênh để bắt đầu bán.",
              "Receive stock into the channel warehouse to start selling."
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
                header: L("Tồn thực", "On hand"),
                headerClassName: "text-end",
                className: "text-end",
                render: a => fmtNum(a.onHand),
              },
              {
                key: "available",
                header: L("Khả dụng", "Available"),
                headerClassName: "text-end",
                className: "text-end",
                render: a => fmtNum(a.available),
              },
              {
                key: "buffer",
                header: L("Đệm an toàn", "Buffer"),
                headerClassName: "text-end",
                className: "text-end",
                render: a => fmtNum(a.buffer),
              },
              {
                key: "channelAvailable",
                header: L("Kênh còn bán được", "Sellable on channel"),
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
            title={L("Bảng giá của kênh", "Channel price list")}
            rows={filteredPrices}
            rowKey={p => p.id}
            total={prices?.total ?? 0}
            page={pricePage}
            pageSize={10}
            onPageChange={setPricePage}
            searchValue={priceSearch}
            onSearchChange={setPriceSearch}
            searchPlaceholder={L(
              "Tìm theo SKU trong trang…",
              "Search SKU on this page…"
            )}
            onAdd={() => {
              setPriceSubmitted(false);
              setPriceOpen(true);
            }}
            addLabel={L("Đặt giá kênh", "Set channel price")}
            emptyTitle={L(
              "Kênh chưa có giá riêng",
              "No channel-specific prices"
            )}
            emptyHint={L(
              "Đặt giá riêng cho từng SKU trên kênh này.",
              "Set a channel-specific price per SKU."
            )}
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
                header: L("Giá kênh", "Channel price"),
                headerClassName: "text-end",
                className: "text-end fw-medium",
                render: p => fmtVnd(p.price),
              },
              {
                key: "updated",
                header: L("Cập nhật", "Updated"),
                render: p => fmtTime(p.updatedAt),
              },
              {
                key: "actions",
                header: L("Thao tác", "Actions"),
                headerClassName: "text-end",
                className: "text-end",
                render: p => (
                  <CrudRowActions
                    actions={[
                      {
                        label: L("Đổi giá", "Change price"),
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

      <LiveModal
        L={L}
        isOpen={formOpen}
        title={
          editing
            ? L("Sửa cấu hình kênh", "Edit channel settings")
            : L("Tạo kênh bán", "New sales channel")
        }
        submitLabel={
          editing
            ? L("Lưu cấu hình", "Save settings")
            : L("Tạo kênh", "Create channel")
        }
        busy={busy}
        canSubmit={formValid}
        onClose={() => setFormOpen(false)}
        onSubmit={submitForm}
      >
        <SelectField
          label={L("Loại kênh", "Channel type")}
          col={6}
          value={type}
          onChange={v => setType(v as ChannelType)}
          disabled={!!editing}
          options={[
            {
              value: "marketplace",
              label: L("Sàn thương mại điện tử", "Marketplace"),
            },
            {
              value: "web-storefront",
              label: L("Website bán hàng", "Web storefront"),
            },
            { value: "social", label: L("Mạng xã hội", "Social") },
          ]}
          help={
            editing
              ? L(
                  "Loại kênh không đổi sau khi tạo.",
                  "Channel type cannot change after creation."
                )
              : undefined
          }
        />
        <TextField
          label={L("Tên kênh", "Channel name")}
          col={6}
          required
          value={name}
          onChange={setName}
          placeholder={L(
            "Ví dụ: Shopee Mall, Website chính…",
            "e.g. Shopee Mall, Main website…"
          )}
          error={reqError(L, name)}
          showError={submitted}
        />
        <TextField
          label={L("Mã kho bán", "Selling warehouse code")}
          col={6}
          required
          value={warehouse}
          onChange={setWarehouse}
          error={reqError(L, warehouse)}
          showError={submitted}
        />
        <NumField
          label={L("Đệm tồn an toàn (đơn vị)", "Stock buffer (units)")}
          col={6}
          required
          value={stockBuffer}
          onChange={setStockBuffer}
          error={numError(L, stockBuffer, { required: true, min: 0 })}
          showError={submitted || stockBuffer !== ""}
          help={L(
            "Giữ lại số lượng này, không bán trên kênh.",
            "This quantity is held back from channel sales."
          )}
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
                  {L("Đang bán trên kênh", "Selling on this channel")}
                </Label>
              </div>
            </FormGroup>
          </Col>
        )}
      </LiveModal>

      <LiveModal
        L={L}
        isOpen={priceOpen}
        title={L("Đặt giá kênh", "Set channel price")}
        submitLabel={L("Đặt giá", "Set price")}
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
          error={reqError(L, priceSku)}
          showError={priceSubmitted}
        />
        <NumField
          label={L("Giá kênh (VND)", "Channel price (VND)")}
          required
          value={priceValue}
          onChange={setPriceValue}
          error={numError(L, priceValue, { required: true, min: 0 })}
          showError={priceSubmitted}
          help={priceValue ? fmtVnd(Number(priceValue)) : undefined}
        />
      </LiveModal>
    </React.Fragment>
  );
}

// ── Price sync settings + drift report + change log ────────────────────────
function PriceSyncSection() {
  const L = useLang();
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
          errText(
            e,
            L(
              "Không tải được báo cáo lệch giá.",
              "Could not load the price drift report."
            )
          )
        )
      );
  }, [orgId, driftChannel, L]);

  useEffect(() => {
    getPriceSyncPolicy(orgId)
      .then(p => {
        setPolicy(p);
        setMode(p.mode);
        setThreshold(String(p.driftThresholdPercent));
      })
      .catch(e =>
        setError(
          errText(
            e,
            L(
              "Không tải được chính sách đồng bộ giá.",
              "Could not load the price sync policy."
            )
          )
        )
      );
  }, [orgId, L]);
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

  const thresholdError = numError(L, threshold, {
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
      notifySuccess(
        L("Đã lưu chính sách đồng bộ giá.", "Price sync policy saved.")
      );
      loadDrift();
    } catch (e) {
      notifyError(
        e,
        L("Không lưu được chính sách.", "Could not save the policy.")
      );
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
        L(
          `Đã chạy đồng bộ: kiểm tra ${result.checked}, lệch ${result.drifted}, đã sửa ${result.corrected}.`,
          `Sync finished: checked ${result.checked}, drifted ${result.drifted}, corrected ${result.corrected}.`
        )
      );
      loadDrift();
      setLogPage(1);
      listPriceChangeLog(orgId, {}, 1, 10)
        .then(setLog)
        .catch(() => undefined);
    } catch (e) {
      notifyError(
        e,
        L("Không chạy được đồng bộ giá.", "Could not run price sync.")
      );
    } finally {
      setBusy(false);
    }
  };

  const driftRowsAll = run ? run.entries : drift;
  const driftRows = driftRowsAll.filter(
    d =>
      !driftSearch.trim() ||
      d.sku.toLowerCase().includes(driftSearch.trim().toLowerCase())
  );
  const driftPageRows = driftRows.slice((driftPage - 1) * 10, driftPage * 10);
  const statuses = driftStatus(L);
  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={L("Đồng bộ giá đa kênh", "Channel price sync")}
        pageTitle={PAGE_TITLE}
      />
      <Row>
        <Col xl={3} md={6}>
          <KpiCard
            label={L("Giá kênh đã kiểm tra", "Channel prices checked")}
            value={fmtNum(driftRowsAll.length)}
            icon="ri-price-tag-3-line"
            color="primary"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L("Đang lệch giá gốc", "Drifted from master")}
            value={fmtNum(
              driftRowsAll.filter(d => d.status === "drifted").length
            )}
            icon="ri-alarm-warning-line"
            color="danger"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L("Đã đồng bộ", "In sync")}
            value={fmtNum(
              driftRowsAll.filter(d => d.status === "in-sync").length
            )}
            icon="ri-check-double-line"
            color="success"
          />
        </Col>
        <Col xl={3} md={6}>
          <KpiCard
            label={L("Chưa có giá gốc", "No master price")}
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
                {L("Cài đặt đồng bộ giá", "Price sync settings")}
              </h5>
              <Row>
                <SelectField
                  label={L("Chế độ đồng bộ", "Sync mode")}
                  value={mode}
                  onChange={v => setMode(v as PriceSyncMode)}
                  options={[
                    {
                      value: "report-only",
                      label: L("Chỉ báo cáo lệch giá", "Report drift only"),
                    },
                    {
                      value: "apply-master",
                      label: L(
                        "Tự sửa về giá gốc",
                        "Auto-correct to master price"
                      ),
                    },
                  ]}
                />
                <NumField
                  label={L("Ngưỡng lệch cho phép (%)", "Allowed drift (%)")}
                  required
                  decimal
                  value={threshold}
                  onChange={setThreshold}
                  error={thresholdError}
                  showError={threshold !== ""}
                  help={L(
                    "Lệch vượt ngưỡng này mới tính là lệch giá.",
                    "Only drift beyond this threshold counts as drifted."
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
                {L("Lưu cài đặt", "Save settings")}
              </Button>
              {policy && (
                <p className="text-muted mt-3 mb-0 fs-13">
                  {L("Đang áp dụng", "Currently applied")}:{" "}
                  {policy.mode === "report-only"
                    ? L("chỉ báo cáo", "report only")
                    : L("tự sửa về giá gốc", "auto-correct to master")}
                  , {L("ngưỡng", "threshold")} {policy.driftThresholdPercent}%.{" "}
                  {L(
                    "Giá gốc luôn nằm ở danh mục sản phẩm; màn hình này chỉ so sánh và sửa giá kênh.",
                    "Master prices live in the product catalog; this screen only compares and corrects channel prices."
                  )}
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg={8}>
          <CrudDataTable<PriceDriftEntry>
            title={L("Báo cáo lệch giá", "Price drift report")}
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
            searchPlaceholder={L("Tìm theo SKU…", "Search SKU…")}
            toolbar={
              <React.Fragment>
                <Input
                  type="select"
                  style={{ width: 200 }}
                  value={driftChannel}
                  aria-label={L("Lọc theo kênh", "Filter by channel")}
                  onChange={e => {
                    setDriftChannel(e.target.value);
                    setRun(null);
                    setDriftPage(1);
                  }}
                >
                  <option value="">{L("Mọi kênh", "All channels")}</option>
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
                  {L("Chạy đồng bộ", "Run sync")}
                </Button>
              </React.Fragment>
            }
            emptyTitle={L("Không có dữ liệu lệch giá", "No price drift data")}
            emptyHint={L(
              "Đặt giá kênh trước, sau đó chạy đồng bộ để so với giá gốc.",
              "Set channel prices first, then run sync to compare with master prices."
            )}
            columns={[
              {
                key: "channel",
                header: L("Kênh", "Channel"),
                render: d => channelName(channels, d.channelId, L),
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
                header: L("Giá kênh", "Channel price"),
                headerClassName: "text-end",
                className: "text-end",
                render: d => fmtVnd(d.channelPrice),
              },
              {
                key: "masterPrice",
                header: L("Giá gốc", "Master price"),
                headerClassName: "text-end",
                className: "text-end",
                render: d => fmtVnd(d.masterPrice),
              },
              {
                key: "drift",
                header: L("Lệch (%)", "Drift (%)"),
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
                      {d.driftPercent.toFixed(2)}
                    </span>
                  ),
              },
              {
                key: "status",
                header: L("Trạng thái", "Status"),
                render: d => (
                  <StatusBadge color={statuses[d.status]?.color ?? "secondary"}>
                    {statuses[d.status]?.label ?? d.status}
                  </StatusBadge>
                ),
              },
            ]}
          />
        </Col>
      </Row>
      <CrudDataTable<PriceChangeLogEntry>
        title={L("Nhật ký thay đổi giá", "Price change log")}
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
        searchPlaceholder={L("Tìm theo SKU…", "Search SKU…")}
        emptyTitle={L("Chưa có thay đổi giá nào", "No price changes yet")}
        emptyHint={L(
          "Mọi lần đổi giá kênh sẽ được ghi lại tại đây.",
          "Every channel price change is recorded here."
        )}
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
            render: e => fmtTime(e.createdAt),
          },
          {
            key: "channel",
            header: L("Kênh", "Channel"),
            render: e => channelName(channels, e.channelId, L),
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
            header: L("Giá cũ", "Old price"),
            headerClassName: "text-end",
            className: "text-end",
            render: e => fmtVnd(e.oldPrice),
          },
          {
            key: "new",
            header: L("Giá mới", "New price"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: e => fmtVnd(e.newPrice),
          },
          {
            key: "source",
            header: L("Nguồn thay đổi", "Source"),
            render: e => (
              <StatusBadge color={e.source === "manual" ? "info" : "primary"}>
                {e.source === "manual"
                  ? L("Thủ công", "Manual")
                  : L("Đồng bộ giá", "Price sync")}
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
