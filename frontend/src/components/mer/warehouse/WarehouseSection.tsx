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
  assignBin,
  cancelPickTask,
  closeCountSession,
  confirmPickTask,
  createBin,
  createCountSession,
  createPickTask,
  createZone,
  deleteBin,
  deleteZone,
  getCountSession,
  listAssignments,
  listBins,
  listCountSessions,
  listPickTasks,
  listPutawaySuggestions,
  listZones,
  recordCount,
  updateBin,
  updateZone,
  wmsOrgId,
  type BinAssignment,
  type CountSession,
  type PickTask,
  type PutawaySuggestion,
  type StorageBin,
  type WarehouseZone,
} from "@/lib/mer/warehouse";
import {
  ErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
} from "@/components/mer/shared";
import {
  CrudDataTable,
  CrudRowActions,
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
import { listWarehouses, type Warehouse } from "@/lib/mer/inventory";
import WarehouseDashboard from "./WarehouseDashboard";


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

function useBinOptions(orgId: string): StorageBin[] {
  const [bins, setBins] = useState<StorageBin[]>([]);
  useEffect(() => {
    listBins(orgId)
      .then(setBins)
      .catch(() => undefined);
  }, [orgId]);
  return bins;
}

const binLabel = (bins: StorageBin[], id?: string): string => {
  if (!id) return "—";
  const b = bins.find(x => x.id === id);
  return b ? b.code : "—";
};

const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-_]*$/;

const PICK_STATUS: Record<string, string> = {
  pending: "mer.warehouse.pending",
  picked: "mer.warehouse.picked",
  cancelled: "mer.warehouse.cancelled",
};

// ─────────────────────────────────────────────────────────────────────────────
// Advanced warehouse — the physical layout and task layer over
// catalog-inventory stock: zones, bins, SKU-to-bin assignments,
// putaway suggestions, picking tasks and cycle counts. WMS never
// keeps its own stock numbers — the catalog-inventory ledger is the
// single source of truth; this module only knows where goods live
// and what work humans still have to do. Zones/bins are full CRUD
// (delete refuses while children/assignments exist); a dashboard
// header aggregates the same live data above every submenu.
// ─────────────────────────────────────────────────────────────────────────────

const ZonesView = () => {
  const orgId = wmsOrgId();
  const { t } = useTranslation();
  const warehouses = useWarehouseOptions(orgId);
  const [zones, setZones] = useState<WarehouseZone[]>([]);
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<WarehouseZone | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<WarehouseZone | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listZones(orgId, warehouseFilter || undefined);
      setZones([...rows].sort((a, b) => b.createdAt - a.createdAt));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, warehouseFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = zones.filter(z => {
    return matchesSearch(
      search,
      z.code,
      z.name,
      warehouseLabel(warehouses, z.warehouseId)
    );
  });
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const fields: CrudField[] = [
    {
      name: "warehouseId",
      label: t("mer.warehouse.warehouse"),
      type: "select",
      required: true,
      col: 6,
      disabled: !!editing,
      options: [
        { value: "", label: t("mer.warehouse.selectWarehouse") },
        ...warehouses.map(w => ({
          value: w.id,
          label: `${w.code} — ${w.name}`,
        })),
      ],
      helpText: editing
        ? t("mer.warehouse.warehouseCannotBeChanged")
        : undefined,
    },
    {
      name: "code",
      label: t("mer.warehouse.zoneCode"),
      required: true,
      col: 6,
      placeholder: "A / B / COLD",
      pattern: CODE_PATTERN,
      patternMessage: t("mer.warehouse.codeMayContainLettersDigitsDashesAnd"),
    },
    {
      name: "name",
      label: t("mer.warehouse.zoneName"),
      required: true,
      placeholder: t("mer.warehouse.coldStorage"),
    },
  ];

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <CrudDataTable<WarehouseZone>
        title={t("mer.warehouse.warehouseZones2")}
        rows={pageRows}
        rowKey={z => z.id}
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
        searchPlaceholder={t("mer.warehouse.searchCodeName")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.warehouse.addZone")}
        emptyTitle={t("mer.warehouse.noZonesYet")}
        emptyHint={t("mer.warehouse.createTheFirstZoneThenAddBins")}
        onRowClick={z => {
          setEditing(z);
          setFormOpen(true);
        }}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 220 }}
            value={warehouseFilter}
            onChange={e => {
              setWarehouseFilter(e.target.value);
              setPage(1);
            }}
            aria-label={t("mer.warehouse.filterByWarehouse")}
          >
            <option value="">{t("mer.warehouse.allWarehouses")}</option>
            {warehouses.map(w => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "code",
            header: t("mer.warehouse.code"),
            render: z => <span className="fw-medium">{z.code}</span>,
          },
          {
            key: "name",
            header: t("mer.warehouse.name"),
            render: z => z.name,
          },
          {
            key: "warehouse",
            header: t("mer.warehouse.warehouse"),
            render: z => warehouseLabel(warehouses, z.warehouseId),
          },
          {
            key: "createdAt",
            header: t("mer.warehouse.created"),
            render: z => fmtTime(z.createdAt),
          },
          {
            key: "actions",
            header: t("mer.warehouse.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: z => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.warehouse.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(z);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.warehouse.delete"),
                    icon: "ri-delete-bin-fill",
                    color: "danger",
                    onClick: () => setDeleting(z),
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
            ? `${t("mer.warehouse.editZone")} ${editing.code}`
            : t("mer.warehouse.addWarehouseZone")
        }
        fields={fields}
        initialValues={
          editing
            ? {
                warehouseId: editing.warehouseId,
                code: editing.code,
                name: editing.name,
              }
            : { warehouseId: warehouseFilter, code: "", name: "" }
        }
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateZone(orgId, editing.id, {
              code: String(values.code),
              name: String(values.name),
            });
            notifySuccess(t("mer.warehouse.zoneUpdated"));
          } else {
            await createZone(orgId, {
              warehouseId: String(values.warehouseId),
              code: String(values.code),
              name: String(values.name),
            });
            notifySuccess(t("mer.warehouse.zoneCreated"));
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.warehouse.deleteWarehouseZone")}
        message={
          deleting
            ? `${deleting.code} — ${deleting.name}. ${t("mer.warehouse.zonesThatStillHaveBinsCannotBe")}`
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteZone(orgId, deleting.id);
          notifySuccess(t("mer.warehouse.zoneDeleted"));
          await load();
        }}
      />
    </React.Fragment>
  );
};

const BinsView = () => {
  const orgId = wmsOrgId();
  const { t } = useTranslation();
  const warehouses = useWarehouseOptions(orgId);
  const [bins, setBins] = useState<StorageBin[]>([]);
  const [zones, setZones] = useState<WarehouseZone[]>([]);
  const [zoneFilter, setZoneFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<StorageBin | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<StorageBin | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [binRows, zoneRows] = await Promise.all([
        listBins(orgId, { zoneId: zoneFilter || undefined }),
        listZones(orgId),
      ]);
      setBins([...binRows].sort((a, b) => b.createdAt - a.createdAt));
      setZones(zoneRows);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, zoneFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const zoneLabel = (id: string) => {
    const z = zones.find(x => x.id === id);
    return z ? `${z.code} — ${z.name}` : "—";
  };
  const filtered = bins.filter(b => {
    return matchesSearch(search, b.code, zoneLabel(b.zoneId));
  });
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const fields: CrudField[] = [
    {
      name: "zoneId",
      label: t("mer.warehouse.zone"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: t("mer.warehouse.selectZone") },
        ...zones.map(z => ({
          value: z.id,
          label: `${z.code} — ${z.name} (${warehouseLabel(warehouses, z.warehouseId)})`,
        })),
      ],
    },
    {
      name: "code",
      label: t("mer.warehouse.binCode"),
      required: true,
      col: 6,
      placeholder: "A-01-01",
      pattern: CODE_PATTERN,
      patternMessage: t("mer.warehouse.codeMayContainLettersDigitsDashesAnd"),
    },
  ];

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <CrudDataTable<StorageBin>
        title={t("mer.warehouse.storageBins2")}
        rows={pageRows}
        rowKey={b => b.id}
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
        searchPlaceholder={t("mer.warehouse.searchBinZone")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.warehouse.addBin")}
        emptyTitle={t("mer.warehouse.noBinsYet")}
        emptyHint={t("mer.warehouse.addABinToAZoneTo")}
        onRowClick={b => {
          setEditing(b);
          setFormOpen(true);
        }}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 220 }}
            value={zoneFilter}
            onChange={e => {
              setZoneFilter(e.target.value);
              setPage(1);
            }}
            aria-label={t("mer.warehouse.filterByZone")}
          >
            <option value="">{t("mer.warehouse.allZones")}</option>
            {zones.map(z => (
              <option key={z.id} value={z.id}>
                {z.code} — {z.name}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "code",
            header: t("mer.warehouse.binCode"),
            render: b => <span className="fw-medium">{b.code}</span>,
          },
          {
            key: "zone",
            header: t("mer.warehouse.zone"),
            render: b => zoneLabel(b.zoneId),
          },
          {
            key: "warehouse",
            header: t("mer.warehouse.warehouse"),
            render: b => warehouseLabel(warehouses, b.warehouseId),
          },
          {
            key: "createdAt",
            header: t("mer.warehouse.created"),
            render: b => fmtTime(b.createdAt),
          },
          {
            key: "actions",
            header: t("mer.warehouse.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.warehouse.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(b);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.warehouse.delete"),
                    icon: "ri-delete-bin-fill",
                    color: "danger",
                    onClick: () => setDeleting(b),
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
            ? `${t("mer.warehouse.editBin")} ${editing.code}`
            : t("mer.warehouse.addStorageBin")
        }
        fields={fields}
        initialValues={
          editing
            ? { zoneId: editing.zoneId, code: editing.code }
            : { zoneId: zoneFilter, code: "" }
        }
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateBin(orgId, editing.id, {
              zoneId: String(values.zoneId),
              code: String(values.code),
            });
            notifySuccess(t("mer.warehouse.binUpdated"));
          } else {
            await createBin(orgId, {
              zoneId: String(values.zoneId),
              code: String(values.code),
            });
            notifySuccess(t("mer.warehouse.binCreated"));
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.warehouse.deleteStorageBin")}
        message={
          deleting
            ? `${deleting.code} (${zoneLabel(deleting.zoneId)}). ${t("mer.warehouse.binsWithAssignedSkusCannotBeDeleted")}`
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteBin(orgId, deleting.id);
          notifySuccess(t("mer.warehouse.binDeleted"));
          await load();
        }}
      />
    </React.Fragment>
  );
};

const AssignmentsView = () => {
  const { t } = useTranslation();
  const orgId = wmsOrgId();
  const warehouses = useWarehouseOptions(orgId);
  const bins = useBinOptions(orgId);
  const [assignments, setAssignments] = useState<BinAssignment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [skuFilter, setSkuFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [binId, setBinId] = useState("");
  const [sku, setSku] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listAssignments(
        orgId,
        {
          warehouseId: warehouseFilter || undefined,
          sku: skuFilter.trim().replace(/\s+/g, " ") || undefined,
        },
        page,
        pageSize
      );
      setAssignments(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, warehouseFilter, skuFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const assign = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await assignBin(orgId, { binId, sku });
      setSku("");
      setNotice(t("mer.warehouse.assignedSkuToBin", { v0: binLabel(bins, binId) }));
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title">{t("mer.warehouse.assignSkuToBin")}</h5>
              <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
                <FormGroup className="mb-0">
                  <Label>{t("mer.warehouse.warehouse")}</Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={warehouseFilter}
                    onChange={e => {
                      setWarehouseFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">{t("mer.warehouse.allWarehouses")}</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup className="mb-0">
                  <Label>SKU</Label>
                  <Input
                    bsSize="sm"
                    value={skuFilter}
                    onChange={e => {
                      setSkuFilter(e.target.value);
                      setPage(1);
                    }}
                  />
                </FormGroup>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>{t("mer.warehouse.bins")}</th>
                      <th>{t("mer.warehouse.warehouse")}</th>
                      <th>{t("mer.warehouse.assignedAt")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignments.map(a => (
                      <tr key={a.id}>
                        <td className="fw-medium">{a.sku}</td>
                        <td>{binLabel(bins, a.binId)}</td>
                        <td>{warehouseLabel(warehouses, a.warehouseId)}</td>
                        <td>{fmtTime(a.assignedAt)}</td>
                      </tr>
                    ))}
                    {assignments.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          {t("mer.warehouse.noLocationAssignmentsMatchTheFilter")}{" "}</td>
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
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">{t("mer.warehouse.newLocationAssignment")}</h5>
              <p className="text-muted">
                {t("mer.warehouse.anAssignmentTellsWhichBinThisSku")}{" "}</p>
              <Form onSubmit={assign}>
                <FormGroup>
                  <Label>{t("mer.warehouse.bins")}</Label>
                  <Input
                    type="select"
                    required
                    value={binId}
                    onChange={e => setBinId(e.target.value)}
                  >
                    <option value="">{t("mer.warehouse.selectBin")}</option>
                    {bins.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.code} ({warehouseLabel(warehouses, b.warehouseId)})
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>SKU</Label>
                  <Input
                    required
                    value={sku}
                    onChange={e => setSku(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  {t("mer.warehouse.assignLocation")}{" "}</Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const PutawayView = () => {
  const { t } = useTranslation();
  const orgId = wmsOrgId();
  const warehouses = useWarehouseOptions(orgId);
  const bins = useBinOptions(orgId);
  const [suggestions, setSuggestions] = useState<PutawaySuggestion[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [skuFilter, setSkuFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listPutawaySuggestions(
        orgId,
        {
          warehouseId: warehouseFilter || undefined,
          sku: skuFilter.trim().replace(/\s+/g, " ") || undefined,
        },
        page,
        pageSize
      );
      setSuggestions(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, warehouseFilter, skuFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.warehouse.putawaySuggestions")}</h5>
          <p className="text-muted">
            {t("mer.warehouse.suggestionsAreGeneratedFromRecentStockIn")}{" "}</p>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>{t("mer.warehouse.warehouse")}</Label>
              <Input
                type="select"
                bsSize="sm"
                value={warehouseFilter}
                onChange={e => {
                  setWarehouseFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("mer.warehouse.allWarehouses")}</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>SKU</Label>
              <Input
                bsSize="sm"
                value={skuFilter}
                onChange={e => {
                  setSkuFilter(e.target.value);
                  setPage(1);
                }}
              />
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.warehouse.time")}</th>
                  <th>SKU</th>
                  <th className="text-end">{t("mer.warehouse.quantity")}</th>
                  <th>{t("mer.warehouse.suggestedBin")}</th>
                  <th>{t("mer.warehouse.warehouse")}</th>
                </tr>
              </thead>
              <tbody>
                {suggestions.map(s => (
                  <tr key={s.id}>
                    <td>{fmtTime(s.createdAt)}</td>
                    <td className="fw-medium">{s.sku}</td>
                    <td className="text-end">{s.quantity}</td>
                    <td>
                      {s.suggestedBinId
                        ? binLabel(bins, s.suggestedBinId)
                        : t("mer.warehouse.noAssignedLocationYet")}
                    </td>
                    <td>{warehouseLabel(warehouses, s.warehouseId)}</td>
                  </tr>
                ))}
                {suggestions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      {t("mer.warehouse.noPutawaySuggestionsYet")}{" "}</td>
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

const PickTasksView = () => {
  const { t } = useTranslation();
  const orgId = wmsOrgId();
  const warehouses = useWarehouseOptions(orgId);
  const bins = useBinOptions(orgId);
  const [tasks, setTasks] = useState<PickTask[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [warehouseId, setWarehouseId] = useState("");
  const [referenceType, setReferenceType] = useState("pos-order");
  const [referenceId, setReferenceId] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listPickTasks(
        orgId,
        {
          status: (statusFilter || undefined) as PickTask["status"] | undefined,
          warehouseId: warehouseFilter || undefined,
        },
        page,
        pageSize
      );
      setTasks(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, warehouseFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createPickTask(orgId, {
        warehouseId,
        referenceType,
        referenceId,
        lines: [{ sku, quantity: Number(quantity) || 0 }],
      });
      setSku("");
      setNotice(
        t("mer.warehouse.pickingTaskCreatedBinsWereFilledFrom")
      );
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(message);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.warehouse.pickingTasks")}</h5>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>{t("mer.warehouse.status")}</Label>
              <Input
                type="select"
                bsSize="sm"
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("mer.warehouse.all")}</option>
                {Object.keys(PICK_STATUS).map(s => (
                  <option key={s} value={s}>
                    {t(PICK_STATUS[s])}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>{t("mer.warehouse.warehouse")}</Label>
              <Input
                type="select"
                bsSize="sm"
                value={warehouseFilter}
                onChange={e => {
                  setWarehouseFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("mer.warehouse.allWarehouses")}</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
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
                  <th>{t("mer.warehouse.createdAt")}</th>
                  <th>{t("mer.warehouse.reference")}</th>
                  <th>{t("mer.warehouse.lines")}</th>
                  <th>{t("mer.warehouse.status")}</th>
                  <th style={{ width: 200 }}>{t("mer.warehouse.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map(task => (
                  <tr key={task.id}>
                    <td>{fmtTime(task.createdAt)}</td>
                    <td>
                      {task.referenceType === "pos-order"
                        ? t("mer.warehouse.salesOrder")
                        : task.referenceType === "omni-order"
                          ? t("mer.warehouse.omnichannelOrder")
                          : t("mer.warehouse.manualReference")}
                    </td>
                    <td>
                      {task.lines.map(l => (
                        <div key={l.sku}>
                          {l.sku} × {l.quantity}
                          {l.binId ? ` @ ${binLabel(bins, l.binId)}` : ""}
                        </div>
                      ))}
                    </td>
                    <td>
                      <Badge
                        color={
                          task.status === "picked"
                            ? "success"
                            : task.status === "cancelled"
                              ? "secondary"
                              : "warning"
                        }
                      >
                        {(PICK_STATUS[task.status] ? t(PICK_STATUS[task.status]) : task.status)}
                      </Badge>
                    </td>
                    <td>
                      {task.status === "pending" && (
                        <div className="d-flex gap-1">
                          <Button
                            size="sm"
                            color="success"
                            onClick={() =>
                              void act(
                                () => confirmPickTask(orgId, task.id),
                                t("mer.warehouse.pickingConfirmedComplete")
                              )
                            }
                          >
                            {t("mer.warehouse.confirmPicked")}{" "}</Button>
                          <Button
                            size="sm"
                            color="light"
                            onClick={() =>
                              void act(
                                () => cancelPickTask(orgId, task.id),
                                t("mer.warehouse.pickingTaskCancelled")
                              )
                            }
                          >
                            {t("mer.warehouse.cancel")}{" "}</Button>
                        </div>
                      )}
                      {task.pickedAt && (
                        <span className="text-muted">
                          {t("mer.warehouse.pickedAt")}{" "}{fmtTime(task.pickedAt)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {tasks.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      {t("mer.warehouse.noPickingTasksYet")}{" "}</td>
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

      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.warehouse.createManualPickingTask")}</h5>
          <Form onSubmit={create}>
            <Row>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.warehouse.warehouse")}</Label>
                  <Input
                    type="select"
                    required
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                  >
                    <option value="">{t("mer.warehouse.selectWarehouse")}</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.warehouse.referenceType")}</Label>
                  <Input
                    value={referenceType}
                    onChange={e => setReferenceType(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.warehouse.referenceOrderCode")}</Label>
                  <Input
                    required
                    value={referenceId}
                    onChange={e => setReferenceId(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>SKU</Label>
                  <Input
                    required
                    value={sku}
                    onChange={e => setSku(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={1}>
                <FormGroup>
                  <Label>{t("mer.warehouse.quantityShort")}</Label>
                  <Input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={e =>
                      setQuantity(e.target.value.replace(/[^0-9]/g, ""))
                    }
                  />
                </FormGroup>
              </Col>
            </Row>
            <Button color="primary" type="submit">
              {t("mer.warehouse.createTask")}{" "}</Button>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const CountSessionsView = () => {
  const { t } = useTranslation();
  const orgId = wmsOrgId();
  const warehouses = useWarehouseOptions(orgId);
  const bins = useBinOptions(orgId);
  const [sessions, setSessions] = useState<CountSession[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<CountSession | null>(null);
  const [countQty, setCountQty] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [warehouseId, setWarehouseId] = useState("");
  const [skusText, setSkusText] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listCountSessions(
        orgId,
        {
          status: (statusFilter || undefined) as
            | CountSession["status"]
            | undefined,
        },
        page,
        pageSize
      );
      setSessions(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const session = await createCountSession(orgId, {
        warehouseId,
        skus: skusText
          .split(/[,\s]+/)
          .map(s => s.trim())
          .filter(Boolean),
      });
      setSelected(session);
      setCountQty({});
      setNotice(t("mer.warehouse.countSessionOpenedEnterTheActualCounted"));
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const recordLine = async (sku: string) => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    try {
      const updated = await recordCount(orgId, selected.id, {
        sku,
        countedQuantity: Number(countQty[sku] ?? 0) || 0,
      });
      setSelected(updated);
      setNotice(t("mer.warehouse.recordedTheCountFor", { v0: sku }));
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const close = async () => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    try {
      const updated = await closeCountSession(orgId, selected.id);
      setSelected(updated);
      setNotice(t("mer.warehouse.countSessionClosed"));
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const openSession = async (session: CountSession) => {
    setError(null);
    try {
      setSelected(await getCountSession(orgId, session.id));
      setCountQty({});
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">{t("mer.warehouse.stockCountSession")}</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 170 }}
                  value={statusFilter}
                  onChange={e => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("mer.warehouse.all")}</option>
                  <option value="open">{t("mer.warehouse.counting")}</option>
                  <option value="closed">{t("mer.warehouse.closed")}</option>
                </Input>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.warehouse.sessionNumber")}</th>
                      <th>{t("mer.warehouse.warehouse")}</th>
                      <th>{t("mer.warehouse.lines2")}</th>
                      <th>{t("mer.warehouse.status")}</th>
                      <th>{t("mer.warehouse.createdAt")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map(s => (
                      <tr
                        key={s.id}
                        onClick={() => void openSession(s)}
                        style={{ cursor: "pointer" }}
                      >
                        <td className="fw-medium">{s.number}</td>
                        <td>{warehouseLabel(warehouses, s.warehouseId)}</td>
                        <td>{s.lines.length}</td>
                        <td>
                          <Badge
                            color={s.status === "open" ? "info" : "success"}
                          >
                            {s.status === "open" ? t("mer.warehouse.counting") : t("mer.warehouse.closed")}
                          </Badge>
                        </td>
                        <td>{fmtTime(s.createdAt)}</td>
                      </tr>
                    ))}
                    {sessions.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          {t("mer.warehouse.noCountSessionsYet")}{" "}</td>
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
              {selected && (
                <div className="border rounded p-3 mt-3">
                  <div className="d-flex justify-content-between align-items-center">
                    <h6 className="mb-0">{t("mer.warehouse.sessions")}{" "}{selected.number}</h6>
                    <Button size="sm" onClick={() => setSelected(null)}>
                      {t("mer.warehouse.close")}{" "}</Button>
                  </div>
                  <Table responsive size="sm" className="align-middle mt-2">
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>{t("mer.warehouse.bins")}</th>
                        <th className="text-end">{t("mer.warehouse.systemStock")}</th>
                        <th style={{ width: 170 }}>{t("mer.warehouse.actualCount")}</th>
                        <th className="text-end">{t("mer.warehouse.difference")}</th>
                        <th style={{ width: 90 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.lines.map(line => (
                        <tr key={line.sku}>
                          <td>{line.sku}</td>
                          <td>{binLabel(bins, line.binId)}</td>
                          <td className="text-end">{line.expectedQuantity}</td>
                          <td>
                            <Input
                              type="number"
                              min={0}
                              bsSize="sm"
                              disabled={selected.status === "closed"}
                              value={
                                countQty[line.sku] ??
                                (line.countedQuantity !== undefined
                                  ? String(line.countedQuantity)
                                  : "")
                              }
                              onChange={e =>
                                setCountQty({
                                  ...countQty,
                                  [line.sku]: e.target.value,
                                })
                              }
                            />
                          </td>
                          <td className="text-end">
                            {line.variance !== undefined ? line.variance : "—"}
                          </td>
                          <td>
                            {selected.status === "open" && (
                              <Button
                                size="sm"
                                color="primary"
                                outline
                                onClick={() => void recordLine(line.sku)}
                              >
                                Ghi
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {selected.lines.length === 0 && (
                        <tr>
                          <td colSpan={6} className="text-muted">
                            {t("mer.warehouse.thisSessionHasNoCountLinesYet")}{" "}</td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                  {selected.status === "open" && (
                    <Button
                      color="success"
                      size="sm"
                      onClick={() => void close()}
                    >
                      {t("mer.warehouse.closeCountSession")}{" "}</Button>
                  )}
                  {selected.closedAt && (
                    <p className="text-muted mt-2 mb-0">
                      {t("mer.warehouse.closedAt")}{" "}{fmtTime(selected.closedAt)}
                    </p>
                  )}
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title">{t("mer.warehouse.openCountSession")}</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>{t("mer.warehouse.warehouse")}</Label>
                  <Input
                    type="select"
                    required
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                  >
                    <option value="">{t("mer.warehouse.selectWarehouse")}</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>
                    {t("mer.warehouse.skusToCountCommaSeparated")}{" "}</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    value={skusText}
                    onChange={e => setSkusText(e.target.value)}
                    placeholder="IP15-128-BLK, SS-S24-256…"
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  {t("mer.warehouse.openSession")}{" "}</Button>
              </Form>
              <p className="text-muted mt-3 mb-0">
                {t("mer.warehouse.systemStockPerSkuIsSnapshottedFrom")}{" "}</p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const WarehouseSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title={t("mer.warehouse.advancedWarehouse")} pageTitle={t("mer.warehouse.supplyChain")} />
          <WarehouseDashboard />
          {section === "zones" && <ZonesView />}
          {section === "bins" && <BinsView />}
          {section === "assignments" && <AssignmentsView />}
          {section === "putaway-suggestions" && <PutawayView />}
          {section === "pick-tasks" && <PickTasksView />}
          {section === "count-sessions" && <CountSessionsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default WarehouseSection;
