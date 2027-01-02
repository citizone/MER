"use client";

import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { matchesSearch } from "@/lib/mer/text";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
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
import InventoryDashboard from "./InventoryDashboard";
import { userFacingErrorText } from "@/lib/mer/api";
import { numberLocale } from "@/components/mer/shared";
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
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import {
  adjustStock,
  createLabelPrintJob,
  createLabelTemplate,
  createWarehouse,
  deleteWarehouse,
  deleteExpiryThreshold,
  deleteLabelTemplate,
  getExpiryReport,
  getFefoSuggestion,
  inventoryOrgId,
  issueStock,
  listBalances,
  listBalancesByCondition,
  listExpiryThresholds,
  listLabelPrintJobs,
  listLabelTemplates,
  listLots,
  listMovements,
  listMovementsPage,
  listWarehouses,
  lookupBarcode,
  markLabelPrintJobPrinted,
  receiveLot,
  receiveStock,
  releaseReservation,
  reserveStock,
  runExpiryScan,
  setExpiryThreshold,
  setThreshold,
  transferStock,
  updateLabelTemplate,
  updateWarehouse,
  type BarcodeLabelTemplate,
  type BarcodeLookup,
  type ConditionStockReport,
  type ExpiryReport,
  type ExpiryThresholdRule,
  type FefoSuggestion,
  type LabelPrintJob,
  type StockBalance,
  type StockLot,
  type StockMovement,
  type Warehouse,
} from "@/lib/mer/inventory";

// ─────────────────────────────────────────────────────────────────────────────
// catalog-inventory screens — the REFERENCE implementation for the
// frontend module waves. Every submenu of the module (from
// src/config/module-menus.ts) renders a real screen here, wired to the
// ARCH-03 API through src/lib/mer/inventory.ts. Later waves copy this pattern:
// one dispatcher per module, one component per submenu kind.
// ─────────────────────────────────────────────────────────────────────────────

const fmtTime = (ms: number) =>
  new Date(ms).toLocaleString(numberLocale(), { hour12: false });

function useOrgId() {
  const [orgId] = useState<string>(() => inventoryOrgId());
  return orgId;
}

function ErrorNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Alert color="danger" className="py-2">
      {error}
    </Alert>
  );
}

function useWarehouses(orgId: string) {
  const { t } = useTranslation();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    listWarehouses(orgId)
      .then(setWarehouses)
      .catch(e => setError(errText(e, t("mer.inventory.couldNotLoadTheWarehouseList"))));
  }, [orgId]);
  useEffect(reload, [reload]);
  return { warehouses, error, reload };
}

const warehouseName = (warehouses: Warehouse[], id: string) => {
  const w = warehouses.find(x => x.id === id);
  return w ? `${w.code} — ${w.name}` : "—";
};

const errText = (e: unknown, fallback: string): string =>
  userFacingErrorText(e, fallback);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ── Warehouses (WS-D: full CRUD via shared Velzon components) ──────────────
const warehouseFields = (t: TFunction): CrudField[] => [
  {
    name: "code",
    label: t("mer.inventory.warehouseCode"),
    required: true,
    col: 6,
    placeholder: "KHO-HCM-02",
    helpText: t("mer.inventory.warehouseCodeCannotBeChangedAfterCreation"),
  },
  {
    name: "name",
    label: t("mer.inventory.warehouseName"),
    required: true,
    col: 6,
    placeholder: t("mer.inventory.branchWarehouse"),
  },
  {
    name: "active",
    label: t("mer.inventory.active"),
    type: "checkbox",
    helpText: t("mer.inventory.anInactiveWarehouseCanNoLongerReceive"),
  },
];

function WarehousesSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const { warehouses, error, reload } = useWarehouses(orgId);
  const [search, setSearch] = useState("");
  const [pageNum, setPageNum] = useState(1);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Warehouse | null>(null);
  const pageSize = 10;

  const filtered = warehouses.filter(w => {
    return matchesSearch(search, w.code, w.name);
  });
  const pageRows = filtered.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb title={t("mer.inventory.warehouses")} pageTitle={t("mer.inventory.inventory")} />
      <ErrorNotice error={error} />
      <CrudDataTable<Warehouse>
        title={t("mer.inventory.warehouseList")}
        rows={pageRows}
        rowKey={w => w.id}
        total={filtered.length}
        page={pageNum}
        pageSize={pageSize}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.inventory.searchByWarehouseCodeName")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.inventory.addWarehouse")}
        emptyTitle={t("mer.inventory.noWarehousesYet")}
        emptyHint={t("mer.inventory.createYourFirstWarehouseToStartManaging")}
        columns={[
          {
            key: "code",
            header: t("mer.inventory.warehouseCode"),
            render: w => (
              <span className="fw-medium font-monospace fs-12">{w.code}</span>
            ),
          },
          { key: "name", header: t("mer.inventory.warehouseName"), render: w => w.name },
          {
            key: "active",
            header: t("mer.inventory.status"),
            render: w => (
              <StatusBadge color={w.active ? "success" : "secondary"}>
                {w.active ? t("mer.inventory.active") : t("mer.inventory.inactive")}
              </StatusBadge>
            ),
          },
          {
            key: "createdAt",
            header: t("mer.inventory.created"),
            render: w => fmtTime(w.createdAt),
          },
          {
            key: "actions",
            header: t("mer.inventory.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: w => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.inventory.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(w);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: w.active ? t("mer.inventory.inactive2") : t("mer.inventory.reactivate"),
                    icon: w.active
                      ? "ri-pause-circle-line"
                      : "ri-play-circle-line",
                    hidden: false,
                    onClick: () => {
                      void (async () => {
                        try {
                          if (w.active) await deleteWarehouse(orgId, w.id);
                          else
                            await updateWarehouse(orgId, w.id, {
                              active: true,
                            });
                          notifySuccess(
                            w.active
                              ? t("mer.inventory.warehouseDeactivated")
                              : t("mer.inventory.warehouseReactivated")
                          );
                          reload();
                        } catch (e) {
                          notifyError(
                            e,
                            t("mer.inventory.couldNotChangeWarehouseStatusStockStill")
                          );
                        }
                      })();
                    },
                  },
                  {
                    label: t("mer.inventory.delete"),
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    hidden: !w.active,
                    onClick: () => setDeleting(w),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={editing ? t("mer.inventory.editWarehouse", { v0: editing.code }) : t("mer.inventory.addNewWarehouse")}
        fields={
          editing
            ? warehouseFields(t).map(f =>
                f.name === "code" ? { ...f, disabled: true } : f
              )
            : warehouseFields(t).filter(f => f.name !== "active")
        }
        initialValues={
          editing
            ? { code: editing.code, name: editing.name, active: editing.active }
            : { code: "", name: "", active: true }
        }
        submitLabel={editing ? t("mer.inventory.saveChanges") : t("mer.inventory.createWarehouse")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateWarehouse(orgId, editing.id, {
              name: String(values.name),
              active: values.active === true,
            });
            notifySuccess(t("mer.inventory.warehouseUpdated"));
          } else {
            await createWarehouse(orgId, {
              code: String(values.code),
              name: String(values.name),
            });
            notifySuccess(t("mer.inventory.warehouseCreated"));
          }
          reload();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.inventory.deactivateThisWarehouse")}
        message={
          deleting
            ? t("mer.inventory.warehouseWillBeDeactivatedAndCanNo", { v0: deleting.code, v1: deleting.name })
            : ""
        }
        confirmLabel={t("mer.inventory.inactive2")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteWarehouse(orgId, deleting.id);
          notifySuccess(t("mer.inventory.warehouseDeactivated"));
          reload();
        }}
      />
    </React.Fragment>
  );
}

// ── Balances (functions) ───────────────────────────────────────────────────
function BalancesSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const [warehouseId, setWarehouseId] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [rows, setRows] = useState<StockBalance[]>([]);
  const [condition, setCondition] = useState<ConditionStockReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Auto-search by SKU (debounced); the server matches exact SKU, so
  // partial text filters the loaded rows client-side as well.
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search.trim().replace(/\s+/g, " ")), 300);
    return () => clearTimeout(id);
  }, [search]);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      listBalances(orgId, { warehouseId: warehouseId || undefined }),
      listBalancesByCondition(orgId, warehouseId || undefined),
    ])
      .then(([b, c]) => {
        setRows(b);
        setCondition(c);
      })
      .catch(e => setError(errText(e, t("mer.inventory.couldNotLoadStockBalances"))))
      .finally(() => setLoading(false));
  }, [orgId, warehouseId]);

  useEffect(load, [load]);

  const filtered = rows
    .filter(b => {
      return matchesSearch(debouncedSearch, b.sku);
    })
    .sort((a, b) => a.available - b.available);
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <React.Fragment>
      <BreadCrumb title={t("mer.inventory.stockBalances")} pageTitle={t("mer.inventory.inventory")} />
      <ErrorNotice error={error} />
      <CrudDataTable<StockBalance>
        title={t("mer.inventory.stockBalancesLowAvailabilityFirst")}
        rows={pageRows}
        rowKey={b => `${b.warehouseId}-${b.sku}`}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.inventory.searchBySku")}
        emptyTitle={t("mer.inventory.noBalancesMatchTheFilter")}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 220 }}
            value={warehouseId}
            onChange={e => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
            aria-label={t("mer.inventory.filterByWarehouse")}
          >
            <option value="">{t("mer.inventory.allWarehouses")}</option>
            {warehouses.map(w => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "sku",
            header: "SKU",
            render: b => <span className="fw-medium">{b.sku}</span>,
          },
          {
            key: "warehouse",
            header: "Kho",
            render: b => warehouseName(warehouses, b.warehouseId),
          },
          {
            key: "onHand",
            header: t("mer.inventory.onHand"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => b.onHand.toLocaleString(numberLocale()),
          },
          {
            key: "reserved",
            header: t("mer.inventory.reserved"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => b.reserved.toLocaleString(numberLocale()),
          },
          {
            key: "available",
            header: t("mer.inventory.available"),
            headerClassName: "text-end",
            className: "text-end",
            render: b =>
              b.lowStockThreshold !== undefined &&
              b.available <= b.lowStockThreshold ? (
                <span className="text-danger fw-semibold">
                  {b.available.toLocaleString(numberLocale())}
                </span>
              ) : (
                b.available.toLocaleString(numberLocale())
              ),
          },
          {
            key: "threshold",
            header: t("mer.inventory.lowThreshold"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => b.lowStockThreshold ?? "—",
          },
        ]}
      />
      {condition && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-2">{t("mer.inventory.stockByItemCondition")}</h5>
            <p className="text-muted mb-0">
              {t("mer.inventory.newItemsOnHand")}{" "}
              {condition.totals.new.onHand.toLocaleString(numberLocale())} {" "}{t("mer.inventory.available2")}{" "}
              {condition.totals.new.available.toLocaleString(numberLocale())}{t("mer.inventory.usedItemsOnHand")}{" "}
              {condition.totals.used.onHand.toLocaleString(numberLocale())} {" "}{t("mer.inventory.available2")}{" "}
              {condition.totals.used.available.toLocaleString(numberLocale())}.
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
}

// ── Movements (logs + tracking) ────────────────────────────────────────────
const MOVEMENT_LABELS: Record<string, string> = {
  receipt: "mer.inventory.stockIn",
  issue: "mer.inventory.stockOut",
  adjustment: "mer.inventory.adjustment",
  "transfer-out": "mer.inventory.transferOut",
  "transfer-in": "mer.inventory.transferIn",
  return: "mer.inventory.return",
  reserve: "mer.inventory.reservation",
  release: "mer.inventory.releaseReservation",
};

const REFERENCE_LABELS: Record<string, string> = {
  "pos-order": "mer.inventory.salesOrder",
  "purchase-order": "mer.inventory.purchaseOrder",
  "goods-receipt": "mer.inventory.goodsReceipt",
  "count-session": "mer.inventory.stockCountSession",
  manual: "mer.inventory.manual",
};

function MovementsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const [warehouseId, setWarehouseId] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [rows, setRows] = useState<StockMovement[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search.trim().replace(/\s+/g, " ")), 300);
    return () => clearTimeout(id);
  }, [search]);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listMovementsPage(
      orgId,
      {
        warehouseId: warehouseId || undefined,
        // Server matches exact SKU; partial text is filtered below.
        sku:
          debouncedSearch && !debouncedSearch.includes(" ")
            ? debouncedSearch.toUpperCase()
            : undefined,
      },
      1,
      100
    )
      .then(result => {
        setRows([...result.items].sort((a, b) => b.createdAt - a.createdAt));
        setTotal(result.total);
      })
      .catch(e => setError(errText(e, t("mer.inventory.couldNotLoadStockMovements"))))
      .finally(() => setLoading(false));
  }, [orgId, warehouseId, debouncedSearch]);

  useEffect(load, [load]);

  const filtered = rows.filter(m => {
    if (typeFilter && m.type !== typeFilter) return false;
    return matchesSearch(debouncedSearch, m.sku);
  });
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <React.Fragment>
      <BreadCrumb title={t("mer.inventory.stockMovements")} pageTitle={t("mer.inventory.inventory")} />
      <ErrorNotice error={error} />
      <CrudDataTable<StockMovement>
        title={t("mer.inventory.stockMovementsNewestFirst")}
        rows={pageRows}
        rowKey={m => m.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.inventory.searchBySku")}
        emptyTitle={t("mer.inventory.noMovementsMatchTheFilter")}
        emptyHint={t("mer.inventory.everyStockChangeIsRecordedHere")}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 180 }}
              value={typeFilter}
              onChange={e => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t("mer.inventory.filterByMovementType")}
            >
              <option value="">{t("mer.inventory.allTypes")}</option>
              {Object.entries(MOVEMENT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </Input>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 220 }}
              value={warehouseId}
              onChange={e => {
                setWarehouseId(e.target.value);
                setPage(1);
              }}
              aria-label={t("mer.inventory.filterByWarehouse")}
            >
              <option value="">{t("mer.inventory.allWarehouses")}</option>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.name}
                </option>
              ))}
            </Input>
          </React.Fragment>
        }
        columns={[
          {
            key: "time",
            header: t("mer.inventory.time"),
            render: m => fmtTime(m.createdAt),
          },
          {
            key: "type",
            header: t("mer.inventory.type"),
            render: m => (
              <StatusBadge
                color={
                  m.quantityDelta > 0
                    ? "success"
                    : m.quantityDelta < 0
                      ? "danger"
                      : "info"
                }
              >
                {(MOVEMENT_LABELS[m.type] ? t(MOVEMENT_LABELS[m.type]) : t("mer.inventory.movement"))}
              </StatusBadge>
            ),
          },
          {
            key: "sku",
            header: "SKU",
            render: m => <span className="fw-medium">{m.sku}</span>,
          },
          {
            key: "warehouse",
            header: "Kho",
            render: m => warehouseName(warehouses, m.warehouseId),
          },
          {
            key: "delta",
            header: t("mer.inventory.stockChange"),
            headerClassName: "text-end",
            className: "text-end",
            render: m => (
              <span
                className={
                  m.quantityDelta > 0
                    ? "text-success fw-medium"
                    : m.quantityDelta < 0
                      ? "text-danger fw-medium"
                      : ""
                }
              >
                {m.quantityDelta > 0 ? "+" : ""}
                {m.quantityDelta.toLocaleString(numberLocale())}
              </span>
            ),
          },
          {
            key: "reservedDelta",
            header: t("mer.inventory.reservationChange"),
            headerClassName: "text-end",
            className: "text-end",
            render: m => m.reservedDelta.toLocaleString(numberLocale()),
          },
          {
            key: "reference",
            header: t("mer.inventory.referenceReason"),
            render: m => {
              const ref =
                m.referenceType &&
                ((REFERENCE_LABELS[m.referenceType] ? t(REFERENCE_LABELS[m.referenceType]) : t("mer.inventory.relatedDocument")));
              const code =
                m.referenceId && !UUID_RE.test(m.referenceId)
                  ? m.referenceId
                  : null;
              return [ref, code, m.reason].filter(Boolean).join(" · ") || "—";
            },
          },
        ]}
      />
      {total > rows.length && (
        <p className="text-muted fs-13">
          {t("mer.inventory.showing")}{" "}{rows.length} {" "}{t("mer.inventory.latestMovementsOutOf")}{" "}{total} {" "}{t("mer.inventory.filterByWarehouseOrSkuToNarrow")}{" "}</p>
      )}
    </React.Fragment>
  );
}

// ── Stock actions (receipts / issues / adjustments / transfers / reservations)
type ActionKind =
  | "receipts"
  | "issues"
  | "adjustments"
  | "transfers"
  | "reservations";

const ACTION_META: Record<
  ActionKind,
  { title: string; submitLabel: string; movementTypes: string[] }
> = {
  receipts: {
    title: "mer.inventory.stockIn",
    submitLabel: "mer.inventory.recordGoodsReceipt",
    movementTypes: ["receipt"],
  },
  issues: {
    title: "mer.inventory.stockOut",
    submitLabel: "mer.inventory.recordStockIssue",
    movementTypes: ["issue"],
  },
  adjustments: {
    title: "mer.inventory.adjustStock",
    submitLabel: "mer.inventory.recordAdjustment",
    movementTypes: ["adjustment"],
  },
  transfers: {
    title: "mer.inventory.transferStock",
    submitLabel: "mer.inventory.transferStock",
    movementTypes: ["transfer-out", "transfer-in"],
  },
  reservations: {
    title: "mer.inventory.reserveStock",
    submitLabel: "mer.inventory.reservation",
    movementTypes: ["reserve", "release"],
  },
};

function StockActionSection({ kind }: { kind: ActionKind }) {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const meta = ACTION_META[kind];
  const [warehouseId, setWarehouseId] = useState("");
  const [toWarehouseId, setToWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [delta, setDelta] = useState("0");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [history, setHistory] = useState<StockMovement[]>([]);

  const loadHistory = useCallback(() => {
    listMovements(orgId, {})
      .then(rows =>
        setHistory(
          rows
            .filter(m => meta.movementTypes.includes(m.type))
            .sort((a, b) => b.createdAt - a.createdAt)
            .slice(0, 10)
        )
      )
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, kind]);

  useEffect(loadHistory, [loadHistory]);

  useEffect(() => {
    if (!warehouseId && warehouses.length > 0) setWarehouseId(warehouses[0].id);
    if (!toWarehouseId && warehouses.length > 1)
      setToWarehouseId(warehouses[1].id);
  }, [warehouses, warehouseId, toWarehouseId]);

  const run = async (mode: "main" | "release") => {
    setAttempted(true);
    if (!warehouseId || !sku.trim()) {
      setError(t("mer.inventory.pleaseSelectAWarehouseAndEnterAn"));
      return;
    }
    if (kind === "adjustments") {
      if (!Number(delta) || !reason.trim()) {
        setError(t("mer.inventory.anAdjustmentNeedsANonZeroDifference"));
        return;
      }
    } else if (Number(quantity) < 1) {
      setError(t("mer.inventory.quantityMustBeAtLeast1"));
      return;
    }
    if (kind === "transfers" && warehouseId === toWarehouseId) {
      setError(t("mer.inventory.destinationWarehouseMustDifferFromTheSource"));
      return;
    }
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const qty = Number(quantity);
      if (kind === "transfers") {
        await transferStock(orgId, {
          fromWarehouseId: warehouseId,
          toWarehouseId,
          sku,
          quantity: qty,
        });
      } else if (kind === "receipts") {
        await receiveStock(orgId, {
          warehouseId,
          sku,
          quantity: qty,
          reason: reason || undefined,
        });
      } else if (kind === "issues") {
        await issueStock(orgId, {
          warehouseId,
          sku,
          quantity: qty,
          reason: reason || undefined,
        });
      } else if (kind === "adjustments") {
        await adjustStock(orgId, {
          warehouseId,
          sku,
          quantity: qty,
          delta: Number(delta),
          reason: reason || undefined,
        });
      } else if (kind === "reservations" && mode === "release") {
        await releaseReservation(orgId, {
          warehouseId,
          sku,
          quantity: qty,
          reason: reason || undefined,
        });
      } else {
        await reserveStock(orgId, {
          warehouseId,
          sku,
          quantity: qty,
          reason: reason || undefined,
        });
      }
      setDone(t("mer.inventory.recordedInTheStockMovementLedger"));
      setAttempted(false);
      loadHistory();
    } catch (e: any) {
      setError(errText(e, t("mer.inventory.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title={t(meta.title)} pageTitle={t("mer.inventory.inventory")} />
      <Card>
        <CardBody>
          {done && (
            <Alert color="success" className="py-2">
              {done}
            </Alert>
          )}
          <ErrorNotice error={error} />
          <Form
            onSubmit={e => {
              e.preventDefault();
              run("main");
            }}
          >
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>{kind === "transfers" ? t("mer.inventory.fromWarehouse") : "Kho"}</Label>
                  <Input
                    type="select"
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                    required
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              {kind === "transfers" && (
                <Col md={4}>
                  <FormGroup>
                    <Label>{t("mer.inventory.toWarehouse")}</Label>
                    <Input
                      type="select"
                      value={toWarehouseId}
                      onChange={e => setToWarehouseId(e.target.value)}
                      required
                    >
                      {warehouses.map(w => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
              )}
              <Col md={4}>
                <FormGroup>
                  <Label>SKU</Label>
                  <Input
                    value={sku}
                    invalid={attempted && !sku.trim()}
                    onChange={e => setSku(e.target.value)}
                    placeholder="IP15-128-BLK"
                    required
                  />
                </FormGroup>
              </Col>
              {kind !== "adjustments" && (
                <Col md={2}>
                  <FormGroup>
                    <Label>{t("mer.inventory.quantity")}</Label>
                    <Input
                      type="number"
                      min={1}
                      invalid={attempted && Number(quantity) < 1}
                      value={quantity}
                      onChange={e =>
                        setQuantity(e.target.value.replace(/[^0-9]/g, ""))
                      }
                      required
                    />
                  </FormGroup>
                </Col>
              )}
              {kind === "adjustments" && (
                <Col md={2}>
                  <FormGroup>
                    <Label>{t("mer.inventory.difference")}</Label>
                    <Input
                      type="number"
                      invalid={attempted && !Number(delta)}
                      value={delta}
                      onChange={e =>
                        setDelta(e.target.value.replace(/[^0-9-]/g, ""))
                      }
                      required
                    />
                  </FormGroup>
                </Col>
              )}
              {kind !== "transfers" && (
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.inventory.reason")}{kind === "adjustments" ? " *" : ""}</Label>
                    <Input
                      value={reason}
                      invalid={
                        attempted && kind === "adjustments" && !reason.trim()
                      }
                      onChange={e => setReason(e.target.value)}
                      placeholder={
                        kind === "adjustments"
                          ? t("mer.inventory.countDiscrepancyDamage")
                          : t("mer.inventory.optional")
                      }
                    />
                  </FormGroup>
                </Col>
              )}
            </Row>
            <div className="d-flex gap-2">
              <Button color="primary" type="submit" disabled={busy}>
                {busy ? <Spinner size="sm" /> : t(meta.submitLabel)}
              </Button>
              {kind === "reservations" && (
                <Button
                  color="secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => run("release")}
                >
                  {t("mer.inventory.releaseReservation")}{" "}</Button>
              )}
            </div>
          </Form>
          <p className="text-muted mt-3 mb-0 fs-13">
            {t("mer.inventory.everyActionIsWrittenToTheStock")}{" "}</p>
        </CardBody>
      </Card>
      <StockHistoryCard
        history={history}
        warehouses={warehouses}
        title={t(meta.title)}
      />
    </React.Fragment>
  );
}

function StockHistoryCard({
  history,
  warehouses,
  title,
}: {
  history: StockMovement[];
  warehouses: Warehouse[];
  title: string;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardBody>
        <h5 className="card-title mb-3">{title} {" "}{t("mer.inventory.recent")}</h5>
        <Table hover responsive className="align-middle mb-0">
          <thead>
            <tr>
              <th>{t("mer.inventory.time")}</th>
              <th>SKU</th>
              <th>{t("mer.inventory.warehouse")}</th>
              <th className="text-end">{t("mer.inventory.stockChange")}</th>
              <th>{t("mer.inventory.reason")}</th>
            </tr>
          </thead>
          <tbody>
            {history.map(m => (
              <tr key={m.id}>
                <td>{fmtTime(m.createdAt)}</td>
                <td className="fw-medium">{m.sku}</td>
                <td>{warehouseName(warehouses, m.warehouseId)}</td>
                <td className="text-end">
                  {m.quantityDelta > 0 ? "+" : ""}
                  {m.quantityDelta.toLocaleString(numberLocale())}
                </td>
                <td>{m.reason ?? "—"}</td>
              </tr>
            ))}
            {history.length === 0 && (
              <tr>
                <td colSpan={5} className="text-muted">
                  {t("mer.inventory.noSlipsYet")}{" "}</td>
              </tr>
            )}
          </tbody>
        </Table>
      </CardBody>
    </Card>
  );
}

// ── Thresholds (settings) ──────────────────────────────────────────────────
function ThresholdsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const [warehouseId, setWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [threshold, setThresholdValue] = useState("10");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!warehouseId && warehouses.length > 0) setWarehouseId(warehouses[0].id);
  }, [warehouses, warehouseId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await setThreshold(orgId, {
        warehouseId,
        sku,
        threshold: Number(threshold),
      });
      setDone(true);
    } catch (err: any) {
      setError(errText(err, t("mer.inventory.couldNotSaveTheThreshold")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title={t("mer.inventory.stockThresholds")} pageTitle={t("mer.inventory.inventory")} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.inventory.lowStockAlertThreshold")}</h5>
          {done && (
            <Alert color="success" className="py-2">
              {t("mer.inventory.thresholdSaved")}{" "}</Alert>
          )}
          <ErrorNotice error={error} />
          <Form onSubmit={submit}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>{t("mer.inventory.warehouse")}</Label>
                  <Input
                    type="select"
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                    required
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>SKU</Label>
                  <Input
                    value={sku}
                    onChange={e => setSku(e.target.value)}
                    placeholder="IP15-128-BLK"
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.inventory.threshold")}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={threshold}
                    onChange={e =>
                      setThresholdValue(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <FormGroup className="w-100">
                  <Button color="primary" type="submit" disabled={busy} block>
                    {busy ? <Spinner size="sm" /> : t("mer.inventory.save")}
                  </Button>
                </FormGroup>
              </Col>
            </Row>
          </Form>
          <p className="text-muted mb-0 fs-13">
            {t("mer.inventory.whenAvailableThresholdTheBalanceIsFlagged")}{" "}</p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── INV-EXPIRY-01 screens (frontend Phase 6 — FEA-06 completion) ─────────
// Batch 10 added lots/expiry/FEFO + barcode labels to the API; the
// menus carried the submenus since then but this section only gained
// real screens for them in Phase 6.

function LotsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [lots, setLots] = useState<StockLot[]>([]);
  const [form, setForm] = useState({
    warehouseId: "",
    sku: "",
    quantity: "10",
    lotCode: "",
    expiryDate: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setLots(
        await listLots(
          orgId,
          form.warehouseId ? { warehouseId: form.warehouseId } : {}
        )
      );
    } catch (e: any) {
      setError(errText(e, t("mer.inventory.couldNotLoadTheLotList")));
    }
  }, [orgId, form.warehouseId]);

  useEffect(() => {
    listWarehouses(orgId)
      .then(list => {
        setWarehouses(list);
        if (list[0]) setForm(f => ({ ...f, warehouseId: list[0].id }));
      })
      .catch(() => undefined);
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.inventory.receiveStockByLotWithExpiryDate")}</h5>
          <Form
            onSubmit={e => {
              e.preventDefault();
              void (async () => {
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  await receiveLot(orgId, {
                    warehouseId: form.warehouseId,
                    sku: form.sku,
                    quantity: Number(form.quantity) || 0,
                    lotCode: form.lotCode,
                    expiryDate: form.expiryDate
                      ? new Date(form.expiryDate).getTime()
                      : 0,
                  });
                  setSuccess(t("mer.inventory.lotReceived"));
                  await load();
                } catch (err: any) {
                  setError(errText(err, t("mer.inventory.couldNotReceiveTheLot")));
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            <Row>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.inventory.warehouse")}</Label>
                  <Input
                    type="select"
                    value={form.warehouseId}
                    onChange={e =>
                      setForm({ ...form, warehouseId: e.target.value })
                    }
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>SKU</Label>
                  <Input
                    value={form.sku}
                    onChange={e => setForm({ ...form, sku: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.inventory.quantity")}</Label>
                  <Input
                    type="number"
                    value={form.quantity}
                    onChange={e =>
                      setForm({ ...form, quantity: e.target.value })
                    }
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.inventory.lotCode")}</Label>
                  <Input
                    value={form.lotCode}
                    onChange={e =>
                      setForm({ ...form, lotCode: e.target.value })
                    }
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.inventory.expiryDate")}</Label>
                  <Input
                    type="date"
                    value={form.expiryDate}
                    onChange={e =>
                      setForm({ ...form, expiryDate: e.target.value })
                    }
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={1} className="d-flex align-items-end pb-3">
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : t("mer.inventory.receiveLot")}
                </Button>
              </Col>
            </Row>
          </Form>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.inventory.stockLots")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.inventory.lotCode")}</th>
                <th>SKU</th>
                <th>{t("mer.inventory.expiryDate")}</th>
                <th>{t("mer.inventory.received")}</th>
                <th>{t("mer.inventory.used")}</th>
                <th>{t("mer.inventory.remaining")}</th>
                <th>{t("mer.inventory.status")}</th>
              </tr>
            </thead>
            <tbody>
              {lots.map(l => {
                const remaining = l.receivedQuantity - l.consumedQuantity;
                const expired = l.expiryDate < Date.now();
                return (
                  <tr key={l.id}>
                    <td>
                      <code>{l.lotCode}</code>
                    </td>
                    <td>{l.sku}</td>
                    <td className="fs-13">
                      {new Date(l.expiryDate).toLocaleDateString(numberLocale())}
                    </td>
                    <td>{l.receivedQuantity}</td>
                    <td>{l.consumedQuantity}</td>
                    <td className="fw-medium">{remaining}</td>
                    <td>
                      <Badge color={expired ? "danger" : "success"}>
                        {expired ? t("mer.inventory.expired") : t("mer.inventory.inDate")}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function ExpiryThresholdsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const [rules, setRules] = useState<ExpiryThresholdRule[]>([]);
  const [form, setForm] = useState({ categoryId: "*", warningDays: "30" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRules(await listExpiryThresholds(orgId));
    } catch (e: any) {
      setError(errText(e, t("mer.inventory.couldNotLoadExpiryAlertThresholds")));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.inventory.expiryAlertThresholdsByProductGroup")}{" "}</h5>
          <div className="d-flex gap-2 mb-3 flex-wrap">
            <Input
              style={{ maxWidth: 220 }}
              value={form.categoryId}
              onChange={e => setForm({ ...form, categoryId: e.target.value })}
              placeholder={t("mer.inventory.productGroupCodeDefault")}
            />
            <Input
              style={{ maxWidth: 160 }}
              type="number"
              value={form.warningDays}
              onChange={e =>
                setForm({
                  ...form,
                  warningDays: e.target.value.replace(/[^0-9]/g, ""),
                })
              }
              placeholder={t("mer.inventory.alertDays")}
            />
            <Button
              color="primary"
              disabled={!form.categoryId}
              onClick={() =>
                void (async () => {
                  try {
                    await setExpiryThreshold(orgId, {
                      categoryId: form.categoryId,
                      warningDays: Number(form.warningDays) || 0,
                    });
                    setSuccess(
                      t("mer.inventory.thresholdSavedAppliesImmediatelyToReportsAnd")
                    );
                    await load();
                  } catch (e: any) {
                    setError(errText(e, t("mer.inventory.couldNotSaveTheThreshold")));
                  }
                })()
              }
            >
              {t("mer.inventory.saveThreshold")}{" "}</Button>
          </div>
          <Table responsive hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.inventory.productGroup")}</th>
                <th>{t("mer.inventory.alertAheadDays")}</th>
                <th>{t("mer.inventory.updated")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rules.map(r => (
                <tr key={r.id}>
                  <td>
                    {r.categoryId === "*"
                      ? t("mer.inventory.defaultAllProductGroups")
                      : UUID_RE.test(r.categoryId)
                        ? t("mer.inventory.productGroup")
                        : r.categoryId}
                  </td>
                  <td>{r.warningDays}</td>
                  <td className="fs-13">{fmtTime(r.updatedAt)}</td>
                  <td>
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteExpiryThreshold(orgId, r.categoryId);
                            await load();
                          } catch (e: any) {
                            setError(errText(e, t("mer.inventory.couldNotDeleteTheThreshold")));
                          }
                        })()
                      }
                    >
                      {t("mer.inventory.delete2")}{" "}</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function ExpiryReportSection({ withScan }: { withScan?: boolean }) {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const [report, setReport] = useState<ExpiryReport | null>(null);
  const [withinDays, setWithinDays] = useState("30");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setReport(
        await getExpiryReport(orgId, { withinDays: Number(withinDays) || 30 })
      );
    } catch (e: any) {
      setError(errText(e, t("mer.inventory.couldNotLoadTheExpiryReport")));
    }
  }, [orgId, withinDays]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      {error && <Alert color="danger">{error}</Alert>}
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3 flex-wrap">
            <h5 className="card-title mb-0 flex-grow-1">{t("mer.inventory.expiryReport")}</h5>
            <FormGroup className="mb-0">
              <Label className="fs-12">{t("mer.inventory.withinDays")}</Label>
              <Input
                type="number"
                bsSize="sm"
                value={withinDays}
                onChange={e =>
                  setWithinDays(e.target.value.replace(/[^0-9]/g, ""))
                }
              />
            </FormGroup>
            <Button size="sm" color="light" onClick={() => void load()}>
              {t("mer.inventory.refresh")}{" "}</Button>
            {withScan && (
              <Button
                size="sm"
                color="primary"
                disabled={busy}
                onClick={() =>
                  void (async () => {
                    setBusy(true);
                    try {
                      setReport(await runExpiryScan(orgId));
                    } catch (e: any) {
                      setError(errText(e, t("mer.inventory.couldNotScanExpiryDates")));
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
              >
                {busy ? <Spinner size="sm" /> : t("mer.inventory.scanSendAlerts")}
              </Button>
            )}
          </div>
          {report && (
            <React.Fragment>
              <p className="fs-13">
                {t("mer.inventory.expired2")}{" "}
                <Badge color="danger">{report.counts.expired}</Badge> {" "}{t("mer.inventory.expiringSoon")}{" "}<Badge color="warning">{report.counts.expiring}</Badge> {" "}{t("mer.inventory.createdAt")}{" "}{fmtTime(report.generatedAt)}
              </p>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.inventory.lotCode")}</th>
                    <th>SKU</th>
                    <th>{t("mer.inventory.expiryDate")}</th>
                    <th>{t("mer.inventory.daysLeft")}</th>
                    <th>{t("mer.inventory.remaining")}</th>
                    <th>{t("mer.inventory.category")}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map(r => (
                    <tr key={r.lotId}>
                      <td>
                        <code>{r.lotCode}</code>
                      </td>
                      <td>{r.sku}</td>
                      <td className="fs-13">
                        {new Date(r.expiryDate).toLocaleDateString(numberLocale())}
                      </td>
                      <td
                        className={
                          r.daysToExpiry < 0 ? "text-danger fw-bold" : ""
                        }
                      >
                        {r.daysToExpiry}
                      </td>
                      <td>{r.remainingQuantity}</td>
                      <td>
                        <Badge
                          color={r.bucket === "expired" ? "danger" : "warning"}
                        >
                          {r.bucket === "expired"
                            ? t("mer.inventory.expired")
                            : t("mer.inventory.expiringSoon2")}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </React.Fragment>
          )}
          {withScan && (
            <p className="text-muted fs-13 mt-3 mb-0">
              {t("mer.inventory.theScanRecordsAlertsForExpiredExpiring")}{" "}</p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function FefoSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [form, setForm] = useState({
    warehouseId: "",
    sku: "",
    quantity: "10",
  });
  const [suggestion, setSuggestion] = useState<FefoSuggestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listWarehouses(orgId)
      .then(list => {
        setWarehouses(list);
        if (list[0]) setForm(f => ({ ...f, warehouseId: list[0].id }));
      })
      .catch(() => undefined);
  }, [orgId]);

  return (
    <React.Fragment>
      {error && <Alert color="danger">{error}</Alert>}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.inventory.fefoPickingSuggestionFirstExpiryFirstOut")}{" "}</h5>
          <div className="d-flex gap-2 mb-3 flex-wrap">
            <Input
              type="select"
              style={{ maxWidth: 240 }}
              value={form.warehouseId}
              onChange={e => setForm({ ...form, warehouseId: e.target.value })}
            >
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.name}
                </option>
              ))}
            </Input>
            <Input
              style={{ maxWidth: 200 }}
              value={form.sku}
              onChange={e => setForm({ ...form, sku: e.target.value })}
              placeholder="SKU"
            />
            <Input
              style={{ maxWidth: 130 }}
              type="number"
              value={form.quantity}
              onChange={e => setForm({ ...form, quantity: e.target.value })}
            />
            <Button
              color="primary"
              disabled={busy || !form.sku || !form.warehouseId}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    setSuggestion(
                      await getFefoSuggestion(orgId, {
                        warehouseId: form.warehouseId,
                        sku: form.sku,
                        quantity: Number(form.quantity) || 0,
                      })
                    );
                  } catch (e: any) {
                    setError(errText(e, t("mer.inventory.couldNotGetTheFefoSuggestion")));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : t("mer.inventory.getSuggestion")}
            </Button>
          </div>
          {suggestion && (
            <React.Fragment>
              <Table responsive hover className="align-middle mb-2">
                <thead>
                  <tr>
                    <th>{t("mer.inventory.lotCode")}</th>
                    <th>{t("mer.inventory.expiryDate")}</th>
                    <th>{t("mer.inventory.pickQuantity")}</th>
                  </tr>
                </thead>
                <tbody>
                  {suggestion.allocations.map(a => (
                    <tr key={a.lotId}>
                      <td>
                        <code>{a.lotCode}</code>
                      </td>
                      <td className="fs-13">
                        {new Date(a.expiryDate).toLocaleDateString(numberLocale())}
                      </td>
                      <td className="fw-medium">{a.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="fs-13 mb-0">
                {t("mer.inventory.requested")}{" "}{suggestion.requested} {" "}{t("mer.inventory.short")}{" "}{suggestion.shortfall} {" "}{t("mer.inventory.skipped")}{" "}{suggestion.expiredSkipped} {" "}{t("mer.inventory.expiredUnitsNeverSuggestedForSalesOrders")}{" "}</p>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function LabelTemplatesSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const [templates, setTemplates] = useState<BarcodeLabelTemplate[]>([]);
  const [form, setForm] = useState({
    name: "",
    widthMm: "40",
    heightMm: "30",
    showName: true,
    showPrice: true,
    showSku: true,
    showExpiry: false,
    defaultCopies: "1",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setTemplates(await listLabelTemplates(orgId));
    } catch (e: any) {
      setError(errText(e, t("mer.inventory.couldNotLoadLabelTemplates")));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.inventory.barcodeLabelTemplates")}</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.inventory.templateName")}</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.inventory.widthHeightMm")}</Label>
                <div className="d-flex gap-1">
                  <Input
                    type="number"
                    value={form.widthMm}
                    onChange={e =>
                      setForm({ ...form, widthMm: e.target.value })
                    }
                  />
                  <Input
                    type="number"
                    value={form.heightMm}
                    onChange={e =>
                      setForm({ ...form, heightMm: e.target.value })
                    }
                  />
                </div>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.inventory.defaultCopies")}</Label>
                <Input
                  type="number"
                  value={form.defaultCopies}
                  onChange={e =>
                    setForm({ ...form, defaultCopies: e.target.value })
                  }
                />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>{t("mer.inventory.displayedFields")}</Label>
                <div className="d-flex gap-3 pt-2">
                  {(
                    [
                      ["showName", t("mer.inventory.name")],
                      ["showPrice", t("mer.inventory.price")],
                      ["showSku", "SKU"],
                      ["showExpiry", t("mer.inventory.expiryDate")],
                    ] as const
                  ).map(([key, label]) => (
                    <FormGroup check key={key}>
                      <Input
                        type="checkbox"
                        checked={form[key]}
                        onChange={e =>
                          setForm({ ...form, [key]: e.target.checked })
                        }
                      />{" "}
                      <Label check>{label}</Label>
                    </FormGroup>
                  ))}
                </div>
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={!form.name}
            onClick={() =>
              void (async () => {
                try {
                  await createLabelTemplate(orgId, {
                    name: form.name,
                    widthMm: Number(form.widthMm) || 40,
                    heightMm: Number(form.heightMm) || 30,
                    showName: form.showName,
                    showPrice: form.showPrice,
                    showSku: form.showSku,
                    showExpiry: form.showExpiry,
                    defaultCopies: Number(form.defaultCopies) || 1,
                  });
                  setSuccess(t("mer.inventory.labelTemplateCreated"));
                  await load();
                } catch (e: any) {
                  setError(errText(e, t("mer.inventory.couldNotCreateTheLabelTemplate")));
                }
              })()
            }
          >
            {t("mer.inventory.createLabelTemplate")}{" "}</Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.inventory.labelTemplate")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.inventory.name")}</th>
                <th>{t("mer.inventory.size")}</th>
                <th>{t("mer.inventory.fields")}</th>
                <th>{t("mer.inventory.defaultCopies2")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {templates.map(tRow => (
                <tr key={tRow.id}>
                  <td className="fw-medium">{tRow.name}</td>
                  <td>
                    {tRow.widthMm}×{tRow.heightMm}mm
                  </td>
                  <td className="fs-12">
                    {[
                      tRow.showName && t("mer.inventory.name2"),
                      tRow.showPrice && t("mer.inventory.price2"),
                      tRow.showSku && "SKU",
                      tRow.showExpiry && t("mer.inventory.expiryDate2"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </td>
                  <td>{tRow.defaultCopies}</td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await updateLabelTemplate(orgId, tRow.id, {
                              defaultCopies: tRow.defaultCopies + 1,
                            });
                            await load();
                          } catch (e: any) {
                            setError(
                              errText(e, t("mer.inventory.couldNotUpdateTheLabelTemplate"))
                            );
                          }
                        })()
                      }
                    >
                      {t("mer.inventory.n1Copy")}{" "}</Button>{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteLabelTemplate(orgId, tRow.id);
                            await load();
                          } catch (e: any) {
                            setError(errText(e, t("mer.inventory.couldNotDeleteTheLabelTemplate")));
                          }
                        })()
                      }
                    >
                      {t("mer.inventory.delete2")}{" "}</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function LabelPrintJobsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const [jobs, setJobs] = useState<LabelPrintJob[]>([]);
  const [templates, setTemplates] = useState<BarcodeLabelTemplate[]>([]);
  const [form, setForm] = useState({
    templateId: "",
    goodsReceiptId: "",
    items: "",
  });
  const [selected, setSelected] = useState<LabelPrintJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setJobs(await listLabelPrintJobs(orgId));
      const list = await listLabelTemplates(orgId);
      setTemplates(list);
      if (list[0]) setForm(f => ({ ...f, templateId: list[0].id }));
    } catch (e: any) {
      setError(errText(e, t("mer.inventory.couldNotLoadLabelPrintJobs")));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.inventory.createLabelPrintJob")}</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.inventory.labelTemplate")}</Label>
                <Input
                  type="select"
                  value={form.templateId}
                  onChange={e =>
                    setForm({ ...form, templateId: e.target.value })
                  }
                >
                  {templates.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.inventory.goodsReceiptOptional")}</Label>
                <Input
                  value={form.goodsReceiptId}
                  onChange={e =>
                    setForm({ ...form, goodsReceiptId: e.target.value })
                  }
                  placeholder="GRN-…"
                />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup>
                <Label>{t("mer.inventory.printLinesEachLineIsSkuOr")}</Label>
                <Input
                  type="textarea"
                  rows={3}
                  value={form.items}
                  onChange={e => setForm({ ...form, items: e.target.value })}
                  placeholder={"IP15-128-BLK×50\nSS-S24-256-WHT×8"}
                />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={!form.templateId || !form.items.trim()}
            onClick={() =>
              void (async () => {
                try {
                  const items = form.items
                    .split("\n")
                    .map(line => line.trim())
                    .filter(Boolean)
                    .map(line => {
                      const [sku, copies] = line.split("×").map(s => s.trim());
                      return {
                        sku,
                        copies: copies ? Number(copies) : undefined,
                      };
                    });
                  const job = await createLabelPrintJob(orgId, {
                    templateId: form.templateId,
                    goodsReceiptId: form.goodsReceiptId || undefined,
                    items,
                  });
                  setSelected(job);
                  setSuccess(
                    t("mer.inventory.createdPrintJobLabels", { v0: job.number, v1: job.totalLabels })
                  );
                  await load();
                } catch (e: any) {
                  setError(errText(e, t("mer.inventory.couldNotCreateThePrintJob")));
                }
              })()
            }
          >
            {t("mer.inventory.createPrintJob")}{" "}</Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.inventory.labelPrintJobs")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.inventory.jobNumber")}</th>
                <th>{t("mer.inventory.row")}</th>
                <th>{t("mer.inventory.totalLabels")}</th>
                <th>{t("mer.inventory.status")}</th>
                <th>{t("mer.inventory.created2")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {jobs.map(j => (
                <tr key={j.id}>
                  <td>
                    <code>{j.number}</code>
                  </td>
                  <td className="fs-12">
                    {j.items.map(i => `${i.sku} ×${i.copies}`).join(" · ")}
                  </td>
                  <td>{j.totalLabels}</td>
                  <td>
                    <Badge
                      color={j.status === "printed" ? "success" : "warning"}
                    >
                      {j.status === "printed" ? t("mer.inventory.printed") : t("mer.inventory.awaitingPrint")}
                    </Badge>
                  </td>
                  <td className="fs-13">{fmtTime(j.createdAt)}</td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() => setSelected(j)}
                    >
                      {t("mer.inventory.viewPrintContent")}{" "}</Button>{" "}
                    {j.status === "queued" && (
                      <Button
                        size="sm"
                        color="success"
                        outline
                        onClick={() =>
                          void (async () => {
                            try {
                              await markLabelPrintJobPrinted(orgId, j.id);
                              await load();
                            } catch (e: any) {
                              setError(
                                errText(e, t("mer.inventory.couldNotMarkAsPrinted"))
                              );
                            }
                          })()
                        }
                      >
                        {t("mer.inventory.printed")}{" "}</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {selected && (
            <React.Fragment>
              <h6 className="mt-3">{t("mer.inventory.printContent")}{" "}{selected.number}</h6>
              <pre
                className="fs-12 bg-light p-2 rounded"
                style={{ maxHeight: 200, overflow: "auto" }}
              >
                {selected.payload}
              </pre>
              <p className="text-muted fs-13 mb-0">
                {t("mer.inventory.sendTheContentAboveToTheLabel")}{" "}</p>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function BarcodesSection() {
  const { t } = useTranslation();
  const orgId = useOrgId();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<BarcodeLookup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <React.Fragment>
      {error && <Alert color="danger">{error}</Alert>}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.inventory.barcodeLookupScanToSell")}</h5>
          <div className="d-flex gap-2 mb-3">
            <Input
              value={code}
              onChange={e => setCode(e.target.value)}
              placeholder={t("mer.inventory.scanOrEnterAnEan13Code")}
            />
            <Button
              color="primary"
              disabled={busy || !code}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  setResult(null);
                  try {
                    setResult(await lookupBarcode(orgId, code.trim().replace(/\s+/g, " ")));
                  } catch (e: any) {
                    setError(errText(e, t("mer.inventory.couldNotLookUpTheBarcode")));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : t("mer.inventory.lookUp")}
            </Button>
          </div>
          {result && (
            <p className="fs-13 mb-0">
              {t("mer.inventory.code")}{" "}<code>{result.barcode}</code> → SKU{" "}
              <strong>{result.sku}</strong>
              {result.name ? ` · ${result.name}` : ""}
            </p>
          )}
          <p className="text-muted fs-13 mt-3 mb-0">
            {t("mer.inventory.eachSkuHasOneUniqueBarcodeReprinting")}{" "}</p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function InventorySection({ section }: { section: string }) {
  return (
    <React.Fragment>
      <InventoryDashboard />
      {renderSection(section)}
    </React.Fragment>
  );
}

function renderSection(section: string) {
  switch (section) {
    case "warehouses":
      return <WarehousesSection />;
    case "balances":
      return <BalancesSection />;
    case "movements":
      return <MovementsSection />;
    case "receipts":
    case "issues":
    case "adjustments":
    case "transfers":
    case "reservations":
      return <StockActionSection kind={section} />;
    case "thresholds":
      return <ThresholdsSection />;
    case "lots":
      return <LotsSection />;
    case "expiry-thresholds":
      return <ExpiryThresholdsSection />;
    case "expiry-report":
      return <ExpiryReportSection />;
    case "fefo-suggestion":
      return <FefoSection />;
    case "expiry-scan":
      return <ExpiryReportSection withScan />;
    case "label-templates":
      return <LabelTemplatesSection />;
    case "label-print-jobs":
      return <LabelPrintJobsSection />;
    case "barcodes":
      return <BarcodesSection />;
    default:
      return <BalancesSection />;
  }
}
