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
import { listOrders as listPosOrders, type PosOrder } from "@/lib/mer/pos";
import {
  assignShipper,
  createDelivery,
  createFeeTable,
  createRemittance,
  createSlaWindow,
  deleteFeeTable,
  deleteSlaWindow,
  deliverDelivery,
  deliveryOrgId,
  dispatchDelivery,
  failDelivery,
  getCodSummary,
  listDeliveries,
  listFeeTables,
  listRemittances,
  listSlaWindows,
  pickDelivery,
  returnDelivery,
  updateFeeTable,
  updateSlaWindow,
  type CodRemittance,
  type CodSummary,
  type Delivery,
  type DeliveryFeeTable,
  type DeliverySlaWindow,
  type DeliverySourceType,
} from "@/lib/mer/delivery";

// Giao hàng & thu tiền khi giao — giao diện Velzon: KPI + biểu đồ
// chuyến giao thật, bảng dùng chung (tự tìm kiếm, mới → cũ), popup
// tạo chuyến/gán người giao/ghi nhận giao, đối soát tiền thu chọn
// chuyến theo số chuyến, bảng phí và khung cam kết có sửa/xoá.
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

const STATUS_LABEL: Record<Delivery["status"], string> = {
  created: "Mới tạo",
  picked: "Đã lấy hàng",
  "in-transit": "Đang giao",
  delivered: "Đã giao",
  failed: "Giao thất bại",
  returned: "Đã hoàn về",
};
const STATUS_COLOR: Record<Delivery["status"], CrudBadgeColor> = {
  created: "secondary",
  picked: "info",
  "in-transit": "primary",
  delivered: "success",
  failed: "danger",
  returned: "warning",
};
const COD_LABEL: Record<Delivery["codStatus"], string> = {
  none: "Không thu tiền",
  pending: "Chờ thu",
  collected: "Đã thu, chờ nộp",
  remitted: "Đã nộp",
};
const COD_COLOR: Record<Delivery["codStatus"], CrudBadgeColor> = {
  none: "secondary",
  pending: "warning",
  collected: "info",
  remitted: "success",
};
const SOURCE_LABEL: Record<DeliverySourceType, string> = {
  "pos-order": "Đơn tại quầy",
  "b2b-order": "Đơn doanh nghiệp",
  "omni-order": "Đơn đa kênh",
};

const DeliveriesView = () => {
  const orgId = useOrgId(deliveryOrgId);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Delivery | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [posOrders, setPosOrders] = useState<PosOrder[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listDeliveries(orgId, {}, 1, 200);
      setDeliveries(newest(page.items));
      setTotal(page.total);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được chuyến giao hàng."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
    listPosOrders(orgId, {}, 1, 200)
      .then(page => setPosOrders(newest(page.items)))
      .catch(() => setPosOrders([]));
  }, [load, orgId]);

  const act = async (fn: () => Promise<Delivery>, message: string) => {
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

  const filtered = deliveries.filter(
    d =>
      (!status || d.status === status) &&
      matches(
        q,
        d.number,
        d.address,
        d.shipperName,
        STATUS_LABEL[d.status],
        COD_LABEL[d.codStatus]
      )
  );
  const codOutstanding = deliveries
    .filter(d => d.codStatus === "collected")
    .reduce((s, d) => s + d.codAmount, 0);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng chuyến giao",
            value: fmtNum(total),
            icon: "ri-e-bike-2-line",
            color: "primary",
          },
          {
            label: "Đang giao",
            value: fmtNum(
              deliveries.filter(
                d => d.status === "in-transit" || d.status === "picked"
              ).length
            ),
            icon: "ri-route-line",
            color: "info",
          },
          {
            label: "Đã giao thành công",
            value: fmtNum(
              deliveries.filter(d => d.status === "delivered").length
            ),
            icon: "ri-checkbox-circle-line",
            color: "success",
            hint: deliveries.length
              ? `${Math.round((deliveries.filter(d => d.status === "delivered").length / deliveries.length) * 100)}% số chuyến đã tải`
              : undefined,
          },
          {
            label: "Tiền thu chờ nộp",
            value: fmtVnd(codOutstanding),
            icon: "ri-money-dollar-circle-line",
            color: "warning",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Chuyến giao theo trạng thái"
            data={(Object.keys(STATUS_LABEL) as Delivery["status"][]).map(
              s => ({
                label: STATUS_LABEL[s],
                value: deliveries.filter(d => d.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<Delivery>
            title="Chuyến giao hàng"
            columns={[
              {
                key: "number",
                header: "Số chuyến",
                render: d => (
                  <div>
                    <div className="fw-medium">{d.number}</div>
                    <div className="text-muted fs-12">
                      {SOURCE_LABEL[d.sourceType]} · {fmtTime(d.createdAt)}
                    </div>
                  </div>
                ),
              },
              {
                key: "address",
                header: "Địa chỉ giao",
                render: d => d.address,
              },
              {
                key: "shipper",
                header: "Người giao",
                render: d => d.shipperName ?? "Chưa gán",
              },
              {
                key: "money",
                header: "Phí / tiền thu",
                render: d => (
                  <div>
                    <div>{fmtVnd(d.shippingFee)}</div>
                    <div className="text-muted fs-12">
                      Thu khi giao: {fmtVnd(d.codAmount)}
                    </div>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Trạng thái",
                render: d => (
                  <div className="d-flex flex-column gap-1 align-items-start">
                    <StatusBadge color={STATUS_COLOR[d.status]}>
                      {STATUS_LABEL[d.status]}
                    </StatusBadge>
                    <StatusBadge color={COD_COLOR[d.codStatus]}>
                      {COD_LABEL[d.codStatus]}
                    </StatusBadge>
                  </div>
                ),
              },
              {
                key: "actions",
                header: "",
                render: d => (
                  <CrudRowActions
                    actions={[
                      {
                        label: "Xem chi tiết",
                        icon: "ri-eye-line",
                        onClick: () => setSelected(d),
                      },
                      {
                        label: "Gán người giao",
                        icon: "ri-user-add-line",
                        hidden:
                          d.status === "delivered" || d.status === "returned",
                        onClick: () => {
                          setSelected(d);
                          setAssignOpen(true);
                        },
                      },
                      {
                        label: "Đã lấy hàng",
                        icon: "ri-box-3-line",
                        hidden: d.status !== "created",
                        onClick: () =>
                          void act(
                            () => pickDelivery(orgId, d.id),
                            "Người giao đã lấy hàng."
                          ),
                      },
                      {
                        label: "Xuất phát giao",
                        icon: "ri-route-line",
                        hidden: d.status !== "picked",
                        onClick: () =>
                          void act(
                            () => dispatchDelivery(orgId, d.id),
                            "Chuyến giao đang trên đường."
                          ),
                      },
                      {
                        label: "Xác nhận hoàn về",
                        icon: "ri-arrow-go-back-line",
                        color: "warning",
                        hidden: d.status !== "failed",
                        onClick: () =>
                          void act(
                            () => returnDelivery(orgId, d.id),
                            "Hàng đã hoàn về kho."
                          ),
                      },
                    ]}
                  />
                ),
              },
            ]}
            rows={pageSlice(filtered, pageNum)}
            rowKey={d => d.id}
            loading={loading}
            total={filtered.length}
            page={pageNum}
            pageSize={PAGE_SIZE}
            onPageChange={setPageNum}
            searchValue={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Tìm số chuyến, địa chỉ, người giao…"
            onAdd={() => setFormOpen(true)}
            addLabel="Tạo chuyến giao"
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
                {Object.entries(STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Input>
            }
            emptyTitle="Chưa có chuyến giao"
            emptyHint="Tạo chuyến giao đầu tiên từ một đơn hàng."
            onRowClick={setSelected}
            selectedKey={selected?.id}
          />
        </Col>
      </Row>

      <CrudFormModal
        isOpen={formOpen}
        title="Tạo chuyến giao hàng"
        size="lg"
        fields={[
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
            name: "posOrderId",
            label: "Đơn tại quầy",
            type: "select",
            col: 6,
            options: [
              { value: "", label: "— Chọn đơn tại quầy —" },
              ...posOrders.map(o => ({
                value: o.id,
                label: `Đơn ${fmtTime(o.createdAt)} · ${fmtVnd(o.total)}`,
              })),
            ],
            helpText: "Chọn khi nguồn đơn là đơn tại quầy.",
            validate: (v, values) =>
              values.sourceType !== "pos-order" || v || str(values.sourceCode)
                ? null
                : "Vui lòng chọn đơn tại quầy hoặc nhập mã đơn hàng.",
          },
          {
            name: "sourceCode",
            label: "Mã đơn hàng",
            col: 6,
            placeholder: "Mã đơn doanh nghiệp / đa kênh",
            helpText: "Dùng cho đơn doanh nghiệp hoặc đơn đa kênh.",
            validate: (v, values) =>
              values.sourceType === "pos-order" || v
                ? null
                : "Vui lòng nhập mã đơn hàng.",
          },
          {
            name: "address",
            label: "Địa chỉ giao",
            required: true,
            placeholder: "Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành",
          },
          {
            name: "shipperName",
            label: "Người giao",
            col: 6,
            placeholder: "Tên người giao hàng",
          },
          {
            name: "shippingFee",
            label: "Phí giao hàng (đồng)",
            type: "number",
            col: 3,
            min: 0,
            step: "1000",
          },
          {
            name: "codAmount",
            label: "Tiền thu khi giao (đồng)",
            type: "number",
            col: 3,
            min: 0,
            step: "1000",
          },
        ]}
        initialValues={{
          sourceType: "pos-order",
          posOrderId: "",
          sourceCode: "",
          address: "",
          shipperName: "",
          shippingFee: "0",
          codAmount: "0",
        }}
        submitLabel="Tạo chuyến"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const sourceId = str(values.posOrderId) || str(values.sourceCode);
          if (!sourceId)
            throw new Error("Vui lòng chọn hoặc nhập mã đơn hàng.");
          const created = await createDelivery(orgId, {
            sourceType: str(values.sourceType) as DeliverySourceType,
            sourceId,
            address: str(values.address),
            shipperName: str(values.shipperName) || undefined,
            shippingFee: num(values.shippingFee),
            codAmount: num(values.codAmount),
          });
          notifySuccess(`Đã tạo chuyến giao ${created.number}.`);
          setSelected(created);
          await load();
        }}
      />

      <DetailModal
        title={selected ? `Chuyến giao ${selected.number}` : null}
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
                [
                  "Tiền thu khi giao",
                  <StatusBadge color={COD_COLOR[selected.codStatus]}>
                    {COD_LABEL[selected.codStatus]}
                  </StatusBadge>,
                ],
                ["Nguồn đơn", SOURCE_LABEL[selected.sourceType]],
                ["Địa chỉ giao", selected.address],
                ["Người giao", selected.shipperName ?? "Chưa gán"],
                ["Phí giao hàng", fmtVnd(selected.shippingFee)],
                ["Số tiền thu", fmtVnd(selected.codAmount)],
                ["Tạo lúc", fmtTime(selected.createdAt)],
                ["Lấy hàng lúc", fmtTime(selected.pickedAt)],
                ["Giao xong lúc", fmtTime(selected.deliveredAt)],
                ["Người nhận", selected.proof?.receiverName ?? "—"],
                ["Lý do giao thất bại", selected.failureReason ?? "—"],
              ]
            : []
        }
      >
        {selected && (
          <div className="d-flex flex-wrap gap-2 mt-3">
            {selected.status !== "delivered" &&
              selected.status !== "returned" && (
                <Button
                  color="light"
                  disabled={busy}
                  onClick={() => setAssignOpen(true)}
                >
                  Gán người giao
                </Button>
              )}
            {selected.status === "created" && (
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => pickDelivery(orgId, selected.id),
                    "Người giao đã lấy hàng."
                  )
                }
              >
                Đã lấy hàng
              </Button>
            )}
            {selected.status === "picked" && (
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => dispatchDelivery(orgId, selected.id),
                    "Chuyến giao đang trên đường."
                  )
                }
              >
                Xuất phát giao
              </Button>
            )}
            {(selected.status === "picked" ||
              selected.status === "in-transit") && (
              <React.Fragment>
                <Button
                  color="success"
                  disabled={busy}
                  onClick={() => setDeliverOpen(true)}
                >
                  Giao thành công
                </Button>
                <Button
                  color="danger"
                  outline
                  disabled={busy}
                  onClick={() => setFailOpen(true)}
                >
                  Giao thất bại
                </Button>
              </React.Fragment>
            )}
            {selected.status === "failed" && (
              <Button
                color="warning"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => returnDelivery(orgId, selected.id),
                    "Hàng đã hoàn về kho."
                  )
                }
              >
                Xác nhận hoàn về
              </Button>
            )}
          </div>
        )}
      </DetailModal>

      <CrudFormModal
        isOpen={assignOpen && !!selected}
        title="Gán người giao hàng"
        fields={[
          {
            name: "shipperName",
            label: "Tên người giao",
            required: true,
            placeholder: "Ví dụ: Nguyễn Văn A",
          },
        ]}
        initialValues={{ shipperName: selected?.shipperName ?? "" }}
        submitLabel="Gán người giao"
        onClose={() => setAssignOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          const updated = await assignShipper(orgId, selected.id, {
            shipperName: str(values.shipperName),
          });
          setSelected(updated);
          notifySuccess("Đã gán người giao cho chuyến giao.");
          await load();
        }}
      />
      <CrudFormModal
        isOpen={deliverOpen && !!selected}
        title="Xác nhận giao thành công"
        fields={[
          {
            name: "receiverName",
            label: "Người nhận hàng",
            required: true,
            placeholder: "Tên người nhận",
          },
          { name: "note", label: "Ghi chú biên nhận", type: "textarea" },
        ]}
        initialValues={{ receiverName: "", note: "" }}
        submitLabel="Giao thành công"
        onClose={() => setDeliverOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          const updated = await deliverDelivery(orgId, selected.id, {
            receiverName: str(values.receiverName),
            note: str(values.note) || undefined,
          });
          setSelected(updated);
          notifySuccess("Đã giao thành công, tiền thu đã được ghi nhận.");
          await load();
        }}
      />
      <CrudFormModal
        isOpen={failOpen && !!selected}
        title="Ghi nhận giao thất bại"
        fields={[
          {
            name: "reason",
            label: "Lý do giao thất bại",
            required: true,
            type: "textarea",
            placeholder: "Ví dụ: Khách không nghe máy, hẹn giao lại ngày mai",
          },
        ]}
        initialValues={{ reason: "" }}
        submitLabel="Ghi nhận thất bại"
        onClose={() => setFailOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          const updated = await failDelivery(
            orgId,
            selected.id,
            str(values.reason)
          );
          setSelected(updated);
          notifySuccess("Đã ghi nhận giao thất bại.");
          await load();
        }}
      />
    </React.Fragment>
  );
};

const CodView = () => {
  const orgId = useOrgId(deliveryOrgId);
  const [summary, setSummary] = useState<CodSummary | null>(null);
  const [remittances, setRemittances] = useState<CodRemittance[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shipper, setShipper] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, remitPage, deliveryPage] = await Promise.all([
        getCodSummary(orgId, shipper ? { shipperName: shipper } : {}),
        listRemittances(orgId, shipper ? { shipperName: shipper } : {}, 1, 200),
        listDeliveries(orgId, {}, 1, 200),
      ]);
      setSummary(sum);
      setRemittances(newest(remitPage.items));
      setDeliveries(newest(deliveryPage.items));
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được đối soát tiền thu khi giao."));
    } finally {
      setLoading(false);
    }
  }, [orgId, shipper]);
  useEffect(() => {
    void load();
  }, [load]);

  const shippers = [
    ...new Set(deliveries.map(d => d.shipperName).filter(Boolean)),
  ] as string[];
  const eligible = deliveries.filter(
    d => d.codStatus === "collected" && (!shipper || d.shipperName === shipper)
  );
  const chosenTotal = eligible
    .filter(d => chosen.includes(d.id))
    .reduce((s, d) => s + d.codAmount, 0);
  const filtered = remittances.filter(r =>
    matches(q, r.shipperName, r.expectedAmount, r.remittedAmount)
  );

  const submitRemittance = async () => {
    if (chosen.length === 0) {
      setAmountError("Vui lòng chọn ít nhất một chuyến đã thu tiền.");
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) {
      setAmountError("Số tiền thực nộp cần là số không âm.");
      return;
    }
    setBusy(true);
    setAmountError(null);
    try {
      await createRemittance(orgId, {
        shipperName: shipper || undefined,
        deliveryIds: chosen,
        remittedAmount: value,
      });
      notifySuccess("Đã ghi nhận nộp tiền thu khi giao.");
      setFormOpen(false);
      setChosen([]);
      setAmount("");
      await load();
    } catch (e) {
      notifyError(e, "Không ghi nhận được lần nộp tiền.");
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
            label: "Đã thu từ khách",
            value: fmtVnd(summary?.collected),
            icon: "ri-hand-coin-line",
            color: "info",
          },
          {
            label: "Đã nộp về cửa hàng",
            value: fmtVnd(summary?.remitted),
            icon: "ri-bank-line",
            color: "success",
          },
          {
            label: "Còn chờ nộp",
            value: fmtVnd(summary?.outstanding),
            icon: "ri-alarm-warning-line",
            color: "warning",
          },
          {
            label: "Chuyến có thu tiền",
            value: fmtNum(summary?.deliveryCount),
            icon: "ri-e-bike-2-line",
            color: "primary",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Tiền thu theo trạng thái (đồng)"
            data={[
              { label: "Đã thu", value: summary?.collected ?? 0 },
              { label: "Đã nộp", value: summary?.remitted ?? 0 },
              { label: "Còn chờ nộp", value: summary?.outstanding ?? 0 },
            ]}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<CodRemittance>
            title="Lịch sử nộp tiền thu khi giao"
            columns={[
              {
                key: "time",
                header: "Thời gian nộp",
                render: r => fmtTime(r.createdAt),
              },
              {
                key: "shipper",
                header: "Người giao",
                render: r => r.shipperName ?? "—",
              },
              {
                key: "count",
                header: "Số chuyến",
                render: r => fmtNum(r.deliveryIds.length),
              },
              {
                key: "expected",
                header: "Cần nộp",
                render: r => fmtVnd(r.expectedAmount),
              },
              {
                key: "remitted",
                header: "Thực nộp",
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
            searchPlaceholder="Tìm người giao, số tiền…"
            onAdd={() => setFormOpen(true)}
            addLabel="Ghi nhận nộp tiền"
            toolbar={
              <Input
                type="select"
                bsSize="sm"
                style={{ width: 200 }}
                value={shipper}
                onChange={e => setShipper(e.target.value)}
              >
                <option value="">Tất cả người giao</option>
                {shippers.map(name => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Input>
            }
            emptyTitle="Chưa có lần nộp tiền"
            emptyHint="Khi người giao nộp tiền đã thu, ghi nhận tại đây để đối soát."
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
          Ghi nhận nộp tiền thu khi giao
        </ModalHeader>
        <ModalBody>
          {amountError && (
            <Alert color="danger" className="py-2">
              {amountError}
            </Alert>
          )}
          <p className="text-muted fs-13">
            Chọn các chuyến đã thu tiền{shipper ? ` của ${shipper}` : ""}. Tổng
            tiền cần nộp của các chuyến đã chọn:{" "}
            <strong>{fmtVnd(chosenTotal)}</strong>
          </p>
          {eligible.length === 0 ? (
            <p className="text-muted mb-0">
              Chưa có chuyến nào đã thu tiền đang chờ nộp.
            </p>
          ) : (
            <div
              className="border rounded p-3 mb-3"
              style={{ maxHeight: 260, overflowY: "auto" }}
            >
              {eligible.map(d => (
                <FormGroup check key={d.id} className="mb-2">
                  <Input
                    type="checkbox"
                    id={`cod-${d.id}`}
                    checked={chosen.includes(d.id)}
                    onChange={e =>
                      setChosen(prev =>
                        e.target.checked
                          ? [...prev, d.id]
                          : prev.filter(id => id !== d.id)
                      )
                    }
                  />
                  <Label check for={`cod-${d.id}`}>
                    {d.number} · {d.address} · {fmtVnd(d.codAmount)}
                    {d.shipperName ? ` · ${d.shipperName}` : ""}
                  </Label>
                </FormGroup>
              ))}
            </div>
          )}
          <FormGroup>
            <Label>Số tiền thực nộp (đồng)</Label>
            <Input
              type="number"
              min={0}
              step={1000}
              value={amount}
              invalid={!!amountError}
              onChange={e => {
                const v = e.target.value;
                if (v === "" || /^\d+(\.\d+)?$/.test(v)) setAmount(v);
              }}
              placeholder={
                chosenTotal ? String(chosenTotal) : "Nhập số tiền thực nộp"
              }
            />
            <div className="text-muted fs-12 mt-1">
              Chênh lệch so với tiền cần nộp sẽ hiển thị trong lịch sử đối soát.
            </div>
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
          <Button
            color="primary"
            onClick={() => void submitRemittance()}
            disabled={busy}
          >
            {busy ? <Spinner size="sm" /> : "Ghi nhận nộp tiền"}
          </Button>
        </ModalFooter>
      </Modal>
    </React.Fragment>
  );
};

const FeeTablesView = () => {
  const orgId = useOrgId(deliveryOrgId);
  const [rows, setRows] = useState<DeliveryFeeTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [editing, setEditing] = useState<DeliveryFeeTable | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<DeliveryFeeTable | null>(null);
  const [selected, setSelected] = useState<DeliveryFeeTable | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(newest(await listFeeTables(orgId)));
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được bảng phí giao hàng."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter(r => matches(q, r.name, r.zone));
  const fields: CrudField[] = [
    {
      name: "name",
      label: "Tên dòng phí",
      required: true,
      col: 6,
      placeholder: "Ví dụ: Nội thành dưới 5 km",
    },
    {
      name: "zone",
      label: "Khu vực giao",
      required: true,
      col: 6,
      placeholder: "Ví dụ: nội-thành",
      disabled: !!editing,
    },
    {
      name: "minDistanceKm",
      label: "Khoảng cách từ (km)",
      type: "number",
      required: true,
      col: 3,
      min: 0,
      step: "0.1",
      disabled: !!editing,
    },
    {
      name: "maxDistanceKm",
      label: "Đến (km)",
      type: "number",
      required: true,
      col: 3,
      min: 0,
      step: "0.1",
      disabled: !!editing,
      validate: (v, values) =>
        Number(v) >= Number(values.minDistanceKm)
          ? null
          : "Khoảng cách đến cần lớn hơn hoặc bằng khoảng cách từ.",
    },
    {
      name: "minOrderValue",
      label: "Giá trị đơn từ (đồng)",
      type: "number",
      col: 3,
      min: 0,
      step: "1000",
      disabled: !!editing,
    },
    {
      name: "maxOrderValue",
      label: "Đến (đồng, trống = không giới hạn)",
      type: "number",
      col: 3,
      min: 0,
      step: "1000",
      disabled: !!editing,
    },
    {
      name: "baseFee",
      label: "Phí gốc (đồng)",
      type: "number",
      required: true,
      col: 4,
      min: 0,
      step: "1000",
    },
    {
      name: "perKmFee",
      label: "Phí mỗi km (đồng)",
      type: "number",
      col: 4,
      min: 0,
      step: "500",
    },
    {
      name: "bulkySurcharge",
      label: "Phụ phí hàng cồng kềnh (đồng)",
      type: "number",
      col: 4,
      min: 0,
      step: "1000",
    },
    ...(editing
      ? [{ name: "active", label: "Đang áp dụng", type: "checkbox" as const }]
      : []),
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Dòng phí",
            value: fmtNum(rows.length),
            icon: "ri-price-tag-3-line",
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
            label: "Phí gốc thấp nhất",
            value: rows.length
              ? fmtVnd(Math.min(...rows.map(r => r.baseFee)))
              : "—",
            icon: "ri-money-dollar-circle-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<DeliveryFeeTable>
        title="Bảng phí giao hàng"
        columns={[
          {
            key: "name",
            header: "Tên dòng phí",
            render: r => <span className="fw-medium">{r.name}</span>,
          },
          { key: "zone", header: "Khu vực", render: r => r.zone },
          {
            key: "distance",
            header: "Khoảng cách",
            render: r =>
              `${fmtNum(r.minDistanceKm)} – ${fmtNum(r.maxDistanceKm)} km`,
          },
          {
            key: "order",
            header: "Giá trị đơn",
            render: r =>
              `${fmtVnd(r.minOrderValue)}${r.maxOrderValue !== undefined ? ` – ${fmtVnd(r.maxOrderValue)}` : " trở lên"}`,
          },
          { key: "fee", header: "Phí gốc", render: r => fmtVnd(r.baseFee) },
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
                    label: "Xem chi tiết",
                    icon: "ri-eye-line",
                    onClick: () => setSelected(r),
                  },
                  {
                    label: "Sửa dòng phí",
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: "Xoá dòng phí",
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
        searchPlaceholder="Tìm tên dòng phí, khu vực…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm dòng phí"
        emptyTitle="Chưa có bảng phí giao hàng"
        emptyHint="Thêm dòng phí theo khu vực và khoảng cách."
        onRowClick={setSelected}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing ? `Sửa dòng phí ${editing.name}` : "Thêm dòng phí giao hàng"
        }
        size="lg"
        fields={fields}
        initialValues={{
          name: editing?.name ?? "",
          zone: editing?.zone ?? "",
          minDistanceKm: String(editing?.minDistanceKm ?? 0),
          maxDistanceKm: String(editing?.maxDistanceKm ?? 5),
          minOrderValue: String(editing?.minOrderValue ?? 0),
          maxOrderValue:
            editing?.maxOrderValue !== undefined
              ? String(editing.maxOrderValue)
              : "",
          baseFee: editing ? String(editing.baseFee) : "",
          perKmFee: String(editing?.perKmFee ?? 0),
          bulkySurcharge: String(editing?.bulkySurcharge ?? 0),
          active: editing?.active ?? true,
        }}
        submitLabel="Lưu dòng phí"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateFeeTable(orgId, editing.id, {
              name: str(values.name),
              baseFee: num(values.baseFee),
              perKmFee: num(values.perKmFee),
              bulkySurcharge: num(values.bulkySurcharge),
              active: values.active === true,
            });
            notifySuccess("Đã cập nhật dòng phí.");
          } else {
            await createFeeTable(orgId, {
              name: str(values.name),
              zone: str(values.zone),
              minDistanceKm: num(values.minDistanceKm),
              maxDistanceKm: num(values.maxDistanceKm),
              minOrderValue: num(values.minOrderValue),
              maxOrderValue: optNum(values.maxOrderValue),
              baseFee: num(values.baseFee),
              perKmFee: num(values.perKmFee),
              bulkySurcharge: num(values.bulkySurcharge),
            });
            notifySuccess("Đã thêm dòng phí giao hàng.");
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title="Xoá dòng phí?"
        message={
          deleting ? `Dòng phí “${deleting.name}” sẽ bị xoá khỏi bảng phí.` : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteFeeTable(orgId, deleting.id);
          notifySuccess("Đã xoá dòng phí.");
          await load();
        }}
      />
      <DetailModal
        title={selected?.name ?? null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Khu vực giao", selected.zone],
                [
                  "Trạng thái",
                  selected.active ? "Đang áp dụng" : "Ngừng áp dụng",
                ],
                [
                  "Khoảng cách",
                  `${fmtNum(selected.minDistanceKm)} – ${fmtNum(selected.maxDistanceKm)} km`,
                ],
                ["Phí gốc", fmtVnd(selected.baseFee)],
                ["Phí mỗi km", fmtVnd(selected.perKmFee)],
                ["Phụ phí cồng kềnh", fmtVnd(selected.bulkySurcharge)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const SlaWindowsView = () => {
  const orgId = useOrgId(deliveryOrgId);
  const [rows, setRows] = useState<DeliverySlaWindow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [editing, setEditing] = useState<DeliverySlaWindow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<DeliverySlaWindow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(newest(await listSlaWindows(orgId)));
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được khung cam kết giao hàng."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter(r => matches(q, r.name, r.zone));

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Khung cam kết",
            value: fmtNum(rows.length),
            icon: "ri-timer-line",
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
            label: "Cam kết nhanh nhất",
            value: rows.length
              ? `${fmtNum(Math.min(...rows.map(r => r.promisedHours)))} giờ`
              : "—",
            icon: "ri-flashlight-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<DeliverySlaWindow>
        title="Khung cam kết thời gian giao"
        columns={[
          {
            key: "name",
            header: "Tên khung",
            render: r => <span className="fw-medium">{r.name}</span>,
          },
          { key: "zone", header: "Khu vực", render: r => r.zone },
          {
            key: "distance",
            header: "Khoảng cách",
            render: r =>
              `${fmtNum(r.minDistanceKm)} – ${fmtNum(r.maxDistanceKm)} km`,
          },
          {
            key: "hours",
            header: "Cam kết giao trong",
            render: r => `${fmtNum(r.promisedHours)} giờ`,
          },
          {
            key: "cutoff",
            header: "Giờ chốt đơn",
            render: r =>
              r.cutoffHour !== undefined ? `${r.cutoffHour}:00` : "—",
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
                    label: "Sửa khung cam kết",
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: "Xoá khung cam kết",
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
        searchPlaceholder="Tìm tên khung, khu vực…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm khung cam kết"
        emptyTitle="Chưa có khung cam kết giao hàng"
        emptyHint="Thêm cam kết thời gian giao theo khu vực."
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing ? `Sửa khung ${editing.name}` : "Thêm khung cam kết giao hàng"
        }
        fields={[
          {
            name: "name",
            label: "Tên khung",
            required: true,
            col: 6,
            placeholder: "Ví dụ: Giao nhanh nội thành",
          },
          {
            name: "zone",
            label: "Khu vực giao",
            required: true,
            col: 6,
            placeholder: "Ví dụ: nội-thành",
            disabled: !!editing,
          },
          {
            name: "minDistanceKm",
            label: "Khoảng cách từ (km)",
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "0.1",
            disabled: !!editing,
          },
          {
            name: "maxDistanceKm",
            label: "Đến (km)",
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "0.1",
            disabled: !!editing,
            validate: (v, values) =>
              Number(v) >= Number(values.minDistanceKm)
                ? null
                : "Khoảng cách đến cần lớn hơn hoặc bằng khoảng cách từ.",
          },
          {
            name: "promisedHours",
            label: "Cam kết giao trong (giờ)",
            type: "number",
            required: true,
            col: 3,
            min: 1,
            step: "1",
          },
          {
            name: "cutoffHour",
            label: "Giờ chốt đơn (0–23)",
            type: "number",
            col: 3,
            min: 0,
            max: 23,
            step: "1",
            disabled: !!editing,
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
          name: editing?.name ?? "",
          zone: editing?.zone ?? "",
          minDistanceKm: String(editing?.minDistanceKm ?? 0),
          maxDistanceKm: String(editing?.maxDistanceKm ?? 5),
          promisedHours: String(editing?.promisedHours ?? 4),
          cutoffHour:
            editing?.cutoffHour !== undefined ? String(editing.cutoffHour) : "",
          active: editing?.active ?? true,
        }}
        submitLabel="Lưu khung cam kết"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateSlaWindow(orgId, editing.id, {
              name: str(values.name),
              promisedHours: num(values.promisedHours),
              active: values.active === true,
            });
            notifySuccess("Đã cập nhật khung cam kết.");
          } else {
            await createSlaWindow(orgId, {
              name: str(values.name),
              zone: str(values.zone),
              minDistanceKm: num(values.minDistanceKm),
              maxDistanceKm: num(values.maxDistanceKm),
              promisedHours: num(values.promisedHours),
              cutoffHour: optNum(values.cutoffHour),
            });
            notifySuccess("Đã thêm khung cam kết giao hàng.");
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title="Xoá khung cam kết?"
        message={deleting ? `Khung “${deleting.name}” sẽ bị xoá.` : ""}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteSlaWindow(orgId, deleting.id);
          notifySuccess("Đã xoá khung cam kết.");
          await load();
        }}
      />
    </React.Fragment>
  );
};

const DeliverySection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    deliveries: "Chuyến giao hàng",
    cod: "Đối soát tiền thu khi giao",
    "fee-tables": "Bảng phí giao hàng",
    "sla-windows": "Khung cam kết thời gian giao",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? "Giao hàng & thu tiền khi giao"}
          pageTitle="Giao hàng & thu tiền khi giao"
        />
        {section === "deliveries" && <DeliveriesView />}
        {section === "cod" && <CodView />}
        {section === "fee-tables" && <FeeTablesView />}
        {section === "sla-windows" && <SlaWindowsView />}
      </div>
    </div>
  );
};

export default DeliverySection;
