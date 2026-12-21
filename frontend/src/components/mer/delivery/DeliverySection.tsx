"use client";

import { useTranslation } from "react-i18next";
import { matchesSearch, normalizeSearchText } from "@/lib/mer/text";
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

// Delivery & COD — Velzon UI: KPIs + charts from real trips,
// shared table (auto-search, newest first), popups to create trips,
// assign couriers, record delivery, reconcile COD by trip,
// fee tables and SLA commitments with edit/delete.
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
            {t("mer.delivery.noDataToChartYet")}{" "}</p>
        ) : (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={[{ name: t("mer.delivery.quantity"), data: data.map(d => d.value) }]}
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
    q: normalizeSearchText(search),
  };
}
const pageSlice = <T,>(rows: T[], pageNum: number) =>
  rows.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

const STATUS_LABEL: Record<Delivery["status"], string> = {
  created: "mer.delivery.created",
  picked: "mer.delivery.picked",
  "in-transit": "mer.delivery.shipping",
  delivered: "mer.delivery.delivered",
  failed: "mer.delivery.deliveryFailed",
  returned: "mer.delivery.returned",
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
  none: "mer.delivery.noCashCollection",
  pending: "mer.delivery.awaitingCollection",
  collected: "mer.delivery.collectedAwaitingRemittance",
  remitted: "mer.delivery.remitted",
};
const COD_COLOR: Record<Delivery["codStatus"], CrudBadgeColor> = {
  none: "secondary",
  pending: "warning",
  collected: "info",
  remitted: "success",
};
const SOURCE_LABEL: Record<DeliverySourceType, string> = {
  "pos-order": "mer.delivery.counterOrder",
  "b2b-order": "mer.delivery.businessOrder",
  "omni-order": "mer.delivery.omnichannelOrder",
};

const DeliveriesView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.delivery.couldNotLoadDeliveryTrips")));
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
      notifyError(e, t("mer.delivery.couldNotPerformTheActionPleaseTry"));
    } finally {
      setBusy(false);
    }
  };

  const filtered = deliveries.filter(
    d =>
      (!status || d.status === status) &&
      matchesSearch(
        q,
        d.number,
        d.address,
        d.shipperName,
        t(STATUS_LABEL[d.status]),
        t(COD_LABEL[d.codStatus])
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
            label: t("mer.delivery.totalDeliveryTrips"),
            value: fmtNum(total),
            icon: "ri-e-bike-2-line",
            color: "primary",
          },
          {
            label: t("mer.delivery.shipping"),
            value: fmtNum(
              deliveries.filter(
                d => d.status === "in-transit" || d.status === "picked"
              ).length
            ),
            icon: "ri-route-line",
            color: "info",
          },
          {
            label: t("mer.delivery.deliveredSuccessfully"),
            value: fmtNum(
              deliveries.filter(d => d.status === "delivered").length
            ),
            icon: "ri-checkbox-circle-line",
            color: "success",
            hint: deliveries.length
              ? t("mer.delivery.ofLoadedTrips", { v0: Math.round((deliveries.filter(d => d.status === "delivered").length / deliveries.length) * 100) })
              : undefined,
          },
          {
            label: t("mer.delivery.cashAwaitingRemittance"),
            value: fmtVnd(codOutstanding),
            icon: "ri-money-dollar-circle-line",
            color: "warning",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.delivery.deliveryTripsByStatus")}
            data={(Object.keys(STATUS_LABEL) as Delivery["status"][]).map(
              s => ({
                label: t(STATUS_LABEL[s]),
                value: deliveries.filter(d => d.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<Delivery>
            title={t("mer.delivery.deliveryTrips")}
            columns={[
              {
                key: "number",
                header: t("mer.delivery.tripNumber"),
                render: d => (
                  <div>
                    <div className="fw-medium">{d.number}</div>
                    <div className="text-muted fs-12">
                      {t(SOURCE_LABEL[d.sourceType])} · {fmtTime(d.createdAt)}
                    </div>
                  </div>
                ),
              },
              {
                key: "address",
                header: t("mer.delivery.deliveryAddress"),
                render: d => d.address,
              },
              {
                key: "shipper",
                header: t("mer.delivery.courier"),
                render: d => d.shipperName ?? t("mer.delivery.unassigned"),
              },
              {
                key: "money",
                header: t("mer.delivery.feeCashCollected"),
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
                header: t("mer.delivery.status"),
                render: d => (
                  <div className="d-flex flex-column gap-1 align-items-start">
                    <StatusBadge color={STATUS_COLOR[d.status]}>
                      {t(STATUS_LABEL[d.status])}
                    </StatusBadge>
                    <StatusBadge color={COD_COLOR[d.codStatus]}>
                      {t(COD_LABEL[d.codStatus])}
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
                        label: t("mer.delivery.viewDetails"),
                        icon: "ri-eye-line",
                        onClick: () => setSelected(d),
                      },
                      {
                        label: t("mer.delivery.assignCourier"),
                        icon: "ri-user-add-line",
                        hidden:
                          d.status === "delivered" || d.status === "returned",
                        onClick: () => {
                          setSelected(d);
                          setAssignOpen(true);
                        },
                      },
                      {
                        label: t("mer.delivery.picked"),
                        icon: "ri-box-3-line",
                        hidden: d.status !== "created",
                        onClick: () =>
                          void act(
                            () => pickDelivery(orgId, d.id),
                            t("mer.delivery.courierHasPickedUpTheGoods")
                          ),
                      },
                      {
                        label: t("mer.delivery.startDelivery"),
                        icon: "ri-route-line",
                        hidden: d.status !== "picked",
                        onClick: () =>
                          void act(
                            () => dispatchDelivery(orgId, d.id),
                            t("mer.delivery.deliveryTripIsOnItsWay")
                          ),
                      },
                      {
                        label: t("mer.delivery.confirmReturn"),
                        icon: "ri-arrow-go-back-line",
                        color: "warning",
                        hidden: d.status !== "failed",
                        onClick: () =>
                          void act(
                            () => returnDelivery(orgId, d.id),
                            t("mer.delivery.goodsHaveBeenReturnedToTheWarehouse")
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
            searchPlaceholder={t("mer.delivery.searchTripNumberAddressCourier")}
            onAdd={() => setFormOpen(true)}
            addLabel={t("mer.delivery.createDeliveryTrip")}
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
                <option value="">{t("mer.delivery.allStatuses")}</option>
                {Object.entries(STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {t(label)}
                  </option>
                ))}
              </Input>
            }
            emptyTitle={t("mer.delivery.noDeliveryTripsYet")}
            emptyHint={t("mer.delivery.createYourFirstDeliveryTripFromAn")}
            onRowClick={setSelected}
            selectedKey={selected?.id}
          />
        </Col>
      </Row>

      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.delivery.createDeliveryTrip2")}
        size="lg"
        fields={[
          {
            name: "sourceType",
            label: t("mer.delivery.orderSource"),
            type: "select",
            required: true,
            col: 6,
            options: Object.entries(SOURCE_LABEL).map(([value, label]) => ({
              value,
              label: t(label),
            })),
          },
          {
            name: "posOrderId",
            label: t("mer.delivery.counterOrder"),
            type: "select",
            col: 6,
            options: [
              { value: "", label: t("mer.delivery.selectCounterOrder") },
              ...posOrders.map(o => ({
                value: o.id,
                label: t("mer.delivery.order", { v0: fmtTime(o.createdAt), v1: fmtVnd(o.total) }),
              })),
            ],
            helpText: t("mer.delivery.selectWhenTheOrderSourceIsA"),
            validate: (v, values) =>
              values.sourceType !== "pos-order" || v || str(values.sourceCode)
                ? null
                : t("mer.delivery.pleaseSelectACounterOrderOrEnter"),
          },
          {
            name: "sourceCode",
            label: t("mer.delivery.orderReference"),
            col: 6,
            placeholder: t("mer.delivery.businessOmnichannelOrderCode"),
            helpText: t("mer.delivery.usedForBusinessOrOmnichannelOrders"),
            validate: (v, values) =>
              values.sourceType === "pos-order" || v
                ? null
                : t("mer.delivery.pleaseEnterAnOrderCode"),
          },
          {
            name: "address",
            label: t("mer.delivery.deliveryAddress"),
            required: true,
            placeholder: t("mer.delivery.houseNumberStreetWardCommuneDistrictProvince"),
          },
          {
            name: "shipperName",
            label: t("mer.delivery.courier"),
            col: 6,
            placeholder: t("mer.delivery.courierName"),
          },
          {
            name: "shippingFee",
            label: t("mer.delivery.deliveryFeeVnd"),
            type: "number",
            col: 3,
            min: 0,
            step: "1000",
          },
          {
            name: "codAmount",
            label: t("mer.delivery.cashOnDeliveryVnd"),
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
        submitLabel={t("mer.delivery.createTrip")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const sourceId = str(values.posOrderId) || str(values.sourceCode);
          if (!sourceId)
            throw new Error(t("mer.delivery.pleaseSelectOrEnterAnOrderCode"));
          const created = await createDelivery(orgId, {
            sourceType: str(values.sourceType) as DeliverySourceType,
            sourceId,
            address: str(values.address),
            shipperName: str(values.shipperName) || undefined,
            shippingFee: num(values.shippingFee),
            codAmount: num(values.codAmount),
          });
          notifySuccess(t("mer.delivery.createdDeliveryTrip", { v0: created.number }));
          setSelected(created);
          await load();
        }}
      />

      <DetailModal
        title={selected ? t("mer.delivery.deliveryTrip", { v0: selected.number }) : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [
                  t("mer.delivery.status"),
                  <StatusBadge color={STATUS_COLOR[selected.status]}>
                    {t(STATUS_LABEL[selected.status])}
                  </StatusBadge>,
                ],
                [
                  t("mer.delivery.cashOnDelivery"),
                  <StatusBadge color={COD_COLOR[selected.codStatus]}>
                    {t(COD_LABEL[selected.codStatus])}
                  </StatusBadge>,
                ],
                [t("mer.delivery.orderSource"), t(SOURCE_LABEL[selected.sourceType])],
                [t("mer.delivery.deliveryAddress"), selected.address],
                [t("mer.delivery.courier"), selected.shipperName ?? t("mer.delivery.unassigned")],
                [t("mer.delivery.deliveryFee"), fmtVnd(selected.shippingFee)],
                [t("mer.delivery.cashAmount"), fmtVnd(selected.codAmount)],
                [t("mer.delivery.created2"), fmtTime(selected.createdAt)],
                [t("mer.delivery.pickedUpAt"), fmtTime(selected.pickedAt)],
                [t("mer.delivery.deliveredAt"), fmtTime(selected.deliveredAt)],
                [t("mer.delivery.recipient"), selected.proof?.receiverName ?? "—"],
                [t("mer.delivery.deliveryFailureReason"), selected.failureReason ?? "—"],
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
                  {t("mer.delivery.assignCourier")}{" "}</Button>
              )}
            {selected.status === "created" && (
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => pickDelivery(orgId, selected.id),
                    t("mer.delivery.courierHasPickedUpTheGoods")
                  )
                }
              >
                {t("mer.delivery.picked")}{" "}</Button>
            )}
            {selected.status === "picked" && (
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => dispatchDelivery(orgId, selected.id),
                    t("mer.delivery.deliveryTripIsOnItsWay")
                  )
                }
              >
                {t("mer.delivery.startDelivery")}{" "}</Button>
            )}
            {(selected.status === "picked" ||
              selected.status === "in-transit") && (
              <React.Fragment>
                <Button
                  color="success"
                  disabled={busy}
                  onClick={() => setDeliverOpen(true)}
                >
                  {t("mer.delivery.deliveredSuccessfully2")}{" "}</Button>
                <Button
                  color="danger"
                  outline
                  disabled={busy}
                  onClick={() => setFailOpen(true)}
                >
                  {t("mer.delivery.deliveryFailed")}{" "}</Button>
              </React.Fragment>
            )}
            {selected.status === "failed" && (
              <Button
                color="warning"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => returnDelivery(orgId, selected.id),
                    t("mer.delivery.goodsHaveBeenReturnedToTheWarehouse")
                  )
                }
              >
                {t("mer.delivery.confirmReturn")}{" "}</Button>
            )}
          </div>
        )}
      </DetailModal>

      <CrudFormModal
        isOpen={assignOpen && !!selected}
        title={t("mer.delivery.assignCourier2")}
        fields={[
          {
            name: "shipperName",
            label: t("mer.delivery.courierName2"),
            required: true,
            placeholder: t("mer.delivery.exampleJohnSmith"),
          },
        ]}
        initialValues={{ shipperName: selected?.shipperName ?? "" }}
        submitLabel={t("mer.delivery.assignCourier")}
        onClose={() => setAssignOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          const updated = await assignShipper(orgId, selected.id, {
            shipperName: str(values.shipperName),
          });
          setSelected(updated);
          notifySuccess(t("mer.delivery.courierAssignedToTheDeliveryTrip"));
          await load();
        }}
      />
      <CrudFormModal
        isOpen={deliverOpen && !!selected}
        title={t("mer.delivery.confirmSuccessfulDelivery")}
        fields={[
          {
            name: "receiverName",
            label: t("mer.delivery.goodsRecipient"),
            required: true,
            placeholder: t("mer.delivery.recipientName"),
          },
          { name: "note", label: t("mer.delivery.receiptNote"), type: "textarea" },
        ]}
        initialValues={{ receiverName: "", note: "" }}
        submitLabel={t("mer.delivery.deliveredSuccessfully2")}
        onClose={() => setDeliverOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          const updated = await deliverDelivery(orgId, selected.id, {
            receiverName: str(values.receiverName),
            note: str(values.note) || undefined,
          });
          setSelected(updated);
          notifySuccess(t("mer.delivery.deliveredSuccessfullyCashCollectedHasBeenRecorded"));
          await load();
        }}
      />
      <CrudFormModal
        isOpen={failOpen && !!selected}
        title={t("mer.delivery.recordDeliveryFailure")}
        fields={[
          {
            name: "reason",
            label: t("mer.delivery.deliveryFailureReason"),
            required: true,
            type: "textarea",
            placeholder: t("mer.delivery.exampleCustomerDidNotAnswerRescheduledFor"),
          },
        ]}
        initialValues={{ reason: "" }}
        submitLabel={t("mer.delivery.recordFailure")}
        onClose={() => setFailOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          const updated = await failDelivery(
            orgId,
            selected.id,
            str(values.reason)
          );
          setSelected(updated);
          notifySuccess(t("mer.delivery.deliveryFailureRecorded"));
          await load();
        }}
      />
    </React.Fragment>
  );
};

const CodView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.delivery.couldNotLoadCashOnDeliveryReconciliation")));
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
    matchesSearch(q, r.shipperName, r.expectedAmount, r.remittedAmount)
  );

  const submitRemittance = async () => {
    if (chosen.length === 0) {
      setAmountError(t("mer.delivery.pleaseSelectAtLeastOneTripWith"));
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) {
      setAmountError(t("mer.delivery.actualRemittedAmountMustBeANon"));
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
      notifySuccess(t("mer.delivery.cashOnDeliveryRemittanceRecorded"));
      setFormOpen(false);
      setChosen([]);
      setAmount("");
      await load();
    } catch (e) {
      notifyError(e, t("mer.delivery.couldNotRecordTheRemittance"));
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
            label: t("mer.delivery.collectedFromCustomers"),
            value: fmtVnd(summary?.collected),
            icon: "ri-hand-coin-line",
            color: "info",
          },
          {
            label: t("mer.delivery.remittedToTheStore"),
            value: fmtVnd(summary?.remitted),
            icon: "ri-bank-line",
            color: "success",
          },
          {
            label: t("mer.delivery.stillAwaitingRemittance"),
            value: fmtVnd(summary?.outstanding),
            icon: "ri-alarm-warning-line",
            color: "warning",
          },
          {
            label: t("mer.delivery.tripsWithCashCollection"),
            value: fmtNum(summary?.deliveryCount),
            icon: "ri-e-bike-2-line",
            color: "primary",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.delivery.cashByStatusVnd")}
            data={[
              { label: t("mer.delivery.collected"), value: summary?.collected ?? 0 },
              { label: t("mer.delivery.remitted"), value: summary?.remitted ?? 0 },
              { label: t("mer.delivery.stillAwaitingRemittance"), value: summary?.outstanding ?? 0 },
            ]}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<CodRemittance>
            title={t("mer.delivery.cashOnDeliveryRemittanceHistory")}
            columns={[
              {
                key: "time",
                header: t("mer.delivery.remittedAt"),
                render: r => fmtTime(r.createdAt),
              },
              {
                key: "shipper",
                header: t("mer.delivery.courier"),
                render: r => r.shipperName ?? "—",
              },
              {
                key: "count",
                header: t("mer.delivery.tripNumber"),
                render: r => fmtNum(r.deliveryIds.length),
              },
              {
                key: "expected",
                header: t("mer.delivery.amountDue"),
                render: r => fmtVnd(r.expectedAmount),
              },
              {
                key: "remitted",
                header: t("mer.delivery.actualRemitted"),
                render: r => fmtVnd(r.remittedAmount),
              },
              {
                key: "difference",
                header: t("mer.delivery.difference"),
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
            searchPlaceholder={t("mer.delivery.searchCourierAmount")}
            onAdd={() => setFormOpen(true)}
            addLabel={t("mer.delivery.recordRemittance")}
            toolbar={
              <Input
                type="select"
                bsSize="sm"
                style={{ width: 200 }}
                value={shipper}
                onChange={e => setShipper(e.target.value)}
              >
                <option value="">{t("mer.delivery.allCouriers")}</option>
                {shippers.map(name => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Input>
            }
            emptyTitle={t("mer.delivery.noRemittancesYet")}
            emptyHint={t("mer.delivery.whenCouriersRemitCollectedCashRecordIt")}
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
          {t("mer.delivery.recordCashOnDeliveryRemittance")}{" "}</ModalHeader>
        <ModalBody>
          {amountError && (
            <Alert color="danger" className="py-2">
              {amountError}
            </Alert>
          )}
          <p className="text-muted fs-13">
            {t("mer.delivery.selectTripsWithCashCollected")}{shipper ? t("mer.delivery.of", { v0: shipper }) : ""}{t("mer.delivery.totalAmountDueForTheSelectedTrips")}{" "}
            <strong>{fmtVnd(chosenTotal)}</strong>
          </p>
          {eligible.length === 0 ? (
            <p className="text-muted mb-0">
              {t("mer.delivery.noTripsWithCollectedCashAreAwaiting")}{" "}</p>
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
            <Label>{t("mer.delivery.actualRemittedAmountVnd")}</Label>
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
                chosenTotal ? String(chosenTotal) : t("mer.delivery.enterTheActualRemittedAmount")
              }
            />
            <div className="text-muted fs-12 mt-1">
              {t("mer.delivery.theDifferenceFromTheAmountDueWill")}{" "}</div>
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button
            color="light"
            onClick={() => setFormOpen(false)}
            disabled={busy}
          >
            {t("mer.delivery.cancel")}{" "}</Button>
          <Button
            color="primary"
            onClick={() => void submitRemittance()}
            disabled={busy}
          >
            {busy ? <Spinner size="sm" /> : t("mer.delivery.recordRemittance")}
          </Button>
        </ModalFooter>
      </Modal>
    </React.Fragment>
  );
};

const FeeTablesView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.delivery.couldNotLoadTheDeliveryFeeTable")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter(r => matchesSearch(q, r.name, r.zone));
  const fields: CrudField[] = [
    {
      name: "name",
      label: t("mer.delivery.feeLineName"),
      required: true,
      col: 6,
      placeholder: t("mer.delivery.exampleInnerCityUnder5Km"),
    },
    {
      name: "zone",
      label: t("mer.delivery.deliveryZone"),
      required: true,
      col: 6,
      placeholder: t("mer.delivery.exampleInnerCity"),
      disabled: !!editing,
    },
    {
      name: "minDistanceKm",
      label: t("mer.delivery.distanceFromKm"),
      type: "number",
      required: true,
      col: 3,
      min: 0,
      step: "0.1",
      disabled: !!editing,
    },
    {
      name: "maxDistanceKm",
      label: t("mer.delivery.toKm"),
      type: "number",
      required: true,
      col: 3,
      min: 0,
      step: "0.1",
      disabled: !!editing,
      validate: (v, values) =>
        Number(v) >= Number(values.minDistanceKm)
          ? null
          : t("mer.delivery.distanceToMustBeGreaterThanOr"),
    },
    {
      name: "minOrderValue",
      label: t("mer.delivery.orderValueFromVnd"),
      type: "number",
      col: 3,
      min: 0,
      step: "1000",
      disabled: !!editing,
    },
    {
      name: "maxOrderValue",
      label: t("mer.delivery.toVndEmptyUnlimited"),
      type: "number",
      col: 3,
      min: 0,
      step: "1000",
      disabled: !!editing,
    },
    {
      name: "baseFee",
      label: t("mer.delivery.baseFeeVnd"),
      type: "number",
      required: true,
      col: 4,
      min: 0,
      step: "1000",
    },
    {
      name: "perKmFee",
      label: t("mer.delivery.feePerKmVnd"),
      type: "number",
      col: 4,
      min: 0,
      step: "500",
    },
    {
      name: "bulkySurcharge",
      label: t("mer.delivery.bulkyGoodsSurchargeVnd"),
      type: "number",
      col: 4,
      min: 0,
      step: "1000",
    },
    ...(editing
      ? [{ name: "active", label: t("mer.delivery.active"), type: "checkbox" as const }]
      : []),
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.delivery.feeLines"),
            value: fmtNum(rows.length),
            icon: "ri-price-tag-3-line",
            color: "primary",
          },
          {
            label: t("mer.delivery.active"),
            value: fmtNum(rows.filter(r => r.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: t("mer.delivery.deliveryZone"),
            value: fmtNum(new Set(rows.map(r => r.zone)).size),
            icon: "ri-map-pin-line",
            color: "info",
          },
          {
            label: t("mer.delivery.lowestBaseFee"),
            value: rows.length
              ? fmtVnd(Math.min(...rows.map(r => r.baseFee)))
              : "—",
            icon: "ri-money-dollar-circle-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<DeliveryFeeTable>
        title={t("mer.delivery.deliveryFeeTable")}
        columns={[
          {
            key: "name",
            header: t("mer.delivery.feeLineName"),
            render: r => <span className="fw-medium">{r.name}</span>,
          },
          { key: "zone", header: t("mer.delivery.zone"), render: r => r.zone },
          {
            key: "distance",
            header: t("mer.delivery.distance"),
            render: r =>
              `${fmtNum(r.minDistanceKm)} – ${fmtNum(r.maxDistanceKm)} km`,
          },
          {
            key: "order",
            header: t("mer.delivery.orderValue"),
            render: r =>
              `${fmtVnd(r.minOrderValue)}${r.maxOrderValue !== undefined ? ` – ${fmtVnd(r.maxOrderValue)}` : t("mer.delivery.andUp")}`,
          },
          { key: "fee", header: t("mer.delivery.baseFee"), render: r => fmtVnd(r.baseFee) },
          {
            key: "active",
            header: t("mer.delivery.status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? t("mer.delivery.active") : t("mer.delivery.stopApplying")}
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
                    label: t("mer.delivery.viewDetails"),
                    icon: "ri-eye-line",
                    onClick: () => setSelected(r),
                  },
                  {
                    label: t("mer.delivery.editFeeLine"),
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.delivery.deleteFeeLine"),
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
        searchPlaceholder={t("mer.delivery.searchFeeLineNameZone")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.delivery.addFeeLine")}
        emptyTitle={t("mer.delivery.noDeliveryFeeTableYet")}
        emptyHint={t("mer.delivery.addFeeLinesByZoneAndDistance")}
        onRowClick={setSelected}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing ? t("mer.delivery.editFeeLine2", { v0: editing.name }) : t("mer.delivery.addDeliveryFeeLine")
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
        submitLabel={t("mer.delivery.saveFeeLine")}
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
            notifySuccess(t("mer.delivery.feeLineUpdated"));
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
            notifySuccess(t("mer.delivery.deliveryFeeLineAdded"));
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.delivery.deleteThisFeeLine")}
        message={
          deleting ? t("mer.delivery.feeLineWillBeRemovedFromThe", { v0: deleting.name }) : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteFeeTable(orgId, deleting.id);
          notifySuccess(t("mer.delivery.feeLineDeleted"));
          await load();
        }}
      />
      <DetailModal
        title={selected?.name ?? null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.delivery.deliveryZone"), selected.zone],
                [
                  t("mer.delivery.status"),
                  selected.active ? t("mer.delivery.active") : t("mer.delivery.stopApplying"),
                ],
                [
                  t("mer.delivery.distance"),
                  `${fmtNum(selected.minDistanceKm)} – ${fmtNum(selected.maxDistanceKm)} km`,
                ],
                [t("mer.delivery.baseFee"), fmtVnd(selected.baseFee)],
                [t("mer.delivery.feePerKm"), fmtVnd(selected.perKmFee)],
                [t("mer.delivery.bulkySurcharge"), fmtVnd(selected.bulkySurcharge)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const SlaWindowsView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.delivery.couldNotLoadDeliveryPromiseWindows")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter(r => matchesSearch(q, r.name, r.zone));

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.delivery.promiseWindow"),
            value: fmtNum(rows.length),
            icon: "ri-timer-line",
            color: "primary",
          },
          {
            label: t("mer.delivery.active"),
            value: fmtNum(rows.filter(r => r.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: t("mer.delivery.deliveryZone"),
            value: fmtNum(new Set(rows.map(r => r.zone)).size),
            icon: "ri-map-pin-line",
            color: "info",
          },
          {
            label: t("mer.delivery.fastestPromise"),
            value: rows.length
              ? t("mer.delivery.hours", { v0: fmtNum(Math.min(...rows.map(r => r.promisedHours))) })
              : "—",
            icon: "ri-flashlight-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<DeliverySlaWindow>
        title={t("mer.delivery.deliveryTimePromiseWindows")}
        columns={[
          {
            key: "name",
            header: t("mer.delivery.windowName"),
            render: r => <span className="fw-medium">{r.name}</span>,
          },
          { key: "zone", header: t("mer.delivery.zone"), render: r => r.zone },
          {
            key: "distance",
            header: t("mer.delivery.distance"),
            render: r =>
              `${fmtNum(r.minDistanceKm)} – ${fmtNum(r.maxDistanceKm)} km`,
          },
          {
            key: "hours",
            header: t("mer.delivery.promisedDeliveryWithin"),
            render: r => t("mer.delivery.hours", { v0: fmtNum(r.promisedHours) }),
          },
          {
            key: "cutoff",
            header: t("mer.delivery.orderCutOffHour"),
            render: r =>
              r.cutoffHour !== undefined ? `${r.cutoffHour}:00` : "—",
          },
          {
            key: "active",
            header: t("mer.delivery.status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? t("mer.delivery.active") : t("mer.delivery.stopApplying")}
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
                    label: t("mer.delivery.editPromiseWindow"),
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.delivery.deletePromiseWindow"),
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
        searchPlaceholder={t("mer.delivery.searchWindowNameZone")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.delivery.addPromiseWindow")}
        emptyTitle={t("mer.delivery.noDeliveryPromiseWindowsYet")}
        emptyHint={t("mer.delivery.addDeliveryTimePromisesByZone")}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing ? t("mer.delivery.editWindow", { v0: editing.name }) : t("mer.delivery.addDeliveryPromiseWindow")
        }
        fields={[
          {
            name: "name",
            label: t("mer.delivery.windowName"),
            required: true,
            col: 6,
            placeholder: t("mer.delivery.exampleFastInnerCityDelivery"),
          },
          {
            name: "zone",
            label: t("mer.delivery.deliveryZone"),
            required: true,
            col: 6,
            placeholder: t("mer.delivery.exampleInnerCity"),
            disabled: !!editing,
          },
          {
            name: "minDistanceKm",
            label: t("mer.delivery.distanceFromKm"),
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "0.1",
            disabled: !!editing,
          },
          {
            name: "maxDistanceKm",
            label: t("mer.delivery.toKm"),
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "0.1",
            disabled: !!editing,
            validate: (v, values) =>
              Number(v) >= Number(values.minDistanceKm)
                ? null
                : t("mer.delivery.distanceToMustBeGreaterThanOr"),
          },
          {
            name: "promisedHours",
            label: t("mer.delivery.promisedDeliveryWithinHours"),
            type: "number",
            required: true,
            col: 3,
            min: 1,
            step: "1",
          },
          {
            name: "cutoffHour",
            label: t("mer.delivery.orderCutOffHour023"),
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
                  label: t("mer.delivery.active"),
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
        submitLabel={t("mer.delivery.savePromiseWindow")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateSlaWindow(orgId, editing.id, {
              name: str(values.name),
              promisedHours: num(values.promisedHours),
              active: values.active === true,
            });
            notifySuccess(t("mer.delivery.promiseWindowUpdated"));
          } else {
            await createSlaWindow(orgId, {
              name: str(values.name),
              zone: str(values.zone),
              minDistanceKm: num(values.minDistanceKm),
              maxDistanceKm: num(values.maxDistanceKm),
              promisedHours: num(values.promisedHours),
              cutoffHour: optNum(values.cutoffHour),
            });
            notifySuccess(t("mer.delivery.deliveryPromiseWindowAdded"));
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.delivery.deleteThisPromiseWindow")}
        message={deleting ? t("mer.delivery.windowWillBeDeleted", { v0: deleting.name }) : ""}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteSlaWindow(orgId, deleting.id);
          notifySuccess(t("mer.delivery.promiseWindowDeleted"));
          await load();
        }}
      />
    </React.Fragment>
  );
};

const DeliverySection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    deliveries: t("mer.delivery.deliveryTrips"),
    cod: t("mer.delivery.cashOnDeliveryReconciliation"),
    "fee-tables": t("mer.delivery.deliveryFeeTable"),
    "sla-windows": t("mer.delivery.deliveryTimePromiseWindows"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? t("mer.delivery.deliveryCashOnDelivery")}
          pageTitle={t("mer.delivery.deliveryCashOnDelivery")}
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
