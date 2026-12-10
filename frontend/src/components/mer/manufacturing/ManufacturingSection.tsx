"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import ReactApexChart from "react-apexcharts";
import {
  Alert,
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
  type CrudFormValues,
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
  useOrgId,
} from "@/components/mer/shared";
import { listWarehouses, type Warehouse } from "@/lib/mer/inventory";
import {
  cancelOrder,
  completeOrder,
  createOrder,
  getOrder,
  listBoms,
  listOrders,
  manufacturingOrgId,
  recordQc,
  resolveHold,
  startOrder,
  upsertBom,
  type Bom,
  type HoldDisposition,
  type ProductionOrder,
} from "@/lib/mer/manufacturing";

// Sản xuất & chất lượng — giao diện Velzon: KPI + biểu đồ từ dữ liệu
// thật, bảng dùng chung (tự tìm kiếm, mới → cũ, phân trang), popup
// tạo/sửa ít trường, chi tiết lệnh kèm lịch sử kiểm tra chất lượng.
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

const ORDER_LABEL: Record<ProductionOrder["status"], string> = {
  planned: "Đã lên kế hoạch",
  "in-progress": "Đang sản xuất",
  completed: "Hoàn thành",
  cancelled: "Đã huỷ",
};
const ORDER_COLOR: Record<ProductionOrder["status"], CrudBadgeColor> = {
  planned: "secondary",
  "in-progress": "info",
  completed: "success",
  cancelled: "dark",
};
const QC_LABEL: Record<ProductionOrder["qcStatus"], string> = {
  pending: "Chưa kiểm tra",
  passed: "Đạt chất lượng",
  "quality-hold": "Đang giữ chất lượng",
};
const QC_COLOR: Record<ProductionOrder["qcStatus"], CrudBadgeColor> = {
  pending: "secondary",
  passed: "success",
  "quality-hold": "danger",
};

function parseLines(text: string): { sku: string; quantity: number }[] | null {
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
const linesField: CrudField = {
  name: "lines",
  label: "Dòng nguyên liệu",
  type: "textarea",
  required: true,
  placeholder: "NGUYEN-LIEU-01:0.6",
  helpText: "Mỗi dòng một nguyên liệu theo dạng Mã:số lượng cho 1 thành phẩm.",
  validate: v =>
    parseLines(v) ? null : "Mỗi dòng cần dạng Mã:số lượng lớn hơn 0.",
};

const OrdersView = () => {
  const orgId = useOrgId(manufacturingOrgId);
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [boms, setBoms] = useState<Bom[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<ProductionOrder | null>(null);
  const [qcOpen, setQcOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [orderPage, bomPage] = await Promise.all([
        listOrders(orgId, {}, 1, 200),
        listBoms(orgId, {}, 1, 200),
      ]);
      setOrders(newest(orderPage.items));
      setTotal(orderPage.total);
      setBoms(newest(bomPage.items));
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được lệnh sản xuất."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
    listWarehouses(orgId)
      .then(setWarehouses)
      .catch(() => setWarehouses([]));
  }, [load, orgId]);

  const act = async (fn: () => Promise<ProductionOrder>, message: string) => {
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

  const warehouseName = (id: string) =>
    warehouses.find(w => w.id === id)?.name ?? "Kho sản xuất";
  const filtered = orders.filter(
    o =>
      (!status || o.status === status) &&
      matches(
        q,
        o.number,
        o.productSku,
        ORDER_LABEL[o.status],
        QC_LABEL[o.qcStatus]
      )
  );
  const plannedQty = orders.reduce((s, o) => s + o.plannedQuantity, 0);
  const producedQty = orders.reduce((s, o) => s + (o.producedQuantity ?? 0), 0);
  const lossQty = orders.reduce((s, o) => s + (o.lossQuantity ?? 0), 0);

  const fields: CrudField[] = [
    {
      name: "bomId",
      label: "Định mức nguyên liệu",
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: "— Chọn sản phẩm —" },
        ...boms
          .filter(b => b.active)
          .map(b => ({ value: b.id, label: b.productSku })),
      ],
      validate: v => (v ? null : "Vui lòng chọn định mức nguyên liệu."),
    },
    {
      name: "warehouseId",
      label: "Kho sản xuất",
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: "— Chọn kho —" },
        ...warehouses
          .filter(w => w.active)
          .map(w => ({ value: w.id, label: `${w.code} · ${w.name}` })),
      ],
      helpText:
        warehouses.length === 0
          ? "Chưa có kho đang hoạt động để chọn."
          : undefined,
      validate: v => (v ? null : "Vui lòng chọn kho sản xuất."),
    },
    {
      name: "plannedQuantity",
      label: "Số lượng kế hoạch",
      type: "number",
      required: true,
      col: 6,
      min: 1,
      step: "1",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng lệnh sản xuất",
            value: fmtNum(total),
            icon: "ri-factory-line",
            color: "primary",
          },
          {
            label: "Đang sản xuất",
            value: fmtNum(
              orders.filter(o => o.status === "in-progress").length
            ),
            icon: "ri-loader-4-line",
            color: "info",
          },
          {
            label: "Đang giữ chất lượng",
            value: fmtNum(
              orders.filter(o => o.qcStatus === "quality-hold").length
            ),
            icon: "ri-shield-check-line",
            color: "danger",
            hint: "Cần xử lý trước khi nhập kho bán",
          },
          {
            label: "Thực tế / kế hoạch",
            value: `${fmtNum(producedQty)} / ${fmtNum(plannedQty)}`,
            icon: "ri-archive-line",
            color: "success",
            hint: lossQty > 0 ? `Hao hụt ${fmtNum(lossQty)}` : undefined,
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Lệnh theo trạng thái"
            data={(Object.keys(ORDER_LABEL) as ProductionOrder["status"][]).map(
              s => ({
                label: ORDER_LABEL[s],
                value: orders.filter(o => o.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<ProductionOrder>
            title="Lệnh sản xuất"
            columns={[
              {
                key: "number",
                header: "Số lệnh",
                render: o => (
                  <div>
                    <div className="fw-medium">{o.number}</div>
                    <div className="text-muted fs-12">
                      {fmtTime(o.createdAt)}
                    </div>
                  </div>
                ),
              },
              { key: "sku", header: "Sản phẩm", render: o => o.productSku },
              {
                key: "qty",
                header: "Kế hoạch / thực tế",
                render: o =>
                  `${fmtNum(o.plannedQuantity)} / ${o.producedQuantity !== undefined ? fmtNum(o.producedQuantity) : "—"}`,
              },
              {
                key: "status",
                header: "Trạng thái",
                render: o => (
                  <StatusBadge color={ORDER_COLOR[o.status]}>
                    {ORDER_LABEL[o.status]}
                  </StatusBadge>
                ),
              },
              {
                key: "qc",
                header: "Chất lượng",
                render: o => (
                  <StatusBadge color={QC_COLOR[o.qcStatus]}>
                    {QC_LABEL[o.qcStatus]}
                  </StatusBadge>
                ),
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
                      {
                        label: "Bắt đầu sản xuất",
                        icon: "ri-play-line",
                        hidden: o.status !== "planned",
                        onClick: () =>
                          void act(
                            () => startOrder(orgId, o.id),
                            "Đã bắt đầu sản xuất, nguyên liệu đã xuất theo định mức."
                          ),
                      },
                      {
                        label: "Huỷ lệnh",
                        icon: "ri-close-circle-line",
                        color: "danger",
                        hidden:
                          o.status === "completed" || o.status === "cancelled",
                        onClick: () =>
                          void act(
                            () => cancelOrder(orgId, o.id),
                            "Đã huỷ lệnh sản xuất."
                          ),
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
            searchPlaceholder="Tìm số lệnh, sản phẩm…"
            onAdd={() => setFormOpen(true)}
            addLabel="Tạo lệnh"
            toolbar={
              <Input
                type="select"
                bsSize="sm"
                style={{ width: 190 }}
                value={status}
                onChange={e => {
                  setStatus(e.target.value);
                  setPageNum(1);
                }}
              >
                <option value="">Mọi trạng thái</option>
                {Object.entries(ORDER_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Input>
            }
            emptyTitle="Chưa có lệnh sản xuất"
            emptyHint="Tạo định mức nguyên liệu trước, rồi tạo lệnh sản xuất đầu tiên."
            onRowClick={setSelected}
            selectedKey={selected?.id}
          />
        </Col>
      </Row>

      <CrudFormModal
        isOpen={formOpen}
        title="Tạo lệnh sản xuất"
        fields={fields}
        initialValues={{ bomId: "", warehouseId: "", plannedQuantity: "100" }}
        submitLabel="Tạo lệnh"
        onClose={() => setFormOpen(false)}
        onSubmit={async (values: CrudFormValues) => {
          const created = await createOrder(orgId, {
            bomId: str(values.bomId),
            warehouseId: str(values.warehouseId),
            plannedQuantity: num(values.plannedQuantity),
          });
          notifySuccess(`Đã tạo lệnh ${created.number}.`);
          setSelected(created);
          await load();
        }}
      />

      <DetailModal
        title={selected ? `${selected.number} · ${selected.productSku}` : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [
                  "Trạng thái",
                  <StatusBadge color={ORDER_COLOR[selected.status]}>
                    {ORDER_LABEL[selected.status]}
                  </StatusBadge>,
                ],
                [
                  "Chất lượng",
                  <StatusBadge color={QC_COLOR[selected.qcStatus]}>
                    {QC_LABEL[selected.qcStatus]}
                  </StatusBadge>,
                ],
                ["Kho sản xuất", warehouseName(selected.warehouseId)],
                ["Số lượng kế hoạch", fmtNum(selected.plannedQuantity)],
                [
                  "Đã sản xuất",
                  selected.producedQuantity !== undefined
                    ? fmtNum(selected.producedQuantity)
                    : "—",
                ],
                [
                  "Hao hụt",
                  selected.lossQuantity !== undefined
                    ? fmtNum(selected.lossQuantity)
                    : "—",
                ],
                ["Bắt đầu", fmtTime(selected.startedAt)],
                ["Hoàn thành", fmtTime(selected.completedAt)],
              ]
            : []
        }
      >
        {selected && (
          <React.Fragment>
            <h6 className="mt-3">Lịch sử kiểm tra chất lượng</h6>
            {selected.qcChecks.length === 0 && (
              <p className="text-muted fs-13">Chưa có lần kiểm tra nào.</p>
            )}
            {[...selected.qcChecks].reverse().map((check, i) => (
              <div key={i} className="border rounded p-2 mb-2">
                <StatusBadge
                  color={check.result === "pass" ? "success" : "danger"}
                >
                  {check.result === "pass" ? "Đạt" : "Không đạt"}
                </StatusBadge>{" "}
                <span className="text-muted fs-12">
                  {fmtTime(check.checkedAt)}
                  {check.checkedBy && ` · ${check.checkedBy}`}
                </span>
                <ul className="mb-0 mt-1 fs-13">
                  {check.criteria.map((c, j) => (
                    <li key={j}>
                      {c.name}:{" "}
                      <strong>
                        {c.result === "pass" ? "Đạt" : "Không đạt"}
                      </strong>
                      {c.notes && ` — ${c.notes}`}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {selected.qcStatus === "quality-hold" && (
              <Alert color="danger" className="py-2">
                Lệnh đang bị giữ chất lượng, sản phẩm chưa được nhập kho bán.
                Chọn hướng xử lý bên dưới.
              </Alert>
            )}
            <div className="d-flex flex-wrap gap-2 mt-3">
              {selected.status === "planned" && (
                <Button
                  color="info"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => startOrder(orgId, selected.id),
                      "Đã bắt đầu sản xuất."
                    )
                  }
                >
                  Bắt đầu sản xuất
                </Button>
              )}
              {selected.status === "in-progress" && (
                <Button
                  color="primary"
                  disabled={busy}
                  onClick={() => setQcOpen(true)}
                >
                  Ghi nhận kiểm tra chất lượng
                </Button>
              )}
              {selected.status === "in-progress" &&
                selected.qcStatus === "passed" && (
                  <Button
                    color="success"
                    disabled={busy}
                    onClick={() => setCompleteOpen(true)}
                  >
                    Hoàn thành lệnh
                  </Button>
                )}
              {selected.qcStatus === "quality-hold" &&
                (
                  [
                    ["accept", "Chấp nhận"],
                    ["rework", "Làm lại"],
                    ["scrap", "Huỷ bỏ sản phẩm"],
                  ] as [HoldDisposition, string][]
                ).map(([value, label]) => (
                  <Button
                    key={value}
                    color={value === "scrap" ? "danger" : "warning"}
                    outline
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () => resolveHold(orgId, selected.id, value),
                        `Đã xử lý giữ chất lượng: ${label}.`
                      )
                    }
                  >
                    {label}
                  </Button>
                ))}
              {selected.status !== "completed" &&
                selected.status !== "cancelled" && (
                  <Button
                    color="danger"
                    outline
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () => cancelOrder(orgId, selected.id),
                        "Đã huỷ lệnh sản xuất."
                      )
                    }
                  >
                    Huỷ lệnh
                  </Button>
                )}
            </div>
          </React.Fragment>
        )}
      </DetailModal>

      <CrudFormModal
        isOpen={qcOpen && !!selected}
        title="Ghi nhận kiểm tra chất lượng"
        fields={[
          {
            name: "criteria",
            label: "Tiêu chí kiểm tra",
            type: "textarea",
            required: true,
            placeholder: "Ngoại quan:đạt",
            helpText:
              "Mỗi dòng một tiêu chí theo dạng Tên:đạt hoặc Tên:không đạt.",
            validate: v =>
              v
                .split("\n")
                .filter(l => l.trim())
                .every(l => /^.+:(đạt|không đạt)$/i.test(l.trim()))
                ? null
                : "Mỗi dòng cần dạng Tên:đạt hoặc Tên:không đạt.",
          },
          {
            name: "checkedBy",
            label: "Người kiểm tra",
            placeholder: "Tên nhân viên kiểm tra",
          },
        ]}
        initialValues={{
          criteria: "Ngoại quan:đạt\nTrọng lượng:đạt",
          checkedBy: "",
        }}
        submitLabel="Ghi nhận"
        onClose={() => setQcOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          await recordQc(orgId, selected.id, {
            criteria: str(values.criteria)
              .split("\n")
              .map(l => l.trim())
              .filter(Boolean)
              .map(l => {
                const [name, result] = l.split(":");
                return {
                  name: (name ?? "").trim(),
                  result: /không/i.test(result ?? "")
                    ? ("fail" as const)
                    : ("pass" as const),
                };
              }),
            checkedBy: str(values.checkedBy) || undefined,
          });
          setSelected(await getOrder(orgId, selected.id));
          notifySuccess("Đã ghi nhận kết quả kiểm tra chất lượng.");
          await load();
        }}
      />
      <CrudFormModal
        isOpen={completeOpen && !!selected}
        title="Hoàn thành lệnh sản xuất"
        fields={[
          {
            name: "producedQuantity",
            label: "Số lượng thực tế sản xuất",
            type: "number",
            required: true,
            min: 0,
            step: "1",
            helpText: selected
              ? `Kế hoạch: ${fmtNum(selected.plannedQuantity)}`
              : undefined,
          },
        ]}
        initialValues={{
          producedQuantity: selected ? String(selected.plannedQuantity) : "",
        }}
        submitLabel="Hoàn thành"
        onClose={() => setCompleteOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          const updated = await completeOrder(
            orgId,
            selected.id,
            num(values.producedQuantity)
          );
          setSelected(updated);
          notifySuccess("Đã hoàn thành lệnh, thành phẩm đã nhập kho.");
          await load();
        }}
      />
    </React.Fragment>
  );
};

const BomsView = () => {
  const orgId = useOrgId(manufacturingOrgId);
  const [boms, setBoms] = useState<Bom[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [editing, setEditing] = useState<Bom | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Bom | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listBoms(orgId, {}, 1, 200);
      setBoms(newest(page.items));
      setTotal(page.total);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được định mức nguyên liệu."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = boms.filter(b =>
    matches(q, b.productSku, b.lines.map(l => l.sku).join(" "))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng định mức",
            value: fmtNum(total),
            icon: "ri-list-settings-line",
            color: "primary",
          },
          {
            label: "Đang dùng",
            value: fmtNum(boms.filter(b => b.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: "Dòng nguyên liệu",
            value: fmtNum(boms.reduce((s, b) => s + b.lines.length, 0)),
            icon: "ri-stack-line",
            color: "info",
          },
          {
            label: "Cập nhật gần nhất",
            value: boms[0] ? fmtTime(boms[0].updatedAt) : "—",
            icon: "ri-time-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<Bom>
        title="Định mức nguyên liệu"
        columns={[
          {
            key: "sku",
            header: "Sản phẩm",
            render: b => <span className="fw-medium">{b.productSku}</span>,
          },
          {
            key: "lines",
            header: "Nguyên liệu cho 1 thành phẩm",
            render: b =>
              b.lines.map(l => `${l.sku} ×${fmtNum(l.quantity)}`).join(", "),
          },
          {
            key: "active",
            header: "Trạng thái",
            render: b => (
              <StatusBadge color={b.active ? "success" : "secondary"}>
                {b.active ? "Đang dùng" : "Ngừng dùng"}
              </StatusBadge>
            ),
          },
          {
            key: "updated",
            header: "Cập nhật",
            render: b => fmtTime(b.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: b => (
              <CrudRowActions
                actions={[
                  {
                    label: "Xem chi tiết",
                    icon: "ri-eye-line",
                    onClick: () => setSelected(b),
                  },
                  {
                    label: "Sửa định mức",
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(b);
                      setFormOpen(true);
                    },
                  },
                ]}
              />
            ),
          },
        ]}
        rows={pageSlice(filtered, pageNum)}
        rowKey={b => b.id}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Tìm sản phẩm, nguyên liệu…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm định mức"
        emptyTitle="Chưa có định mức nguyên liệu"
        emptyHint="Thêm định mức để tạo được lệnh sản xuất."
        onRowClick={setSelected}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing
            ? `Sửa định mức ${editing.productSku}`
            : "Thêm định mức nguyên liệu"
        }
        fields={[
          {
            name: "productSku",
            label: "Mã sản phẩm",
            required: true,
            placeholder: "CHA-CA-500G",
            disabled: !!editing,
            pattern: CODE_RE,
            patternMessage: "Mã sản phẩm chỉ gồm chữ, số và dấu - _ . /",
            helpText: editing
              ? undefined
              : "Mỗi sản phẩm có một định mức đang hiệu lực.",
          },
          linesField,
        ]}
        initialValues={{
          productSku: editing?.productSku ?? "",
          lines: editing
            ? editing.lines.map(l => `${l.sku}:${l.quantity}`).join("\n")
            : "",
        }}
        submitLabel="Lưu định mức"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const lines = parseLines(str(values.lines));
          if (!lines) throw new Error("Dòng nguyên liệu chưa đúng định dạng.");
          await upsertBom(orgId, str(values.productSku).toUpperCase(), lines);
          notifySuccess("Đã lưu định mức nguyên liệu.");
          await load();
        }}
      />
      <DetailModal
        title={selected ? `Định mức ${selected.productSku}` : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Sản phẩm", selected.productSku],
                ["Trạng thái", selected.active ? "Đang dùng" : "Ngừng dùng"],
                ["Cập nhật", fmtTime(selected.updatedAt)],
                ["Số dòng nguyên liệu", fmtNum(selected.lines.length)],
              ]
            : []
        }
      >
        {selected && (
          <ul className="mt-2">
            {selected.lines.map(l => (
              <li key={l.sku}>
                {l.sku} ×{fmtNum(l.quantity)} cho 1 thành phẩm
              </li>
            ))}
          </ul>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

const ManufacturingSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    orders: "Lệnh sản xuất & chất lượng",
    boms: "Định mức nguyên liệu",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? "Sản xuất & chất lượng"}
          pageTitle="Sản xuất & chất lượng"
        />
        {section === "orders" && <OrdersView />}
        {section === "boms" && <BomsView />}
      </div>
    </div>
  );
};

export default ManufacturingSection;
