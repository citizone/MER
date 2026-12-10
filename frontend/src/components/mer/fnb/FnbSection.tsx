"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import ReactApexChart from "react-apexcharts";
import {
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Modal,
  ModalBody,
  ModalHeader,
  Row,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
} from "@/components/mer/shared/CrudFormModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import {
  ErrorNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import { listCustomers, type Customer } from "@/lib/mer/crm";
import { listWarehouses, type Warehouse } from "@/lib/mer/inventory";
import { listShifts, type Shift } from "@/lib/mer/pos";
import {
  cancelTicket,
  closeTable,
  completeTicket,
  createArea,
  createTable,
  fnbOrgId,
  listAreas,
  listOrders,
  listRecipes,
  listTables,
  listTickets,
  openOrder,
  startTicket,
  upsertRecipe,
  type DiningArea,
  type DiningTable,
  type FnbOrder,
  type KitchenTicket,
  type Recipe,
} from "@/lib/mer/fnb";

// Nhà hàng & bếp — giao diện Velzon: KPI + biểu đồ từ đơn/phiếu bếp
// thật, bảng dùng chung (tự tìm kiếm, mới → cũ), popup mở đơn/thêm
// bàn/khu vực/định lượng, chi tiết phiếu bếp kèm thao tác chế biến.
const PAGE_SIZE = 10;
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const newest = <T extends { createdAt?: number; updatedAt?: number }>(
  rows: T[]
) =>
  [...rows].sort(
    (a, b) =>
      (b.createdAt ?? b.updatedAt ?? 0) - (a.createdAt ?? a.updatedAt ?? 0)
  );
const matches = (q: string, ...values: (string | number | undefined)[]) =>
  !q ||
  values.some(v =>
    String(v ?? "")
      .toLowerCase()
      .includes(q)
  );
const str = (v: string | boolean | undefined) => String(v ?? "").trim();
const num = (v: string | boolean | undefined) => Number(str(v) || 0);
const optNum = (v: string | boolean | undefined) =>
  str(v) === "" ? undefined : Number(str(v));

interface Kpi {
  label: string;
  value: React.ReactNode;
  icon: string;
  color: string;
  hint?: string;
}
function KpiRow({ items }: { items: Kpi[] }) {
  return (
    <Row>
      {items.map(k => (
        <Col xl={3} md={6} key={k.label}>
          <Card className="card-animate">
            <CardBody>
              <div className="d-flex align-items-center">
                <div className="flex-grow-1 overflow-hidden">
                  <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                    {k.label}
                  </p>
                  <h4 className="fs-22 fw-semibold ff-secondary mb-0">
                    {k.value}
                  </h4>
                  {k.hint && (
                    <p className="text-muted fs-12 mb-0 mt-1">{k.hint}</p>
                  )}
                </div>
                <div className="avatar-sm flex-shrink-0">
                  <span
                    className={`avatar-title rounded fs-3 bg-${k.color}-subtle`}
                  >
                    <i className={`text-${k.color} ${k.icon}`}></i>
                  </span>
                </div>
              </div>
            </CardBody>
          </Card>
        </Col>
      ))}
    </Row>
  );
}

function StatusChart({
  title,
  data,
}: {
  title: string;
  data: { label: string; value: number }[];
}) {
  const options: any = useMemo(
    () => ({
      chart: { type: "bar", height: 250, toolbar: { show: false } },
      plotOptions: {
        bar: { borderRadius: 4, columnWidth: "45%", distributed: true },
      },
      dataLabels: { enabled: false },
      legend: { show: false },
      xaxis: { categories: data.map(d => d.label) },
      yaxis: { labels: { formatter: (v: number) => String(Math.round(v)) } },
      grid: { strokeDashArray: 3 },
      colors: [
        "#405189",
        "#299cdb",
        "#0ab39c",
        "#f7b84b",
        "#f06548",
        "#878a99",
        "#6559cc",
        "#e83e8c",
      ],
    }),
    [data]
  );
  const empty = data.every(d => d.value === 0);
  return (
    <Card>
      <CardBody>
        <h5 className="card-title mb-3">{title}</h5>
        {empty ? (
          <p className="text-muted text-center py-5 mb-0">
            Chưa có dữ liệu để vẽ biểu đồ.
          </p>
        ) : (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={[{ name: "Số lượng", data: data.map(d => d.value) }]}
              type="bar"
              height={250}
              className="apex-charts"
            />
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function DetailModal({
  title,
  rows,
  onClose,
  children,
}: {
  title: string | null;
  rows: [string, React.ReactNode][];
  onClose: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Modal isOpen={!!title} toggle={onClose} centered size="lg">
      <ModalHeader toggle={onClose}>{title}</ModalHeader>
      <ModalBody>
        <Row>
          {rows.map(([label, value]) => (
            <Col md={6} key={label} className="mb-2">
              <div className="text-muted fs-12 text-uppercase">{label}</div>
              <div className="fw-medium">{value ?? "—"}</div>
            </Col>
          ))}
        </Row>
        {children}
      </ModalBody>
    </Modal>
  );
}

function useSearchPage() {
  const [search, setSearch] = useState("");
  const [pageNum, setPageNum] = useState(1);
  const onSearchChange = (v: string) => {
    setSearch(v);
    setPageNum(1);
  };
  return {
    search,
    pageNum,
    setPageNum,
    onSearchChange,
    q: search.trim().toLowerCase(),
  };
}
const pageSlice = <T,>(rows: T[], pageNum: number) =>
  rows.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

const TICKET_LABEL: Record<KitchenTicket["status"], string> = {
  queued: "Chờ chế biến",
  cooking: "Đang nấu",
  served: "Đã phục vụ",
  cancelled: "Đã huỷ",
};
const TICKET_COLOR: Record<KitchenTicket["status"], CrudBadgeColor> = {
  queued: "secondary",
  cooking: "warning",
  served: "success",
  cancelled: "dark",
};
const TABLE_LABEL: Record<DiningTable["status"], string> = {
  free: "Bàn trống",
  occupied: "Đang có khách",
  reserved: "Đã đặt trước",
};
const TABLE_COLOR: Record<DiningTable["status"], CrudBadgeColor> = {
  free: "success",
  occupied: "warning",
  reserved: "info",
};
const PAYMENT_OPTIONS = [
  { value: "cash", label: "Tiền mặt" },
  { value: "card", label: "Thẻ" },
  { value: "qr", label: "Chuyển khoản QR" },
  { value: "wallet", label: "Ví điện tử" },
];

function parseDishLines(text: string) {
  const lines = text
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => {
      const [sku, quantity, unitPrice] = l.split(":");
      return {
        sku: (sku ?? "").trim(),
        quantity: Number((quantity ?? "").trim()),
        unitPrice: Number((unitPrice ?? "").trim()),
      };
    });
  if (
    lines.length === 0 ||
    lines.some(
      l => !CODE_RE.test(l.sku) || !(l.quantity > 0) || !(l.unitPrice >= 0)
    )
  )
    return null;
  return lines;
}
function parseIngredients(text: string) {
  const lines = text
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => {
      const [sku, quantity] = l.split(":");
      return {
        sku: (sku ?? "").trim(),
        quantity: Number((quantity ?? "").trim()),
      };
    });
  if (
    lines.length === 0 ||
    lines.some(l => !CODE_RE.test(l.sku) || !(l.quantity > 0))
  )
    return null;
  return lines;
}

const OrdersView = () => {
  const orgId = useOrgId(fnbOrgId);
  const [orders, setOrders] = useState<FnbOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<FnbOrder | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [orderPage, tablePage] = await Promise.all([
        listOrders(orgId, {}, 1, 200),
        listTables(orgId, {}, 1, 200),
      ]);
      setOrders(newest(orderPage.items));
      setTotal(orderPage.total);
      setTables(tablePage.items);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được đơn tại bàn."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
    listShifts(orgId, {}, 1, 200)
      .then(p => setShifts(p.items.filter(s => s.status === "open")))
      .catch(() => setShifts([]));
    listWarehouses(orgId)
      .then(setWarehouses)
      .catch(() => setWarehouses([]));
    listCustomers(orgId, {}, 1, 200)
      .then(p => setCustomers(p.items))
      .catch(() => setCustomers([]));
  }, [load, orgId]);

  const tableCode = (id: string) =>
    tables.find(t => t.id === id)?.code ?? "Bàn";
  const filtered = orders.filter(
    o =>
      (!status || o.status === status) &&
      matches(
        q,
        tableCode(o.tableId),
        o.total,
        o.status === "open" ? "đang mở" : "đã đóng"
      )
  );
  const revenue = orders.reduce((s, o) => s + o.total, 0);

  const selectOrText = (
    name: string,
    label: string,
    options: { value: string; label: string }[],
    required: boolean
  ): CrudField => ({
    name,
    label,
    type: "select",
    required,
    col: 6,
    options: [
      {
        value: "",
        label: required ? `— Chọn ${label.toLowerCase()} —` : "— Không chọn —",
      },
      ...options,
    ],
    helpText:
      options.length === 0
        ? `Chưa có ${label.toLowerCase()} để chọn.`
        : undefined,
    validate: v =>
      !required || v ? null : `Vui lòng chọn ${label.toLowerCase()}.`,
  });

  const fields: CrudField[] = [
    {
      name: "tableId",
      label: "Bàn trống",
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: "— Chọn bàn trống —" },
        ...tables
          .filter(t => t.status === "free")
          .map(t => ({ value: t.id, label: `${t.code} (${t.seats} chỗ)` })),
      ],
      validate: v => (v ? null : "Vui lòng chọn bàn trống."),
    },
    selectOrText(
      "shiftId",
      "Ca bán hàng đang mở",
      shifts.map(s => ({
        value: s.id,
        label: `Ca mở lúc ${fmtTime(s.openedAt)}`,
      })),
      true
    ),
    selectOrText(
      "warehouseId",
      "Kho xuất nguyên liệu",
      warehouses
        .filter(w => w.active)
        .map(w => ({ value: w.id, label: `${w.code} · ${w.name}` })),
      true
    ),
    selectOrText(
      "customerId",
      "Khách hàng",
      customers.map(c => ({
        value: c.id,
        label: c.phone ? `${c.name} · ${c.phone}` : c.name,
      })),
      false
    ),
    {
      name: "paymentMethod",
      label: "Phương thức thanh toán",
      type: "select",
      required: true,
      col: 6,
      options: PAYMENT_OPTIONS,
    },
    {
      name: "lines",
      label: "Món ăn",
      type: "textarea",
      required: true,
      placeholder: "PHO-BO:2:85000",
      helpText: "Mỗi dòng một món theo dạng Mã món:số lượng:đơn giá.",
      validate: v =>
        parseDishLines(v) ? null : "Mỗi dòng cần dạng Mã món:số lượng:đơn giá.",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng đơn tại bàn",
            value: fmtNum(total),
            icon: "ri-restaurant-2-line",
            color: "primary",
          },
          {
            label: "Đơn đang mở",
            value: fmtNum(orders.filter(o => o.status === "open").length),
            icon: "ri-bill-line",
            color: "warning",
          },
          {
            label: "Bàn đang có khách",
            value: `${fmtNum(tables.filter(t => t.status === "occupied").length)} / ${fmtNum(tables.length)}`,
            icon: "ri-armchair-line",
            color: "info",
          },
          {
            label: "Doanh thu tại bàn",
            value: fmtVnd(revenue),
            icon: "ri-money-dollar-circle-line",
            color: "success",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Đơn theo trạng thái"
            data={[
              {
                label: "Đang mở",
                value: orders.filter(o => o.status === "open").length,
              },
              {
                label: "Đã đóng",
                value: orders.filter(o => o.status === "closed").length,
              },
            ]}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<FnbOrder>
            title="Đơn tại bàn"
            columns={[
              {
                key: "table",
                header: "Bàn",
                render: o => (
                  <div>
                    <div className="fw-medium">{tableCode(o.tableId)}</div>
                    <div className="text-muted fs-12">
                      {fmtTime(o.createdAt)}
                    </div>
                  </div>
                ),
              },
              {
                key: "total",
                header: "Tổng tiền",
                render: o => fmtVnd(o.total),
              },
              {
                key: "tickets",
                header: "Phiếu bếp",
                render: o => `${fmtNum(o.ticketIds.length)} phiếu`,
              },
              {
                key: "status",
                header: "Trạng thái",
                render: o => (
                  <StatusBadge
                    color={o.status === "open" ? "warning" : "secondary"}
                  >
                    {o.status === "open" ? "Đang mở" : "Đã đóng"}
                  </StatusBadge>
                ),
              },
              {
                key: "closed",
                header: "Đóng lúc",
                render: o => fmtTime(o.closedAt),
              },
              {
                key: "actions",
                header: "",
                render: o => (
                  <CrudRowActions
                    actions={[
                      {
                        label: "Xem chi tiết",
                        icon: "ri-eye-line",
                        onClick: () => setSelected(o),
                      },
                    ]}
                  />
                ),
              },
            ]}
            rows={pageSlice(filtered, pageNum)}
            rowKey={o => o.id}
            loading={loading}
            total={filtered.length}
            page={pageNum}
            pageSize={PAGE_SIZE}
            onPageChange={setPageNum}
            searchValue={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Tìm theo bàn, số tiền…"
            onAdd={() => setFormOpen(true)}
            addLabel="Mở đơn mới"
            toolbar={
              <Input
                type="select"
                bsSize="sm"
                style={{ width: 160 }}
                value={status}
                onChange={e => {
                  setStatus(e.target.value);
                  setPageNum(1);
                }}
              >
                <option value="">Mọi trạng thái</option>
                <option value="open">Đang mở</option>
                <option value="closed">Đã đóng</option>
              </Input>
            }
            emptyTitle="Chưa có đơn tại bàn"
            emptyHint="Mở đơn đầu tiên cho một bàn trống."
            onRowClick={setSelected}
          />
        </Col>
      </Row>
      <CrudFormModal
        isOpen={formOpen}
        title="Mở đơn tại bàn"
        size="lg"
        fields={fields}
        initialValues={{
          tableId: "",
          shiftId: "",
          warehouseId: "",
          customerId: "",
          paymentMethod: "cash",
          lines: "",
        }}
        submitLabel="Mở đơn"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const lines = parseDishLines(str(values.lines));
          if (!lines) throw new Error("Danh sách món chưa đúng định dạng.");
          await openOrder(orgId, {
            tableId: str(values.tableId),
            shiftId: str(values.shiftId),
            warehouseId: str(values.warehouseId),
            customerId: str(values.customerId) || undefined,
            lines,
            paymentMethod: str(values.paymentMethod),
          });
          notifySuccess("Đã mở đơn, phiếu bếp đã được tạo cho nhà bếp.");
          await load();
        }}
      />
      <DetailModal
        title={selected ? `Đơn tại bàn ${tableCode(selected.tableId)}` : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Bàn", tableCode(selected.tableId)],
                [
                  "Trạng thái",
                  selected.status === "open" ? "Đang mở" : "Đã đóng",
                ],
                ["Tổng tiền", fmtVnd(selected.total)],
                ["Phiếu bếp", `${fmtNum(selected.ticketIds.length)} phiếu`],
                ["Mở lúc", fmtTime(selected.createdAt)],
                ["Đóng lúc", fmtTime(selected.closedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const TicketsView = () => {
  const orgId = useOrgId(fnbOrgId);
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [total, setTotal] = useState(0);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [selected, setSelected] = useState<KitchenTicket | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ticketPage, tablePage] = await Promise.all([
        listTickets(orgId, {}, 1, 200),
        listTables(orgId, {}, 1, 200),
      ]);
      setTickets(newest(ticketPage.items));
      setTotal(ticketPage.total);
      setTables(tablePage.items);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được phiếu bếp."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<KitchenTicket>, message: string) => {
    setBusy(true);
    try {
      setSelected(await fn());
      notifySuccess(message);
      await load();
    } catch (e) {
      notifyError(e, "Không thực hiện được thao tác, vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };
  const tableCode = (id: string) =>
    tables.find(t => t.id === id)?.code ?? "Bàn";
  const filtered = tickets.filter(
    t =>
      (!status || t.status === status) &&
      matches(
        q,
        t.number,
        tableCode(t.tableId),
        t.lines.map(l => l.dishSku).join(" "),
        TICKET_LABEL[t.status]
      )
  );
  const waitingMinutes = tickets
    .filter(t => t.status === "queued" || t.status === "cooking")
    .map(t => Math.max(0, Math.round((Date.now() - t.createdAt) / 60000)));

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng phiếu bếp",
            value: fmtNum(total),
            icon: "ri-file-list-3-line",
            color: "primary",
          },
          {
            label: "Chờ chế biến",
            value: fmtNum(tickets.filter(t => t.status === "queued").length),
            icon: "ri-time-line",
            color: "secondary",
          },
          {
            label: "Đang nấu",
            value: fmtNum(tickets.filter(t => t.status === "cooking").length),
            icon: "ri-fire-line",
            color: "warning",
          },
          {
            label: "Chờ lâu nhất",
            value: waitingMinutes.length
              ? `${fmtNum(Math.max(...waitingMinutes))} phút`
              : "—",
            icon: "ri-alarm-warning-line",
            color: "danger",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Phiếu bếp theo trạng thái"
            data={(Object.keys(TICKET_LABEL) as KitchenTicket["status"][]).map(
              s => ({
                label: TICKET_LABEL[s],
                value: tickets.filter(t => t.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<KitchenTicket>
            title="Phiếu bếp"
            columns={[
              {
                key: "number",
                header: "Số phiếu",
                render: t => (
                  <div>
                    <div className="fw-medium">{t.number}</div>
                    <div className="text-muted fs-12">
                      {fmtTime(t.createdAt)}
                    </div>
                  </div>
                ),
              },
              {
                key: "table",
                header: "Bàn",
                render: t => tableCode(t.tableId),
              },
              {
                key: "lines",
                header: "Món",
                render: t =>
                  t.lines
                    .map(l => `${l.dishSku} ×${fmtNum(l.quantity)}`)
                    .join(", "),
              },
              {
                key: "status",
                header: "Trạng thái",
                render: t => (
                  <StatusBadge color={TICKET_COLOR[t.status]}>
                    {TICKET_LABEL[t.status]}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "",
                render: t => (
                  <CrudRowActions
                    actions={[
                      {
                        label: "Xem chi tiết",
                        icon: "ri-eye-line",
                        onClick: () => setSelected(t),
                      },
                      {
                        label: "Bắt đầu nấu",
                        icon: "ri-fire-line",
                        hidden: t.status !== "queued",
                        onClick: () =>
                          void act(
                            () => startTicket(orgId, t.id),
                            `Đã bắt đầu nấu phiếu ${t.number}.`
                          ),
                      },
                      {
                        label: "Đã phục vụ",
                        icon: "ri-check-line",
                        color: "success",
                        hidden: t.status !== "cooking",
                        onClick: () =>
                          void act(
                            () => completeTicket(orgId, t.id),
                            `Phiếu ${t.number} đã phục vụ.`
                          ),
                      },
                      {
                        label: "Huỷ phiếu",
                        icon: "ri-close-circle-line",
                        color: "danger",
                        hidden: t.status !== "queued" && t.status !== "cooking",
                        onClick: () =>
                          void act(
                            () => cancelTicket(orgId, t.id),
                            `Đã huỷ phiếu ${t.number}.`
                          ),
                      },
                    ]}
                  />
                ),
              },
            ]}
            rows={pageSlice(filtered, pageNum)}
            rowKey={t => t.id}
            loading={loading}
            total={filtered.length}
            page={pageNum}
            pageSize={PAGE_SIZE}
            onPageChange={setPageNum}
            searchValue={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Tìm phiếu, bàn, món…"
            toolbar={
              <Input
                type="select"
                bsSize="sm"
                style={{ width: 180 }}
                value={status}
                onChange={e => {
                  setStatus(e.target.value);
                  setPageNum(1);
                }}
              >
                <option value="">Mọi trạng thái</option>
                {Object.entries(TICKET_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Input>
            }
            emptyTitle="Chưa có phiếu bếp"
            emptyHint="Phiếu bếp được tạo tự động khi mở đơn tại bàn."
            onRowClick={setSelected}
          />
        </Col>
      </Row>
      <DetailModal
        title={selected ? `Phiếu bếp ${selected.number}` : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Bàn", tableCode(selected.tableId)],
                [
                  "Trạng thái",
                  <StatusBadge color={TICKET_COLOR[selected.status]}>
                    {TICKET_LABEL[selected.status]}
                  </StatusBadge>,
                ],
                ["Tạo lúc", fmtTime(selected.createdAt)],
                ["Phục vụ lúc", fmtTime(selected.servedAt)],
              ]
            : []
        }
      >
        {selected && (
          <React.Fragment>
            <h6 className="mt-3">Món trong phiếu</h6>
            <ul>
              {selected.lines.map(l => (
                <li key={l.dishSku}>
                  {l.dishSku} ×{fmtNum(l.quantity)}
                </li>
              ))}
            </ul>
            <div className="d-flex flex-wrap gap-2">
              {selected.status === "queued" && (
                <Button
                  color="warning"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => startTicket(orgId, selected.id),
                      "Đã bắt đầu nấu."
                    )
                  }
                >
                  Bắt đầu nấu
                </Button>
              )}
              {selected.status === "cooking" && (
                <Button
                  color="success"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => completeTicket(orgId, selected.id),
                      "Phiếu đã phục vụ."
                    )
                  }
                >
                  Đã phục vụ
                </Button>
              )}
              {(selected.status === "queued" ||
                selected.status === "cooking") && (
                <Button
                  color="danger"
                  outline
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => cancelTicket(orgId, selected.id),
                      "Đã huỷ phiếu bếp."
                    )
                  }
                >
                  Huỷ phiếu
                </Button>
              )}
            </div>
          </React.Fragment>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

const RecipesView = () => {
  const orgId = useOrgId(fnbOrgId);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Recipe | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listRecipes(orgId, 1, 200);
      setRecipes([...page.items].sort((a, b) => b.updatedAt - a.updatedAt));
      setTotal(page.total);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được định lượng món."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = recipes.filter(r =>
    matches(q, r.dishSku, r.ingredients.map(i => i.sku).join(" "))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng món có định lượng",
            value: fmtNum(total),
            icon: "ri-restaurant-line",
            color: "primary",
          },
          {
            label: "Dòng nguyên liệu",
            value: fmtNum(
              recipes.reduce((s, r) => s + r.ingredients.length, 0)
            ),
            icon: "ri-stack-line",
            color: "info",
          },
          {
            label: "Nguyên liệu dùng chung",
            value: fmtNum(
              new Set(recipes.flatMap(r => r.ingredients.map(i => i.sku))).size
            ),
            icon: "ri-leaf-line",
            color: "success",
          },
          {
            label: "Cập nhật gần nhất",
            value: recipes[0] ? fmtTime(recipes[0].updatedAt) : "—",
            icon: "ri-time-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<Recipe>
        title="Định lượng món ăn"
        columns={[
          {
            key: "dish",
            header: "Món",
            render: r => <span className="fw-medium">{r.dishSku}</span>,
          },
          {
            key: "ingredients",
            header: "Nguyên liệu cho 1 phần",
            render: r =>
              r.ingredients
                .map(i => `${i.sku} ×${fmtNum(i.quantity)}`)
                .join(", "),
          },
          {
            key: "updated",
            header: "Cập nhật",
            render: r => fmtTime(r.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  {
                    label: "Xem chi tiết",
                    icon: "ri-eye-line",
                    onClick: () => setSelected(r),
                  },
                  {
                    label: "Sửa định lượng",
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                ]}
              />
            ),
          },
        ]}
        rows={pageSlice(filtered, pageNum)}
        rowKey={r => r.dishSku}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Tìm món, nguyên liệu…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm định lượng"
        emptyTitle="Chưa có định lượng món"
        emptyHint="Thêm định lượng để theo dõi nguyên liệu tiêu hao."
        onRowClick={setSelected}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing ? `Sửa định lượng ${editing.dishSku}` : "Thêm định lượng món"
        }
        fields={[
          {
            name: "dishSku",
            label: "Mã món",
            required: true,
            placeholder: "PHO-BO",
            disabled: !!editing,
            pattern: CODE_RE,
            patternMessage: "Mã món chỉ gồm chữ, số và dấu - _ . /",
          },
          {
            name: "ingredients",
            label: "Nguyên liệu",
            type: "textarea",
            required: true,
            placeholder: "BEEF-RAW:0.15",
            helpText:
              "Mỗi dòng một nguyên liệu theo dạng Mã:số lượng cho 1 phần.",
            validate: v =>
              parseIngredients(v)
                ? null
                : "Mỗi dòng cần dạng Mã:số lượng lớn hơn 0.",
          },
        ]}
        initialValues={{
          dishSku: editing?.dishSku ?? "",
          ingredients: editing
            ? editing.ingredients.map(i => `${i.sku}:${i.quantity}`).join("\n")
            : "",
        }}
        submitLabel="Lưu định lượng"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const ingredients = parseIngredients(str(values.ingredients));
          if (!ingredients) throw new Error("Nguyên liệu chưa đúng định dạng.");
          await upsertRecipe(
            orgId,
            str(values.dishSku).toUpperCase(),
            ingredients
          );
          notifySuccess("Đã lưu định lượng món.");
          await load();
        }}
      />
      <DetailModal
        title={selected ? `Định lượng ${selected.dishSku}` : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Món", selected.dishSku],
                ["Cập nhật", fmtTime(selected.updatedAt)],
              ]
            : []
        }
      >
        {selected && (
          <ul className="mt-2">
            {selected.ingredients.map(i => (
              <li key={i.sku}>
                {i.sku} ×{fmtNum(i.quantity)} cho 1 phần
              </li>
            ))}
          </ul>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

function useAreasTables(orgId: string) {
  const [areas, setAreas] = useState<DiningArea[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [areaPage, tablePage] = await Promise.all([
        listAreas(orgId, 1, 200),
        listTables(orgId, {}, 1, 200),
      ]);
      setAreas(newest(areaPage.items));
      setTables(newest(tablePage.items));
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được khu vực và bàn."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);
  return { areas, tables, loading, error, load };
}

const areaKpis = (areas: DiningArea[], tables: DiningTable[]): Kpi[] => [
  {
    label: "Khu vực phục vụ",
    value: fmtNum(areas.length),
    icon: "ri-layout-grid-line",
    color: "primary",
  },
  {
    label: "Tổng số bàn",
    value: fmtNum(tables.length),
    icon: "ri-armchair-line",
    color: "info",
  },
  {
    label: "Bàn trống",
    value: fmtNum(tables.filter(t => t.status === "free").length),
    icon: "ri-check-line",
    color: "success",
  },
  {
    label: "Đang có khách",
    value: fmtNum(tables.filter(t => t.status === "occupied").length),
    icon: "ri-group-line",
    color: "warning",
    hint: `${fmtNum(tables.reduce((s, t) => s + t.seats, 0))} chỗ ngồi`,
  },
];

const TablesView = () => {
  const orgId = useOrgId(fnbOrgId);
  const { areas, tables, loading, error, load } = useAreasTables(orgId);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [areaFormOpen, setAreaFormOpen] = useState(false);
  const [selected, setSelected] = useState<DiningTable | null>(null);

  const areaName = (id: string) =>
    areas.find(a => a.id === id)?.name ?? "Khu vực";
  const filtered = tables.filter(
    t =>
      (!status || t.status === status) &&
      matches(q, t.code, areaName(t.areaId), TABLE_LABEL[t.status])
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow items={areaKpis(areas, tables)} />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Bàn theo trạng thái"
            data={(Object.keys(TABLE_LABEL) as DiningTable["status"][]).map(
              s => ({
                label: TABLE_LABEL[s],
                value: tables.filter(t => t.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<DiningTable>
            title="Bàn phục vụ"
            columns={[
              {
                key: "code",
                header: "Mã bàn",
                render: t => <span className="fw-medium">{t.code}</span>,
              },
              {
                key: "area",
                header: "Khu vực",
                render: t => areaName(t.areaId),
              },
              { key: "seats", header: "Số chỗ", render: t => fmtNum(t.seats) },
              {
                key: "status",
                header: "Trạng thái",
                render: t => (
                  <StatusBadge color={TABLE_COLOR[t.status]}>
                    {TABLE_LABEL[t.status]}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "",
                render: t => (
                  <CrudRowActions
                    actions={[
                      {
                        label: "Xem chi tiết",
                        icon: "ri-eye-line",
                        onClick: () => setSelected(t),
                      },
                      {
                        label: "Đóng bàn / thanh toán xong",
                        icon: "ri-logout-box-line",
                        color: "warning",
                        hidden: t.status !== "occupied",
                        onClick: async () => {
                          try {
                            await closeTable(orgId, t.id);
                            notifySuccess(
                              `Đã đóng bàn ${t.code}, đơn tại bàn đã kết thúc.`
                            );
                            await load();
                          } catch (e) {
                            notifyError(e, "Không đóng được bàn.");
                          }
                        },
                      },
                    ]}
                  />
                ),
              },
            ]}
            rows={pageSlice(filtered, pageNum)}
            rowKey={t => t.id}
            loading={loading}
            total={filtered.length}
            page={pageNum}
            pageSize={PAGE_SIZE}
            onPageChange={setPageNum}
            searchValue={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Tìm mã bàn, khu vực…"
            onAdd={() => setFormOpen(true)}
            addLabel="Thêm bàn"
            toolbar={
              <React.Fragment>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 180 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(TABLE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Input>
                <Button color="light" onClick={() => setAreaFormOpen(true)}>
                  <i className="ri-add-line align-bottom me-1"></i>
                  Thêm khu vực
                </Button>
              </React.Fragment>
            }
            emptyTitle="Chưa có bàn phục vụ"
            emptyHint="Thêm khu vực trước, rồi thêm bàn cho khu vực đó."
            onRowClick={setSelected}
          />
        </Col>
      </Row>
      <CrudFormModal
        isOpen={formOpen}
        title="Thêm bàn phục vụ"
        fields={[
          {
            name: "areaId",
            label: "Khu vực",
            type: "select",
            required: true,
            col: 6,
            options: [
              { value: "", label: "— Chọn khu vực —" },
              ...areas.map(a => ({ value: a.id, label: a.name })),
            ],
            validate: v => (v ? null : "Vui lòng chọn khu vực."),
          },
          {
            name: "code",
            label: "Mã bàn",
            required: true,
            col: 3,
            placeholder: "T05",
            pattern: CODE_RE,
            patternMessage: "Mã bàn chỉ gồm chữ, số và dấu - _ . /",
          },
          {
            name: "seats",
            label: "Số chỗ",
            type: "number",
            required: true,
            col: 3,
            min: 1,
            max: 50,
            step: "1",
          },
        ]}
        initialValues={{ areaId: "", code: "", seats: "4" }}
        submitLabel="Thêm bàn"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createTable(orgId, {
            areaId: str(values.areaId),
            code: str(values.code).toUpperCase(),
            seats: num(values.seats),
          });
          notifySuccess("Đã thêm bàn phục vụ.");
          await load();
        }}
      />
      <CrudFormModal
        isOpen={areaFormOpen}
        title="Thêm khu vực phục vụ"
        fields={[
          {
            name: "name",
            label: "Tên khu vực",
            required: true,
            placeholder: "Tầng 2 — ngoài trời",
          },
        ]}
        initialValues={{ name: "" }}
        submitLabel="Thêm khu vực"
        onClose={() => setAreaFormOpen(false)}
        onSubmit={async values => {
          await createArea(orgId, str(values.name));
          notifySuccess("Đã thêm khu vực phục vụ.");
          await load();
        }}
      />
      <DetailModal
        title={selected ? `Bàn ${selected.code}` : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Mã bàn", selected.code],
                ["Khu vực", areaName(selected.areaId)],
                ["Số chỗ", fmtNum(selected.seats)],
                [
                  "Trạng thái",
                  <StatusBadge color={TABLE_COLOR[selected.status]}>
                    {TABLE_LABEL[selected.status]}
                  </StatusBadge>,
                ],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const AreasView = () => {
  const orgId = useOrgId(fnbOrgId);
  const { areas, tables, loading, error, load } = useAreasTables(orgId);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const filtered = areas.filter(a => matches(q, a.name));

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow items={areaKpis(areas, tables)} />
      <CrudDataTable<DiningArea>
        title="Khu vực phục vụ"
        columns={[
          {
            key: "name",
            header: "Khu vực",
            render: a => <span className="fw-medium">{a.name}</span>,
          },
          {
            key: "tables",
            header: "Số bàn",
            render: a => fmtNum(tables.filter(t => t.areaId === a.id).length),
          },
          {
            key: "occupied",
            header: "Đang có khách",
            render: a =>
              fmtNum(
                tables.filter(t => t.areaId === a.id && t.status === "occupied")
                  .length
              ),
          },
          {
            key: "seats",
            header: "Chỗ ngồi",
            render: a =>
              fmtNum(
                tables
                  .filter(t => t.areaId === a.id)
                  .reduce((s, t) => s + t.seats, 0)
              ),
          },
          {
            key: "created",
            header: "Tạo lúc",
            render: a => fmtTime(a.createdAt),
          },
        ]}
        rows={pageSlice(filtered, pageNum)}
        rowKey={a => a.id}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Tìm khu vực…"
        onAdd={() => setFormOpen(true)}
        addLabel="Thêm khu vực"
        emptyTitle="Chưa có khu vực phục vụ"
        emptyHint="Thêm khu vực như tầng 1, sân vườn, phòng riêng."
      />
      <CrudFormModal
        isOpen={formOpen}
        title="Thêm khu vực phục vụ"
        fields={[
          {
            name: "name",
            label: "Tên khu vực",
            required: true,
            placeholder: "Tầng 2 — ngoài trời",
          },
        ]}
        initialValues={{ name: "" }}
        submitLabel="Thêm khu vực"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createArea(orgId, str(values.name));
          notifySuccess("Đã thêm khu vực phục vụ.");
          await load();
        }}
      />
    </React.Fragment>
  );
};

const FnbSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    orders: "Đơn tại bàn",
    tickets: "Phiếu bếp",
    recipes: "Định lượng món ăn",
    areas: "Khu vực phục vụ",
    tables: "Bàn phục vụ",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? "Nhà hàng & bếp"}
          pageTitle="Nhà hàng & bếp"
        />
        {section === "orders" && <OrdersView />}
        {section === "tickets" && <TicketsView />}
        {section === "recipes" && <RecipesView />}
        {section === "areas" && <AreasView />}
        {section === "tables" && <TablesView />}
      </div>
    </div>
  );
};

export default FnbSection;
