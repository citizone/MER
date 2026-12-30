"use client";

import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { matchesSearch, normalizeSearchText } from "@/lib/mer/text";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import ReactApexChart from "react-apexcharts";
import {
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Row,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import BreadCrumb from "@/components/Common/BreadCrumb";
import CafeDatabasePanel from "./CafeDatabasePanel";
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

// Restaurant & kitchen — Velzon UI: KPIs + charts from real
// orders/kitchen tickets, shared table, popups for orders,
// tables/areas/recipes, ticket detail with cooking actions.
const PAGE_SIZE = 10;
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const newest = <T extends { createdAt?: number; updatedAt?: number }>(
  rows: T[]
) =>
  [...rows].sort(
    (a, b) =>
      (b.createdAt ?? b.updatedAt ?? 0) - (a.createdAt ?? a.updatedAt ?? 0)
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
    <Row className="g-3 mb-3">
      {items.map(k => (
        <Col xl={3} md={6} sm={6} key={k.label} className="d-flex">
          <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
            <CardBody>
              <div className="d-flex align-items-center">
                <div className="flex-grow-1 overflow-hidden">
                  <p
                    className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                    title={k.label}
                  >
                    {k.label}
                  </p>
                  <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                    {k.value}
                  </h4>
                  <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                    {k.hint || "\u00a0"}
                  </p>
                </div>
                <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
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
  const { t } = useTranslation();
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
        "#5a3418",
        "#8a5a2b",
        "#2e7d4f",
        "#d6a94f",
        "#c2410c",
        "#6b5a48",
        "#7a4a21",
        "#a15c48",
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
            {t("mer.fnb.noDataToChartYet")}{" "}</p>
        ) : (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={[{ name: t("mer.fnb.quantity"), data: data.map(d => d.value) }]}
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

function DetailPage({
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
    <EntityPage isOpen={!!title} title={<>{title}</>} mode="view" onClose={onClose}>
        <Row>
          {rows.map(([label, value]) => (
            <Col md={6} key={label} className="mb-2">
              <div className="text-muted fs-12 text-uppercase">{label}</div>
              <div className="fw-medium">{value ?? "—"}</div>
            </Col>
          ))}
        </Row>
        {children}

    </EntityPage>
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
    q: normalizeSearchText(search),
  };
}
const pageSlice = <T,>(rows: T[], pageNum: number) =>
  rows.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

const TICKET_LABEL: Record<KitchenTicket["status"], string> = {
  queued: "mer.fnb.awaitingPreparation",
  cooking: "mer.fnb.cooking",
  served: "mer.fnb.served",
  cancelled: "mer.fnb.cancelled",
};
const TICKET_COLOR: Record<KitchenTicket["status"], CrudBadgeColor> = {
  queued: "secondary",
  cooking: "warning",
  served: "success",
  cancelled: "dark",
};
const TABLE_LABEL: Record<DiningTable["status"], string> = {
  free: "mer.fnb.freeTable",
  occupied: "mer.fnb.occupied",
  reserved: "mer.fnb.reserved",
};
const TABLE_COLOR: Record<DiningTable["status"], CrudBadgeColor> = {
  free: "success",
  occupied: "warning",
  reserved: "info",
};
const paymentOptions = (t: TFunction) => [
  { value: "cash", label: t("mer.fnb.cash") },
  { value: "card", label: t("mer.fnb.card") },
  { value: "qr", label: t("mer.fnb.qrTransfer") },
  { value: "wallet", label: t("mer.fnb.eWallet") },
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
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.fnb.couldNotLoadTableOrders")));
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
    tables.find(t => t.id === id)?.code ?? t("mer.fnb.table");
  const filtered = orders.filter(
    o =>
      (!status || o.status === status) &&
      matchesSearch(
        q,
        tableCode(o.tableId),
        o.total,
        o.status === "open" ? t("mer.fnb.open") : t("mer.fnb.closed")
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
        label: required ? t("mer.fnb.select", { v0: label.toLowerCase() }) : t("mer.fnb.none"),
      },
      ...options,
    ],
    helpText:
      options.length === 0
        ? t("mer.fnb.noAvailableToSelect", { v0: label.toLowerCase() })
        : undefined,
    validate: v =>
      !required || v ? null : t("mer.fnb.pleaseSelect", { v0: label.toLowerCase() }),
  });

  const fields: CrudField[] = [
    {
      name: "tableId",
      label: t("mer.fnb.freeTable"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: t("mer.fnb.selectAFreeTable") },
        ...tables
          .filter(t => t.status === "free")
          .map(tRow => ({ value: tRow.id, label: t("mer.fnb.seats", { v0: tRow.code, v1: tRow.seats }) })),
      ],
      validate: v => (v ? null : t("mer.fnb.pleaseSelectAFreeTable")),
    },
    selectOrText(
      "shiftId",
      t("mer.fnb.openSalesShift"),
      shifts.map(s => ({
        value: s.id,
        label: t("mer.fnb.shiftOpenedAt", { v0: fmtTime(s.openedAt) }),
      })),
      true
    ),
    selectOrText(
      "warehouseId",
      t("mer.fnb.ingredientDispatchWarehouse"),
      warehouses
        .filter(w => w.active)
        .map(w => ({ value: w.id, label: `${w.code} · ${w.name}` })),
      true
    ),
    selectOrText(
      "customerId",
      t("mer.fnb.customer"),
      customers.map(c => ({
        value: c.id,
        label: c.phone ? `${c.name} · ${c.phone}` : c.name,
      })),
      false
    ),
    {
      name: "paymentMethod",
      label: t("mer.fnb.paymentMethod"),
      type: "select",
      required: true,
      col: 6,
      options: paymentOptions(t),
    },
    {
      name: "lines",
      label: t("mer.fnb.dishes"),
      type: "textarea",
      required: true,
      placeholder: "PHO-BO:2:85000",
      helpText: t("mer.fnb.oneDishPerLineAsDishCode"),
      validate: v =>
        parseDishLines(v) ? null : t("mer.fnb.eachLineMustBeDishCodeQuantity"),
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.fnb.totalTableOrders"),
            value: fmtNum(total),
            icon: "ri-restaurant-2-line",
            color: "primary",
          },
          {
            label: t("mer.fnb.openOrders"),
            value: fmtNum(orders.filter(o => o.status === "open").length),
            icon: "ri-bill-line",
            color: "warning",
          },
          {
            label: t("mer.fnb.occupiedTables"),
            value: `${fmtNum(tables.filter(t => t.status === "occupied").length)} / ${fmtNum(tables.length)}`,
            icon: "ri-armchair-line",
            color: "info",
          },
          {
            label: t("mer.fnb.tableRevenue"),
            value: fmtVnd(revenue),
            icon: "ri-money-dollar-circle-line",
            color: "success",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.fnb.ordersByStatus")}
            data={[
              {
                label: t("mer.fnb.open2"),
                value: orders.filter(o => o.status === "open").length,
              },
              {
                label: t("mer.fnb.closed2"),
                value: orders.filter(o => o.status === "closed").length,
              },
            ]}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<FnbOrder>
            title={t("mer.fnb.tableOrders")}
            columns={[
              {
                key: "table",
                header: t("mer.fnb.table"),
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
                header: t("mer.fnb.total"),
                render: o => fmtVnd(o.total),
              },
              {
                key: "tickets",
                header: t("mer.fnb.kitchenTicketing"),
                render: o => t("mer.fnb.tickets", { v0: fmtNum(o.ticketIds.length) }),
              },
              {
                key: "status",
                header: t("mer.fnb.status"),
                render: o => (
                  <StatusBadge
                    color={o.status === "open" ? "warning" : "secondary"}
                  >
                    {o.status === "open" ? t("mer.fnb.open2") : t("mer.fnb.closed2")}
                  </StatusBadge>
                ),
              },
              {
                key: "closed",
                header: t("mer.fnb.closedAt"),
                render: o => fmtTime(o.closedAt),
              },
              {
                key: "actions",
                header: "",
                render: o => (
                  <CrudRowActions
                    actions={[
                      {
                        label: t("mer.fnb.viewDetails"),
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
            searchPlaceholder={t("mer.fnb.searchByTableAmount")}
            onAdd={() => setFormOpen(true)}
            addLabel={t("mer.fnb.openNewOrder")}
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
                <option value="">{t("mer.fnb.allStatuses")}</option>
                <option value="open">{t("mer.fnb.open2")}</option>
                <option value="closed">{t("mer.fnb.closed2")}</option>
              </Input>
            }
            emptyTitle={t("mer.fnb.noTableOrdersYet")}
            emptyHint={t("mer.fnb.openTheFirstOrderForAFree")}
            onRowClick={setSelected}
          />
        </Col>
      </Row>
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.fnb.openTableOrder")}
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
        submitLabel={t("mer.fnb.openOrder")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const lines = parseDishLines(str(values.lines));
          if (!lines) throw new Error(t("mer.fnb.dishListIsNotInTheCorrect"));
          await openOrder(orgId, {
            tableId: str(values.tableId),
            shiftId: str(values.shiftId),
            warehouseId: str(values.warehouseId),
            customerId: str(values.customerId) || undefined,
            lines,
            paymentMethod: str(values.paymentMethod),
          });
          notifySuccess(t("mer.fnb.orderOpenedKitchenTicketsCreatedForThe"));
          await load();
        }}
      />
      <DetailPage
        title={selected ? t("mer.fnb.tableOrder", { v0: tableCode(selected.tableId) }) : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.fnb.table"), tableCode(selected.tableId)],
                [
                  t("mer.fnb.status"),
                  selected.status === "open" ? t("mer.fnb.open2") : t("mer.fnb.closed2"),
                ],
                [t("mer.fnb.total"), fmtVnd(selected.total)],
                [t("mer.fnb.kitchenTicketing"), t("mer.fnb.tickets", { v0: fmtNum(selected.ticketIds.length) })],
                [t("mer.fnb.openedAt"), fmtTime(selected.createdAt)],
                [t("mer.fnb.closedAt"), fmtTime(selected.closedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const TicketsView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.fnb.couldNotLoadKitchenTickets")));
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
      notifyError(e, t("mer.fnb.couldNotPerformTheActionPleaseTry"));
    } finally {
      setBusy(false);
    }
  };
  const tableCode = (id: string) =>
    tables.find(t => t.id === id)?.code ?? t("mer.fnb.table");
  const filtered = tickets.filter(
    tRow =>
      (!status || tRow.status === status) &&
      matchesSearch(
        q,
        tRow.number,
        tableCode(tRow.tableId),
        tRow.lines.map(l => l.dishSku).join(" "),
        t(TICKET_LABEL[tRow.status])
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
            label: t("mer.fnb.totalKitchenTickets"),
            value: fmtNum(total),
            icon: "ri-file-list-3-line",
            color: "primary",
          },
          {
            label: t("mer.fnb.awaitingPreparation"),
            value: fmtNum(tickets.filter(t => t.status === "queued").length),
            icon: "ri-time-line",
            color: "secondary",
          },
          {
            label: t("mer.fnb.cooking"),
            value: fmtNum(tickets.filter(t => t.status === "cooking").length),
            icon: "ri-fire-line",
            color: "warning",
          },
          {
            label: t("mer.fnb.longestWait"),
            value: waitingMinutes.length
              ? t("mer.fnb.minutes", { v0: fmtNum(Math.max(...waitingMinutes)) })
              : "—",
            icon: "ri-alarm-warning-line",
            color: "danger",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.fnb.kitchenTicketsByStatus")}
            data={(Object.keys(TICKET_LABEL) as KitchenTicket["status"][]).map(
              s => ({
                label: t(TICKET_LABEL[s]),
                value: tickets.filter(t => t.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<KitchenTicket>
            title={t("mer.fnb.kitchenTicketing")}
            columns={[
              {
                key: "number",
                header: t("mer.fnb.ticketNo"),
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
                header: t("mer.fnb.table"),
                render: t => tableCode(t.tableId),
              },
              {
                key: "lines",
                header: t("mer.fnb.dish"),
                render: t =>
                  t.lines
                    .map(l => `${l.dishSku} ×${fmtNum(l.quantity)}`)
                    .join(", "),
              },
              {
                key: "status",
                header: t("mer.fnb.status"),
                render: tRow => (
                  <StatusBadge color={TICKET_COLOR[tRow.status]}>
                    {t(TICKET_LABEL[tRow.status])}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "",
                render: tRow => (
                  <CrudRowActions
                    actions={[
                      {
                        label: t("mer.fnb.viewDetails"),
                        icon: "ri-eye-line",
                        onClick: () => setSelected(tRow),
                      },
                      {
                        label: t("mer.fnb.startCooking"),
                        icon: "ri-fire-line",
                        hidden: tRow.status !== "queued",
                        onClick: () =>
                          void act(
                            () => startTicket(orgId, tRow.id),
                            t("mer.fnb.startedCookingTicket", { v0: tRow.number })
                          ),
                      },
                      {
                        label: t("mer.fnb.served"),
                        icon: "ri-check-line",
                        color: "success",
                        hidden: tRow.status !== "cooking",
                        onClick: () =>
                          void act(
                            () => completeTicket(orgId, tRow.id),
                            t("mer.fnb.ticketServed", { v0: tRow.number })
                          ),
                      },
                      {
                        label: t("mer.fnb.cancelTicket"),
                        icon: "ri-close-circle-line",
                        color: "danger",
                        hidden: tRow.status !== "queued" && tRow.status !== "cooking",
                        onClick: () =>
                          void act(
                            () => cancelTicket(orgId, tRow.id),
                            t("mer.fnb.cancelledTicket", { v0: tRow.number })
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
            searchPlaceholder={t("mer.fnb.searchTicketTableDish")}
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
                <option value="">{t("mer.fnb.allStatuses")}</option>
                {Object.entries(TICKET_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {t(label)}
                  </option>
                ))}
              </Input>
            }
            emptyTitle={t("mer.fnb.noKitchenTicketsYet")}
            emptyHint={t("mer.fnb.kitchenTicketsAreCreatedAutomaticallyWhenA")}
            onRowClick={setSelected}
          />
        </Col>
      </Row>
      <DetailPage
        title={selected ? t("mer.fnb.kitchenTicket", { v0: selected.number }) : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.fnb.table"), tableCode(selected.tableId)],
                [
                  t("mer.fnb.status"),
                  <StatusBadge color={TICKET_COLOR[selected.status]}>
                    {t(TICKET_LABEL[selected.status])}
                  </StatusBadge>,
                ],
                [t("mer.fnb.created"), fmtTime(selected.createdAt)],
                [t("mer.fnb.servedAt"), fmtTime(selected.servedAt)],
              ]
            : []
        }
      >
        {selected && (
          <React.Fragment>
            <h6 className="mt-3">{t("mer.fnb.dishesInTicket")}</h6>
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
                      t("mer.fnb.cookingStarted")
                    )
                  }
                >
                  {t("mer.fnb.startCooking")}{" "}</Button>
              )}
              {selected.status === "cooking" && (
                <Button
                  color="success"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => completeTicket(orgId, selected.id),
                      t("mer.fnb.ticketServed2")
                    )
                  }
                >
                  {t("mer.fnb.served")}{" "}</Button>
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
                      t("mer.fnb.kitchenTicketCancelled")
                    )
                  }
                >
                  {t("mer.fnb.cancelTicket")}{" "}</Button>
              )}
            </div>
          </React.Fragment>
        )}
      </DetailPage>
    </React.Fragment>
  );
};

const RecipesView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.fnb.couldNotLoadDishRecipes")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = recipes.filter(r =>
    matchesSearch(q, r.dishSku, r.ingredients.map(i => i.sku).join(" "))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.fnb.totalDishesWithRecipes"),
            value: fmtNum(total),
            icon: "ri-restaurant-line",
            color: "primary",
          },
          {
            label: t("mer.fnb.ingredientLines"),
            value: fmtNum(
              recipes.reduce((s, r) => s + r.ingredients.length, 0)
            ),
            icon: "ri-stack-line",
            color: "info",
          },
          {
            label: t("mer.fnb.sharedIngredients"),
            value: fmtNum(
              new Set(recipes.flatMap(r => r.ingredients.map(i => i.sku))).size
            ),
            icon: "ri-leaf-line",
            color: "success",
          },
          {
            label: t("mer.fnb.lastUpdated"),
            value: recipes[0] ? fmtTime(recipes[0].updatedAt) : "—",
            icon: "ri-time-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<Recipe>
        title={t("mer.fnb.dishRecipes")}
        columns={[
          {
            key: "dish",
            header: t("mer.fnb.dish"),
            render: r => <span className="fw-medium">{r.dishSku}</span>,
          },
          {
            key: "ingredients",
            header: t("mer.fnb.ingredientsPerServing"),
            render: r =>
              r.ingredients
                .map(i => `${i.sku} ×${fmtNum(i.quantity)}`)
                .join(", "),
          },
          {
            key: "updated",
            header: t("mer.fnb.updated"),
            render: r => fmtTime(r.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.fnb.viewDetails"),
                    icon: "ri-eye-line",
                    onClick: () => setSelected(r),
                  },
                  {
                    label: t("mer.fnb.editRecipe"),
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
        searchPlaceholder={t("mer.fnb.searchDishIngredient")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.fnb.addRecipe")}
        emptyTitle={t("mer.fnb.noDishRecipesYet")}
        emptyHint={t("mer.fnb.addRecipesToTrackIngredientConsumption")}
        onRowClick={setSelected}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing ? t("mer.fnb.editRecipe2", { v0: editing.dishSku }) : t("mer.fnb.addDishRecipe")
        }
        fields={[
          {
            name: "dishSku",
            label: t("mer.fnb.dishCode"),
            required: true,
            placeholder: "PHO-BO",
            disabled: !!editing,
            pattern: CODE_RE,
            patternMessage: t("mer.fnb.dishCodeMayOnlyContainLettersDigits"),
          },
          {
            name: "ingredients",
            label: t("mer.fnb.ingredients"),
            type: "textarea",
            required: true,
            placeholder: "BEEF-RAW:0.15",
            helpText:
              t("mer.fnb.oneIngredientPerLineAsCodeQuantity"),
            validate: v =>
              parseIngredients(v)
                ? null
                : t("mer.fnb.eachLineMustBeCodeQuantityGreater"),
          },
        ]}
        initialValues={{
          dishSku: editing?.dishSku ?? "",
          ingredients: editing
            ? editing.ingredients.map(i => `${i.sku}:${i.quantity}`).join("\n")
            : "",
        }}
        submitLabel={t("mer.fnb.saveRecipe")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const ingredients = parseIngredients(str(values.ingredients));
          if (!ingredients) throw new Error(t("mer.fnb.ingredientsAreNotInTheCorrectFormat"));
          await upsertRecipe(
            orgId,
            str(values.dishSku).toUpperCase(),
            ingredients
          );
          notifySuccess(t("mer.fnb.dishRecipeSaved"));
          await load();
        }}
      />
      <DetailPage
        title={selected ? t("mer.fnb.recipe", { v0: selected.dishSku }) : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.fnb.dish"), selected.dishSku],
                [t("mer.fnb.updated"), fmtTime(selected.updatedAt)],
              ]
            : []
        }
      >
        {selected && (
          <ul className="mt-2">
            {selected.ingredients.map(i => (
              <li key={i.sku}>
                {i.sku} ×{fmtNum(i.quantity)} {" "}{t("mer.fnb.perServing")}{" "}</li>
            ))}
          </ul>
        )}
      </DetailPage>
    </React.Fragment>
  );
};

function useAreasTables(orgId: string) {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.fnb.couldNotLoadAreasAndTables")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);
  return { areas, tables, loading, error, load };
}

const areaKpis = (areas: DiningArea[], tables: DiningTable[], t: TFunction): Kpi[] => [
  {
    label: t("mer.fnb.serviceAreas"),
    value: fmtNum(areas.length),
    icon: "ri-layout-grid-line",
    color: "primary",
  },
  {
    label: t("mer.fnb.totalTables"),
    value: fmtNum(tables.length),
    icon: "ri-armchair-line",
    color: "info",
  },
  {
    label: t("mer.fnb.freeTable"),
    value: fmtNum(tables.filter(t => t.status === "free").length),
    icon: "ri-check-line",
    color: "success",
  },
  {
    label: t("mer.fnb.occupied"),
    value: fmtNum(tables.filter(t => t.status === "occupied").length),
    icon: "ri-group-line",
    color: "warning",
    hint: t("mer.fnb.seats2", { v0: fmtNum(tables.reduce((s, t) => s + t.seats, 0)) }),
  },
];

const TablesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(fnbOrgId);
  const { areas, tables, loading, error, load } = useAreasTables(orgId);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [areaFormOpen, setAreaFormOpen] = useState(false);
  const [selected, setSelected] = useState<DiningTable | null>(null);

  const areaName = (id: string) =>
    areas.find(a => a.id === id)?.name ?? t("mer.fnb.zone");
  const filtered = tables.filter(
    tRow =>
      (!status || tRow.status === status) &&
      matchesSearch(q, tRow.code, areaName(tRow.areaId), t(TABLE_LABEL[tRow.status]))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow items={areaKpis(areas, tables, t)} />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.fnb.tablesByStatus")}
            data={(Object.keys(TABLE_LABEL) as DiningTable["status"][]).map(
              s => ({
                label: t(TABLE_LABEL[s]),
                value: tables.filter(t => t.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<DiningTable>
            title={t("mer.fnb.diningTables")}
            columns={[
              {
                key: "code",
                header: t("mer.fnb.tableCode"),
                render: t => <span className="fw-medium">{t.code}</span>,
              },
              {
                key: "area",
                header: t("mer.fnb.zone"),
                render: t => areaName(t.areaId),
              },
              { key: "seats", header: t("mer.fnb.seats3"), render: t => fmtNum(t.seats) },
              {
                key: "status",
                header: t("mer.fnb.status"),
                render: tRow => (
                  <StatusBadge color={TABLE_COLOR[tRow.status]}>
                    {t(TABLE_LABEL[tRow.status])}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "",
                render: tRow => (
                  <CrudRowActions
                    actions={[
                      {
                        label: t("mer.fnb.viewDetails"),
                        icon: "ri-eye-line",
                        onClick: () => setSelected(tRow),
                      },
                      {
                        label: t("mer.fnb.closeTablePaymentDone"),
                        icon: "ri-logout-box-line",
                        color: "warning",
                        hidden: tRow.status !== "occupied",
                        onClick: async () => {
                          try {
                            await closeTable(orgId, tRow.id);
                            notifySuccess(
                              t("mer.fnb.closedTableTheTableOrderHasEnded", { v0: tRow.code })
                            );
                            await load();
                          } catch (e) {
                            notifyError(e, t("mer.fnb.couldNotCloseTheTable"));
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
            searchPlaceholder={t("mer.fnb.searchTableCodeArea")}
            onAdd={() => setFormOpen(true)}
            addLabel={t("mer.fnb.addTable")}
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
                  <option value="">{t("mer.fnb.allStatuses")}</option>
                  {Object.entries(TABLE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </Input>
                <Button color="light" onClick={() => setAreaFormOpen(true)}>
                  <i className="ri-add-line align-bottom me-1"></i>
                  {t("mer.fnb.addZone")}{" "}</Button>
              </React.Fragment>
            }
            emptyTitle={t("mer.fnb.noDiningTablesYet")}
            emptyHint={t("mer.fnb.addAnAreaFirstThenAddTables")}
            onRowClick={setSelected}
          />
        </Col>
      </Row>
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.fnb.addDiningTable")}
        fields={[
          {
            name: "areaId",
            label: t("mer.fnb.zone"),
            type: "select",
            required: true,
            col: 6,
            options: [
              { value: "", label: t("mer.fnb.selectZone") },
              ...areas.map(a => ({ value: a.id, label: a.name })),
            ],
            validate: v => (v ? null : t("mer.fnb.pleaseSelectAnArea")),
          },
          {
            name: "code",
            label: t("mer.fnb.tableCode"),
            required: true,
            col: 3,
            placeholder: "T05",
            pattern: CODE_RE,
            patternMessage: t("mer.fnb.tableCodeMayOnlyContainLettersDigits"),
          },
          {
            name: "seats",
            label: t("mer.fnb.seats3"),
            type: "number",
            required: true,
            col: 3,
            min: 1,
            max: 50,
            step: "1",
          },
        ]}
        initialValues={{ areaId: "", code: "", seats: "4" }}
        submitLabel={t("mer.fnb.addTable")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createTable(orgId, {
            areaId: str(values.areaId),
            code: str(values.code).toUpperCase(),
            seats: num(values.seats),
          });
          notifySuccess(t("mer.fnb.diningTableAdded"));
          await load();
        }}
      />
      <CrudFormModal
        isOpen={areaFormOpen}
        title={t("mer.fnb.addServiceArea")}
        fields={[
          {
            name: "name",
            label: t("mer.fnb.name"),
            required: true,
            placeholder: t("mer.fnb.floor2Outdoor"),
          },
        ]}
        initialValues={{ name: "" }}
        submitLabel={t("mer.fnb.addZone")}
        onClose={() => setAreaFormOpen(false)}
        onSubmit={async values => {
          await createArea(orgId, str(values.name));
          notifySuccess(t("mer.fnb.serviceAreaAdded"));
          await load();
        }}
      />
      <DetailPage
        title={selected ? t("mer.fnb.table2", { v0: selected.code }) : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.fnb.tableCode"), selected.code],
                [t("mer.fnb.zone"), areaName(selected.areaId)],
                [t("mer.fnb.seats3"), fmtNum(selected.seats)],
                [
                  t("mer.fnb.status"),
                  <StatusBadge color={TABLE_COLOR[selected.status]}>
                    {t(TABLE_LABEL[selected.status])}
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
  const { t } = useTranslation();
  const orgId = useOrgId(fnbOrgId);
  const { areas, tables, loading, error, load } = useAreasTables(orgId);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const filtered = areas.filter(a => matchesSearch(q, a.name));

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow items={areaKpis(areas, tables, t)} />
      <CrudDataTable<DiningArea>
        title={t("mer.fnb.serviceAreas")}
        columns={[
          {
            key: "name",
            header: t("mer.fnb.zone"),
            render: a => <span className="fw-medium">{a.name}</span>,
          },
          {
            key: "tables",
            header: t("mer.fnb.tables"),
            render: a => fmtNum(tables.filter(t => t.areaId === a.id).length),
          },
          {
            key: "occupied",
            header: t("mer.fnb.occupied"),
            render: a =>
              fmtNum(
                tables.filter(t => t.areaId === a.id && t.status === "occupied")
                  .length
              ),
          },
          {
            key: "seats",
            header: t("mer.fnb.seats4"),
            render: a =>
              fmtNum(
                tables
                  .filter(t => t.areaId === a.id)
                  .reduce((s, t) => s + t.seats, 0)
              ),
          },
          {
            key: "created",
            header: t("mer.fnb.created"),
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
        searchPlaceholder={t("mer.fnb.searchArea")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.fnb.addZone")}
        emptyTitle={t("mer.fnb.noServiceAreasYet")}
        emptyHint={t("mer.fnb.addAreasSuchAsFloor1Garden")}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.fnb.addServiceArea")}
        fields={[
          {
            name: "name",
            label: t("mer.fnb.name"),
            required: true,
            placeholder: t("mer.fnb.floor2Outdoor"),
          },
        ]}
        initialValues={{ name: "" }}
        submitLabel={t("mer.fnb.addZone")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createArea(orgId, str(values.name));
          notifySuccess(t("mer.fnb.serviceAreaAdded"));
          await load();
        }}
      />
    </React.Fragment>
  );
};

const FnbSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    orders: t("mer.fnb.tableOrders"),
    tickets: t("mer.fnb.kitchenTicketing"),
    recipes: t("mer.fnb.dishRecipes"),
    areas: t("mer.fnb.serviceAreas"),
    tables: t("mer.fnb.diningTables"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? t("mer.fnb.fBKitchen")}
          pageTitle={t("mer.fnb.fBKitchen")}
        />
        {section === "orders" && <OrdersView />}
        {section === "tickets" && <TicketsView />}
        {section === "recipes" && <RecipesView />}
        {section === "areas" && <AreasView />}
        {section === "tables" && <TablesView />}
        <CafeDatabasePanel />
      </div>
    </div>
  );
};

export default FnbSection;
