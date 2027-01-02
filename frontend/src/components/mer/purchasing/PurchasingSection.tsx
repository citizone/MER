"use client";

import { matchesSearch } from "@/lib/mer/text";
import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Form,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  approveOrder,
  cancelOrder,
  createOrder,
  createSupplier,
  deleteOrder,
  deleteSupplier,
  getOrder,
  listDraftReceipts,
  listOrders,
  listReceipts,
  listSuppliers,
  purOrgId,
  receiveGoods,
  updateOrder,
  updateSupplier,
  type DraftGoodsReceipt,
  type GoodsReceipt,
  type PurchaseOrder,
  type Supplier,
} from "@/lib/mer/purchasing";
import {
  ErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
  numberLocale,
} from "@/components/mer/shared";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import { listWarehouses, type Warehouse } from "@/lib/mer/inventory";
import PurchasingDashboard from "./PurchasingDashboard";
import { formatRatioPercent } from "@/lib/mer/money";

function useWarehouseOptions(orgId: string): Warehouse[] {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  useEffect(() => {
    listWarehouses(orgId)
      .then(setWarehouses)
      .catch(() => undefined);
  }, [orgId]);
  return warehouses;
}

const warehouseLabel = (warehouses: Warehouse[], id: string): string => {
  const w = warehouses.find(x => x.id === id);
  return w ? `${w.code} — ${w.name}` : "—";
};

function useOrderOptions(orgId: string): PurchaseOrder[] {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  useEffect(() => {
    listOrders(orgId, {}, 1, 100)
      .then(r => setOrders(r.items))
      .catch(() => undefined);
  }, [orgId]);
  return orders;
}

const orderLabel = (orders: PurchaseOrder[], id: string): string =>
  orders.find(o => o.id === id)?.number ?? "—";

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString(numberLocale()) : "—";

const toMs = (value: string): number | undefined => {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const STATUS_LABEL: Record<string, string> = {
  draft: "mer.purchasing.draft",
  approved: "mer.purchasing.approved",
  "partially-received": "mer.purchasing.partiallyReceived",
  received: "mer.purchasing.received",
  cancelled: "mer.purchasing.cancelled",
};

const statusColor = (status: string): string => {
  switch (status) {
    case "received":
      return "success";
    case "approved":
      return "info";
    case "partially-received":
      return "primary";
    case "cancelled":
      return "secondary";
    default:
      return "warning";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Purchasing — suppliers, purchase orders and goods receipts. A
// purchase order is the commitment; a goods receipt is the fact.
// Receipts move stock only through the catalog-inventory ledger and
// announce pur.goods-received, from which finance derives the
// payable. Draft receipts are prepared from supplier ASNs and move
// nothing until confirmed through the regular receipt flow.
// ─────────────────────────────────────────────────────────────────────────────

const SuppliersView = () => {
  const orgId = purOrgId();
  const { t } = useTranslation();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Supplier | null>(null);

  // Auto-search: debounce typing, then query the server (newest first).
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search.trim().replace(/\s+/g, " ")), 300);
    return () => clearTimeout(id);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listSuppliers(
        orgId,
        { search: debouncedSearch || undefined },
        page,
        pageSize
      );
      setSuppliers([...result.items].sort((a, b) => b.createdAt - a.createdAt));
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, debouncedSearch, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const fields: CrudField[] = [
    {
      name: "code",
      label: t("mer.purchasing.supplierCode"),
      required: true,
      col: 6,
      disabled: !!editing,
      placeholder: "NCC-001",
      pattern: /^[A-Za-z0-9][A-Za-z0-9-_]*$/,
      patternMessage: t("mer.purchasing.codeMayContainLettersDigitsDashesAnd"),
      helpText: editing
        ? t("mer.purchasing.codeCannotBeChanged")
        : undefined,
    },
    {
      name: "name",
      label: t("mer.purchasing.supplierName"),
      required: true,
      col: 6,
    },
    {
      name: "taxCode",
      label: t("mer.purchasing.taxCode"),
      col: 6,
      pattern: /^[0-9-]*$/,
      patternMessage: t("mer.purchasing.taxCodeMayContainDigitsAndDashes"),
    },
    {
      name: "contactName",
      label: t("mer.purchasing.contactPerson"),
      col: 6,
    },
    {
      name: "phone",
      label: t("mer.purchasing.phone"),
      type: "tel",
      col: 6,
      pattern: /^[0-9+().\s-]*$/,
      patternMessage: t("mer.purchasing.phoneMayContainDigitsAndOnly"),
    },
    { name: "email", label: "Email", type: "email", col: 6 },
    { name: "address", label: t("mer.purchasing.address"), col: 12 },
    {
      name: "paymentTermDays",
      label: t("mer.purchasing.paymentTermDays"),
      type: "number",
      min: 0,
      max: 365,
      col: 6,
    },
    {
      name: "leadTimeDays",
      label: t("mer.purchasing.leadTimeDays"),
      type: "number",
      min: 0,
      max: 365,
      col: 6,
    },
    ...(editing
      ? [
          {
            name: "active",
            label: t("mer.purchasing.active2"),
            type: "checkbox" as const,
            helpText: t("mer.purchasing.inactiveSuppliersCannotReceiveNewPurchaseOrders"),
          },
        ]
      : []),
  ];

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <CrudDataTable<Supplier>
        title={t("mer.purchasing.suppliers")}
        rows={suppliers}
        rowKey={s => s.id}
        loading={loading}
        total={total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.purchasing.searchCodeNameTaxCode")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.purchasing.addSupplier")}
        emptyTitle={t("mer.purchasing.noSuppliersYet")}
        emptyHint={t("mer.purchasing.addTheFirstSupplierToCreatePurchase")}
        onRowClick={s => {
          setEditing(s);
          setFormOpen(true);
        }}
        columns={[
          {
            key: "code",
            header: t("mer.purchasing.code"),
            render: s => <span className="fw-medium">{s.code}</span>,
          },
          { key: "name", header: t("mer.purchasing.name"), render: s => s.name },
          {
            key: "taxCode",
            header: t("mer.purchasing.taxCode"),
            render: s => s.taxCode ?? "—",
          },
          {
            key: "contact",
            header: t("mer.purchasing.contact"),
            render: s =>
              [s.contactName, s.phone].filter(Boolean).join(" · ") || "—",
          },
          {
            key: "term",
            header: t("mer.purchasing.paymentTerm"),
            render: s => `${s.paymentTermDays} ${t("mer.purchasing.days")}`,
          },
          {
            key: "active",
            header: t("mer.purchasing.status"),
            render: s => (
              <StatusBadge color={s.active ? "success" : "secondary"}>
                {s.active
                  ? t("mer.purchasing.active2")
                  : t("mer.purchasing.inactive")}
              </StatusBadge>
            ),
          },
          {
            key: "createdAt",
            header: t("mer.purchasing.created"),
            render: s => fmtTime(s.createdAt),
          },
          {
            key: "actions",
            header: t("mer.purchasing.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: s => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.purchasing.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(s);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.purchasing.delete"),
                    icon: "ri-delete-bin-fill",
                    color: "danger",
                    onClick: () => setDeleting(s),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing
            ? `${t("mer.purchasing.editSupplier")} ${editing.code}`
            : t("mer.purchasing.addSupplier")
        }
        fields={fields}
        size="lg"
        initialValues={
          editing
            ? {
                code: editing.code,
                name: editing.name,
                taxCode: editing.taxCode ?? "",
                contactName: editing.contactName ?? "",
                phone: editing.phone ?? "",
                email: editing.email ?? "",
                address: editing.address ?? "",
                paymentTermDays: String(editing.paymentTermDays),
                leadTimeDays:
                  editing.leadTimeDays !== undefined
                    ? String(editing.leadTimeDays)
                    : "",
                active: editing.active,
              }
            : {
                code: "",
                name: "",
                taxCode: "",
                contactName: "",
                phone: "",
                email: "",
                address: "",
                paymentTermDays: "30",
                leadTimeDays: "",
              }
        }
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            name: String(values.name),
            taxCode: String(values.taxCode || "") || undefined,
            contactName: String(values.contactName || "") || undefined,
            phone: String(values.phone || "") || undefined,
            email: String(values.email || "") || undefined,
            address: String(values.address || "") || undefined,
            paymentTermDays: values.paymentTermDays
              ? Number(values.paymentTermDays)
              : undefined,
            leadTimeDays: values.leadTimeDays
              ? Number(values.leadTimeDays)
              : undefined,
          };
          if (editing) {
            await updateSupplier(orgId, editing.id, {
              ...body,
              active: values.active === true,
            });
            notifySuccess(t("mer.purchasing.supplierUpdated"));
          } else {
            await createSupplier(orgId, {
              ...body,
              code: String(values.code),
            });
            notifySuccess(t("mer.purchasing.supplierAdded"));
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.purchasing.deleteSupplier")}
        message={
          deleting
            ? `${deleting.code} — ${deleting.name}. ${t("mer.purchasing.suppliersWithPurchaseOrdersCannotBeDeleted")}`
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteSupplier(orgId, deleting.id);
          notifySuccess(t("mer.purchasing.supplierDeleted"));
          await load();
        }}
      />
    </React.Fragment>
  );
};

interface DraftOrderLine {
  sku: string;
  quantity: string;
  unitCost: string;
  vatRate: string;
}

const OrdersView = () => {
  const { t } = useTranslation();
  const orgId = purOrgId();
  const warehouses = useWarehouseOptions(orgId);
  const [search, setSearch] = useState("");
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<PurchaseOrder | null>(
    null
  );
  const [attempted, setAttempted] = useState(false);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [statusFilter, setStatusFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [selected, setSelected] = useState<PurchaseOrder | null>(null);
  const [receiveQty, setReceiveQty] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [lines, setLines] = useState<DraftOrderLine[]>([
    { sku: "", quantity: "1", unitCost: "", vatRate: "0.1" },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listOrders(
        orgId,
        {
          status: (statusFilter || undefined) as
            | PurchaseOrder["status"]
            | undefined,
          supplierId: supplierFilter || undefined,
        },
        1,
        100
      );
      setOrders([...result.items].sort((a, b) => b.createdAt - a.createdAt));
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, supplierFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listSuppliers(orgId, {}, 1, 100)
      .then(r => setSuppliers(r.items))
      .catch(() => undefined);
  }, [orgId]);

  const open = async (order: PurchaseOrder) => {
    setError(null);
    try {
      const fresh = await getOrder(orgId, order.id);
      setSelected(fresh);
      const qty: Record<string, string> = {};
      for (const line of fresh.lines) {
        qty[line.sku] = String(line.quantity - line.receivedQuantity);
      }
      setReceiveQty(qty);
    } catch (e) {
      setError(errText(e));
    }
  };

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setAttempted(true);
    setError(null);
    setNotice(null);
    const validLines = lines.filter(
      l => l.sku.trim() && Number(l.quantity) >= 1 && l.unitCost !== ""
    );
    if (!supplierId || !warehouseId || validLines.length !== lines.length) {
      setError(
        t("mer.purchasing.pleaseSelectASupplierAndReceivingWarehouse")
      );
      return;
    }
    try {
      const body = {
        supplierId,
        warehouseId,
        expectedDate: toMs(expectedDate),
        note: orderNote || undefined,
        lines: validLines.map(l => ({
          sku: l.sku.trim(),
          quantity: Number(l.quantity),
          unitCost: Number(l.unitCost),
          vatRate: Number(l.vatRate) || 0,
        })),
      };
      if (editingOrder) {
        const updated = await updateOrder(orgId, editingOrder.id, body);
        setSelected(updated);
        setEditingOrder(null);
        setNotice(t("mer.purchasing.purchaseOrderUpdated", { v0: updated.number }));
      } else {
        await createOrder(orgId, body);
        setNotice(t("mer.purchasing.purchaseOrderCreatedDraft"));
      }
      setLines([{ sku: "", quantity: "1", unitCost: "", vatRate: "0.1" }]);
      setOrderNote("");
      setAttempted(false);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const startEdit = (order: PurchaseOrder) => {
    setEditingOrder(order);
    setSupplierId(order.supplierId);
    setWarehouseId(order.warehouseId);
    setExpectedDate(
      order.expectedDate
        ? new Date(order.expectedDate).toISOString().slice(0, 10)
        : ""
    );
    setOrderNote(order.note ?? "");
    setLines(
      order.lines.map(l => ({
        sku: l.sku,
        quantity: String(l.quantity),
        unitCost: String(l.unitCost),
        vatRate: String(l.vatRate),
      }))
    );
    setAttempted(false);
  };

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(message);
      if (selected) await open(selected);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const receive = async () => {
    if (!selected) return;
    const over = selected.lines.find(
      l =>
        (Number(receiveQty[l.sku] ?? 0) || 0) > l.quantity - l.receivedQuantity
    );
    if (over) {
      setError(
        t("mer.purchasing.receivedQuantityForExceedsTheRemainingQuantity", { v0: over.sku, v1: over.quantity - over.receivedQuantity })
      );
      return;
    }
    const receiveLines = selected.lines
      .map(l => ({
        sku: l.sku,
        quantity: Number(receiveQty[l.sku] ?? 0) || 0,
      }))
      .filter(l => l.quantity > 0);
    if (receiveLines.length === 0) {
      setError(t("mer.purchasing.pleaseEnterAReceivedQuantityForAt"));
      return;
    }
    await act(
      () => receiveGoods(orgId, selected.id, receiveLines),
      t("mer.purchasing.goodsReceiptRecordedStockAndSupplierPayables")
    );
  };

  const filteredOrders = orders.filter(o => {
    const supplier = suppliers.find(s => s.id === o.supplierId);
    return matchesSearch(
      search,
      o.number,
      supplier?.name,
      supplier?.code,
      o.lines.map(l => l.sku)
    );
  });
  const pageOrders = filteredOrders.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.purchasing.purchaseOrder")}</h5>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <div className="search-box">
              <Input
                type="text"
                className="form-control search"
                placeholder={t("mer.purchasing.searchByOrderNumberSupplierSku")}
                value={search}
                onChange={e => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              <i className="ri-search-line search-icon"></i>
            </div>
            <FormGroup className="mb-0">
              <Label>{t("mer.purchasing.status")}</Label>
              <Input
                type="select"
                bsSize="sm"
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("mer.purchasing.all")}</option>
                {Object.keys(STATUS_LABEL).map(s => (
                  <option key={s} value={s}>
                    {t(STATUS_LABEL[s])}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>{t("mer.purchasing.suppliers")}</Label>
              <Input
                type="select"
                bsSize="sm"
                value={supplierFilter}
                onChange={e => {
                  setSupplierFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("mer.purchasing.all")}</option>
                {suppliers.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Input>
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.purchasing.poNumber")}</th>
                  <th>{t("mer.purchasing.suppliers")}</th>
                  <th>{t("mer.purchasing.receivingWarehouse")}</th>
                  <th>{t("mer.purchasing.expectedDate")}</th>
                  <th className="text-end">{t("mer.purchasing.total")}</th>
                  <th>{t("mer.purchasing.status")}</th>
                </tr>
              </thead>
              <tbody>
                {pageOrders.map(o => (
                  <tr
                    key={o.id}
                    onClick={() => void open(o)}
                    style={{ cursor: "pointer" }}
                  >
                    <td className="fw-medium">{o.number}</td>
                    <td>
                      {suppliers.find(s => s.id === o.supplierId)?.name ?? "—"}
                    </td>
                    <td>{warehouseLabel(warehouses, o.warehouseId)}</td>
                    <td>{fmtDate(o.expectedDate)}</td>
                    <td className="text-end">{fmtVnd(o.total)}</td>
                    <td>
                      <Badge color={statusColor(o.status)}>
                        {(STATUS_LABEL[o.status] ? t(STATUS_LABEL[o.status]) : enumLabel(t, o.status))}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {pageOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      {t("mer.purchasing.noPurchaseOrdersMatchTheFilter")}{" "}</td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager
            page={{
              items: [],
              page: page,
              total: filteredOrders.length,
              pageSize: pageSize,
              totalPages: Math.max(
                1,
                Math.ceil(filteredOrders.length / pageSize)
              ),
            }}
            onChange={setPage}
          />
          {total > orders.length && (
            <p className="text-muted fs-13 mt-2 mb-0">
              {t("mer.purchasing.showing")}{" "}{orders.length} {" "}{t("mer.purchasing.latestOrdersOutOf")}{" "}{total}{" "}
              {t("mer.purchasing.ordersUseTheStatusSupplierFilterTo")}{" "}</p>
          )}
          {selected && (
            <div className="border rounded p-3 mt-3">
              <div className="d-flex flex-wrap justify-content-between align-items-center">
                <h6 className="mb-0">
                  {selected.number} {" "}{t("mer.purchasing.total2")}{" "}{fmtVnd(selected.total)} {" "}{t("mer.purchasing.beforeTax")}{" "}
                  {fmtVnd(selected.subtotal)}, VAT {fmtVnd(selected.vatAmount)})
                </h6>
                <div className="d-flex gap-1">
                  {selected.status === "draft" && (
                    <Button
                      size="sm"
                      color="primary"
                      outline
                      onClick={() => startEdit(selected)}
                    >
                      {t("mer.purchasing.editOrder")}{" "}</Button>
                  )}
                  {(selected.status === "draft" ||
                    selected.status === "cancelled") && (
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() => setDeletingOrder(selected)}
                    >
                      {t("mer.purchasing.deleteOrder")}{" "}</Button>
                  )}
                  {selected.status === "draft" && (
                    <Button
                      size="sm"
                      color="success"
                      onClick={() =>
                        void act(
                          () => approveOrder(orgId, selected.id),
                          t("mer.purchasing.purchaseOrderApproved")
                        )
                      }
                    >
                      {t("mer.purchasing.approve")}{" "}</Button>
                  )}
                  {selected.status !== "received" &&
                    selected.status !== "cancelled" && (
                      <Button
                        size="sm"
                        color="light"
                        onClick={() =>
                          void act(
                            () => cancelOrder(orgId, selected.id),
                            t("mer.purchasing.purchaseOrderCancelled")
                          )
                        }
                      >
                        {t("mer.purchasing.cancelOrder")}{" "}</Button>
                    )}
                  <Button size="sm" onClick={() => setSelected(null)}>
                    {t("mer.purchasing.close")}{" "}</Button>
                </div>
              </div>
              <Table responsive size="sm" className="align-middle mt-2">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th className="text-end">{t("mer.purchasing.ordered")}</th>
                    <th className="text-end">{t("mer.purchasing.received2")}</th>
                    <th className="text-end">{t("mer.purchasing.unitPrice")}</th>
                    <th className="text-end">VAT</th>
                    <th style={{ width: 150 }}>{t("mer.purchasing.receiveThisTime")}</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.lines.map(line => (
                    <tr key={line.sku}>
                      <td>{line.sku}</td>
                      <td className="text-end">{line.quantity}</td>
                      <td className="text-end">{line.receivedQuantity}</td>
                      <td className="text-end">{fmtVnd(line.unitCost)}</td>
                      <td className="text-end">
                        {formatRatioPercent(line.vatRate, numberLocale(), 0)}
                      </td>
                      <td>
                        <Input
                          type="number"
                          min={0}
                          bsSize="sm"
                          value={receiveQty[line.sku] ?? ""}
                          onChange={e =>
                            setReceiveQty({
                              ...receiveQty,
                              [line.sku]: e.target.value.replace(/[^0-9]/g, ""),
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {(selected.status === "approved" ||
                selected.status === "partially-received") && (
                <Button
                  color="primary"
                  size="sm"
                  onClick={() => void receive()}
                >
                  {t("mer.purchasing.recordGoodsReceipt")}{" "}</Button>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h5 className="card-title">
            {editingOrder
              ? t("mer.purchasing.editPurchaseOrderDraft", { v0: editingOrder.number })
              : t("mer.purchasing.createPurchaseOrder")}
          </h5>
          <Form onSubmit={create}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>{t("mer.purchasing.suppliers")}</Label>
                  <Input
                    type="select"
                    required
                    invalid={attempted && !supplierId}
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value)}
                  >
                    <option value="">{t("mer.purchasing.selectSupplier")}</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>{t("mer.purchasing.receivingWarehouse")}</Label>
                  <Input
                    type="select"
                    required
                    invalid={attempted && !warehouseId}
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                  >
                    <option value="">{t("mer.purchasing.selectWarehouse")}</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>{t("mer.purchasing.expectedReceiptDate")}</Label>
                  <Input
                    type="date"
                    value={expectedDate}
                    onChange={e => setExpectedDate(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            {lines.map((line, idx) => (
              <Row key={idx} className="align-items-end">
                <Col md={4}>
                  <FormGroup>
                    <Label>SKU {idx + 1}</Label>
                    <Input
                      value={line.sku}
                      invalid={attempted && !line.sku.trim()}
                      placeholder={t("mer.purchasing.skuCode")}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], sku: e.target.value };
                        setLines(next);
                      }}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Label>{t("mer.purchasing.quantity")}</Label>
                    <Input
                      type="number"
                      min={1}
                      invalid={attempted && Number(line.quantity) < 1}
                      value={line.quantity}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = {
                          ...next[idx],
                          quantity: e.target.value.replace(/[^0-9]/g, ""),
                        };
                        setLines(next);
                      }}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Label>{t("mer.purchasing.purchaseUnitPrice")}</Label>
                    <Input
                      type="number"
                      min={0}
                      invalid={attempted && line.unitCost === ""}
                      value={line.unitCost}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = {
                          ...next[idx],
                          unitCost: e.target.value.replace(/[^0-9]/g, ""),
                        };
                        setLines(next);
                      }}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Label>VAT</Label>
                    <Input
                      type="select"
                      value={line.vatRate}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], vatRate: e.target.value };
                        setLines(next);
                      }}
                    >
                      <option value="0">0%</option>
                      <option value="0.05">5%</option>
                      <option value="0.08">8%</option>
                      <option value="0.1">10%</option>
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Button
                      size="sm"
                      color="light"
                      disabled={lines.length <= 1}
                      onClick={() =>
                        setLines(lines.filter((_, i) => i !== idx))
                      }
                    >
                      {t("mer.purchasing.deleteLine")}{" "}</Button>
                  </FormGroup>
                </Col>
              </Row>
            ))}
            <div className="d-flex flex-wrap gap-2 align-items-center">
              <Button
                size="sm"
                color="light"
                onClick={() =>
                  setLines([
                    ...lines,
                    { sku: "", quantity: "1", unitCost: "", vatRate: "0.1" },
                  ])
                }
              >
                {t("mer.purchasing.addLine")}{" "}</Button>
              <Input
                className="w-auto"
                placeholder={t("mer.purchasing.orderNote")}
                value={orderNote}
                onChange={e => setOrderNote(e.target.value)}
              />
              {editingOrder && (
                <Button
                  color="light"
                  type="button"
                  className="ms-auto"
                  onClick={() => {
                    setEditingOrder(null);
                    setLines([
                      { sku: "", quantity: "1", unitCost: "", vatRate: "0.1" },
                    ]);
                    setOrderNote("");
                    setAttempted(false);
                  }}
                >
                  {t("mer.purchasing.cancelEditing")}{" "}</Button>
              )}
              <Button
                color="primary"
                type="submit"
                className={editingOrder ? "" : "ms-auto"}
              >
                {editingOrder ? t("mer.purchasing.saveOrder") : t("mer.purchasing.createOrder")}
              </Button>
            </div>
          </Form>
        </CardBody>
      </Card>
      <DeleteConfirmModal
        isOpen={!!deletingOrder}
        title={t("mer.purchasing.deleteThisPurchaseOrder")}
        message={
          deletingOrder
            ? t("mer.purchasing.onlyDraftCancelledOrdersCanBeDeleted", { v0: deletingOrder.number, v1: fmtVnd(deletingOrder.total) })
            : ""
        }
        onClose={() => setDeletingOrder(null)}
        onConfirm={async () => {
          if (!deletingOrder) return;
          await deleteOrder(orgId, deletingOrder.id);
          notifySuccess(t("mer.purchasing.deletedPurchaseOrder", { v0: deletingOrder.number }));
          setSelected(null);
          if (editingOrder?.id === deletingOrder.id) setEditingOrder(null);
          await load();
        }}
      />
    </React.Fragment>
  );
};

const ReceiptsView = () => {
  const { t } = useTranslation();
  const orgId = purOrgId();
  const warehouses = useWarehouseOptions(orgId);
  const orderOptions = useOrderOptions(orgId);
  const [search, setSearch] = useState("");
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [orderFilter, setOrderFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listReceipts(
        orgId,
        { purchaseOrderId: orderFilter || undefined },
        page,
        pageSize
      );
      setReceipts(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, orderFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.purchasing.goodsReceipts")}</h5>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <div className="search-box">
              <Input
                type="text"
                className="form-control search"
                placeholder={t("mer.purchasing.searchByOrderNumberSku")}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <i className="ri-search-line search-icon"></i>
            </div>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 220 }}
              value={orderFilter}
              onChange={e => {
                setOrderFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t("mer.purchasing.filterByPurchaseOrder")}
            >
              <option value="">{t("mer.purchasing.allPurchaseOrders")}</option>
              {orderOptions.map(o => (
                <option key={o.id} value={o.id}>
                  {o.number}
                </option>
              ))}
            </Input>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.purchasing.receivedAt")}</th>
                  <th>{t("mer.purchasing.purchaseOrder2")}</th>
                  <th>{t("mer.purchasing.warehouse")}</th>
                  <th>{t("mer.purchasing.lines")}</th>
                  <th className="text-end">{t("mer.purchasing.slipTotal")}</th>
                </tr>
              </thead>
              <tbody>
                {[...receipts]
                  .sort((a, b) => b.createdAt - a.createdAt)
                  .filter(r => {
                    return matchesSearch(
                      search,
                      orderLabel(orderOptions, r.purchaseOrderId),
                      r.lines.map(l => l.sku)
                    );
                  })
                  .map(r => (
                    <tr key={r.id}>
                      <td>{fmtTime(r.createdAt)}</td>
                      <td className="fw-medium">
                        {orderLabel(orderOptions, r.purchaseOrderId)}
                      </td>
                      <td>{warehouseLabel(warehouses, r.warehouseId)}</td>
                      <td>
                        {r.lines
                          .map(
                            l =>
                              `${l.sku} × ${l.quantity} @ ${fmtVnd(l.unitCost)}`
                          )
                          .join(", ")}
                      </td>
                      <td className="text-end">{fmtVnd(r.total)}</td>
                    </tr>
                  ))}
                {receipts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      {t("mer.purchasing.noGoodsReceiptsYet")}{" "}</td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager
            page={{
              items: [],
              page: page,
              total: total,
              pageSize: pageSize,
              totalPages: Math.max(1, Math.ceil(total / pageSize)),
            }}
            onChange={setPage}
          />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const DraftReceiptsView = () => {
  const { t } = useTranslation();
  const orgId = purOrgId();
  const warehouses = useWarehouseOptions(orgId);
  const orderOptions = useOrderOptions(orgId);
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<DraftGoodsReceipt[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [orderFilter, setOrderFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listDraftReceipts(
        orgId,
        { purchaseOrderId: orderFilter || undefined },
        page,
        pageSize
      );
      setDrafts(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, orderFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">
            {t("mer.purchasing.draftGoodsReceiptsFromSupplierDeliveryNotices")}{" "}</h5>
          <p className="text-muted">
            {t("mer.purchasing.whenASupplierSendsADeliveryNotice")}{" "}</p>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <div className="search-box">
              <Input
                type="text"
                className="form-control search"
                placeholder={t("mer.purchasing.searchByOrderNumberSku")}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <i className="ri-search-line search-icon"></i>
            </div>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 220 }}
              value={orderFilter}
              onChange={e => {
                setOrderFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t("mer.purchasing.filterByPurchaseOrder")}
            >
              <option value="">{t("mer.purchasing.allPurchaseOrders")}</option>
              {orderOptions.map(o => (
                <option key={o.id} value={o.id}>
                  {o.number}
                </option>
              ))}
            </Input>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.purchasing.createdAt")}</th>
                  <th>{t("mer.purchasing.purchaseOrder2")}</th>
                  <th>{t("mer.purchasing.warehouse")}</th>
                  <th>{t("mer.purchasing.linesWithLotExpiryDate")}</th>
                  <th>{t("mer.purchasing.status")}</th>
                </tr>
              </thead>
              <tbody>
                {[...drafts]
                  .sort((a, b) => b.createdAt - a.createdAt)
                  .filter(d => {
                    return matchesSearch(
                      search,
                      orderLabel(orderOptions, d.purchaseOrderId),
                      d.lines.map(l => l.sku)
                    );
                  })
                  .map(d => (
                    <tr key={d.id}>
                      <td>{fmtTime(d.createdAt)}</td>
                      <td className="fw-medium">
                        {orderLabel(orderOptions, d.purchaseOrderId)}
                      </td>
                      <td>{warehouseLabel(warehouses, d.warehouseId)}</td>
                      <td>
                        {d.lines
                          .map(
                            l =>
                              `${l.sku} × ${l.quantity}${l.lot ? t("mer.purchasing.lot", { v0: l.lot }) : ""}${l.expiryDate ? t("mer.purchasing.expiryShort", { v0: fmtDate(l.expiryDate) }) : ""}`
                          )
                          .join(", ")}
                      </td>
                      <td>
                        <Badge color="warning">{t("mer.purchasing.draft")}</Badge>
                      </td>
                    </tr>
                  ))}
                {drafts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      {t("mer.purchasing.noDraftGoodsReceiptsYet")}{" "}</td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager
            page={{
              items: [],
              page: page,
              total: total,
              pageSize: pageSize,
              totalPages: Math.max(1, Math.ceil(total / pageSize)),
            }}
            onChange={setPage}
          />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PurchasingSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title={t("mer.purchasing.purchasing")} pageTitle={t("mer.purchasing.supplyChain")} />
          <PurchasingDashboard />
          {section === "suppliers" && <SuppliersView />}
          {section === "orders" && <OrdersView />}
          {section === "receipts" && <ReceiptsView />}
          {section === "draft-receipts" && <DraftReceiptsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default PurchasingSection;
