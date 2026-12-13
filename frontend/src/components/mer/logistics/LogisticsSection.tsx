"use client";

import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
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

// Logistics & shipping — Velzon UI: KPIs + charts from real
// shipments, shared table, popups for carriers, shipments,
// rate tables, SLAs, warehouse rules; COD reconciliation and
// shipment journey timeline.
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
            {t("mer.logistics.noDataToChartYet")}{" "}</p>
        ) : (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={[{ name: t("mer.logistics.quantity"), data: data.map(d => d.value) }]}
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

const STATUS_LABEL: Record<Shipment["status"], string> = {
  created: "mer.logistics.created",
  dispatched: "mer.logistics.handedToCarrier",
  "in-transit": "mer.logistics.inTransit",
  "out-for-delivery": "mer.logistics.outForDelivery",
  delivered: "mer.logistics.delivered",
  failed: "mer.logistics.deliveryFailed",
  returned: "mer.logistics.returned",
  cancelled: "mer.logistics.cancelled",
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
  "pos-order": "mer.logistics.counterOrder",
  "omni-order": "mer.logistics.omnichannelOrder",
  manual: "mer.logistics.createdManually",
};

function useCarriers(orgId: string) {
  const { t } = useTranslation();
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setCarriers(newest(await listCarriers(orgId)));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.logistics.couldNotLoadCarriers")));
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);
  return { carriers, error, load };
}
const carrierOptions = (carriers: Carrier[], placeholder: string) => [
  { value: "", label: placeholder },
  ...carriers
    .filter(c => c.active)
    .map(c => ({ value: c.id, label: `${c.name} (${c.code})` })),
];
const carrierName = (carriers: Carrier[], id: string | undefined, t: TFunction) =>
  id
    ? (carriers.find(c => c.id === id)?.name ?? t("mer.logistics.carrier"))
    : t("mer.logistics.noCarrierSelected");

function useShipments(orgId: string) {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.logistics.couldNotLoadShipments")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);
  return { shipments, total, loading, error, load };
}

const ShipmentsView = () => {
  const { t } = useTranslation();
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
      matchesSearch(
        q,
        s.number,
        s.trackingCode,
        s.address,
        s.zone,
        carrierName(carriers, s.carrierId, t),
        t(STATUS_LABEL[s.status])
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
      notifySuccess(t("mer.logistics.handedShipmentsToTheCarrier", { v0: done.length }));
      setChosen([]);
      await load();
    } catch (e) {
      notifyError(e, t("mer.logistics.couldNotHandOverTheSelectedShipments"));
    } finally {
      setBusy(false);
    }
  };

  const fields: CrudField[] = [
    {
      name: "sourceType",
      label: t("mer.logistics.orderSource"),
      type: "select",
      required: true,
      col: 6,
      options: Object.entries(SOURCE_LABEL).map(([value, label]) => ({
        value,
        label: t(label),
      })),
    },
    {
      name: "sourceId",
      label: t("mer.logistics.orderReference"),
      col: 6,
      placeholder: t("mer.logistics.orderCodeToDeliverIfAny"),
    },
    {
      name: "carrierId",
      label: t("mer.logistics.carrier"),
      type: "select",
      col: 6,
      options: carrierOptions(carriers, t("mer.logistics.noCarrierSelected2")),
    },
    {
      name: "warehouseId",
      label: t("mer.logistics.dispatchWarehouse"),
      type: "select",
      col: 6,
      options: [
        { value: "", label: t("mer.logistics.noWarehouseSelected") },
        ...warehouses
          .filter(w => w.active)
          .map(w => ({ value: w.id, label: `${w.code} · ${w.name}` })),
      ],
      helpText:
        warehouses.length === 0 ? t("mer.logistics.couldNotLoadTheWarehouseList") : undefined,
    },
    {
      name: "zone",
      label: t("mer.logistics.deliveryZone"),
      required: true,
      col: 4,
      placeholder: t("mer.logistics.exampleSouthRegion"),
    },
    {
      name: "distanceKm",
      label: t("mer.logistics.distanceKm"),
      type: "number",
      col: 4,
      min: 0,
      step: "0.1",
    },
    {
      name: "weightGrams",
      label: t("mer.logistics.weightGrams"),
      type: "number",
      col: 4,
      min: 0,
      step: "1",
    },
    {
      name: "shippingFee",
      label: t("mer.logistics.freightFeeVnd"),
      type: "number",
      col: 4,
      min: 0,
      step: "1000",
    },
    {
      name: "codAmount",
      label: t("mer.logistics.cashOnDeliveryVnd"),
      type: "number",
      col: 4,
      min: 0,
      step: "1000",
    },
    { name: "bulky", label: t("mer.logistics.bulkyGoods"), type: "checkbox", col: 4 },
    {
      name: "address",
      label: t("mer.logistics.deliveryAddress"),
      required: true,
      placeholder: t("mer.logistics.houseNumberStreetWardCommuneDistrictProvince"),
    },
    {
      name: "lines",
      label: t("mer.logistics.parcelContents"),
      type: "textarea",
      placeholder: "SKU-001:2",
      helpText:
        t("mer.logistics.oneItemPerLineAsItemCode"),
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
          : t("mer.logistics.eachLineMustBeItemCodeQuantity"),
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.logistics.totalShipments"),
            value: fmtNum(total),
            icon: "ri-truck-line",
            color: "primary",
          },
          {
            label: t("mer.logistics.inTransit"),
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
            label: t("mer.logistics.delivered"),
            value: fmtNum(
              shipments.filter(s => s.status === "delivered").length
            ),
            icon: "ri-checkbox-circle-line",
            color: "success",
          },
          {
            label: t("mer.logistics.cashCollectedFromDeliveredShipments"),
            value: fmtVnd(codPending),
            icon: "ri-money-dollar-circle-line",
            color: "warning",
            hint: t("mer.logistics.reconcileWithCarriersUnderCashReconciliation"),
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.logistics.shipmentsByStatus")}
            data={(Object.keys(STATUS_LABEL) as Shipment["status"][]).map(
              s => ({
                label: t(STATUS_LABEL[s]),
                value: shipments.filter(x => x.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<Shipment>
            title={t("mer.logistics.shipments")}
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
                header: t("mer.logistics.shipmentNumber"),
                render: s => (
                  <div>
                    <div className="fw-medium">{s.number}</div>
                    <div className="text-muted fs-12">
                      {s.trackingCode ?? t("mer.logistics.noCarrierCodeYet")} ·{" "}
                      {fmtTime(s.createdAt)}
                    </div>
                  </div>
                ),
              },
              {
                key: "carrier",
                header: t("mer.logistics.carrier2"),
                render: s => carrierName(carriers, s.carrierId, t),
              },
              {
                key: "address",
                header: t("mer.logistics.deliveryAddress"),
                render: s => s.address,
              },
              {
                key: "money",
                header: t("mer.logistics.freightCod"),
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
                header: t("mer.logistics.status"),
                render: s => (
                  <StatusBadge color={STATUS_COLOR[s.status]}>
                    {t(STATUS_LABEL[s.status])}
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
                        label: t("mer.logistics.viewDetails"),
                        icon: "ri-eye-line",
                        onClick: () => setSelected(s),
                      },
                      {
                        label: t("mer.logistics.cancelShipment"),
                        icon: "ri-close-circle-line",
                        color: "danger",
                        hidden:
                          s.status !== "created" && s.status !== "dispatched",
                        onClick: async () => {
                          try {
                            setSelected(await cancelShipment(orgId, s.id));
                            notifySuccess(t("mer.logistics.cancelledShipment", { v0: s.number }));
                            await load();
                          } catch (e) {
                            notifyError(e, t("mer.logistics.couldNotCancelTheShipment"));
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
            searchPlaceholder={t("mer.logistics.searchShipmentNumberAddressCarrier")}
            onAdd={() => setFormOpen(true)}
            addLabel={t("mer.logistics.createShipment")}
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
                  <option value="">{t("mer.logistics.allStatuses")}</option>
                  {Object.entries(STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </Input>
                <Button
                  color="light"
                  disabled={busy || chosen.length === 0}
                  onClick={() => void dispatchChosen()}
                >
                  {t("mer.logistics.handOverSelected")}{chosen.length})
                </Button>
              </React.Fragment>
            }
            emptyTitle={t("mer.logistics.noShipmentsYet")}
            emptyHint={t("mer.logistics.createYourFirstShipmentToDeliverVia")}
            onRowClick={setSelected}
            selectedKey={selected?.id}
          />
        </Col>
      </Row>

      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.logistics.createShipment")}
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
        submitLabel={t("mer.logistics.createShipment")}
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
          notifySuccess(t("mer.logistics.createdShipment", { v0: created.number }));
          setSelected(created);
          await load();
        }}
      />
      <DetailModal
        title={selected ? t("mer.logistics.shipment", { v0: selected.number }) : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [
                  t("mer.logistics.status"),
                  <StatusBadge color={STATUS_COLOR[selected.status]}>
                    {t(STATUS_LABEL[selected.status])}
                  </StatusBadge>,
                ],
                [t("mer.logistics.carrierCode"), selected.trackingCode ?? t("mer.logistics.noneYet")],
                [t("mer.logistics.carrier"), carrierName(carriers, selected.carrierId, t)],
                [t("mer.logistics.orderSource"), t(SOURCE_LABEL[selected.sourceType])],
                [t("mer.logistics.deliveryAddress"), selected.address],
                [t("mer.logistics.deliveryZone"), selected.zone],
                [t("mer.logistics.distance"), `${fmtNum(selected.distanceKm)} km`],
                [
                  t("mer.logistics.weight"),
                  `${fmtNum(selected.weightGrams)} gram${selected.bulky ? t("mer.logistics.bulky") : ""}`,
                ],
                [
                  t("mer.logistics.freightFee"),
                  fmtVnd(selected.actualFee ?? selected.shippingFee),
                ],
                [t("mer.logistics.cashOnDelivery"), fmtVnd(selected.codAmount)],
                [t("mer.logistics.handedToCarrierAt"), fmtTime(selected.dispatchedAt)],
                [t("mer.logistics.deliveredAt"), fmtTime(selected.deliveredAt)],
                [t("mer.logistics.incidents"), selected.exceptionReason ?? "—"],
              ]
            : []
        }
      >
        {selected && selected.lines.length > 0 && (
          <React.Fragment>
            <h6 className="mt-3">{t("mer.logistics.parcelContents")}</h6>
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

const TrackingView = () => {
  const { t } = useTranslation();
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
      setLookupError(errText(e, t("mer.logistics.couldNotLoadTheShipmentJourney")));
    } finally {
      setBusy(false);
    }
  };

  const filtered = shipments.filter(s =>
    matchesSearch(q, s.number, s.trackingCode, s.address, t(STATUS_LABEL[s.status]))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error ?? lookupError} />
      <KpiRow
        items={[
          {
            label: t("mer.logistics.shipmentsBeingTracked"),
            value: fmtNum(shipments.length),
            icon: "ri-route-line",
            color: "primary",
          },
          {
            label: t("mer.logistics.outForDelivery"),
            value: fmtNum(
              shipments.filter(s => s.status === "out-for-delivery").length
            ),
            icon: "ri-e-bike-2-line",
            color: "warning",
          },
          {
            label: t("mer.logistics.delivered"),
            value: fmtNum(
              shipments.filter(s => s.status === "delivered").length
            ),
            icon: "ri-checkbox-circle-line",
            color: "success",
          },
          {
            label: t("mer.logistics.deliveryFailedReturned"),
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
            title={t("mer.logistics.selectAShipmentToViewItsJourney")}
            columns={[
              {
                key: "number",
                header: t("mer.logistics.shipmentNumber"),
                render: s => <span className="fw-medium">{s.number}</span>,
              },
              {
                key: "carrier",
                header: t("mer.logistics.carrier2"),
                render: s => carrierName(carriers, s.carrierId, t),
              },
              {
                key: "address",
                header: t("mer.logistics.deliveryAddress"),
                render: s => s.address,
              },
              {
                key: "status",
                header: t("mer.logistics.status"),
                render: s => (
                  <StatusBadge color={STATUS_COLOR[s.status]}>
                    {t(STATUS_LABEL[s.status])}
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
            searchPlaceholder={t("mer.logistics.searchShipmentNumberAddress")}
            emptyTitle={t("mer.logistics.noShipmentsYet")}
            emptyHint={t("mer.logistics.createAShipmentFirstToTrackThe")}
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
              <h5 className="card-title mb-3">{t("mer.logistics.deliveryJourney")}</h5>
              {busy && <Spinner size="sm" />}
              {!busy && !tracking && (
                <p className="text-muted mb-0">
                  {t("mer.logistics.selectAShipmentOnTheLeftTo")}{" "}</p>
              )}
              {tracking && (
                <React.Fragment>
                  <p className="mb-3">
                    <strong>{tracking.shipment.number}</strong>{" "}
                    <StatusBadge color={STATUS_COLOR[tracking.shipment.status]}>
                      {t(STATUS_LABEL[tracking.shipment.status])}
                    </StatusBadge>
                    <span className="text-muted d-block fs-13 mt-1">
                      {carrierName(carriers, tracking.shipment.carrierId, t)} ·{" "}
                      {tracking.shipment.address}
                    </span>
                  </p>
                  {tracking.events.length === 0 ? (
                    <p className="text-muted mb-0">
                      {t("mer.logistics.noJourneyMilestonesYet")}{" "}</p>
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
                              {t(STATUS_LABEL[ev.status])}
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

const CarriersView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(logisticsOrgId);
  const { carriers, error, load } = useCarriers(orgId);
  const [services, setServices] = useState<CarrierService[]>([]);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [editing, setEditing] = useState<Carrier | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [serviceFor, setServiceFor] = useState<Carrier | null>(null);
  const [deleting, setDeleting] = useState<Carrier | null>(null);
  const [selected, setSelected] = useState<Carrier | null>(null);

  const filtered = carriers.filter(c => matchesSearch(q, c.code, c.name));

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.logistics.carrier"),
            value: fmtNum(carriers.length),
            icon: "ri-truck-line",
            color: "primary",
          },
          {
            label: t("mer.logistics.inUse"),
            value: fmtNum(carriers.filter(c => c.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: t("mer.logistics.outOfUse"),
            value: fmtNum(carriers.filter(c => !c.active).length),
            icon: "ri-pause-circle-line",
            color: "warning",
          },
          {
            label: t("mer.logistics.serviceJustAdded"),
            value: fmtNum(services.length),
            icon: "ri-service-line",
            color: "info",
            hint: t("mer.logistics.inThisSession"),
          },
        ]}
      />
      <CrudDataTable<Carrier>
        title={t("mer.logistics.carrier")}
        columns={[
          {
            key: "code",
            header: t("mer.logistics.carrierCode2"),
            render: c => <span className="fw-medium">{c.code}</span>,
          },
          { key: "name", header: t("mer.logistics.carrierName"), render: c => c.name },
          {
            key: "active",
            header: t("mer.logistics.status"),
            render: c => (
              <StatusBadge color={c.active ? "success" : "secondary"}>
                {c.active ? t("mer.logistics.inUse") : t("mer.logistics.outOfUse")}
              </StatusBadge>
            ),
          },
          {
            key: "updated",
            header: t("mer.logistics.updated"),
            render: c => fmtTime(c.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.logistics.viewDetails"),
                    icon: "ri-eye-line",
                    onClick: () => setSelected(c),
                  },
                  {
                    label: t("mer.logistics.editCarrier"),
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(c);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.logistics.addDeliveryService"),
                    icon: "ri-add-circle-line",
                    onClick: () => setServiceFor(c),
                  },
                  {
                    label: t("mer.logistics.deleteCarrier"),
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
        searchPlaceholder={t("mer.logistics.searchCarrierCodeName")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.logistics.addCarrier")}
        emptyTitle={t("mer.logistics.noCarriersYet")}
        emptyHint={t("mer.logistics.addACarrierToCreateShipmentsAnd")}
        onRowClick={setSelected}
      />
      {services.length > 0 && (
        <CrudDataTable<CarrierService>
          title={t("mer.logistics.deliveryServicesAddedInThisSession")}
          columns={[
            {
              key: "carrier",
              header: t("mer.logistics.carrier2"),
              render: s => carrierName(carriers, s.carrierId, t),
            },
            { key: "code", header: t("mer.logistics.serviceCode"), render: s => s.code },
            { key: "name", header: t("mer.logistics.serviceName"), render: s => s.name },
            {
              key: "hours",
              header: t("mer.logistics.estimatedTime"),
              render: s => t("mer.logistics.hours", { v0: fmtNum(s.estimatedTransitHours) }),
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
        title={editing ? t("mer.logistics.editCarrier2", { v0: editing.name }) : t("mer.logistics.addCarrier2")}
        fields={[
          {
            name: "code",
            label: t("mer.logistics.carrierCode2"),
            required: true,
            col: 6,
            placeholder: t("mer.logistics.exampleFastDelivery"),
            disabled: !!editing,
            pattern: /^[a-z0-9][a-z0-9-]*$/,
            patternMessage: t("mer.logistics.carrierCodeMayOnlyContainLowercaseLetters"),
          },
          {
            name: "name",
            label: t("mer.logistics.carrierName"),
            required: true,
            col: 6,
            placeholder: t("mer.logistics.carrierName2"),
          },
          ...(editing
            ? [
                {
                  name: "active",
                  label: t("mer.logistics.inUse"),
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
        submitLabel={t("mer.logistics.saveCarrier")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateCarrier(orgId, editing.id, {
              name: str(values.name),
              active: values.active === true,
            });
            notifySuccess(t("mer.logistics.carrierUpdated"));
          } else {
            await createCarrier(orgId, {
              code: str(values.code),
              name: str(values.name),
            });
            notifySuccess(t("mer.logistics.carrierAdded"));
          }
          await load();
        }}
      />
      <CrudFormModal
        isOpen={!!serviceFor}
        title={
          serviceFor
            ? t("mer.logistics.addServiceFor", { v0: serviceFor.name })
            : t("mer.logistics.addDeliveryService")
        }
        fields={[
          {
            name: "code",
            label: t("mer.logistics.serviceCode"),
            required: true,
            col: 6,
            placeholder: t("mer.logistics.exampleFastDelivery"),
            pattern: /^[a-z0-9][a-z0-9-]*$/,
            patternMessage:
              t("mer.logistics.serviceCodeMayOnlyContainLowercaseLetters"),
          },
          {
            name: "name",
            label: t("mer.logistics.serviceName"),
            required: true,
            col: 6,
            placeholder: t("mer.logistics.exampleFastDelivery2"),
          },
          {
            name: "estimatedTransitHours",
            label: t("mer.logistics.estimatedTransitTimeHours"),
            type: "number",
            required: true,
            col: 6,
            min: 1,
            step: "1",
          },
        ]}
        initialValues={{ code: "", name: "", estimatedTransitHours: "24" }}
        submitLabel={t("mer.logistics.addService")}
        onClose={() => setServiceFor(null)}
        onSubmit={async values => {
          if (!serviceFor) return;
          const created = await createCarrierService(orgId, serviceFor.id, {
            code: str(values.code),
            name: str(values.name),
            estimatedTransitHours: num(values.estimatedTransitHours),
          });
          setServices(prev => [created, ...prev]);
          notifySuccess(t("mer.logistics.addedService", { v0: created.name }));
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.logistics.deleteThisCarrier")}
        message={
          deleting ? t("mer.logistics.carrierWillBeRemovedFromTheList", { v0: deleting.name }) : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteCarrier(orgId, deleting.id);
          notifySuccess(t("mer.logistics.carrierDeleted"));
          await load();
        }}
      />
      <DetailModal
        title={selected?.name ?? null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.logistics.carrierCode2"), selected.code],
                [t("mer.logistics.carrierName"), selected.name],
                [t("mer.logistics.status"), selected.active ? t("mer.logistics.inUse") : t("mer.logistics.outOfUse")],
                [t("mer.logistics.updated"), fmtTime(selected.updatedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const RateTablesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(logisticsOrgId);
  const { carriers, error } = useCarriers(orgId);
  const [rows, setRows] = useState<RateTable[]>([]);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const filtered = rows.filter(r =>
    matchesSearch(q, carrierName(carriers, r.carrierId, t), r.zone)
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Alert color="info" className="py-2">
        {t("mer.logistics.theTableBelowShowsRateLinesJust")}{" "}</Alert>
      <CrudDataTable<RateTable>
        title={t("mer.logistics.freightRateTables")}
        columns={[
          {
            key: "carrier",
            header: t("mer.logistics.carrier2"),
            render: r => carrierName(carriers, r.carrierId, t),
          },
          { key: "zone", header: t("mer.logistics.zone"), render: r => r.zone },
          {
            key: "distance",
            header: t("mer.logistics.distance"),
            render: r =>
              `${fmtNum(r.minDistanceKm)} – ${fmtNum(r.maxDistanceKm)} km`,
          },
          {
            key: "weight",
            header: t("mer.logistics.weight"),
            render: r =>
              `${fmtNum(r.minWeightGrams)} – ${fmtNum(r.maxWeightGrams)} gram`,
          },
          { key: "fee", header: t("mer.logistics.baseFee"), render: r => fmtVnd(r.baseFee) },
          {
            key: "extra",
            header: t("mer.logistics.additionalFee"),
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
        searchPlaceholder={t("mer.logistics.searchCarrierZone")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.logistics.addRateLine")}
        emptyTitle={t("mer.logistics.noRateLinesCreatedInThisSession")}
        emptyHint={t("mer.logistics.addRateLinesByCarrierZoneDistance")}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.logistics.addFreightRateLine")}
        size="lg"
        fields={[
          {
            name: "carrierId",
            label: t("mer.logistics.carrier"),
            type: "select",
            required: true,
            col: 6,
            options: carrierOptions(carriers, t("mer.logistics.selectCarrier")),
            validate: v => (v ? null : t("mer.logistics.pleaseSelectACarrier")),
          },
          {
            name: "zone",
            label: t("mer.logistics.deliveryZone"),
            required: true,
            col: 6,
            placeholder: t("mer.logistics.exampleSouthRegion"),
          },
          {
            name: "minDistanceKm",
            label: t("mer.logistics.distanceFromKm"),
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "0.1",
          },
          {
            name: "maxDistanceKm",
            label: t("mer.logistics.toKm"),
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "0.1",
            validate: (v, values) =>
              Number(v) >= Number(values.minDistanceKm)
                ? null
                : t("mer.logistics.distanceToMustBeGreaterThanOr"),
          },
          {
            name: "minWeightGrams",
            label: t("mer.logistics.weightFromGrams"),
            type: "number",
            col: 3,
            min: 0,
            step: "1",
          },
          {
            name: "maxWeightGrams",
            label: t("mer.logistics.toGrams"),
            type: "number",
            col: 3,
            min: 0,
            step: "1",
            validate: (v, values) =>
              !v || Number(v) >= Number(values.minWeightGrams || 0)
                ? null
                : t("mer.logistics.weightToMustBeGreaterThanOr"),
          },
          {
            name: "baseFee",
            label: t("mer.logistics.baseFeeVnd"),
            type: "number",
            required: true,
            col: 3,
            min: 0,
            step: "1000",
          },
          {
            name: "perKmFee",
            label: t("mer.logistics.feePerKmVnd"),
            type: "number",
            col: 3,
            min: 0,
            step: "500",
          },
          {
            name: "perKgFee",
            label: t("mer.logistics.feePerKgVnd"),
            type: "number",
            col: 3,
            min: 0,
            step: "500",
          },
          {
            name: "bulkySurcharge",
            label: t("mer.logistics.bulkySurchargeVnd"),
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
        submitLabel={t("mer.logistics.saveRateLine")}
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
          notifySuccess(t("mer.logistics.freightRateLineSaved"));
        }}
      />
    </React.Fragment>
  );
};

const PromisesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(logisticsOrgId);
  const { carriers, error } = useCarriers(orgId);
  const [rows, setRows] = useState<DeliveryPromise[]>([]);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const filtered = rows.filter(r =>
    matchesSearch(q, carrierName(carriers, r.carrierId, t), r.zone)
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Alert color="info" className="py-2">
        {t("mer.logistics.theTableBelowShowsPromisesJustCreated")}{" "}</Alert>
      <CrudDataTable<DeliveryPromise>
        title={t("mer.logistics.deliveryTimePromises")}
        columns={[
          {
            key: "carrier",
            header: t("mer.logistics.carrier2"),
            render: r => carrierName(carriers, r.carrierId, t),
          },
          { key: "zone", header: t("mer.logistics.zone"), render: r => r.zone },
          {
            key: "hours",
            header: t("mer.logistics.promiseWindow"),
            render: r => t("mer.logistics.hours2", { v0: fmtNum(r.minHours), v1: fmtNum(r.maxHours) }),
          },
          {
            key: "active",
            header: t("mer.logistics.status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? t("mer.logistics.active") : t("mer.logistics.stopApplying")}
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
        searchPlaceholder={t("mer.logistics.searchCarrierZone")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.logistics.addPromise")}
        emptyTitle={t("mer.logistics.noPromisesCreatedInThisSessionYet")}
        emptyHint={t("mer.logistics.addDeliveryTimePromisesByCarrierAnd")}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.logistics.addDeliveryPromise")}
        fields={[
          {
            name: "carrierId",
            label: t("mer.logistics.carrier"),
            type: "select",
            required: true,
            col: 6,
            options: carrierOptions(carriers, t("mer.logistics.selectCarrier")),
            validate: v => (v ? null : t("mer.logistics.pleaseSelectACarrier")),
          },
          {
            name: "zone",
            label: t("mer.logistics.deliveryZone"),
            required: true,
            col: 6,
            placeholder: t("mer.logistics.exampleSouthRegion"),
          },
          {
            name: "minHours",
            label: t("mer.logistics.fastestHours"),
            type: "number",
            required: true,
            col: 6,
            min: 1,
            step: "1",
          },
          {
            name: "maxHours",
            label: t("mer.logistics.slowestHours"),
            type: "number",
            required: true,
            col: 6,
            min: 1,
            step: "1",
            validate: (v, values) =>
              Number(v) >= Number(values.minHours)
                ? null
                : t("mer.logistics.slowestTimeMustBeGreaterThanOr"),
          },
        ]}
        initialValues={{
          carrierId: "",
          zone: "",
          minHours: "24",
          maxHours: "72",
        }}
        submitLabel={t("mer.logistics.savePromise")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const created = await createPromise(orgId, {
            carrierId: str(values.carrierId),
            zone: str(values.zone),
            minHours: num(values.minHours),
            maxHours: num(values.maxHours),
          });
          setRows(prev => [created, ...prev]);
          notifySuccess(t("mer.logistics.deliveryPromiseSaved"));
        }}
      />
    </React.Fragment>
  );
};

const RateQuotesView = () => {
  const { t } = useTranslation();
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
      setFieldError(t("mer.logistics.pleaseEnterADeliveryZone"));
      return;
    }
    if (!(Number(form.distanceKm) >= 0) || !(Number(form.weightGrams) > 0)) {
      setFieldError(
        t("mer.logistics.distanceAndWeightMustBeValidNumbers")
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
      notifyError(e, t("mer.logistics.couldNotQuoteFreight"));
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
              <h5 className="card-title mb-3">{t("mer.logistics.parcelInformation")}</h5>
              {fieldError && (
                <Alert color="danger" className="py-2">
                  {fieldError}
                </Alert>
              )}
              <FormGroup className="mb-3">
                <Label>{t("mer.logistics.deliveryZone2")}</Label>
                <Input
                  value={form.zone}
                  placeholder={t("mer.logistics.exampleSouthRegion")}
                  invalid={!!fieldError && !form.zone.trim()}
                  onChange={e => setForm({ ...form, zone: e.target.value })}
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup className="mb-3">
                    <Label>{t("mer.logistics.distanceKm")}</Label>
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
                    <Label>{t("mer.logistics.weightGrams")}</Label>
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
                <Label>{t("mer.logistics.orderValueVnd")}</Label>
                <Input
                  type="number"
                  min={0}
                  step="1000"
                  value={form.orderValue}
                  placeholder={t("mer.logistics.leaveEmptyIfNotApplicable")}
                  onChange={e =>
                    setForm({ ...form, orderValue: e.target.value })
                  }
                />
              </FormGroup>
              <FormGroup className="mb-3">
                <Label>{t("mer.logistics.limitToOneCarrier")}</Label>
                <Input
                  type="select"
                  value={form.carrierId}
                  onChange={e =>
                    setForm({ ...form, carrierId: e.target.value })
                  }
                >
                  <option value="">{t("mer.logistics.allCarriers")}</option>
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
                  {t("mer.logistics.bulkyGoods")}{" "}</Label>
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() => void quote()}
              >
                {busy ? <Spinner size="sm" /> : t("mer.logistics.quoteFreight")}
              </Button>
            </CardBody>
          </Card>
        </Col>
        <Col xl={8}>
          <CrudDataTable<(typeof quotes)[number]>
            title={t("mer.logistics.quoteResults")}
            columns={[
              {
                key: "carrier",
                header: t("mer.logistics.carrier2"),
                render: quoteRow => quoteRow.carrierCode,
              },
              {
                key: "service",
                header: t("mer.logistics.service"),
                render: quoteRow => quoteRow.serviceCode ?? t("mer.logistics.standard"),
              },
              {
                key: "promise",
                header: t("mer.logistics.deliveryPromise"),
                render: quoteRow =>
                  quoteRow.promiseMinHours !== undefined
                    ? t("mer.logistics.hours2", { v0: fmtNum(quoteRow.promiseMinHours), v1: fmtNum(quoteRow.promiseMaxHours) })
                    : quoteRow.estimatedTransitHours !== undefined
                      ? t("mer.logistics.aboutHours", { v0: fmtNum(quoteRow.estimatedTransitHours) })
                      : "—",
              },
              {
                key: "fee",
                header: t("mer.logistics.freightFee"),
                render: quoteRow => (
                  <span className="fw-medium">
                    {fmtVnd(quoteRow.fee)}
                    {quotes[0] === quoteRow && (
                      <StatusBadge color="success">{t("mer.logistics.cheapest")}</StatusBadge>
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
                ? t("mer.logistics.noCarrierQuotesForThisZoneYet")
                : t("mer.logistics.notQuotedYet")
            }
            emptyHint={
              result
                ? t("mer.logistics.checkCarriersFreightRateTablesAndDelivery")
                : t("mer.logistics.enterParcelInformationThenClickQuoteFreight")
            }
          />
          {result?.platformFee && (
            <Alert color="info">
              {t("mer.logistics.referenceInternalDeliveryFee")}{" "}
              <strong>{fmtVnd(result.platformFee.fee)}</strong>
              {result.platformFee.promisedHours !== undefined &&
                t("mer.logistics.promiseHours", { v0: fmtNum(result.platformFee.promisedHours) })}
            </Alert>
          )}
        </Col>
      </Row>
    </React.Fragment>
  );
};

const LabelBatchesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(logisticsOrgId);
  const { shipments, loading, error } = useShipments(orgId);
  const { carriers } = useCarriers(orgId);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [chosen, setChosen] = useState<string[]>([]);
  const [batch, setBatch] = useState<LabelBatch | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = shipments.filter(s =>
    matchesSearch(q, s.number, s.trackingCode, s.address, t(STATUS_LABEL[s.status]))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={7}>
          <CrudDataTable<Shipment>
            title={t("mer.logistics.selectShipmentsToPrintLabels")}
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
                header: t("mer.logistics.shipmentNumber"),
                render: s => <span className="fw-medium">{s.number}</span>,
              },
              {
                key: "carrier",
                header: t("mer.logistics.carrier2"),
                render: s => carrierName(carriers, s.carrierId, t),
              },
              {
                key: "status",
                header: t("mer.logistics.status"),
                render: s => (
                  <StatusBadge color={STATUS_COLOR[s.status]}>
                    {t(STATUS_LABEL[s.status])}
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
            searchPlaceholder={t("mer.logistics.searchShipmentNumberAddress")}
            toolbar={
              <Button
                color="primary"
                disabled={busy || chosen.length === 0}
                onClick={async () => {
                  setBusy(true);
                  try {
                    setBatch(await createLabelBatch(orgId, chosen));
                    notifySuccess(
                      t("mer.logistics.createdALabelBatchForShipments", { v0: chosen.length })
                    );
                    setChosen([]);
                  } catch (e) {
                    notifyError(e, t("mer.logistics.couldNotCreateTheShipmentLabelBatch"));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <i className="ri-printer-line align-bottom me-1"></i>
                {t("mer.logistics.createLabelBatch")}{chosen.length})
              </Button>
            }
            emptyTitle={t("mer.logistics.noShipmentsYet")}
            emptyHint={t("mer.logistics.createShipmentsFirstToPrintDeliveryLabels")}
          />
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.logistics.labelsInTheBatchJustCreated")}</h5>
              {!batch ? (
                <p className="text-muted mb-0">
                  {t("mer.logistics.selectShipmentsThenCreateALabelBatch")}{" "}</p>
              ) : (
                <React.Fragment>
                  <p className="text-muted fs-13">
                    {t("mer.logistics.created2")}{" "}{fmtTime(batch.createdAt)} ·{" "}
                    {fmtNum(batch.labels.length)} {" "}{t("mer.logistics.labels")}{" "}</p>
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
                            {shipment?.number ?? t("mer.logistics.shipments")}
                          </div>
                          <div className="fs-13">
                            {t("mer.logistics.labelCode")}{" "}<strong>{label.trackingCode}</strong>
                          </div>
                          <div className="text-muted fs-12">
                            {label.carrierCode ??
                              carrierName(carriers, shipment?.carrierId, t)}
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

const CodReconciliationsView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.logistics.couldNotLoadCashReconciliations")));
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
      matchesSearch(
        q,
        carrierName(carriers, r.carrierId, t),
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
      setFormError(t("mer.logistics.pleaseSelectACarrier"));
      return;
    }
    if (chosen.length === 0) {
      setFormError(t("mer.logistics.pleaseSelectAtLeastOneDeliveredShipment"));
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) {
      setFormError(t("mer.logistics.theAmountRemittedByTheCarrierMust"));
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
      notifySuccess(t("mer.logistics.cashReconciliationWithTheCarrierOpened"));
      setFormOpen(false);
      setChosen([]);
      setAmount("");
      await load();
    } catch (e) {
      notifyError(e, t("mer.logistics.couldNotOpenTheCashReconciliation"));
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
            label: t("mer.logistics.reconciliations"),
            value: fmtNum(total),
            icon: "ri-file-list-3-line",
            color: "primary",
          },
          {
            label: t("mer.logistics.open"),
            value: fmtNum(rows.filter(r => r.status === "open").length),
            icon: "ri-time-line",
            color: "warning",
          },
          {
            label: t("mer.logistics.markResolved"),
            value: fmtNum(rows.filter(r => r.status === "resolved").length),
            icon: "ri-checkbox-circle-line",
            color: "success",
          },
          {
            label: t("mer.logistics.openDifference"),
            value: fmtVnd(openDifference),
            icon: "ri-alarm-warning-line",
            color: "danger",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.logistics.reconciliationsByStatus")}
            data={[
              {
                label: t("mer.logistics.open"),
                value: rows.filter(r => r.status === "open").length,
              },
              {
                label: t("mer.logistics.markResolved"),
                value: rows.filter(r => r.status === "resolved").length,
              },
            ]}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<CodReconciliation>
            title={t("mer.logistics.cashReconciliationWithCarriers")}
            columns={[
              {
                key: "time",
                header: t("mer.logistics.time"),
                render: r => fmtTime(r.createdAt),
              },
              {
                key: "carrier",
                header: t("mer.logistics.carrier2"),
                render: r => carrierName(carriers, r.carrierId, t),
              },
              {
                key: "count",
                header: t("mer.logistics.shipmentNumber"),
                render: r => fmtNum(r.shipmentIds.length),
              },
              {
                key: "expected",
                header: t("mer.logistics.amountDue"),
                render: r => fmtVnd(r.expectedAmount),
              },
              {
                key: "remitted",
                header: t("mer.logistics.carrierRemitted"),
                render: r => fmtVnd(r.remittedAmount),
              },
              {
                key: "difference",
                header: t("mer.logistics.difference"),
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
                header: t("mer.logistics.status"),
                render: r => (
                  <StatusBadge
                    color={r.status === "resolved" ? "success" : "warning"}
                  >
                    {r.status === "resolved" ? t("mer.logistics.markResolved") : t("mer.logistics.open")}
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
                        label: t("mer.logistics.viewDetails"),
                        icon: "ri-eye-line",
                        onClick: () => setSelected(r),
                      },
                      {
                        label: t("mer.logistics.markAsResolved"),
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
            searchPlaceholder={t("mer.logistics.searchCarrierAmount")}
            onAdd={() => setFormOpen(true)}
            addLabel={t("mer.logistics.openReconciliation")}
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
                <option value="">{t("mer.logistics.allStatuses")}</option>
                <option value="open">{t("mer.logistics.open")}</option>
                <option value="resolved">{t("mer.logistics.markResolved")}</option>
              </Input>
            }
            emptyTitle={t("mer.logistics.noCashReconciliationsYet")}
            emptyHint={t("mer.logistics.openAReconciliationWhenTheCarrierRemits")}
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
          {t("mer.logistics.openCashReconciliationWithCarrier")}{" "}</ModalHeader>
        <ModalBody>
          {formError && (
            <Alert color="danger" className="py-2">
              {formError}
            </Alert>
          )}
          <FormGroup className="mb-3">
            <Label>{t("mer.logistics.carrier3")}</Label>
            <Input
              type="select"
              value={carrierId}
              invalid={!!formError && !carrierId}
              onChange={e => {
                setCarrierId(e.target.value);
                setChosen([]);
              }}
            >
              <option value="">{t("mer.logistics.selectCarrier")}</option>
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
            {t("mer.logistics.selectDeliveredShipmentsWithCashCollectedTotal")}{" "}
            <strong>{fmtVnd(chosenTotal)}</strong>
          </p>
          {eligible.length === 0 ? (
            <p className="text-muted">
              {t("mer.logistics.noMatchingDeliveredShipmentsWithCashCollected")}{" "}</p>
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
            <Label>{t("mer.logistics.amountRemittedByCarrierVnd")}</Label>
            <Input
              type="number"
              min={0}
              step={1000}
              value={amount}
              placeholder={
                chosenTotal ? String(chosenTotal) : t("mer.logistics.enterTheAmountRemittedByTheCarrier")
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
            {t("mer.logistics.cancel")}{" "}</Button>
          <Button color="primary" onClick={() => void submit()} disabled={busy}>
            {busy ? <Spinner size="sm" /> : t("mer.logistics.openReconciliation")}
          </Button>
        </ModalFooter>
      </Modal>

      <CrudFormModal
        isOpen={!!resolving}
        title={t("mer.logistics.markReconciliationAsResolved")}
        fields={[
          {
            name: "note",
            label: t("mer.logistics.resolutionNote"),
            type: "textarea",
            placeholder: t("mer.logistics.exampleCarrierRemittedTheDifference"),
          },
        ]}
        initialValues={{ note: "" }}
        submitLabel={t("mer.logistics.markResolved")}
        onClose={() => setResolving(null)}
        onSubmit={async values => {
          if (!resolving) return;
          await resolveCodReconciliation(
            orgId,
            resolving.id,
            str(values.note) || undefined
          );
          notifySuccess(t("mer.logistics.reconciliationMarkedAsResolved"));
          await load();
        }}
      />
      <DetailModal
        title={
          selected
            ? t("mer.logistics.reconciliationWith", { v0: carrierName(carriers, selected.carrierId, t) })
            : null
        }
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.logistics.carrier"), carrierName(carriers, selected.carrierId, t)],
                [
                  t("mer.logistics.status"),
                  selected.status === "resolved" ? t("mer.logistics.markResolved") : t("mer.logistics.open"),
                ],
                [t("mer.logistics.shipmentNumber"), fmtNum(selected.shipmentIds.length)],
                [t("mer.logistics.amountToRemit"), fmtVnd(selected.expectedAmount)],
                [t("mer.logistics.carrierRemitted"), fmtVnd(selected.remittedAmount)],
                [t("mer.logistics.difference"), fmtVnd(selected.difference)],
                [t("mer.logistics.openedAt"), fmtTime(selected.createdAt)],
                [t("mer.logistics.resolvedAt"), fmtTime(selected.resolvedAt)],
                [t("mer.logistics.resolutionNote"), selected.resolutionNote ?? "—"],
              ]
            : []
        }
      >
        {selected && (
          <React.Fragment>
            <h6 className="mt-3">{t("mer.logistics.shipmentsInReconciliation")}</h6>
            <ul>
              {selected.shipmentIds.map(id => {
                const shipment = shipments.find(s => s.id === id);
                return (
                  <li key={id}>
                    {shipment
                      ? `${shipment.number} · ${shipment.address} · ${fmtVnd(shipment.codAmount)}`
                      : t("mer.logistics.deliveredShipments")}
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

const RoutingRulesView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.logistics.couldNotLoadWarehouseRoutingRules")));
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
    warehouses.find(w => w.id === id)?.name ?? t("mer.logistics.dispatchWarehouse");
  const filtered = rows.filter(r =>
    matchesSearch(q, r.zone, warehouseName(r.warehouseId))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.logistics.warehouseRoutingRules"),
            value: fmtNum(rows.length),
            icon: "ri-route-line",
            color: "primary",
          },
          {
            label: t("mer.logistics.active"),
            value: fmtNum(rows.filter(r => r.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: t("mer.logistics.deliveryZone"),
            value: fmtNum(new Set(rows.map(r => r.zone)).size),
            icon: "ri-map-pin-line",
            color: "info",
          },
          {
            label: t("mer.logistics.dispatchWarehouse"),
            value: fmtNum(new Set(rows.map(r => r.warehouseId)).size),
            icon: "ri-store-2-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<WarehouseRoutingRule>
        title={t("mer.logistics.dispatchWarehouseRulesByZone")}
        columns={[
          {
            key: "zone",
            header: t("mer.logistics.deliveryZone"),
            render: r => <span className="fw-medium">{r.zone}</span>,
          },
          {
            key: "warehouse",
            header: t("mer.logistics.dispatchWarehouse"),
            render: r => warehouseName(r.warehouseId),
          },
          {
            key: "distance",
            header: t("mer.logistics.distanceToZone"),
            render: r => `${fmtNum(r.distanceKm)} km`,
          },
          {
            key: "priority",
            header: t("mer.logistics.priority"),
            render: r => fmtNum(r.priority),
          },
          {
            key: "active",
            header: t("mer.logistics.status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? t("mer.logistics.active") : t("mer.logistics.stopApplying")}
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
                    label: t("mer.logistics.editRule"),
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.logistics.deleteRule"),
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
        searchPlaceholder={t("mer.logistics.searchZoneDispatchWarehouse")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.logistics.addRule")}
        emptyTitle={t("mer.logistics.noWarehouseRoutingRulesYet")}
        emptyHint={t("mer.logistics.addRulesSoTheSystemPicksA")}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={editing ? t("mer.logistics.editWarehouseRoutingRule") : t("mer.logistics.addWarehouseRoutingRule")}
        fields={[
          {
            name: "zone",
            label: t("mer.logistics.deliveryZone"),
            required: true,
            col: 6,
            placeholder: t("mer.logistics.exampleSouthRegion"),
            disabled: !!editing,
          },
          {
            name: "warehouseId",
            label: t("mer.logistics.dispatchWarehouse"),
            type: "select",
            required: true,
            col: 6,
            disabled: !!editing,
            options: [
              { value: "", label: t("mer.logistics.selectDispatchWarehouse") },
              ...warehouses
                .filter(w => w.active)
                .map(w => ({ value: w.id, label: `${w.code} · ${w.name}` })),
            ],
            helpText:
              warehouses.length === 0
                ? t("mer.logistics.couldNotLoadTheWarehouseList")
                : undefined,
            validate: v => (v ? null : t("mer.logistics.pleaseSelectADispatchWarehouse")),
          },
          {
            name: "distanceKm",
            label: t("mer.logistics.distanceToZoneKm"),
            type: "number",
            required: true,
            col: 6,
            min: 0,
            step: "0.1",
          },
          {
            name: "priority",
            label: t("mer.logistics.priority"),
            type: "number",
            col: 6,
            min: 1,
            step: "1",
            helpText: t("mer.logistics.smallerNumbersArePrioritisedFirst"),
          },
          ...(editing
            ? [
                {
                  name: "active",
                  label: t("mer.logistics.active"),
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
        submitLabel={t("mer.logistics.saveRule")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateRoutingRule(orgId, editing.id, {
              distanceKm: num(values.distanceKm),
              priority: num(values.priority),
              active: values.active === true,
            });
            notifySuccess(t("mer.logistics.warehouseRoutingRuleUpdated"));
          } else {
            await createRoutingRule(orgId, {
              zone: str(values.zone),
              warehouseId: str(values.warehouseId),
              distanceKm: num(values.distanceKm),
              priority: num(values.priority),
            });
            notifySuccess(t("mer.logistics.warehouseRoutingRuleAdded"));
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.logistics.deleteThisWarehouseRoutingRule")}
        message={
          deleting ? t("mer.logistics.theRuleForZoneWillBeDeleted", { v0: deleting.zone }) : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteRoutingRule(orgId, deleting.id);
          notifySuccess(t("mer.logistics.warehouseRoutingRuleDeleted"));
          await load();
        }}
      />
    </React.Fragment>
  );
};

const LogisticsSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    shipments: t("mer.logistics.shipments"),
    tracking: t("mer.logistics.trackJourney"),
    carriers: t("mer.logistics.carrier"),
    "cod-reconciliations": t("mer.logistics.cashReconciliationWithCarriers2"),
    "rate-quotes": t("mer.logistics.freightQuoting"),
    "label-batches": t("mer.logistics.printShipmentLabels"),
    "rate-tables": t("mer.logistics.freightRateTables2"),
    promises: t("mer.logistics.deliveryPromises"),
    "routing-rules": t("mer.logistics.dispatchWarehouseRules"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? t("mer.logistics.shippingLogistics")}
          pageTitle={t("mer.logistics.shippingLogistics")}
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
