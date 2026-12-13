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

// Manufacturing & quality — Velzon UI: KPIs + charts from real
// data, shared table (auto-search, newest first, pagination),
// popups for small forms, order detail with QC history.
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
            {t("mer.manufacturing.noDataToChartYet")}{" "}</p>
        ) : (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={[{ name: t("mer.manufacturing.quantity"), data: data.map(d => d.value) }]}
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

const ORDER_LABEL: Record<ProductionOrder["status"], string> = {
  planned: "mer.manufacturing.planned",
  "in-progress": "mer.manufacturing.inProduction",
  completed: "mer.manufacturing.completed",
  cancelled: "mer.manufacturing.cancelled",
};
const ORDER_COLOR: Record<ProductionOrder["status"], CrudBadgeColor> = {
  planned: "secondary",
  "in-progress": "info",
  completed: "success",
  cancelled: "dark",
};
const QC_LABEL: Record<ProductionOrder["qcStatus"], string> = {
  pending: "mer.manufacturing.notInspectedYet",
  passed: "mer.manufacturing.qualityPassed",
  "quality-hold": "mer.manufacturing.onQualityHold",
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
const linesField = (t: TFunction): CrudField => ({
  name: "lines",
  label: t("mer.manufacturing.ingredientLines"),
  type: "textarea",
  required: true,
  placeholder: "NGUYEN-LIEU-01:0.6",
  helpText: t("mer.manufacturing.oneIngredientPerLineAsCodeQuantity"),
  validate: v =>
    parseLines(v) ? null : t("mer.manufacturing.eachLineMustBeCodeQuantityGreater"),
});

const OrdersView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.manufacturing.couldNotLoadProductionOrders")));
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
      notifyError(e, t("mer.manufacturing.couldNotPerformTheActionPleaseTry"));
    } finally {
      setBusy(false);
    }
  };

  const warehouseName = (id: string) =>
    warehouses.find(w => w.id === id)?.name ?? t("mer.manufacturing.productionWarehouse");
  const filtered = orders.filter(
    o =>
      (!status || o.status === status) &&
      matchesSearch(
        q,
        o.number,
        o.productSku,
        t(ORDER_LABEL[o.status]),
        t(QC_LABEL[o.qcStatus])
      )
  );
  const plannedQty = orders.reduce((s, o) => s + o.plannedQuantity, 0);
  const producedQty = orders.reduce((s, o) => s + (o.producedQuantity ?? 0), 0);
  const lossQty = orders.reduce((s, o) => s + (o.lossQuantity ?? 0), 0);

  const fields: CrudField[] = [
    {
      name: "bomId",
      label: t("mer.manufacturing.billOfMaterials"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: t("mer.manufacturing.selectProduct") },
        ...boms
          .filter(b => b.active)
          .map(b => ({ value: b.id, label: b.productSku })),
      ],
      validate: v => (v ? null : t("mer.manufacturing.pleaseSelectABillOfMaterials")),
    },
    {
      name: "warehouseId",
      label: t("mer.manufacturing.productionWarehouse"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: t("mer.manufacturing.selectWarehouse") },
        ...warehouses
          .filter(w => w.active)
          .map(w => ({ value: w.id, label: `${w.code} · ${w.name}` })),
      ],
      helpText:
        warehouses.length === 0
          ? t("mer.manufacturing.noActiveWarehouseAvailableToSelect")
          : undefined,
      validate: v => (v ? null : t("mer.manufacturing.pleaseSelectAProductionWarehouse")),
    },
    {
      name: "plannedQuantity",
      label: t("mer.manufacturing.plannedQuantity"),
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
            label: t("mer.manufacturing.totalProductionOrders"),
            value: fmtNum(total),
            icon: "ri-factory-line",
            color: "primary",
          },
          {
            label: t("mer.manufacturing.inProduction"),
            value: fmtNum(
              orders.filter(o => o.status === "in-progress").length
            ),
            icon: "ri-loader-4-line",
            color: "info",
          },
          {
            label: t("mer.manufacturing.onQualityHold"),
            value: fmtNum(
              orders.filter(o => o.qcStatus === "quality-hold").length
            ),
            icon: "ri-shield-check-line",
            color: "danger",
            hint: t("mer.manufacturing.needsHandlingBeforeStockingForSale"),
          },
          {
            label: t("mer.manufacturing.actualPlanned"),
            value: `${fmtNum(producedQty)} / ${fmtNum(plannedQty)}`,
            icon: "ri-archive-line",
            color: "success",
            hint: lossQty > 0 ? t("mer.manufacturing.loss", { v0: fmtNum(lossQty) }) : undefined,
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.manufacturing.ordersByStatus")}
            data={(Object.keys(ORDER_LABEL) as ProductionOrder["status"][]).map(
              s => ({
                label: t(ORDER_LABEL[s]),
                value: orders.filter(o => o.status === s).length,
              })
            )}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<ProductionOrder>
            title={t("mer.manufacturing.productionOrders")}
            columns={[
              {
                key: "number",
                header: t("mer.manufacturing.jobNumber"),
                render: o => (
                  <div>
                    <div className="fw-medium">{o.number}</div>
                    <div className="text-muted fs-12">
                      {fmtTime(o.createdAt)}
                    </div>
                  </div>
                ),
              },
              { key: "sku", header: t("mer.manufacturing.items"), render: o => o.productSku },
              {
                key: "qty",
                header: t("mer.manufacturing.plannedActual"),
                render: o =>
                  `${fmtNum(o.plannedQuantity)} / ${o.producedQuantity !== undefined ? fmtNum(o.producedQuantity) : "—"}`,
              },
              {
                key: "status",
                header: t("mer.manufacturing.status"),
                render: o => (
                  <StatusBadge color={ORDER_COLOR[o.status]}>
                    {t(ORDER_LABEL[o.status])}
                  </StatusBadge>
                ),
              },
              {
                key: "qc",
                header: t("mer.manufacturing.quality"),
                render: o => (
                  <StatusBadge color={QC_COLOR[o.qcStatus]}>
                    {t(QC_LABEL[o.qcStatus])}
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
                        label: t("mer.manufacturing.viewDetails"),
                        icon: "ri-eye-line",
                        onClick: () => setSelected(o),
                      },
                      {
                        label: t("mer.manufacturing.startProduction"),
                        icon: "ri-play-line",
                        hidden: o.status !== "planned",
                        onClick: () =>
                          void act(
                            () => startOrder(orgId, o.id),
                            t("mer.manufacturing.productionStartedIngredientsIssuedPerTheBill")
                          ),
                      },
                      {
                        label: t("mer.manufacturing.cancelOrder"),
                        icon: "ri-close-circle-line",
                        color: "danger",
                        hidden:
                          o.status === "completed" || o.status === "cancelled",
                        onClick: () =>
                          void act(
                            () => cancelOrder(orgId, o.id),
                            t("mer.manufacturing.productionOrderCancelled")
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
            searchPlaceholder={t("mer.manufacturing.searchOrderNumberProduct")}
            onAdd={() => setFormOpen(true)}
            addLabel={t("mer.manufacturing.createOrder")}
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
                <option value="">{t("mer.manufacturing.allStatuses")}</option>
                {Object.entries(ORDER_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {t(label)}
                  </option>
                ))}
              </Input>
            }
            emptyTitle={t("mer.manufacturing.noProductionOrdersYet")}
            emptyHint={t("mer.manufacturing.createABillOfMaterialsFirstThen")}
            onRowClick={setSelected}
            selectedKey={selected?.id}
          />
        </Col>
      </Row>

      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.manufacturing.createProductionOrder")}
        fields={fields}
        initialValues={{ bomId: "", warehouseId: "", plannedQuantity: "100" }}
        submitLabel={t("mer.manufacturing.createOrder")}
        onClose={() => setFormOpen(false)}
        onSubmit={async (values: CrudFormValues) => {
          const created = await createOrder(orgId, {
            bomId: str(values.bomId),
            warehouseId: str(values.warehouseId),
            plannedQuantity: num(values.plannedQuantity),
          });
          notifySuccess(t("mer.manufacturing.createdOrder", { v0: created.number }));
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
                  t("mer.manufacturing.status"),
                  <StatusBadge color={ORDER_COLOR[selected.status]}>
                    {t(ORDER_LABEL[selected.status])}
                  </StatusBadge>,
                ],
                [
                  t("mer.manufacturing.quality"),
                  <StatusBadge color={QC_COLOR[selected.qcStatus]}>
                    {t(QC_LABEL[selected.qcStatus])}
                  </StatusBadge>,
                ],
                [t("mer.manufacturing.productionWarehouse"), warehouseName(selected.warehouseId)],
                [t("mer.manufacturing.plannedQuantity"), fmtNum(selected.plannedQuantity)],
                [
                  t("mer.manufacturing.produced"),
                  selected.producedQuantity !== undefined
                    ? fmtNum(selected.producedQuantity)
                    : "—",
                ],
                [
                  t("mer.manufacturing.loss2"),
                  selected.lossQuantity !== undefined
                    ? fmtNum(selected.lossQuantity)
                    : "—",
                ],
                [t("mer.manufacturing.started"), fmtTime(selected.startedAt)],
                [t("mer.manufacturing.completed"), fmtTime(selected.completedAt)],
              ]
            : []
        }
      >
        {selected && (
          <React.Fragment>
            <h6 className="mt-3">{t("mer.manufacturing.qualityInspectionHistory")}</h6>
            {selected.qcChecks.length === 0 && (
              <p className="text-muted fs-13">{t("mer.manufacturing.noInspectionsYet")}</p>
            )}
            {[...selected.qcChecks].reverse().map((check, i) => (
              <div key={i} className="border rounded p-2 mb-2">
                <StatusBadge
                  color={check.result === "pass" ? "success" : "danger"}
                >
                  {check.result === "pass" ? t("mer.manufacturing.pass") : t("mer.manufacturing.fail")}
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
                        {c.result === "pass" ? t("mer.manufacturing.pass") : t("mer.manufacturing.fail")}
                      </strong>
                      {c.notes && ` — ${c.notes}`}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {selected.qcStatus === "quality-hold" && (
              <Alert color="danger" className="py-2">
                {t("mer.manufacturing.theOrderIsOnQualityHoldProducts")}{" "}</Alert>
            )}
            <div className="d-flex flex-wrap gap-2 mt-3">
              {selected.status === "planned" && (
                <Button
                  color="info"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => startOrder(orgId, selected.id),
                      t("mer.manufacturing.productionStarted")
                    )
                  }
                >
                  {t("mer.manufacturing.startProduction")}{" "}</Button>
              )}
              {selected.status === "in-progress" && (
                <Button
                  color="primary"
                  disabled={busy}
                  onClick={() => setQcOpen(true)}
                >
                  {t("mer.manufacturing.recordQualityInspection")}{" "}</Button>
              )}
              {selected.status === "in-progress" &&
                selected.qcStatus === "passed" && (
                  <Button
                    color="success"
                    disabled={busy}
                    onClick={() => setCompleteOpen(true)}
                  >
                    {t("mer.manufacturing.completeOrder")}{" "}</Button>
                )}
              {selected.qcStatus === "quality-hold" &&
                (
                  [
                    ["accept", t("mer.manufacturing.accept")],
                    ["rework", t("mer.manufacturing.rework")],
                    ["scrap", t("mer.manufacturing.scrapProducts")],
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
                        t("mer.manufacturing.qualityHoldHandled", { v0: label })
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
                        t("mer.manufacturing.productionOrderCancelled")
                      )
                    }
                  >
                    {t("mer.manufacturing.cancelOrder")}{" "}</Button>
                )}
            </div>
          </React.Fragment>
        )}
      </DetailModal>

      <CrudFormModal
        isOpen={qcOpen && !!selected}
        title={t("mer.manufacturing.recordQualityInspection")}
        fields={[
          {
            name: "criteria",
            label: t("mer.manufacturing.inspectionCriteria"),
            type: "textarea",
            required: true,
            placeholder: t("mer.manufacturing.appearancePass"),
            helpText:
              t("mer.manufacturing.oneCriterionPerLineAsNamePass"),
            validate: v =>
              v
                .split("\n")
                .filter(l => l.trim())
                .every(l => /^.+:(đạt|không đạt|pass|fail)$/i.test(l.trim()))
                ? null
                : t("mer.manufacturing.eachLineMustBeNamePassOr"),
          },
          {
            name: "checkedBy",
            label: t("mer.manufacturing.inspector"),
            placeholder: t("mer.manufacturing.inspectorName"),
          },
        ]}
        initialValues={{
          criteria: t("mer.manufacturing.appearancePassNweightPass"),
          checkedBy: "",
        }}
        submitLabel={t("mer.manufacturing.record")}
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
                  result: /(không|fail)/i.test(result ?? "")
                    ? ("fail" as const)
                    : ("pass" as const),
                };
              }),
            checkedBy: str(values.checkedBy) || undefined,
          });
          setSelected(await getOrder(orgId, selected.id));
          notifySuccess(t("mer.manufacturing.qualityInspectionResultRecorded"));
          await load();
        }}
      />
      <CrudFormModal
        isOpen={completeOpen && !!selected}
        title={t("mer.manufacturing.completeProductionOrder")}
        fields={[
          {
            name: "producedQuantity",
            label: t("mer.manufacturing.actualProducedQuantity"),
            type: "number",
            required: true,
            min: 0,
            step: "1",
            helpText: selected
              ? t("mer.manufacturing.planned2", { v0: fmtNum(selected.plannedQuantity) })
              : undefined,
          },
        ]}
        initialValues={{
          producedQuantity: selected ? String(selected.plannedQuantity) : "",
        }}
        submitLabel={t("mer.manufacturing.completed")}
        onClose={() => setCompleteOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          const updated = await completeOrder(
            orgId,
            selected.id,
            num(values.producedQuantity)
          );
          setSelected(updated);
          notifySuccess(t("mer.manufacturing.orderCompletedFinishedGoodsStocked"));
          await load();
        }}
      />
    </React.Fragment>
  );
};

const BomsView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.manufacturing.couldNotLoadBillsOfMaterials")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = boms.filter(b =>
    matchesSearch(q, b.productSku, b.lines.map(l => l.sku).join(" "))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.manufacturing.totalBillsOfMaterials"),
            value: fmtNum(total),
            icon: "ri-list-settings-line",
            color: "primary",
          },
          {
            label: t("mer.manufacturing.inUse"),
            value: fmtNum(boms.filter(b => b.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: t("mer.manufacturing.ingredientLines"),
            value: fmtNum(boms.reduce((s, b) => s + b.lines.length, 0)),
            icon: "ri-stack-line",
            color: "info",
          },
          {
            label: t("mer.manufacturing.lastUpdated"),
            value: boms[0] ? fmtTime(boms[0].updatedAt) : "—",
            icon: "ri-time-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<Bom>
        title={t("mer.manufacturing.billOfMaterials")}
        columns={[
          {
            key: "sku",
            header: t("mer.manufacturing.items"),
            render: b => <span className="fw-medium">{b.productSku}</span>,
          },
          {
            key: "lines",
            header: t("mer.manufacturing.ingredientsPerFinishedUnit"),
            render: b =>
              b.lines.map(l => `${l.sku} ×${fmtNum(l.quantity)}`).join(", "),
          },
          {
            key: "active",
            header: t("mer.manufacturing.status"),
            render: b => (
              <StatusBadge color={b.active ? "success" : "secondary"}>
                {b.active ? t("mer.manufacturing.inUse") : t("mer.manufacturing.outOfUse")}
              </StatusBadge>
            ),
          },
          {
            key: "updated",
            header: t("mer.manufacturing.updated"),
            render: b => fmtTime(b.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: b => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.manufacturing.viewDetails"),
                    icon: "ri-eye-line",
                    onClick: () => setSelected(b),
                  },
                  {
                    label: t("mer.manufacturing.editBillOfMaterials"),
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
        searchPlaceholder={t("mer.manufacturing.searchProductIngredient")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.manufacturing.addBillOfMaterials")}
        emptyTitle={t("mer.manufacturing.noBillsOfMaterialsYet")}
        emptyHint={t("mer.manufacturing.addABillOfMaterialsToCreate")}
        onRowClick={setSelected}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing
            ? t("mer.manufacturing.editBillOfMaterials2", { v0: editing.productSku })
            : t("mer.manufacturing.addBillOfMaterials2")
        }
        fields={[
          {
            name: "productSku",
            label: t("mer.manufacturing.sku"),
            required: true,
            placeholder: "CHA-CA-500G",
            disabled: !!editing,
            pattern: CODE_RE,
            patternMessage: t("mer.manufacturing.productCodeMayOnlyContainLettersDigits"),
            helpText: editing
              ? undefined
              : t("mer.manufacturing.eachProductHasOneActiveBillOf"),
          },
          linesField(t),
        ]}
        initialValues={{
          productSku: editing?.productSku ?? "",
          lines: editing
            ? editing.lines.map(l => `${l.sku}:${l.quantity}`).join("\n")
            : "",
        }}
        submitLabel={t("mer.manufacturing.saveBillOfMaterials")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const lines = parseLines(str(values.lines));
          if (!lines) throw new Error(t("mer.manufacturing.ingredientLinesAreNotInTheCorrect"));
          await upsertBom(orgId, str(values.productSku).toUpperCase(), lines);
          notifySuccess(t("mer.manufacturing.billOfMaterialsSaved"));
          await load();
        }}
      />
      <DetailModal
        title={selected ? t("mer.manufacturing.billOfMaterials2", { v0: selected.productSku }) : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.manufacturing.items"), selected.productSku],
                [t("mer.manufacturing.status"), selected.active ? t("mer.manufacturing.inUse") : t("mer.manufacturing.outOfUse")],
                [t("mer.manufacturing.updated"), fmtTime(selected.updatedAt)],
                [t("mer.manufacturing.ingredientLines2"), fmtNum(selected.lines.length)],
              ]
            : []
        }
      >
        {selected && (
          <ul className="mt-2">
            {selected.lines.map(l => (
              <li key={l.sku}>
                {l.sku} ×{fmtNum(l.quantity)} {" "}{t("mer.manufacturing.perFinishedUnit")}{" "}</li>
            ))}
          </ul>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

const ManufacturingSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    orders: t("mer.manufacturing.productionOrdersQuality"),
    boms: t("mer.manufacturing.billOfMaterials"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? t("mer.manufacturing.manufacturingQuality")}
          pageTitle={t("mer.manufacturing.manufacturingQuality")}
        />
        {section === "orders" && <OrdersView />}
        {section === "boms" && <BomsView />}
      </div>
    </div>
  );
};

export default ManufacturingSection;
