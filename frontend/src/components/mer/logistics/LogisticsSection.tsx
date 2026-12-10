"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import ReactApexChart from "react-apexcharts";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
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
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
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
import { listWarehouses, type Warehouse } from "@/lib/mer/inventory";
import {
  bulkDispatch,
  cancelShipment,
  createCarrier,
  createCarrierService,
  createCodReconciliation,
  createLabelBatch,
  createPromise,
  createRateTable,
  createRoutingRule,
  createShipment,
  deleteCarrier,
  deleteRoutingRule,
  getTracking,
  listCarriers,
  listCodReconciliations,
  listRoutingRules,
  listShipments,
  logisticsOrgId,
  quoteRates,
  resolveCodReconciliation,
  updateCarrier,
  updateRoutingRule,
  type Carrier,
  type CarrierService,
  type CodReconciliation,
  type DeliveryPromise,
  type LabelBatch,
  type RateQuoteResult,
  type RateTable,
  type Shipment,
  type ShipmentSourceType,
  type TrackingView,
  type WarehouseRoutingRule,
} from "@/lib/mer/logistics";

// Vận chuyển & giao vận — giao diện Velzon: KPI + biểu đồ vận đơn
// thật, bảng dùng chung (tự tìm kiếm, mới → cũ), popup tạo/sửa hãng,
// vận đơn, bảng giá, cam kết, quy tắc chọn kho; đối soát tiền thu
// chọn vận đơn theo số vận đơn; hành trình giao dạng dòng thời gian.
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

const STATUS_LABEL: Record<Shipment["status"], string> = {
  created: "Mới tạo",
  dispatched: "Đã bàn giao hãng",
  "in-transit": "Đang vận chuyển",
  "out-for-delivery": "Đang giao tới khách",
  delivered: "Đã giao",
  failed: "Giao thất bại",
  returned: "Đã hoàn về",
  cancelled: "Đã huỷ",
};
const STATUS_COLOR: Record<Shipment["status"], CrudBadgeColor> = {
  created: "secondary",
  dispatched: "info",
  "in-transit": "primary",
  "out-for-delivery": "warning",
  delivered: "success",
  failed: "danger",
  returned: "warning",
  cancelled: "dark",
};
const SOURCE_LABEL: Record<ShipmentSourceType, string> = {
  "pos-order": "Đơn tại quầy",
  "omni-order": "Đơn đa kênh",
  manual: "Tạo thủ công",
};

function useCarriers(orgId: string) {
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setCarriers(newest(await listCarriers(orgId)));
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được hãng vận chuyển."));
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);
  return { carriers, error, load };
}
const carrierOptions = (
  carriers: Carrier[],
  placeholder = "— Chọn hãng vận chuyển —"
) => [
  { value: "", label: placeholder },
  ...carriers
    .filter(c => c.active)
    .map(c => ({ value: c.id, label: `${c.name} (${c.code})` })),
];
const carrierName = (carriers: Carrier[], id?: string) =>
  id
    ? (carriers.find(c => c.id === id)?.name ?? "Hãng vận chuyển")
    : "Chưa chọn hãng";

function useShipments(orgId: string) {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listShipments(orgId, {}, 1, 200);
      setShipments(newest(page.items));
      setTotal(page.total);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được vận đơn."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);
  return { shipments, total, loading, error, load };
}

// ── Vận đơn ──────────────────────────────────────────────────────────────────
const ShipmentsView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const { shipments, total, loading, error, load } = useShipments(orgId);
  const { carriers } = useCarriers(orgId);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Shipment | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listWarehouses(orgId)
      .then(setWarehouses)
      .catch(() => setWarehouses([]));
  }, [orgId]);

  const filtered = shipments.filter(
    s =>
      (!status || s.status === status) &&
      matches(
        q,
        s.number,
        s.trackingCode,
        s.address,
        s.zone,
        carrierName(carriers, s.carrierId),
        STATUS_LABEL[s.status]
      )
  );
  const codPending = shipments
    .filter(s => s.status === "delivered")
    .reduce((sum, s) => sum + s.codAmount, 0);

  const dispatchChosen = async () => {
    if (chosen.length === 0) return;
    setBusy(true);
    try {
      const done = await bulkDispatch(orgId, chosen);
      notifySuccess(`Đã bàn giao ${done.length} vận đơn cho hãng vận chuyển.`);
      setChosen([]);
      await load();
    } catch (e) {
      notifyError(e, "Không bàn giao được các vận đơn đã chọn.");
    } finally {
      setBusy(false);
    }
  };

  const fields: CrudField[] = [
    {
      name: "sourceType",
      label: "Nguồn đơn",
      type: "select",
      required: true,
      col: 6,
      options: Object.entries(SOURCE_LABEL).map(([value, label]) => ({
        value,
        label,
      })),
    },
    {
      name: "sourceId",
      label: "Mã đơn hàng",
      col: 6,
      placeholder: "Mã đơn cần giao (nếu có)",
    },
    {
      name: "carrierId",
      label: "Hãng vận chuyển",
      type: "select",
      col: 6,
      options: carrierOptions(carriers, "— Chưa chọn hãng —"),
    },
    {
      name: "warehouseId",
      label: "Kho xuất hàng",
      type: "select",
      col: 6,
      options: [
        { value: "", label: "— Chưa chọn kho —" },
        ...warehouses
          .filter(w => w.active)
          .map(w => ({ value: w.id, label: `${w.code} · ${w.name}` })),
      ],
      helpText:
        warehouses.length === 0 ? "Chưa tải được danh sách kho." : undefined,
    },
    {
      name: "zone",
      label: "Khu vực giao",
      required: true,
      col: 4,
      placeholder: "Ví dụ: miền-nam",
    },
    {
      name: "distanceKm",
      label: "Khoảng cách (km)",
      type: "number",
      col: 4,
      min: 0,
      step: "0.1",
    },
    {
      name: "weightGrams",
      label: "Cân nặng (gram)",
      type: "number",
      col: 4,
      min: 0,
      step: "1",
    },
    {
      name: "shippingFee",
      label: "Cước phí (đồng)",
      type: "number",
      col: 4,
      min: 0,
      step: "1000",
    },
    {
      name: "codAmount",
      label: "Tiền thu khi giao (đồng)",
      type: "number",
      col: 4,
      min: 0,
      step: "1000",
    },
    { name: "bulky", label: "Hàng cồng kềnh", type: "checkbox", col: 4 },
    {
      name: "address",
      label: "Địa chỉ giao",
      required: true,
      placeholder: "Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành",
    },
    {
      name: "lines",
      label: "Hàng trong kiện",
      type: "textarea",
      placeholder: "SKU-001:2",
      helpText:
        "Mỗi dòng một mặt hàng theo dạng Mã hàng:số lượng. Để trống nếu không cần chi tiết.",
      validate: v =>
        !v.trim() ||
        v
          .split("\n")
          .filter(l => l.trim())
          .every(l => {
            const [sku, qty] = l.split(":");
            return CODE_RE.test((sku ?? "").trim()) && Number(qty) > 0;
          })
          ? null
          : "Mỗi dòng cần dạng Mã hàng:số lượng lớn hơn 0.",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng vận đơn",
            value: fmtNum(total),
            icon: "ri-truck-line",
            color: "primary",
          },
          {
            label: "Đang vận chuyển",
            value: fmtNum(
              shipments.filter(s =>
                ["dispatched", "in-transit", "out-for-delivery"].includes(
                  s.status
                )
              ).length
            ),
            icon: "ri-route-line",
            color: "info",
          },
          {
            label: "Đã giao",
            value: fmtNum(
              shipments.filter(s => s.status === "delivered").length
            ),
            icon: "ri-checkbox-circle-line",
            color: "success",
          },
          {
            label: "Tiền thu từ vận đơn đã giao",
            value: fmtVnd(codPending),
            icon: "ri-money-dollar-circle-line",
            color: "warning",
            hint: "Đối soát với hãng ở mục đối soát tiền thu",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Vận đơn theo trạng thái"
            data={(Object.keys(STATUS_LABEL) as Shipment["status"][]).map(
              s => ({
                label: STATUS_LABEL[s],
                value: shipments.filter(x => x.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<Shipment>
            title="Vận đơn"
            columns={[
              {
                key: "choose",
                header: "",
                render: s =>
                  s.status === "created" ? (
                    <Input
                      type="checkbox"
                      checked={chosen.includes(s.id)}
                      onClick={e => e.stopPropagation()}
                      onChange={e =>
                        setChosen(prev =>
                          e.target.checked
                            ? [...prev, s.id]
                            : prev.filter(id => id !== s.id)
                        )
                      }
                    />
                  ) : null,
              },
              {
                key: "number",
                header: "Số vận đơn",
                render: s => (
                  <div>
                    <div className="fw-medium">{s.number}</div>
                    <div className="text-muted fs-12">
                      {s.trackingCode ?? "Chưa có mã của hãng"} ·{" "}
                      {fmtTime(s.createdAt)}
                    </div>
                  </div>
                ),
              },
              {
                key: "carrier",
                header: "Hãng",
                render: s => carrierName(carriers, s.carrierId),
              },
              {
                key: "address",
                header: "Địa chỉ giao",
                render: s => s.address,
              },
              {
                key: "money",
                header: "Cước / tiền thu",
                render: s => (
                  <div>
                    <div>{fmtVnd(s.actualFee ?? s.shippingFee)}</div>
                    <div className="text-muted fs-12">
                      Thu khi giao: {fmtVnd(s.codAmount)}
                    </div>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Trạng thái",
                render: s => (
                  <StatusBadge color={STATUS_COLOR[s.status]}>
                    {STATUS_LABEL[s.status]}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "",
                render: s => (
                  <CrudRowActions
                    actions={[
                      {
                        label: "Xem chi tiết",
                        icon: "ri-eye-line",
                        onClick: () => setSelected(s),
                      },
                      {
                        label: "Huỷ vận đơn",
                        icon: "ri-close-circle-line",
                        color: "danger",
                        hidden:
                          s.status !== "created" && s.status !== "dispatched",
                        onClick: async () => {
                          try {
                            setSelected(await cancelShipment(orgId, s.id));
                            notifySuccess(`Đã huỷ vận đơn ${s.number}.`);
                            await load();
                          } catch (e) {
                            notifyError(e, "Không huỷ được vận đơn.");
                          }
                        },
                      },
                    ]}
                  />
                ),
              },
            ]}
            rows={pageSlice(filtered, pageNum)}
            rowKey={s => s.id}
            loading={loading}
            total={filtered.length}
            page={pageNum}
            pageSize={PAGE_SIZE}
            onPageChange={setPageNum}
            searchValue={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Tìm số vận đơn, địa chỉ, hãng…"
            onAdd={() => setFormOpen(true)}
            addLabel="Tạo vận đơn"
            toolbar={
              <React.Fragment>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 200 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Input>
                <Button
                  color="light"
                  disabled={busy || chosen.length === 0}
                  onClick={() => void dispatchChosen()}
                >
                  Bàn giao đã chọn ({chosen.length})
                </Button>
              </React.Fragment>
            }
            emptyTitle="Chưa có vận đơn"
            emptyHint="Tạo vận đơn đầu tiên để giao hàng qua hãng vận chuyển."
            onRowClick={setSelected}
            selectedKey={selected?.id}
          />
        </Col>
      </Row>

      <CrudFormModal
        isOpen={formOpen}
        title="Tạo vận đơn"
        size="lg"
        fields={fields}
        initialValues={{
          sourceType: "manual",
          sourceId: "",
          carrierId: "",
          warehouseId: "",
          zone: "",
          distanceKm: "0",
          weightGrams: "500",
          shippingFee: "0",
          codAmount: "0",
          bulky: false,
          address: "",
          lines: "",
        }}
        submitLabel="Tạo vận đơn"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const created = await createShipment(orgId, {
            sourceType: str(values.sourceType) as ShipmentSourceType,
            sourceId: str(values.sourceId) || undefined,
            carrierId: str(values.carrierId) || undefined,
            warehouseId: str(values.warehouseId) || undefined,
            zone: str(values.zone),
            distanceKm: num(values.distanceKm),
            weightGrams: num(values.weightGrams),
            shippingFee: num(values.shippingFee),
            codAmount: num(values.codAmount),
            bulky: values.bulky === true,
            address: str(values.address),
            lines: str(values.lines)
              ? str(values.lines)
                  .split("\n")
                  .map(l => l.trim())
                  .filter(Boolean)
                  .map(l => {
                    const [sku, qty] = l.split(":");
                    return { sku: (sku ?? "").trim(), quantity: Number(qty) };
                  })
              : undefined,
          });
          notifySuccess(`Đã tạo vận đơn ${created.number}.`);
          setSelected(created);
          await load();
        }}
      />
      <DetailModal
        title={selected ? `Vận đơn ${selected.number}` : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [
                  "Trạng thái",
                  <StatusBadge color={STATUS_COLOR[selected.status]}>
                    {STATUS_LABEL[selected.status]}
                  </StatusBadge>,
                ],
                ["Mã của hãng", selected.trackingCode ?? "Chưa có"],
                ["Hãng vận chuyển", carrierName(carriers, selected.carrierId)],
                ["Nguồn đơn", SOURCE_LABEL[selected.sourceType]],
                ["Địa chỉ giao", selected.address],
                ["Khu vực giao", selected.zone],
                ["Khoảng cách", `${fmtNum(selected.distanceKm)} km`],
                [
                  "Cân nặng",
                  `${fmtNum(selected.weightGrams)} gram${selected.bulky ? " · cồng kềnh" : ""}`,
                ],
                [
                  "Cước phí",
                  fmtVnd(selected.actualFee ?? selected.shippingFee),
                ],
                ["Tiền thu khi giao", fmtVnd(selected.codAmount)],
                ["Bàn giao hãng lúc", fmtTime(selected.dispatchedAt)],
                ["Giao xong lúc", fmtTime(selected.deliveredAt)],
                ["Sự cố", selected.exceptionReason ?? "—"],
              ]
            : []
        }
      >
        {selected && selected.lines.length > 0 && (
          <React.Fragment>
            <h6 className="mt-3">Hàng trong kiện</h6>
            <ul>
              {selected.lines.map(l => (
                <li key={l.sku}>
                  {l.sku} ×{fmtNum(l.quantity)}
                </li>
              ))}
            </ul>
          </React.Fragment>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Hành trình giao hàng ─────────────────────────────────────────────────────
const TrackingView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const { shipments, loading, error } = useShipments(orgId);
  const { carriers } = useCarriers(orgId);
  const [shipmentId, setShipmentId] = useState("");
  const [tracking, setTracking] = useState<TrackingView | null>(null);
  const [busy, setBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();

  const lookup = async (id: string) => {
    if (!id) return;
    setBusy(true);
    setLookupError(null);
    try {
      setTracking(await getTracking(orgId, id));
    } catch (e) {
      setTracking(null);
      setLookupError(errText(e, "Không tải được hành trình của vận đơn."));
    } finally {
      setBusy(false);
    }
  };

  const filtered = shipments.filter(s =>
    matches(q, s.number, s.trackingCode, s.address, STATUS_LABEL[s.status])
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error ?? lookupError} />
      <KpiRow
        items={[
          {
            label: "Vận đơn đang theo dõi",
            value: fmtNum(shipments.length),
            icon: "ri-route-line",
            color: "primary",
          },
          {
            label: "Đang giao tới khách",
            value: fmtNum(
              shipments.filter(s => s.status === "out-for-delivery").length
            ),
            icon: "ri-e-bike-2-line",
            color: "warning",
          },
          {
            label: "Đã giao",
            value: fmtNum(
              shipments.filter(s => s.status === "delivered").length
            ),
            icon: "ri-checkbox-circle-line",
            color: "success",
          },
          {
            label: "Giao thất bại / hoàn về",
            value: fmtNum(
              shipments.filter(
                s => s.status === "failed" || s.status === "returned"
              ).length
            ),
            icon: "ri-error-warning-line",
            color: "danger",
          },
        ]}
      />
      <Row>
        <Col xl={7}>
          <CrudDataTable<Shipment>
            title="Chọn vận đơn để xem hành trình"
            columns={[
              {
                key: "number",
                header: "Số vận đơn",
                render: s => <span className="fw-medium">{s.number}</span>,
              },
              {
                key: "carrier",
                header: "Hãng",
                render: s => carrierName(carriers, s.carrierId),
              },
              {
                key: "address",
                header: "Địa chỉ giao",
                render: s => s.address,
              },
              {
                key: "status",
                header: "Trạng thái",
                render: s => (
                  <StatusBadge color={STATUS_COLOR[s.status]}>
                    {STATUS_LABEL[s.status]}
                  </StatusBadge>
                ),
              },
            ]}
            rows={pageSlice(filtered, pageNum)}
            rowKey={s => s.id}
            loading={loading}
            total={filtered.length}
            page={pageNum}
            pageSize={PAGE_SIZE}
            onPageChange={setPageNum}
            searchValue={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Tìm số vận đơn, địa chỉ…"
            emptyTitle="Chưa có vận đơn"
            emptyHint="Tạo vận đơn trước để theo dõi hành trình giao hàng."
            onRowClick={s => {
              setShipmentId(s.id);
              void lookup(s.id);
            }}
            selectedKey={shipmentId || null}
          />
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Hành trình giao hàng</h5>
              {busy && <Spinner size="sm" />}
              {!busy && !tracking && (
                <p className="text-muted mb-0">
                  Chọn một vận đơn bên trái để xem các mốc hành trình.
                </p>
              )}
              {tracking && (
                <React.Fragment>
                  <p className="mb-3">
                    <strong>{tracking.shipment.number}</strong>{" "}
                    <StatusBadge color={STATUS_COLOR[tracking.shipment.status]}>
                      {STATUS_LABEL[tracking.shipment.status]}
                    </StatusBadge>
                    <span className="text-muted d-block fs-13 mt-1">
                      {carrierName(carriers, tracking.shipment.carrierId)} ·{" "}
                      {tracking.shipment.address}
                    </span>
                  </p>
                  {tracking.events.length === 0 ? (
                    <p className="text-muted mb-0">
                      Chưa có mốc hành trình nào.
                    </p>
                  ) : (
                    <div className="border-start ps-3 ms-2">
                      {[...tracking.events]
                        .sort((a, b) => b.occurredAt - a.occurredAt)
                        .map(ev => (
                          <div key={ev.id} className="position-relative pb-3">
                            <span
                              className="position-absolute rounded-circle bg-primary"
                              style={{
                                width: 10,
                                height: 10,
                                left: -21,
                                top: 5,
                              }}
                            ></span>
                            <div className="fw-medium">
                              {STATUS_LABEL[ev.status]}
                            </div>
                            <div className="text-muted fs-12">
                              {fmtTime(ev.occurredAt)}
                            </div>
                            {ev.note && <div className="fs-13">{ev.note}</div>}
                          </div>
                        ))}
                    </div>
                  )}
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

// ── Hãng vận chuyển & dịch vụ ────────────────────────────────────────────────
const CarriersView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const { carriers, error, load } = useCarriers(orgId);
  const [services, setServices] = useState<CarrierService[]>([]);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [editing, setEditing] = useState<Carrier | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [serviceFor, setServiceFor] = useState<Carrier | null>(null);
  const [deleting, setDeleting] = useState<Carrier | null>(null);
  const [selected, setSelected] = useState<Carrier | null>(null);

  const filtered = carriers.filter(c => matches(q, c.code, c.name));

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Hãng vận chuyển",
            value: fmtNum(carriers.length),
            icon: "ri-truck-line",
            color: "primary",
          },
          {
            label: "Đang dùng",
            value: fmtNum(carriers.filter(c => c.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: "Ngừng dùng",
            value: fmtNum(carriers.filter(c => !c.active).length),
            icon: "ri-pause-circle-line",
            color: "warning",
          },
          {
            label: "Dịch vụ vừa thêm",
            value: fmtNum(services.length),
            icon: "ri-service-line",
            color: "info",
            hint: "Trong phiên làm việc này",
          },
        ]}
      />
      <CrudDataTable<Carrier>
        title="Hãng vận chuyển"
        columns={[
          {
            key: "code",
            header: "Mã hãng",
            render: c => <span className="fw-medium">{c.code}</span>,
          },
          { key: "name", header: "Tên hãng", render: c => c.name },
          {
            key: "active",
            header: "Trạng thái",
            render: c => (
              <StatusBadge color={c.active ? "success" : "secondary"}>
                {c.active ? "Đang dùng" : "Ngừng dùng"}
              </StatusBadge>
            ),
          },
          {
            key: "updated",
            header: "Cập nhật",
            render: c => fmtTime(c.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: "Xem chi tiết",
                    icon: "ri-eye-line",
                    onClick: () => setSelected(c),
                  },
                  {
                    label: "Sửa hãng",
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(c);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: "Thêm dịch vụ giao",
                    icon: "ri-add-circle-line",
                    onClick: () => setServiceFor(c),
                  },
                  {
                    label: "Xoá hãng",
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    onClick: () => setDeleting(c),
                  },
                ]}
              />
            ),
          },
        ]}
        rows={pageSlice(filtered, pageNum)}
        rowKey={c => c.id}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Tìm mã, tên hãng…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm hãng"
        emptyTitle="Chưa có hãng vận chuyển"
        emptyHint="Thêm hãng để tạo vận đơn và báo giá cước."
        onRowClick={setSelected}
      />
      {services.length > 0 && (
        <CrudDataTable<CarrierService>
          title="Dịch vụ giao vừa thêm trong phiên này"
          columns={[
            {
              key: "carrier",
              header: "Hãng",
              render: s => carrierName(carriers, s.carrierId),
            },
            { key: "code", header: "Mã dịch vụ", render: s => s.code },
            { key: "name", header: "Tên dịch vụ", render: s => s.name },
            {
              key: "hours",
              header: "Thời gian dự kiến",
              render: s => `${fmtNum(s.estimatedTransitHours)} giờ`,
            },
          ]}
          rows={services}
          rowKey={s => s.id}
          total={services.length}
          page={1}
          pageSize={PAGE_SIZE}
        />
      )}
      <CrudFormModal
        isOpen={formOpen}
        title={editing ? `Sửa hãng ${editing.name}` : "Thêm hãng vận chuyển"}
        fields={[
          {
            name: "code",
            label: "Mã hãng",
            required: true,
            col: 6,
            placeholder: "Ví dụ: giao-nhanh",
            disabled: !!editing,
            pattern: /^[a-z0-9][a-z0-9-]*$/,
            patternMessage: "Mã hãng chỉ gồm chữ thường, số và dấu gạch ngang.",
          },
          {
            name: "name",
            label: "Tên hãng",
            required: true,
            col: 6,
            placeholder: "Tên hãng vận chuyển",
          },
          ...(editing
            ? [
                {
                  name: "active",
                  label: "Đang dùng",
                  type: "checkbox" as const,
                },
              ]
            : []),
        ]}
        initialValues={{
          code: editing?.code ?? "",
          name: editing?.name ?? "",
          active: editing?.active ?? true,
        }}
        submitLabel="Lưu hãng"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateCarrier(orgId, editing.id, {
              name: str(values.name),
              active: values.active === true,
            });
            notifySuccess("Đã cập nhật hãng vận chuyển.");
          } else {
            await createCarrier(orgId, {
              code: str(values.code),
              name: str(values.name),
            });
            notifySuccess("Đã thêm hãng vận chuyển.");
          }
          await load();
        }}
      />
      <CrudFormModal
        isOpen={!!serviceFor}
        title={
          serviceFor
            ? `Thêm dịch vụ cho ${serviceFor.name}`
            : "Thêm dịch vụ giao"
        }
        fields={[
          {
            name: "code",
            label: "Mã dịch vụ",
            required: true,
            col: 6,
            placeholder: "Ví dụ: giao-nhanh",
            pattern: /^[a-z0-9][a-z0-9-]*$/,
            patternMessage:
              "Mã dịch vụ chỉ gồm chữ thường, số và dấu gạch ngang.",
          },
          {
            name: "name",
            label: "Tên dịch vụ",
            required: true,
            col: 6,
            placeholder: "Ví dụ: Giao nhanh",
          },
          {
            name: "estimatedTransitHours",
            label: "Thời gian vận chuyển dự kiến (giờ)",
            type: "number",
            required: true,
            col: 6,
            min: 1,
            step: "1",
          },
        ]}
        initialValues={{ code: "", name: "", estimatedTransitHours: "24" }}
        submitLabel="Thêm dịch vụ"
        onClose={() => setServiceFor(null)}
        onSubmit={async values => {
          if (!serviceFor) return;
          const created = await createCarrierService(orgId, serviceFor.id, {
            code: str(values.code),
            name: str(values.name),
            estimatedTransitHours: num(values.estimatedTransitHours),
          });
          setServices(prev => [created, ...prev]);
          notifySuccess(`Đã thêm dịch vụ ${created.name}.`);
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title="Xoá hãng vận chuyển?"
        message={
          deleting ? `Hãng “${deleting.name}” sẽ bị xoá khỏi danh sách.` : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteCarrier(orgId, deleting.id);
          notifySuccess("Đã xoá hãng vận chuyển.");
          await load();
        }}
      />
      <DetailModal
        title={selected?.name ?? null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Mã hãng", selected.code],
                ["Tên hãng", selected.name],
                ["Trạng thái", selected.active ? "Đang dùng" : "Ngừng dùng"],
                ["Cập nhật", fmtTime(selected.updatedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Bảng giá cước (dòng vừa tạo trong phiên) ─────────────────────────────────
const RateTablesView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const { carriers, error } = useCarriers(orgId);
  const [rows, setRows] = useState<RateTable[]>([]);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const filtered = rows.filter(r =>
    matches(q, carrierName(carriers, r.carrierId), r.zone)
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Alert color="info" className="py-2">
        Bảng dưới đây hiển thị các dòng giá vừa tạo trong phiên làm việc này.
        Dùng mục báo giá cước để kiểm tra cước theo bảng giá đã lưu.
      </Alert>
      <CrudDataTable<RateTable>
        title="Bảng giá cước vận chuyển"
        columns={[
          {
            key: "carrier",
            header: "Hãng",
            render: r => carrierName(carriers, r.carrierId),
          },
          { key: "zone", header: "Khu vực", render: r => r.zone },
          {
            key: "distance",
            header: "Khoảng cách",
            render: r =>
              `${fmtNum(r.minDistanceKm)} – ${fmtNum(r.maxDistanceKm)} km`,
          },
          {
            key: "weight",
            header: "Cân nặng",
            render: r =>
              `${fmtNum(r.minWeightGrams)} – ${fmtNum(r.maxWeightGrams)} gram`,
          },
          { key: "fee", header: "Phí gốc", render: r => fmtVnd(r.baseFee) },
          {
            key: "extra",
            header: "Phí cộng thêm",
            render: r => `${fmtVnd(r.perKmFee)}/km · ${fmtVnd(r.perKgFee)}/kg`,
          },
        ]}
        rows={pageSlice(filtered, pageNum)}
        rowKey={r => r.id}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Tìm hãng, khu vực…"
        onAdd={() => setFormOpen(true)}
        addLabel="Thêm dòng giá"
        emptyTitle="Chưa tạo dòng giá trong phiên này"
        emptyHint="Thêm dòng giá theo hãng, khu vực, khoảng cách và cân nặng."
      />
      <CrudFormModal
        isOpen={formOpen}
        title="Thêm dòng giá cước"
        size="lg"
        fields={[
          {
            name: "carrierId",
            label: "Hãng vận chuyển",
            type: "select",
            required: true,
            col: 6,
            options: carrierOptions(carriers),
            validate: v => (v ? null : "Vui lòng chọn hãng vận chuyển."),
          },
          {
            name: "zone",
            label: "Khu vực giao",
            required: true,
            col: 6,
            placeholder: "Ví dụ: miền-nam",
          },
          {
            name: "minDistanceKm",
            label: "Khoảng cách từ (km)",
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "0.1",
          },
          {
            name: "maxDistanceKm",
            label: "Đến (km)",
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "0.1",
            validate: (v, values) =>
              Number(v) >= Number(values.minDistanceKm)
                ? null
                : "Khoảng cách đến cần lớn hơn hoặc bằng khoảng cách từ.",
          },
          {
            name: "minWeightGrams",
            label: "Cân nặng từ (gram)",
            type: "number",
            col: 3,
            min: 0,
            step: "1",
          },
          {
            name: "maxWeightGrams",
            label: "Đến (gram)",
            type: "number",
            col: 3,
            min: 0,
            step: "1",
            validate: (v, values) =>
              !v || Number(v) >= Number(values.minWeightGrams || 0)
                ? null
                : "Cân nặng đến cần lớn hơn hoặc bằng cân nặng từ.",
          },
          {
            name: "baseFee",
            label: "Phí gốc (đồng)",
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "1000",
          },
          {
            name: "perKmFee",
            label: "Phí mỗi km (đồng)",
            type: "number",
            col: 3,
            min: 0,
            step: "500",
          },
          {
            name: "perKgFee",
            label: "Phí mỗi kg (đồng)",
            type: "number",
            col: 3,
            min: 0,
            step: "500",
          },
          {
            name: "bulkySurcharge",
            label: "Phụ phí cồng kềnh (đồng)",
            type: "number",
            col: 3,
            min: 0,
            step: "1000",
          },
        ]}
        initialValues={{
          carrierId: "",
          zone: "",
          minDistanceKm: "0",
          maxDistanceKm: "10",
          minWeightGrams: "0",
          maxWeightGrams: "5000",
          baseFee: "",
          perKmFee: "0",
          perKgFee: "0",
          bulkySurcharge: "0",
        }}
        submitLabel="Lưu dòng giá"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const created = await createRateTable(orgId, {
            carrierId: str(values.carrierId),
            zone: str(values.zone),
            minDistanceKm: num(values.minDistanceKm),
            maxDistanceKm: num(values.maxDistanceKm),
            minWeightGrams: num(values.minWeightGrams),
            maxWeightGrams: optNum(values.maxWeightGrams),
            baseFee: num(values.baseFee),
            perKmFee: num(values.perKmFee),
            perKgFee: num(values.perKgFee),
            bulkySurcharge: num(values.bulkySurcharge),
          });
          setRows(prev => [created, ...prev]);
          notifySuccess("Đã lưu dòng giá cước.");
        }}
      />
    </React.Fragment>
  );
};

// ── Cam kết giao hàng (vừa tạo trong phiên) ──────────────────────────────────
const PromisesView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const { carriers, error } = useCarriers(orgId);
  const [rows, setRows] = useState<DeliveryPromise[]>([]);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const filtered = rows.filter(r =>
    matches(q, carrierName(carriers, r.carrierId), r.zone)
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Alert color="info" className="py-2">
        Bảng dưới đây hiển thị các cam kết vừa tạo trong phiên làm việc này. Cam
        kết hiển thị cho khách khi báo giá cước.
      </Alert>
      <CrudDataTable<DeliveryPromise>
        title="Cam kết thời gian giao"
        columns={[
          {
            key: "carrier",
            header: "Hãng",
            render: r => carrierName(carriers, r.carrierId),
          },
          { key: "zone", header: "Khu vực", render: r => r.zone },
          {
            key: "hours",
            header: "Khung cam kết",
            render: r => `${fmtNum(r.minHours)} – ${fmtNum(r.maxHours)} giờ`,
          },
          {
            key: "active",
            header: "Trạng thái",
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? "Đang áp dụng" : "Ngừng áp dụng"}
              </StatusBadge>
            ),
          },
        ]}
        rows={pageSlice(filtered, pageNum)}
        rowKey={r => r.id}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Tìm hãng, khu vực…"
        onAdd={() => setFormOpen(true)}
        addLabel="Thêm cam kết"
        emptyTitle="Chưa tạo cam kết trong phiên này"
        emptyHint="Thêm cam kết thời gian giao theo hãng và khu vực."
      />
      <CrudFormModal
        isOpen={formOpen}
        title="Thêm cam kết giao hàng"
        fields={[
          {
            name: "carrierId",
            label: "Hãng vận chuyển",
            type: "select",
            required: true,
            col: 6,
            options: carrierOptions(carriers),
            validate: v => (v ? null : "Vui lòng chọn hãng vận chuyển."),
          },
          {
            name: "zone",
            label: "Khu vực giao",
            required: true,
            col: 6,
            placeholder: "Ví dụ: miền-nam",
          },
          {
            name: "minHours",
            label: "Nhanh nhất (giờ)",
            type: "number",
            required: true,
            col: 6,
            min: 1,
            step: "1",
          },
          {
            name: "maxHours",
            label: "Chậm nhất (giờ)",
            type: "number",
            required: true,
            col: 6,
            min: 1,
            step: "1",
            validate: (v, values) =>
              Number(v) >= Number(values.minHours)
                ? null
                : "Thời gian chậm nhất cần lớn hơn hoặc bằng nhanh nhất.",
          },
        ]}
        initialValues={{
          carrierId: "",
          zone: "",
          minHours: "24",
          maxHours: "72",
        }}
        submitLabel="Lưu cam kết"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const created = await createPromise(orgId, {
            carrierId: str(values.carrierId),
            zone: str(values.zone),
            minHours: num(values.minHours),
            maxHours: num(values.maxHours),
          });
          setRows(prev => [created, ...prev]);
          notifySuccess("Đã lưu cam kết giao hàng.");
        }}
      />
    </React.Fragment>
  );
};

// ── Báo giá cước ─────────────────────────────────────────────────────────────
const RateQuotesView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const { carriers, error } = useCarriers(orgId);
  const [result, setResult] = useState<RateQuoteResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    zone: "",
    distanceKm: "10",
    weightGrams: "1000",
    orderValue: "",
    carrierId: "",
    bulky: false,
  });
  const [fieldError, setFieldError] = useState<string | null>(null);

  const quote = async () => {
    if (!form.zone.trim()) {
      setFieldError("Vui lòng nhập khu vực giao.");
      return;
    }
    if (!(Number(form.distanceKm) >= 0) || !(Number(form.weightGrams) > 0)) {
      setFieldError(
        "Khoảng cách và cân nặng cần là số hợp lệ, cân nặng lớn hơn 0."
      );
      return;
    }
    setBusy(true);
    setFieldError(null);
    try {
      setResult(
        await quoteRates(orgId, {
          zone: form.zone.trim(),
          distanceKm: Number(form.distanceKm),
          weightGrams: Number(form.weightGrams),
          orderValue: form.orderValue ? Number(form.orderValue) : undefined,
          carrierId: form.carrierId || undefined,
          bulky: form.bulky,
        })
      );
    } catch (e) {
      notifyError(e, "Không báo giá được cước vận chuyển.");
    } finally {
      setBusy(false);
    }
  };

  const quotes = result ? [...result.quotes].sort((a, b) => a.fee - b.fee) : [];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Thông tin kiện hàng</h5>
              {fieldError && (
                <Alert color="danger" className="py-2">
                  {fieldError}
                </Alert>
              )}
              <FormGroup className="mb-3">
                <Label>Khu vực giao *</Label>
                <Input
                  value={form.zone}
                  placeholder="Ví dụ: miền-nam"
                  invalid={!!fieldError && !form.zone.trim()}
                  onChange={e => setForm({ ...form, zone: e.target.value })}
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup className="mb-3">
                    <Label>Khoảng cách (km)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.1"
                      value={form.distanceKm}
                      onChange={e =>
                        setForm({ ...form, distanceKm: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-3">
                    <Label>Cân nặng (gram)</Label>
                    <Input
                      type="number"
                      min={1}
                      step="1"
                      value={form.weightGrams}
                      onChange={e =>
                        setForm({ ...form, weightGrams: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
              </Row>
              <FormGroup className="mb-3">
                <Label>Giá trị đơn hàng (đồng)</Label>
                <Input
                  type="number"
                  min={0}
                  step="1000"
                  value={form.orderValue}
                  placeholder="Để trống nếu không áp dụng"
                  onChange={e =>
                    setForm({ ...form, orderValue: e.target.value })
                  }
                />
              </FormGroup>
              <FormGroup className="mb-3">
                <Label>Giới hạn một hãng</Label>
                <Input
                  type="select"
                  value={form.carrierId}
                  onChange={e =>
                    setForm({ ...form, carrierId: e.target.value })
                  }
                >
                  <option value="">Tất cả hãng</option>
                  {carriers
                    .filter(c => c.active)
                    .map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </Input>
              </FormGroup>
              <FormGroup check className="mb-3">
                <Input
                  type="checkbox"
                  id="quote-bulky"
                  checked={form.bulky}
                  onChange={e => setForm({ ...form, bulky: e.target.checked })}
                />
                <Label check for="quote-bulky">
                  Hàng cồng kềnh
                </Label>
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() => void quote()}
              >
                {busy ? <Spinner size="sm" /> : "Báo giá cước"}
              </Button>
            </CardBody>
          </Card>
        </Col>
        <Col xl={8}>
          <CrudDataTable<(typeof quotes)[number]>
            title="Kết quả báo giá"
            columns={[
              {
                key: "carrier",
                header: "Hãng",
                render: quoteRow => quoteRow.carrierCode,
              },
              {
                key: "service",
                header: "Dịch vụ",
                render: quoteRow => quoteRow.serviceCode ?? "Tiêu chuẩn",
              },
              {
                key: "promise",
                header: "Cam kết giao",
                render: quoteRow =>
                  quoteRow.promiseMinHours !== undefined
                    ? `${fmtNum(quoteRow.promiseMinHours)} – ${fmtNum(quoteRow.promiseMaxHours)} giờ`
                    : quoteRow.estimatedTransitHours !== undefined
                      ? `Khoảng ${fmtNum(quoteRow.estimatedTransitHours)} giờ`
                      : "—",
              },
              {
                key: "fee",
                header: "Cước phí",
                render: quoteRow => (
                  <span className="fw-medium">
                    {fmtVnd(quoteRow.fee)}
                    {quotes[0] === quoteRow && (
                      <StatusBadge color="success">Rẻ nhất</StatusBadge>
                    )}
                  </span>
                ),
              },
            ]}
            rows={quotes}
            rowKey={quoteRow =>
              `${quoteRow.carrierId}-${quoteRow.serviceId ?? "standard"}-${quoteRow.rateTableId}`
            }
            total={quotes.length}
            page={1}
            pageSize={PAGE_SIZE}
            emptyTitle={
              result
                ? "Chưa có hãng nào báo giá cho khu vực này"
                : "Chưa báo giá"
            }
            emptyHint={
              result
                ? "Kiểm tra bảng giá cước và cam kết giao của các hãng."
                : "Nhập thông tin kiện hàng rồi bấm báo giá cước."
            }
          />
          {result?.platformFee && (
            <Alert color="info">
              Phí giao nội bộ tham khảo:{" "}
              <strong>{fmtVnd(result.platformFee.fee)}</strong>
              {result.platformFee.promisedHours !== undefined &&
                ` · cam kết ${fmtNum(result.platformFee.promisedHours)} giờ`}
            </Alert>
          )}
        </Col>
      </Row>
    </React.Fragment>
  );
};

// ── In nhãn vận đơn ──────────────────────────────────────────────────────────
const LabelBatchesView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const { shipments, loading, error } = useShipments(orgId);
  const { carriers } = useCarriers(orgId);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [chosen, setChosen] = useState<string[]>([]);
  const [batch, setBatch] = useState<LabelBatch | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = shipments.filter(s =>
    matches(q, s.number, s.trackingCode, s.address, STATUS_LABEL[s.status])
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={7}>
          <CrudDataTable<Shipment>
            title="Chọn vận đơn để in nhãn"
            columns={[
              {
                key: "choose",
                header: "",
                render: s => (
                  <Input
                    type="checkbox"
                    checked={chosen.includes(s.id)}
                    onClick={e => e.stopPropagation()}
                    onChange={e =>
                      setChosen(prev =>
                        e.target.checked
                          ? [...prev, s.id]
                          : prev.filter(id => id !== s.id)
                      )
                    }
                  />
                ),
              },
              {
                key: "number",
                header: "Số vận đơn",
                render: s => <span className="fw-medium">{s.number}</span>,
              },
              {
                key: "carrier",
                header: "Hãng",
                render: s => carrierName(carriers, s.carrierId),
              },
              {
                key: "status",
                header: "Trạng thái",
                render: s => (
                  <StatusBadge color={STATUS_COLOR[s.status]}>
                    {STATUS_LABEL[s.status]}
                  </StatusBadge>
                ),
              },
            ]}
            rows={pageSlice(filtered, pageNum)}
            rowKey={s => s.id}
            loading={loading}
            total={filtered.length}
            page={pageNum}
            pageSize={PAGE_SIZE}
            onPageChange={setPageNum}
            searchValue={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Tìm số vận đơn, địa chỉ…"
            toolbar={
              <Button
                color="primary"
                disabled={busy || chosen.length === 0}
                onClick={async () => {
                  setBusy(true);
                  try {
                    setBatch(await createLabelBatch(orgId, chosen));
                    notifySuccess(
                      `Đã tạo lô nhãn cho ${chosen.length} vận đơn.`
                    );
                    setChosen([]);
                  } catch (e) {
                    notifyError(e, "Không tạo được lô nhãn vận đơn.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <i className="ri-printer-line align-bottom me-1"></i>
                Tạo lô nhãn ({chosen.length})
              </Button>
            }
            emptyTitle="Chưa có vận đơn"
            emptyHint="Tạo vận đơn trước để in nhãn giao hàng."
          />
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Nhãn trong lô vừa tạo</h5>
              {!batch ? (
                <p className="text-muted mb-0">
                  Chọn vận đơn rồi tạo lô nhãn để xem mã nhãn của từng kiện.
                </p>
              ) : (
                <React.Fragment>
                  <p className="text-muted fs-13">
                    Tạo lúc {fmtTime(batch.createdAt)} ·{" "}
                    {fmtNum(batch.labels.length)} nhãn
                  </p>
                  <div className="d-flex flex-column gap-2">
                    {batch.labels.map(label => {
                      const shipment = shipments.find(
                        s => s.id === label.shipmentId
                      );
                      return (
                        <div
                          key={label.shipmentId}
                          className="border rounded p-3"
                        >
                          <div className="fw-medium">
                            {shipment?.number ?? "Vận đơn"}
                          </div>
                          <div className="fs-13">
                            Mã nhãn: <strong>{label.trackingCode}</strong>
                          </div>
                          <div className="text-muted fs-12">
                            {label.carrierCode ??
                              carrierName(carriers, shipment?.carrierId)}
                            {shipment ? ` · ${shipment.address}` : ""}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

// ── Đối soát tiền thu với hãng ───────────────────────────────────────────────
const CodReconciliationsView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const { carriers } = useCarriers(orgId);
  const { shipments } = useShipments(orgId);
  const [rows, setRows] = useState<CodReconciliation[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [carrierId, setCarrierId] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resolving, setResolving] = useState<CodReconciliation | null>(null);
  const [selected, setSelected] = useState<CodReconciliation | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listCodReconciliations(orgId, {}, 1, 200);
      setRows(newest(page.items));
      setTotal(page.total);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được đối soát tiền thu."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter(
    r =>
      (!status || r.status === status) &&
      matches(
        q,
        carrierName(carriers, r.carrierId),
        r.expectedAmount,
        r.remittedAmount
      )
  );
  const eligible = shipments.filter(
    s =>
      s.status === "delivered" &&
      s.codAmount > 0 &&
      (!carrierId || s.carrierId === carrierId)
  );
  const chosenTotal = eligible
    .filter(s => chosen.includes(s.id))
    .reduce((sum, s) => sum + s.codAmount, 0);
  const openDifference = rows
    .filter(r => r.status === "open")
    .reduce((sum, r) => sum + r.difference, 0);

  const submit = async () => {
    if (!carrierId) {
      setFormError("Vui lòng chọn hãng vận chuyển.");
      return;
    }
    if (chosen.length === 0) {
      setFormError("Vui lòng chọn ít nhất một vận đơn đã giao có thu tiền.");
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) {
      setFormError("Số tiền hãng đã nộp cần là số không âm.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await createCodReconciliation(orgId, {
        carrierId,
        shipmentIds: chosen,
        remittedAmount: value,
      });
      notifySuccess("Đã mở đối soát tiền thu với hãng vận chuyển.");
      setFormOpen(false);
      setChosen([]);
      setAmount("");
      await load();
    } catch (e) {
      notifyError(e, "Không mở được đối soát tiền thu.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Lần đối soát",
            value: fmtNum(total),
            icon: "ri-file-list-3-line",
            color: "primary",
          },
          {
            label: "Đang mở",
            value: fmtNum(rows.filter(r => r.status === "open").length),
            icon: "ri-time-line",
            color: "warning",
          },
          {
            label: "Đã xử lý xong",
            value: fmtNum(rows.filter(r => r.status === "resolved").length),
            icon: "ri-checkbox-circle-line",
            color: "success",
          },
          {
            label: "Chênh lệch đang mở",
            value: fmtVnd(openDifference),
            icon: "ri-alarm-warning-line",
            color: "danger",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Đối soát theo trạng thái"
            data={[
              {
                label: "Đang mở",
                value: rows.filter(r => r.status === "open").length,
              },
              {
                label: "Đã xử lý xong",
                value: rows.filter(r => r.status === "resolved").length,
              },
            ]}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<CodReconciliation>
            title="Đối soát tiền thu với hãng vận chuyển"
            columns={[
              {
                key: "time",
                header: "Thời gian",
                render: r => fmtTime(r.createdAt),
              },
              {
                key: "carrier",
                header: "Hãng",
                render: r => carrierName(carriers, r.carrierId),
              },
              {
                key: "count",
                header: "Số vận đơn",
                render: r => fmtNum(r.shipmentIds.length),
              },
              {
                key: "expected",
                header: "Cần nộp",
                render: r => fmtVnd(r.expectedAmount),
              },
              {
                key: "remitted",
                header: "Hãng đã nộp",
                render: r => fmtVnd(r.remittedAmount),
              },
              {
                key: "difference",
                header: "Chênh lệch",
                render: r => (
                  <span
                    className={
                      r.difference === 0
                        ? "text-success"
                        : "text-danger fw-medium"
                    }
                  >
                    {fmtVnd(r.difference)}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Trạng thái",
                render: r => (
                  <StatusBadge
                    color={r.status === "resolved" ? "success" : "warning"}
                  >
                    {r.status === "resolved" ? "Đã xử lý xong" : "Đang mở"}
                  </StatusBadge>
                ),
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
                        label: "Đánh dấu đã xử lý",
                        icon: "ri-check-line",
                        color: "success",
                        hidden: r.status !== "open",
                        onClick: () => setResolving(r),
                      },
                    ]}
                  />
                ),
              },
            ]}
            rows={pageSlice(filtered, pageNum)}
            rowKey={r => r.id}
            loading={loading}
            total={filtered.length}
            page={pageNum}
            pageSize={PAGE_SIZE}
            onPageChange={setPageNum}
            searchValue={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Tìm hãng, số tiền…"
            onAdd={() => setFormOpen(true)}
            addLabel="Mở đối soát"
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
                <option value="open">Đang mở</option>
                <option value="resolved">Đã xử lý xong</option>
              </Input>
            }
            emptyTitle="Chưa có đối soát tiền thu"
            emptyHint="Mở đối soát khi hãng nộp tiền thu từ các vận đơn đã giao."
            onRowClick={setSelected}
          />
        </Col>
      </Row>

      <Modal
        isOpen={formOpen}
        toggle={() => setFormOpen(false)}
        centered
        size="lg"
      >
        <ModalHeader toggle={() => setFormOpen(false)}>
          Mở đối soát tiền thu với hãng
        </ModalHeader>
        <ModalBody>
          {formError && (
            <Alert color="danger" className="py-2">
              {formError}
            </Alert>
          )}
          <FormGroup className="mb-3">
            <Label>Hãng vận chuyển *</Label>
            <Input
              type="select"
              value={carrierId}
              invalid={!!formError && !carrierId}
              onChange={e => {
                setCarrierId(e.target.value);
                setChosen([]);
              }}
            >
              <option value="">— Chọn hãng vận chuyển —</option>
              {carriers
                .filter(c => c.active)
                .map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </Input>
          </FormGroup>
          <p className="text-muted fs-13">
            Chọn vận đơn đã giao có thu tiền. Tổng tiền cần nộp:{" "}
            <strong>{fmtVnd(chosenTotal)}</strong>
          </p>
          {eligible.length === 0 ? (
            <p className="text-muted">
              Chưa có vận đơn đã giao có thu tiền phù hợp.
            </p>
          ) : (
            <div
              className="border rounded p-3 mb-3"
              style={{ maxHeight: 240, overflowY: "auto" }}
            >
              {eligible.map(s => (
                <FormGroup check key={s.id} className="mb-2">
                  <Input
                    type="checkbox"
                    id={`recon-${s.id}`}
                    checked={chosen.includes(s.id)}
                    onChange={e =>
                      setChosen(prev =>
                        e.target.checked
                          ? [...prev, s.id]
                          : prev.filter(id => id !== s.id)
                      )
                    }
                  />
                  <Label check for={`recon-${s.id}`}>
                    {s.number} · {s.address} · {fmtVnd(s.codAmount)}
                  </Label>
                </FormGroup>
              ))}
            </div>
          )}
          <FormGroup>
            <Label>Số tiền hãng đã nộp (đồng)</Label>
            <Input
              type="number"
              min={0}
              step={1000}
              value={amount}
              placeholder={
                chosenTotal ? String(chosenTotal) : "Nhập số tiền hãng đã nộp"
              }
              onChange={e => {
                const v = e.target.value;
                if (v === "" || /^\d+(\.\d+)?$/.test(v)) setAmount(v);
              }}
            />
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button
            color="light"
            onClick={() => setFormOpen(false)}
            disabled={busy}
          >
            Hủy
          </Button>
          <Button color="primary" onClick={() => void submit()} disabled={busy}>
            {busy ? <Spinner size="sm" /> : "Mở đối soát"}
          </Button>
        </ModalFooter>
      </Modal>

      <CrudFormModal
        isOpen={!!resolving}
        title="Đánh dấu đối soát đã xử lý"
        fields={[
          {
            name: "note",
            label: "Ghi chú xử lý",
            type: "textarea",
            placeholder: "Ví dụ: Hãng đã nộp bổ sung phần chênh lệch",
          },
        ]}
        initialValues={{ note: "" }}
        submitLabel="Đã xử lý xong"
        onClose={() => setResolving(null)}
        onSubmit={async values => {
          if (!resolving) return;
          await resolveCodReconciliation(
            orgId,
            resolving.id,
            str(values.note) || undefined
          );
          notifySuccess("Đã đánh dấu đối soát xử lý xong.");
          await load();
        }}
      />
      <DetailModal
        title={
          selected
            ? `Đối soát với ${carrierName(carriers, selected.carrierId)}`
            : null
        }
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Hãng vận chuyển", carrierName(carriers, selected.carrierId)],
                [
                  "Trạng thái",
                  selected.status === "resolved" ? "Đã xử lý xong" : "Đang mở",
                ],
                ["Số vận đơn", fmtNum(selected.shipmentIds.length)],
                ["Tiền cần nộp", fmtVnd(selected.expectedAmount)],
                ["Hãng đã nộp", fmtVnd(selected.remittedAmount)],
                ["Chênh lệch", fmtVnd(selected.difference)],
                ["Mở lúc", fmtTime(selected.createdAt)],
                ["Xử lý xong lúc", fmtTime(selected.resolvedAt)],
                ["Ghi chú xử lý", selected.resolutionNote ?? "—"],
              ]
            : []
        }
      >
        {selected && (
          <React.Fragment>
            <h6 className="mt-3">Vận đơn trong đối soát</h6>
            <ul>
              {selected.shipmentIds.map(id => {
                const shipment = shipments.find(s => s.id === id);
                return (
                  <li key={id}>
                    {shipment
                      ? `${shipment.number} · ${shipment.address} · ${fmtVnd(shipment.codAmount)}`
                      : "Vận đơn đã giao"}
                  </li>
                );
              })}
            </ul>
          </React.Fragment>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Quy tắc chọn kho xuất ────────────────────────────────────────────────────
const RoutingRulesView = () => {
  const orgId = useOrgId(logisticsOrgId);
  const [rows, setRows] = useState<WarehouseRoutingRule[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [editing, setEditing] = useState<WarehouseRoutingRule | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<WarehouseRoutingRule | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(newest(await listRoutingRules(orgId)));
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được quy tắc chọn kho."));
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

  const warehouseName = (id: string) =>
    warehouses.find(w => w.id === id)?.name ?? "Kho xuất hàng";
  const filtered = rows.filter(r =>
    matches(q, r.zone, warehouseName(r.warehouseId))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Quy tắc chọn kho",
            value: fmtNum(rows.length),
            icon: "ri-route-line",
            color: "primary",
          },
          {
            label: "Đang áp dụng",
            value: fmtNum(rows.filter(r => r.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: "Khu vực giao",
            value: fmtNum(new Set(rows.map(r => r.zone)).size),
            icon: "ri-map-pin-line",
            color: "info",
          },
          {
            label: "Kho xuất hàng",
            value: fmtNum(new Set(rows.map(r => r.warehouseId)).size),
            icon: "ri-store-2-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<WarehouseRoutingRule>
        title="Quy tắc chọn kho xuất theo khu vực"
        columns={[
          {
            key: "zone",
            header: "Khu vực giao",
            render: r => <span className="fw-medium">{r.zone}</span>,
          },
          {
            key: "warehouse",
            header: "Kho xuất hàng",
            render: r => warehouseName(r.warehouseId),
          },
          {
            key: "distance",
            header: "Khoảng cách tới khu vực",
            render: r => `${fmtNum(r.distanceKm)} km`,
          },
          {
            key: "priority",
            header: "Độ ưu tiên",
            render: r => fmtNum(r.priority),
          },
          {
            key: "active",
            header: "Trạng thái",
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? "Đang áp dụng" : "Ngừng áp dụng"}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  {
                    label: "Sửa quy tắc",
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: "Xoá quy tắc",
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    onClick: () => setDeleting(r),
                  },
                ]}
              />
            ),
          },
        ]}
        rows={pageSlice(filtered, pageNum)}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Tìm khu vực, kho xuất…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm quy tắc"
        emptyTitle="Chưa có quy tắc chọn kho"
        emptyHint="Thêm quy tắc để hệ thống chọn kho xuất gần khu vực giao."
      />
      <CrudFormModal
        isOpen={formOpen}
        title={editing ? "Sửa quy tắc chọn kho" : "Thêm quy tắc chọn kho"}
        fields={[
          {
            name: "zone",
            label: "Khu vực giao",
            required: true,
            col: 6,
            placeholder: "Ví dụ: miền-nam",
            disabled: !!editing,
          },
          {
            name: "warehouseId",
            label: "Kho xuất hàng",
            type: "select",
            required: true,
            col: 6,
            disabled: !!editing,
            options: [
              { value: "", label: "— Chọn kho xuất hàng —" },
              ...warehouses
                .filter(w => w.active)
                .map(w => ({ value: w.id, label: `${w.code} · ${w.name}` })),
            ],
            helpText:
              warehouses.length === 0
                ? "Chưa tải được danh sách kho."
                : undefined,
            validate: v => (v ? null : "Vui lòng chọn kho xuất hàng."),
          },
          {
            name: "distanceKm",
            label: "Khoảng cách tới khu vực (km)",
            type: "number",
            required: true,
            col: 6,
            min: 0,
            step: "0.1",
          },
          {
            name: "priority",
            label: "Độ ưu tiên",
            type: "number",
            col: 6,
            min: 1,
            step: "1",
            helpText: "Số càng nhỏ càng được ưu tiên chọn trước.",
          },
          ...(editing
            ? [
                {
                  name: "active",
                  label: "Đang áp dụng",
                  type: "checkbox" as const,
                },
              ]
            : []),
        ]}
        initialValues={{
          zone: editing?.zone ?? "",
          warehouseId: editing?.warehouseId ?? "",
          distanceKm: String(editing?.distanceKm ?? 0),
          priority: String(editing?.priority ?? 100),
          active: editing?.active ?? true,
        }}
        submitLabel="Lưu quy tắc"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateRoutingRule(orgId, editing.id, {
              distanceKm: num(values.distanceKm),
              priority: num(values.priority),
              active: values.active === true,
            });
            notifySuccess("Đã cập nhật quy tắc chọn kho.");
          } else {
            await createRoutingRule(orgId, {
              zone: str(values.zone),
              warehouseId: str(values.warehouseId),
              distanceKm: num(values.distanceKm),
              priority: num(values.priority),
            });
            notifySuccess("Đã thêm quy tắc chọn kho.");
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title="Xoá quy tắc chọn kho?"
        message={
          deleting ? `Quy tắc cho khu vực “${deleting.zone}” sẽ bị xoá.` : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteRoutingRule(orgId, deleting.id);
          notifySuccess("Đã xoá quy tắc chọn kho.");
          await load();
        }}
      />
    </React.Fragment>
  );
};

const LogisticsSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    shipments: "Vận đơn",
    tracking: "Theo dõi hành trình",
    carriers: "Hãng vận chuyển",
    "cod-reconciliations": "Đối soát tiền thu với hãng",
    "rate-quotes": "Báo giá cước vận chuyển",
    "label-batches": "In nhãn vận đơn",
    "rate-tables": "Bảng giá cước",
    promises: "Cam kết giao hàng",
    "routing-rules": "Quy tắc chọn kho xuất",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? "Vận chuyển & giao vận"}
          pageTitle="Vận chuyển & giao vận"
        />
        {section === "carriers" && <CarriersView />}
        {section === "rate-tables" && <RateTablesView />}
        {section === "promises" && <PromisesView />}
        {section === "rate-quotes" && <RateQuotesView />}
        {section === "shipments" && <ShipmentsView />}
        {section === "tracking" && <TrackingView />}
        {section === "label-batches" && <LabelBatchesView />}
        {section === "cod-reconciliations" && <CodReconciliationsView />}
        {section === "routing-rules" && <RoutingRulesView />}
      </div>
    </div>
  );
};

export default LogisticsSection;
