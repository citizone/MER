"use client";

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
  new Date(ms).toLocaleString("vi-VN", { hour12: false });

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
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    listWarehouses(orgId)
      .then(setWarehouses)
      .catch(e => setError(e?.message || "Không tải được danh sách kho."));
  }, [orgId]);
  useEffect(reload, [reload]);
  return { warehouses, error, reload };
}

const warehouseName = (warehouses: Warehouse[], id: string) =>
  warehouses.find(w => w.id === id)?.name || id;

// ── Warehouses (WS-D: full CRUD via shared Velzon components) ──────────────
const WAREHOUSE_FIELDS: CrudField[] = [
  {
    name: "code",
    label: "Mã kho",
    required: true,
    col: 6,
    placeholder: "KHO-HCM-02",
    helpText: "Mã kho không đổi được sau khi tạo.",
  },
  {
    name: "name",
    label: "Tên kho",
    required: true,
    col: 6,
    placeholder: "Kho chi nhánh…",
  },
  {
    name: "active",
    label: "Đang hoạt động",
    type: "checkbox",
    helpText: "Kho ngừng hoạt động không nhận/xuất hàng được nữa.",
  },
];

function WarehousesSection() {
  const orgId = useOrgId();
  const { warehouses, error, reload } = useWarehouses(orgId);
  const [search, setSearch] = useState("");
  const [pageNum, setPageNum] = useState(1);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Warehouse | null>(null);
  const pageSize = 10;

  const filtered = warehouses.filter(w => {
    const q = search.trim().toLowerCase();
    return (
      !q || w.code.toLowerCase().includes(q) || w.name.toLowerCase().includes(q)
    );
  });
  const pageRows = filtered.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb title="Kho hàng" pageTitle="Tồn kho" />
      <ErrorNotice error={error} />
      <CrudDataTable<Warehouse>
        title="Danh sách kho"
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
        searchPlaceholder="Tìm theo mã / tên kho…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm kho"
        emptyTitle="Chưa có kho nào"
        emptyHint="Tạo kho đầu tiên để bắt đầu quản lý tồn kho."
        columns={[
          {
            key: "code",
            header: "Mã kho",
            render: w => (
              <span className="fw-medium font-monospace fs-12">{w.code}</span>
            ),
          },
          { key: "name", header: "Tên kho", render: w => w.name },
          {
            key: "active",
            header: "Trạng thái",
            render: w => (
              <StatusBadge color={w.active ? "success" : "secondary"}>
                {w.active ? "Đang hoạt động" : "Ngừng"}
              </StatusBadge>
            ),
          },
          {
            key: "createdAt",
            header: "Ngày tạo",
            render: w => fmtTime(w.createdAt),
          },
          {
            key: "actions",
            header: "Thao tác",
            headerClassName: "text-end",
            className: "text-end",
            render: w => (
              <CrudRowActions
                actions={[
                  {
                    label: "Sửa",
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(w);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: w.active ? "Ngừng hoạt động" : "Kích hoạt lại",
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
                              ? "Đã ngừng hoạt động kho."
                              : "Đã kích hoạt lại kho."
                          );
                          reload();
                        } catch (e) {
                          notifyError(
                            e,
                            "Không đổi được trạng thái kho (kho còn tồn kho?)."
                          );
                        }
                      })();
                    },
                  },
                  {
                    label: "Xóa",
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
        title={editing ? `Sửa kho ${editing.code}` : "Thêm kho mới"}
        fields={
          editing
            ? WAREHOUSE_FIELDS.map(f =>
                f.name === "code" ? { ...f, disabled: true } : f
              )
            : WAREHOUSE_FIELDS.filter(f => f.name !== "active")
        }
        initialValues={
          editing
            ? { code: editing.code, name: editing.name, active: editing.active }
            : { code: "", name: "", active: true }
        }
        submitLabel={editing ? "Lưu thay đổi" : "Tạo kho"}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateWarehouse(orgId, editing.id, {
              name: String(values.name),
              active: values.active === true,
            });
            notifySuccess("Đã cập nhật kho.");
          } else {
            await createWarehouse(orgId, {
              code: String(values.code),
              name: String(values.name),
            });
            notifySuccess("Đã tạo kho.");
          }
          reload();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title="Ngừng hoạt động kho?"
        message={
          deleting
            ? `Kho ${deleting.code} — ${deleting.name} sẽ ngừng hoạt động và không nhận/xuất hàng được nữa. Kho còn tồn kho sẽ bị hệ thống từ chối.`
            : ""
        }
        confirmLabel="Ngừng hoạt động"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteWarehouse(orgId, deleting.id);
          notifySuccess("Đã ngừng hoạt động kho.");
          reload();
        }}
      />
    </React.Fragment>
  );
}

// ── Balances (functions) ───────────────────────────────────────────────────
function BalancesSection() {
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const [warehouseId, setWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [rows, setRows] = useState<StockBalance[]>([]);
  const [condition, setCondition] = useState<ConditionStockReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      listBalances(orgId, {
        warehouseId: warehouseId || undefined,
        sku: sku || undefined,
      }),
      listBalancesByCondition(orgId, warehouseId || undefined),
    ])
      .then(([b, c]) => {
        setRows(b);
        setCondition(c);
      })
      .catch(e => setError(e?.message || "Không tải được số dư tồn."))
      .finally(() => setLoading(false));
  }, [orgId, warehouseId, sku]);

  useEffect(load, [load]);

  return (
    <React.Fragment>
      <BreadCrumb title="Số dư tồn kho" pageTitle="Tồn kho" />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <Input
                type="select"
                value={warehouseId}
                onChange={e => setWarehouseId(e.target.value)}
              >
                <option value="">Tất cả kho</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={4}>
              <Input
                value={sku}
                onChange={e => setSku(e.target.value)}
                placeholder="Lọc theo SKU…"
              />
            </Col>
            <Col md={2}>
              <Button color="primary" onClick={load} disabled={loading}>
                {loading ? <Spinner size="sm" /> : "Tải lại"}
              </Button>
            </Col>
          </Row>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Kho</th>
                <th className="text-end">Tồn thực</th>
                <th className="text-end">Đã giữ chỗ</th>
                <th className="text-end">Khả dụng</th>
                <th className="text-end">Ngưỡng thấp</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b, i) => (
                <tr key={`${b.warehouseId}-${b.sku}-${i}`}>
                  <td>
                    <code>{b.sku}</code>
                  </td>
                  <td>{warehouseName(warehouses, b.warehouseId)}</td>
                  <td className="text-end">{b.onHand}</td>
                  <td className="text-end">{b.reserved}</td>
                  <td className="text-end">
                    {b.lowStockThreshold !== undefined &&
                    b.available <= b.lowStockThreshold ? (
                      <span className="text-danger fw-semibold">
                        {b.available}
                      </span>
                    ) : (
                      b.available
                    )}
                  </td>
                  <td className="text-end">{b.lowStockThreshold ?? "—"}</td>
                </tr>
              ))}
              {rows.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="text-center text-muted">
                    Không có số dư nào khớp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </CardBody>
      </Card>
      {condition && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-2">
              Tồn theo tình trạng hàng (GAP-13)
            </h5>
            <p className="text-muted mb-0">
              Hàng mới: tồn {condition.totals.new.onHand} · khả dụng{" "}
              {condition.totals.new.available}. Hàng đã qua sử dụng: tồn{" "}
              {condition.totals.used.onHand} · khả dụng{" "}
              {condition.totals.used.available}. Chi tiết{" "}
              {condition.rows.length} dòng từ{" "}
              <code>GET /inventory/balances/by-condition</code>.
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
}

// ── Movements (logs + tracking) ────────────────────────────────────────────
const MOVEMENT_LABELS: Record<string, string> = {
  receipt: "Nhập kho",
  issue: "Xuất kho",
  adjustment: "Điều chỉnh",
  "transfer-out": "Chuyển đi",
  "transfer-in": "Chuyển đến",
  return: "Trả hàng",
  reserve: "Giữ chỗ",
  release: "Huỷ giữ chỗ",
};

function MovementsSection() {
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const [warehouseId, setWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [rows, setRows] = useState<StockMovement[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    listMovements(orgId, {
      warehouseId: warehouseId || undefined,
      sku: sku || undefined,
    })
      .then(setRows)
      .catch(e => setError(e?.message || "Không tải được biến động kho."));
  }, [orgId, warehouseId, sku]);

  useEffect(load, [load]);

  return (
    <React.Fragment>
      <BreadCrumb title="Biến động kho" pageTitle="Tồn kho" />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <Input
                type="select"
                value={warehouseId}
                onChange={e => setWarehouseId(e.target.value)}
              >
                <option value="">Tất cả kho</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={4}>
              <Input
                value={sku}
                onChange={e => setSku(e.target.value)}
                placeholder="Lọc theo SKU…"
              />
            </Col>
            <Col md={2}>
              <Button color="primary" onClick={load}>
                Tải lại
              </Button>
            </Col>
          </Row>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Loại</th>
                <th>SKU</th>
                <th>Kho</th>
                <th className="text-end">Δ tồn</th>
                <th className="text-end">Δ giữ chỗ</th>
                <th>Tham chiếu</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(m => (
                <tr key={m.id}>
                  <td>{fmtTime(m.createdAt)}</td>
                  <td>{MOVEMENT_LABELS[m.type] || m.type}</td>
                  <td>
                    <code>{m.sku}</code>
                  </td>
                  <td>{warehouseName(warehouses, m.warehouseId)}</td>
                  <td className="text-end">{m.quantityDelta}</td>
                  <td className="text-end">{m.reservedDelta}</td>
                  <td>
                    {m.referenceId ? (
                      <span>
                        {m.referenceType}: <code>{m.referenceId}</code>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    Chưa có biến động nào. Sổ kho là append-only — mọi thay
                    đổi tồn đều xuất hiện tại đây.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <p className="text-muted mt-3 mb-0 fs-13">
            Nhật ký hệ thống đầy đủ (mọi module) nằm ở{" "}
            <a href="/modules/audit-activity/audit-logs">
              Nhật ký &amp; Audit
            </a>
            .
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Stock actions (receipts / issues / adjustments / transfers / reservations)
type ActionKind = "receipts" | "issues" | "adjustments" | "transfers" | "reservations";

const ACTION_META: Record<
  ActionKind,
  { title: string; endpoint: string; submitLabel: string }
> = {
  receipts: {
    title: "Nhập kho",
    endpoint: "POST /orgs/:orgId/inventory/receipts",
    submitLabel: "Ghi phiếu nhập",
  },
  issues: {
    title: "Xuất kho",
    endpoint: "POST /orgs/:orgId/inventory/issues",
    submitLabel: "Ghi phiếu xuất",
  },
  adjustments: {
    title: "Điều chỉnh tồn",
    endpoint: "POST /orgs/:orgId/inventory/adjustments",
    submitLabel: "Ghi điều chỉnh",
  },
  transfers: {
    title: "Chuyển kho",
    endpoint: "POST /orgs/:orgId/inventory/transfers",
    submitLabel: "Chuyển kho",
  },
  reservations: {
    title: "Giữ chỗ tồn kho",
    endpoint: "POST /orgs/:orgId/inventory/reservations (+ /release)",
    submitLabel: "Giữ chỗ",
  },
};

function StockActionSection({ kind }: { kind: ActionKind }) {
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

  useEffect(() => {
    if (!warehouseId && warehouses.length > 0) setWarehouseId(warehouses[0].id);
    if (!toWarehouseId && warehouses.length > 1) setToWarehouseId(warehouses[1].id);
  }, [warehouses, warehouseId, toWarehouseId]);

  const run = async (mode: "main" | "release") => {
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
        await receiveStock(orgId, { warehouseId, sku, quantity: qty, reason: reason || undefined });
      } else if (kind === "issues") {
        await issueStock(orgId, { warehouseId, sku, quantity: qty, reason: reason || undefined });
      } else if (kind === "adjustments") {
        await adjustStock(orgId, {
          warehouseId,
          sku,
          quantity: qty,
          delta: Number(delta),
          reason: reason || undefined,
        });
      } else if (kind === "reservations" && mode === "release") {
        await releaseReservation(orgId, { warehouseId, sku, quantity: qty, reason: reason || undefined });
      } else {
        await reserveStock(orgId, { warehouseId, sku, quantity: qty, reason: reason || undefined });
      }
      setDone("Đã ghi nhận. Kiểm tra kết quả ở mục Biến động kho.");
    } catch (e: any) {
      setError(e?.message || "Thao tác thất bại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title={meta.title} pageTitle="Tồn kho" />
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
                  <Label>{kind === "transfers" ? "Từ kho" : "Kho"}</Label>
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
                    <Label>Đến kho</Label>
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
                    onChange={e => setSku(e.target.value)}
                    placeholder="IP15-128-BLK"
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Số lượng</Label>
                  <Input
                    type="number"
                    min={0}
                    value={quantity}
                    onChange={e => setQuantity(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              {kind === "adjustments" && (
                <Col md={2}>
                  <FormGroup>
                    <Label>Delta (+/-)</Label>
                    <Input
                      type="number"
                      value={delta}
                      onChange={e => setDelta(e.target.value)}
                      required
                    />
                  </FormGroup>
                </Col>
              )}
              {kind !== "transfers" && (
                <Col md={6}>
                  <FormGroup>
                    <Label>Lý do</Label>
                    <Input
                      value={reason}
                      onChange={e => setReason(e.target.value)}
                      placeholder="Không bắt buộc"
                    />
                  </FormGroup>
                </Col>
              )}
            </Row>
            <div className="d-flex gap-2">
              <Button color="primary" type="submit" disabled={busy}>
                {busy ? <Spinner size="sm" /> : meta.submitLabel}
              </Button>
              {kind === "reservations" && (
                <Button
                  color="secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => run("release")}
                >
                  Huỷ giữ chỗ
                </Button>
              )}
            </div>
          </Form>
          <p className="text-muted mt-3 mb-0 fs-13">
            <code>{meta.endpoint}</code> · quyền{" "}
            <code>catalog-inventory.manage</code>. Mọi thao tác ghi một dòng
            vào sổ biến động kho (append-only).
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Thresholds (settings) ──────────────────────────────────────────────────
function ThresholdsSection() {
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
      setError(err?.message || "Không lưu được ngưỡng.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Ngưỡng tồn kho" pageTitle="Tồn kho" />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Ngưỡng cảnh báo tồn thấp</h5>
          {done && (
            <Alert color="success" className="py-2">
              Đã lưu ngưỡng.
            </Alert>
          )}
          <ErrorNotice error={error} />
          <Form onSubmit={submit}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>Kho</Label>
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
                  <Label>Ngưỡng</Label>
                  <Input
                    type="number"
                    min={0}
                    value={threshold}
                    onChange={e => setThresholdValue(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <FormGroup className="w-100">
                  <Button color="primary" type="submit" disabled={busy} block>
                    {busy ? <Spinner size="sm" /> : "Lưu"}
                  </Button>
                </FormGroup>
              </Col>
            </Row>
          </Form>
          <p className="text-muted mb-0 fs-13">
            PUT /orgs/:orgId/inventory/thresholds. Khi khả dụng ≤ ngưỡng, số
            dư được đánh dấu đỏ ở mục Số dư tồn kho và module Báo cáo &amp;
            Cảnh báo dùng ngưỡng này cho luật cảnh báo tồn thấp.
          </p>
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
  const orgId = useOrgId();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [lots, setLots] = useState<StockLot[]>([]);
  const [form, setForm] = useState({ warehouseId: "", sku: "", quantity: "10", lotCode: "", expiryDate: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setLots(await listLots(orgId, form.warehouseId ? { warehouseId: form.warehouseId } : {}));
    } catch (e: any) {
      setError(e?.message ?? "Không tải được danh sách lô hàng.");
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
          <h5 className="card-title mb-3">Nhập kho theo lô (có hạn dùng)</h5>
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
                    expiryDate: form.expiryDate ? new Date(form.expiryDate).getTime() : 0,
                  });
                  setSuccess("Đã nhập lô hàng.");
                  await load();
                } catch (err: any) {
                  setError(err?.message ?? "Không nhập được lô hàng.");
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            <Row>
              <Col md={3}>
                <FormGroup>
                  <Label>Kho</Label>
                  <Input type="select" value={form.warehouseId} onChange={e => setForm({ ...form, warehouseId: e.target.value })}>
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
                  <Input value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} required />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Số lượng</Label>
                  <Input type="number" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Mã lô</Label>
                  <Input value={form.lotCode} onChange={e => setForm({ ...form, lotCode: e.target.value })} required />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Hạn dùng</Label>
                  <Input type="date" value={form.expiryDate} onChange={e => setForm({ ...form, expiryDate: e.target.value })} required />
                </FormGroup>
              </Col>
              <Col md={1} className="d-flex align-items-end pb-3">
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Nhập lô"}
                </Button>
              </Col>
            </Row>
          </Form>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lô hàng tồn kho</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Mã lô</th>
                <th>SKU</th>
                <th>Hạn dùng</th>
                <th>Đã nhập</th>
                <th>Đã dùng</th>
                <th>Còn lại</th>
                <th>Trạng thái</th>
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
                    <td className="fs-13">{new Date(l.expiryDate).toLocaleDateString("vi-VN")}</td>
                    <td>{l.receivedQuantity}</td>
                    <td>{l.consumedQuantity}</td>
                    <td className="fw-medium">{remaining}</td>
                    <td>
                      <Badge color={expired ? "danger" : "success"}>{expired ? "Đã hết hạn" : "Còn hạn"}</Badge>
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
  const orgId = useOrgId();
  const [rules, setRules] = useState<ExpiryThresholdRule[]>([]);
  const [form, setForm] = useState({ categoryId: "*", warningDays: "30" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRules(await listExpiryThresholds(orgId));
    } catch (e: any) {
      setError(e?.message ?? "Không tải được ngưỡng cảnh báo hạn dùng.");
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
          <h5 className="card-title mb-3">Ngưỡng cảnh báo hạn dùng theo nhóm hàng</h5>
          <div className="d-flex gap-2 mb-3 flex-wrap">
            <Input style={{ maxWidth: 220 }} value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })} placeholder="categoryId (* = mặc định)" />
            <Input style={{ maxWidth: 160 }} type="number" value={form.warningDays} onChange={e => setForm({ ...form, warningDays: e.target.value })} placeholder="Số ngày cảnh báo" />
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
                    setSuccess("Đã lưu ngưỡng — áp dụng ngay cho báo cáo và lần quét tiếp theo.");
                    await load();
                  } catch (e: any) {
                    setError(e?.message ?? "Không lưu được ngưỡng.");
                  }
                })()
              }
            >
              Lưu ngưỡng
            </Button>
          </div>
          <Table hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>Nhóm hàng</th>
                <th>Cảnh báo trước (ngày)</th>
                <th>Cập nhật</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rules.map(r => (
                <tr key={r.id}>
                  <td>{r.categoryId === "*" ? "Mặc định toàn tenant (*)" : r.categoryId}</td>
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
                            setError(e?.message ?? "Không xoá được ngưỡng.");
                          }
                        })()
                      }
                    >
                      Xoá
                    </Button>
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
  const orgId = useOrgId();
  const [report, setReport] = useState<ExpiryReport | null>(null);
  const [withinDays, setWithinDays] = useState("30");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setReport(await getExpiryReport(orgId, { withinDays: Number(withinDays) || 30 }));
    } catch (e: any) {
      setError(e?.message ?? "Không tải được báo cáo hạn dùng.");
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
            <h5 className="card-title mb-0 flex-grow-1">Báo cáo hạn dùng</h5>
            <FormGroup className="mb-0">
              <Label className="fs-12">Trong vòng (ngày)</Label>
              <Input type="number" bsSize="sm" value={withinDays} onChange={e => setWithinDays(e.target.value)} />
            </FormGroup>
            <Button size="sm" color="light" onClick={() => void load()}>
              Tải lại
            </Button>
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
                      setError(e?.message ?? "Không quét được hạn dùng.");
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
              >
                {busy ? <Spinner size="sm" /> : "Quét & phát cảnh báo"}
              </Button>
            )}
          </div>
          {report && (
            <React.Fragment>
              <p className="fs-13">
                Đã hết hạn: <Badge color="danger">{report.counts.expired}</Badge> · Sắp hết hạn:{" "}
                <Badge color="warning">{report.counts.expiring}</Badge> · tạo lúc {fmtTime(report.generatedAt)}
              </p>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Mã lô</th>
                    <th>SKU</th>
                    <th>Hạn dùng</th>
                    <th>Còn (ngày)</th>
                    <th>Còn lại</th>
                    <th>Nhóm</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map(r => (
                    <tr key={r.lotId}>
                      <td>
                        <code>{r.lotCode}</code>
                      </td>
                      <td>{r.sku}</td>
                      <td className="fs-13">{new Date(r.expiryDate).toLocaleDateString("vi-VN")}</td>
                      <td className={r.daysToExpiry < 0 ? "text-danger fw-bold" : ""}>{r.daysToExpiry}</td>
                      <td>{r.remainingQuantity}</td>
                      <td>
                        <Badge color={r.bucket === "expired" ? "danger" : "warning"}>{r.bucket}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </React.Fragment>
          )}
          {withScan && (
            <p className="text-muted fs-13 mt-3 mb-0">
              Lần quét sẽ phát sự kiện cảnh báo qua outbox cho các lô hết hạn / sắp hết hạn để module Báo cáo &amp;
              Cảnh báo và Nhật ký kiểm toán ghi nhận.
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function FefoSection() {
  const orgId = useOrgId();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [form, setForm] = useState({ warehouseId: "", sku: "", quantity: "10" });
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
          <h5 className="card-title mb-3">Gợi ý xuất kho FEFO (hết hạn trước xuất trước)</h5>
          <div className="d-flex gap-2 mb-3 flex-wrap">
            <Input type="select" style={{ maxWidth: 240 }} value={form.warehouseId} onChange={e => setForm({ ...form, warehouseId: e.target.value })}>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.name}
                </option>
              ))}
            </Input>
            <Input style={{ maxWidth: 200 }} value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} placeholder="SKU" />
            <Input style={{ maxWidth: 130 }} type="number" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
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
                    setError(e?.message ?? "Không lấy được gợi ý FEFO.");
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : "Lấy gợi ý"}
            </Button>
          </div>
          {suggestion && (
            <React.Fragment>
              <Table hover className="align-middle mb-2">
                <thead>
                  <tr>
                    <th>Mã lô</th>
                    <th>Hạn dùng</th>
                    <th>Số lượng lấy</th>
                  </tr>
                </thead>
                <tbody>
                  {suggestion.allocations.map(a => (
                    <tr key={a.lotId}>
                      <td>
                        <code>{a.lotCode}</code>
                      </td>
                      <td className="fs-13">{new Date(a.expiryDate).toLocaleDateString("vi-VN")}</td>
                      <td className="fw-medium">{a.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="fs-13 mb-0">
                Yêu cầu {suggestion.requested} · thiếu {suggestion.shortfall} · bỏ qua {suggestion.expiredSkipped}{" "}
                đơn vị đã hết hạn (không bao giờ gợi ý cho đơn bán).
              </p>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function LabelTemplatesSection() {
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
      setError(e?.message ?? "Không tải được mẫu tem.");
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
          <h5 className="card-title mb-3">Mẫu tem mã vạch</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Tên mẫu</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Rộng / cao (mm)</Label>
                <div className="d-flex gap-1">
                  <Input type="number" value={form.widthMm} onChange={e => setForm({ ...form, widthMm: e.target.value })} />
                  <Input type="number" value={form.heightMm} onChange={e => setForm({ ...form, heightMm: e.target.value })} />
                </div>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Số bản mặc định</Label>
                <Input type="number" value={form.defaultCopies} onChange={e => setForm({ ...form, defaultCopies: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>Trường hiển thị</Label>
                <div className="d-flex gap-3 pt-2">
                  {(
                    [
                      ["showName", "Tên"],
                      ["showPrice", "Giá"],
                      ["showSku", "SKU"],
                      ["showExpiry", "Hạn dùng"],
                    ] as const
                  ).map(([key, label]) => (
                    <FormGroup check key={key}>
                      <Input type="checkbox" checked={form[key]} onChange={e => setForm({ ...form, [key]: e.target.checked })} />{" "}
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
                  setSuccess("Đã tạo mẫu tem.");
                  await load();
                } catch (e: any) {
                  setError(e?.message ?? "Không tạo được mẫu tem.");
                }
              })()
            }
          >
            Tạo mẫu tem
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Mẫu tem</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Kích thước</th>
                <th>Trường</th>
                <th>Bản mặc định</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {templates.map(t => (
                <tr key={t.id}>
                  <td className="fw-medium">{t.name}</td>
                  <td>
                    {t.widthMm}×{t.heightMm}mm
                  </td>
                  <td className="fs-12">
                    {[t.showName && "tên", t.showPrice && "giá", t.showSku && "SKU", t.showExpiry && "hạn dùng"]
                      .filter(Boolean)
                      .join(" · ")}
                  </td>
                  <td>{t.defaultCopies}</td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await updateLabelTemplate(orgId, t.id, { defaultCopies: t.defaultCopies + 1 });
                            await load();
                          } catch (e: any) {
                            setError(e?.message ?? "Không cập nhật được mẫu tem.");
                          }
                        })()
                      }
                    >
                      +1 bản
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteLabelTemplate(orgId, t.id);
                            await load();
                          } catch (e: any) {
                            setError(e?.message ?? "Không xoá được mẫu tem.");
                          }
                        })()
                      }
                    >
                      Xoá
                    </Button>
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
  const orgId = useOrgId();
  const [jobs, setJobs] = useState<LabelPrintJob[]>([]);
  const [templates, setTemplates] = useState<BarcodeLabelTemplate[]>([]);
  const [form, setForm] = useState({ templateId: "", goodsReceiptId: "", items: "" });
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
      setError(e?.message ?? "Không tải được lệnh in tem.");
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
          <h5 className="card-title mb-3">Tạo lệnh in tem</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Mẫu tem</Label>
                <Input type="select" value={form.templateId} onChange={e => setForm({ ...form, templateId: e.target.value })}>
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
                <Label>Phiếu nhập (tuỳ chọn)</Label>
                <Input value={form.goodsReceiptId} onChange={e => setForm({ ...form, goodsReceiptId: e.target.value })} placeholder="GRN-…" />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup>
                <Label>Dòng in: mỗi dòng “SKU” hoặc “SKU×số bản”</Label>
                <Input type="textarea" rows={3} value={form.items} onChange={e => setForm({ ...form, items: e.target.value })} placeholder={"IP15-128-BLK×50\nSS-S24-256-WHT×8"} />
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
                      return { sku, copies: copies ? Number(copies) : undefined };
                    });
                  const job = await createLabelPrintJob(orgId, {
                    templateId: form.templateId,
                    goodsReceiptId: form.goodsReceiptId || undefined,
                    items,
                  });
                  setSelected(job);
                  setSuccess(`Đã tạo lệnh in ${job.number} — ${job.totalLabels} tem.`);
                  await load();
                } catch (e: any) {
                  setError(e?.message ?? "Không tạo được lệnh in.");
                }
              })()
            }
          >
            Tạo lệnh in
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lệnh in tem</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Số lệnh</th>
                <th>Dòng</th>
                <th>Tổng tem</th>
                <th>Trạng thái</th>
                <th>Tạo lúc</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {jobs.map(j => (
                <tr key={j.id}>
                  <td>
                    <code>{j.number}</code>
                  </td>
                  <td className="fs-12">{j.items.map(i => `${i.sku} ×${i.copies}`).join(" · ")}</td>
                  <td>{j.totalLabels}</td>
                  <td>
                    <Badge color={j.status === "printed" ? "success" : "warning"}>{j.status}</Badge>
                  </td>
                  <td className="fs-13">{fmtTime(j.createdAt)}</td>
                  <td className="text-nowrap">
                    <Button size="sm" color="light" onClick={() => setSelected(j)}>
                      Payload ZPL
                    </Button>{" "}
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
                              setError(e?.message ?? "Không đánh dấu được đã in.");
                            }
                          })()
                        }
                      >
                        Đã in
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {selected && (
            <React.Fragment>
              <h6 className="mt-3">Payload ZPL — {selected.number}</h6>
              <pre className="fs-12 bg-light p-2 rounded" style={{ maxHeight: 200, overflow: "auto" }}>
                {selected.payload}
              </pre>
              <p className="text-muted fs-13 mb-0">
                Payload được sinh xác định từ mẫu tem + dòng in; việc gửi tới máy in vật lý nằm ngoài phạm vi — lệnh
                in + payload + trạng thái là đầu ra của module.
              </p>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function BarcodesSection() {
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
          <h5 className="card-title mb-3">Tra cứu mã vạch (quét để bán)</h5>
          <div className="d-flex gap-2 mb-3">
            <Input value={code} onChange={e => setCode(e.target.value)} placeholder="Quét hoặc nhập mã EAN-13…" />
            <Button
              color="primary"
              disabled={busy || !code}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  setResult(null);
                  try {
                    setResult(await lookupBarcode(orgId, code.trim()));
                  } catch (e: any) {
                    setError(e?.message ?? "Không tra được mã vạch.");
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : "Tra cứu"}
            </Button>
          </div>
          {result && (
            <p className="fs-13 mb-0">
              Mã <code>{result.barcode}</code> → SKU <strong>{result.sku}</strong>
              {result.name ? ` · ${result.name}` : ""}
              {result.productId ? ` · sản phẩm ${result.productId}` : ""}
            </p>
          )}
          <p className="text-muted fs-13 mt-3 mb-0">
            Mỗi SKU sở hữu đúng một mã trong đăng ký của tenant — in lại tem luôn dùng lại mã cũ, không bao giờ sinh
            mã trùng. Mã nội bộ có dạng EAN-13 với tiền tố “2” và số kiểm tra hợp lệ.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function InventorySection({ section }: { section: string }) {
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
