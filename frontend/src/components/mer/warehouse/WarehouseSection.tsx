"use client";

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
  getCountSession,
  listAssignments,
  listBins,
  listCountSessions,
  listPickTasks,
  listPutawaySuggestions,
  listZones,
  recordCount,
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
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
} from "@/components/mer/shared";

const PICK_STATUS: Record<string, string> = {
  pending: "Chờ lấy hàng",
  picked: "Đã lấy hàng",
  cancelled: "Đã huỷ",
};

// ─────────────────────────────────────────────────────────────────────────────
// Advanced warehouse — the physical layout and task layer over
// catalog-inventory stock: zones, bins, SKU-to-bin assignments,
// putaway suggestions, picking tasks and cycle counts. WMS never
// keeps its own stock numbers — the catalog-inventory ledger is the
// single source of truth; this module only knows where goods live
// and what work humans still have to do. The backend exposes no
// zone/bin update or delete endpoints, so the configuration screens
// are create + list only.
// ─────────────────────────────────────────────────────────────────────────────

const ZonesView = () => {
  const orgId = wmsOrgId();
  const [zones, setZones] = useState<WarehouseZone[]>([]);
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [warehouseId, setWarehouseId] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setZones(await listZones(orgId, warehouseFilter || undefined));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, warehouseFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createZone(orgId, { warehouseId, code, name });
      setCode("");
      setName("");
      setNotice("Đã tạo khu vực kho.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Khu vực kho (zones)</h5>
                <Input
                  bsSize="sm"
                  style={{ width: 240 }}
                  value={warehouseFilter}
                  onChange={e => setWarehouseFilter(e.target.value)}
                  placeholder="Lọc theo mã kho…"
                />
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Mã khu</th>
                      <th>Tên khu vực</th>
                      <th>Kho</th>
                      <th>Ngày tạo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {zones.map(z => (
                      <tr key={z.id}>
                        <td className="fw-medium">{z.code}</td>
                        <td>{z.name}</td>
                        <td>{z.warehouseId}</td>
                        <td>{fmtTime(z.createdAt)}</td>
                      </tr>
                    ))}
                    {zones.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          Chưa có khu vực nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Tạo khu vực</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã kho</Label>
                  <Input
                    required
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                    placeholder="warehouse id…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã khu vực</Label>
                  <Input
                    required
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="A / B / COLD…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên khu vực</Label>
                  <Input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Tạo khu vực
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const BinsView = () => {
  const orgId = wmsOrgId();
  const [bins, setBins] = useState<StorageBin[]>([]);
  const [zones, setZones] = useState<WarehouseZone[]>([]);
  const [zoneFilter, setZoneFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [zoneId, setZoneId] = useState("");
  const [code, setCode] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBins(await listBins(orgId, { zoneId: zoneFilter || undefined }));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, zoneFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listZones(orgId).then(setZones).catch(() => undefined);
  }, [orgId]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createBin(orgId, { zoneId, code });
      setCode("");
      setNotice("Đã tạo ô kệ.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Ô kệ (bins)</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 220 }}
                  value={zoneFilter}
                  onChange={e => setZoneFilter(e.target.value)}
                >
                  <option value="">Tất cả khu vực</option>
                  {zones.map(z => (
                    <option key={z.id} value={z.id}>
                      {z.code} — {z.name}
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
                      <th>Mã ô kệ</th>
                      <th>Khu vực</th>
                      <th>Kho</th>
                      <th>Ngày tạo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bins.map(b => (
                      <tr key={b.id}>
                        <td className="fw-medium">{b.code}</td>
                        <td>
                          {zones.find(z => z.id === b.zoneId)?.code ?? b.zoneId}
                        </td>
                        <td>{b.warehouseId}</td>
                        <td>{fmtTime(b.createdAt)}</td>
                      </tr>
                    ))}
                    {bins.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          Chưa có ô kệ nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Tạo ô kệ</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Khu vực</Label>
                  <Input
                    type="select"
                    required
                    value={zoneId}
                    onChange={e => setZoneId(e.target.value)}
                  >
                    <option value="">— Chọn khu vực —</option>
                    {zones.map(z => (
                      <option key={z.id} value={z.id}>
                        {z.code} — {z.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Mã ô kệ</Label>
                  <Input
                    required
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="A-01-01…"
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Tạo ô kệ
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AssignmentsView = () => {
  const orgId = wmsOrgId();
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
          sku: skuFilter || undefined,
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
      setNotice(`Đã gán SKU vào ô kệ ${binId}.`);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title">Gán SKU vào ô kệ</h5>
              <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
                <FormGroup className="mb-0">
                  <Label>Mã kho</Label>
                  <Input
                    bsSize="sm"
                    value={warehouseFilter}
                    onChange={e => {
                      setWarehouseFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="warehouse id…"
                  />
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
                      <th>Ô kệ</th>
                      <th>Kho</th>
                      <th>Thời gian gán</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignments.map(a => (
                      <tr key={a.id}>
                        <td className="fw-medium">{a.sku}</td>
                        <td>{a.binId}</td>
                        <td>{a.warehouseId}</td>
                        <td>{fmtTime(a.assignedAt)}</td>
                      </tr>
                    ))}
                    {assignments.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          Chưa có gán vị trí nào khớp bộ lọc.
                        </td>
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
              <h5 className="card-title">Gán vị trí mới</h5>
              <p className="text-muted">
                Gán cho biết SKU này &quot;sống&quot; ở ô kệ nào để nhiệm vụ lấy
                hàng chỉ đường đúng. Số lượng tồn vẫn do sổ catalog-inventory
                quản lý.
              </p>
              <Form onSubmit={assign}>
                <FormGroup>
                  <Label>Mã ô kệ (bin id)</Label>
                  <Input
                    required
                    value={binId}
                    onChange={e => setBinId(e.target.value)}
                  />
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
                  Gán vị trí
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const PutawayView = () => {
  const orgId = wmsOrgId();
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
          sku: skuFilter || undefined,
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
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Gợi ý cất hàng (putaway)</h5>
          <p className="text-muted">
            Gợi ý được backend sinh ra từ các phiếu nhập/xuất kho (movement)
            gần đây: SKU đã có vị trí gán sẽ được gợi ý về đúng ô kệ đó. Nhân
            viên kho xác nhận bằng thao tác Gán vị trí ở menu Phân bổ vị trí.
          </p>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Mã kho</Label>
              <Input
                bsSize="sm"
                value={warehouseFilter}
                onChange={e => {
                  setWarehouseFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="warehouse id…"
              />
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
                  <th>Thời gian</th>
                  <th>SKU</th>
                  <th className="text-end">Số lượng</th>
                  <th>Ô kệ gợi ý</th>
                  <th>Phiếu movement</th>
                </tr>
              </thead>
              <tbody>
                {suggestions.map(s => (
                  <tr key={s.id}>
                    <td>{fmtTime(s.createdAt)}</td>
                    <td className="fw-medium">{s.sku}</td>
                    <td className="text-end">{s.quantity}</td>
                    <td>{s.suggestedBinId ?? "— (chưa có vị trí gán)"}</td>
                    <td>{s.movementId}</td>
                  </tr>
                ))}
                {suggestions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có gợi ý cất hàng nào.
                    </td>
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
  const orgId = wmsOrgId();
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
      setNotice("Đã tạo nhiệm vụ lấy hàng — ô kệ được điền từ vị trí gán của SKU.");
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
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">Nhiệm vụ lấy hàng (picking)</h5>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Trạng thái</Label>
              <Input
                type="select"
                bsSize="sm"
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                {Object.keys(PICK_STATUS).map(s => (
                  <option key={s} value={s}>
                    {PICK_STATUS[s]}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Mã kho</Label>
              <Input
                bsSize="sm"
                value={warehouseFilter}
                onChange={e => {
                  setWarehouseFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="warehouse id…"
              />
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Thời gian tạo</th>
                  <th>Tham chiếu</th>
                  <th>Dòng hàng</th>
                  <th>Trạng thái</th>
                  <th style={{ width: 200 }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map(task => (
                  <tr key={task.id}>
                    <td>{fmtTime(task.createdAt)}</td>
                    <td>
                      {task.referenceType} · {task.referenceId}
                    </td>
                    <td>
                      {task.lines.map(l => (
                        <div key={l.sku}>
                          {l.sku} × {l.quantity}
                          {l.binId ? ` @ ${l.binId}` : ""}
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
                        {PICK_STATUS[task.status] ?? task.status}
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
                                "Đã xác nhận lấy hàng xong."
                              )
                            }
                          >
                            Xác nhận đã lấy
                          </Button>
                          <Button
                            size="sm"
                            color="light"
                            onClick={() =>
                              void act(
                                () => cancelPickTask(orgId, task.id),
                                "Đã huỷ nhiệm vụ lấy hàng."
                              )
                            }
                          >
                            Huỷ
                          </Button>
                        </div>
                      )}
                      {task.pickedAt && (
                        <span className="text-muted">
                          Lấy lúc {fmtTime(task.pickedAt)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {tasks.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có nhiệm vụ lấy hàng nào.
                    </td>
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
          <h5 className="card-title">Tạo nhiệm vụ lấy hàng thủ công</h5>
          <Form onSubmit={create}>
            <Row>
              <Col md={3}>
                <FormGroup>
                  <Label>Mã kho</Label>
                  <Input
                    required
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>Loại tham chiếu</Label>
                  <Input
                    value={referenceType}
                    onChange={e => setReferenceType(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>Mã đơn tham chiếu</Label>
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
                  <Label>SL</Label>
                  <Input
                    type="number"
                    min={0}
                    value={quantity}
                    onChange={e => setQuantity(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            <Button color="primary" type="submit">
              Tạo nhiệm vụ
            </Button>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const CountSessionsView = () => {
  const orgId = wmsOrgId();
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
          status: (statusFilter || undefined) as CountSession["status"] | undefined,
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
      setNotice("Đã mở phiên kiểm kê — nhập số đếm thực tế theo từng SKU.");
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
      setNotice(`Đã ghi số đếm cho ${sku}.`);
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
      setNotice("Đã đóng phiên kiểm kê.");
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
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Phiên kiểm kê</h5>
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
                  <option value="">Tất cả</option>
                  <option value="open">Đang kiểm</option>
                  <option value="closed">Đã đóng</option>
                </Input>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Số phiên</th>
                      <th>Kho</th>
                      <th>Số dòng</th>
                      <th>Trạng thái</th>
                      <th>Thời gian tạo</th>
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
                        <td>{s.warehouseId}</td>
                        <td>{s.lines.length}</td>
                        <td>
                          <Badge color={s.status === "open" ? "info" : "success"}>
                            {s.status === "open" ? "Đang kiểm" : "Đã đóng"}
                          </Badge>
                        </td>
                        <td>{fmtTime(s.createdAt)}</td>
                      </tr>
                    ))}
                    {sessions.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          Chưa có phiên kiểm kê nào.
                        </td>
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
                    <h6 className="mb-0">Phiên {selected.number}</h6>
                    <Button size="sm" onClick={() => setSelected(null)}>
                      Đóng
                    </Button>
                  </div>
                  <Table responsive size="sm" className="align-middle mt-2">
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Ô kệ</th>
                        <th className="text-end">Tồn hệ thống</th>
                        <th style={{ width: 170 }}>Đếm thực tế</th>
                        <th className="text-end">Chênh lệch</th>
                        <th style={{ width: 90 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.lines.map(line => (
                        <tr key={line.sku}>
                          <td>{line.sku}</td>
                          <td>{line.binId ?? "—"}</td>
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
                            Phiên này chưa có dòng kiểm kê nào.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                  {selected.status === "open" && (
                    <Button color="success" size="sm" onClick={() => void close()}>
                      Đóng phiên kiểm kê
                    </Button>
                  )}
                  {selected.closedAt && (
                    <p className="text-muted mt-2 mb-0">
                      Đã đóng lúc {fmtTime(selected.closedAt)}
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
              <h5 className="card-title">Mở phiên kiểm kê</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã kho</Label>
                  <Input
                    required
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Danh sách SKU cần kiểm (phân tách bằng dấu phẩy)</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    value={skusText}
                    onChange={e => setSkusText(e.target.value)}
                    placeholder="IP15-128-BLK, SS-S24-256…"
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Mở phiên
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0">
                Tồn hệ thống của từng SKU được chụp từ sổ catalog-inventory tại
                thời điểm mở phiên; chênh lệch chỉ chốt khi đóng phiên.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const WarehouseSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Kho nâng cao" pageTitle="Chuỗi cung ứng" />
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
