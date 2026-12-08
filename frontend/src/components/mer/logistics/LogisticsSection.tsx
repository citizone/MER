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
  getLabelBatch,
  getTracking,
  listCarriers,
  listCodReconciliations,
  listCreatedCarrierServices,
  listCreatedPromises,
  listCreatedRateTables,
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
  type TrackingView,
  type WarehouseRoutingRule,
} from "@/lib/mer/logistics";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";

const STATUS_LABEL: Record<string, string> = {
  created: "Mới tạo",
  dispatched: "Đã bàn giao hãng",
  "in-transit": "Đang vận chuyển",
  "out-for-delivery": "Đang giao",
  delivered: "Đã giao",
  failed: "Giao thất bại",
  returned: "Đã hoàn",
  cancelled: "Đã huỷ",
  open: "Đang mở",
  resolved: "Đã xử lý",
};

const statusColor = (status: string): string => {
  switch (status) {
    case "delivered":
    case "resolved":
      return "success";
    case "failed":
    case "returned":
      return "danger";
    case "in-transit":
    case "out-for-delivery":
      return "info";
    case "cancelled":
      return "secondary";
    default:
      return "warning";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Logistics & fulfilment — one shipment model for every carrier: rate
// quotes over the rate tables choose carrier + service, tracking is a
// standardized journey translated at the webhook edge, and carrier
// COD is reconciled against what delivered shipments collected.
// Rate tables, promises and carrier services are POST-only in the
// backend API (no list endpoint) — their screens are the create forms
// plus, in mock mode, the rows created this session.
// ─────────────────────────────────────────────────────────────────────────────

const CarriersView = () => {
  const orgId = logisticsOrgId();
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [services, setServices] = useState<CarrierService[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Carrier | null>(null);
  const [editName, setEditName] = useState("");
  const [editActive, setEditActive] = useState(true);

  const [svcCarrierId, setSvcCarrierId] = useState("");
  const [svcCode, setSvcCode] = useState("");
  const [svcName, setSvcName] = useState("");
  const [svcHours, setSvcHours] = useState("24");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [carrierList, serviceList] = await Promise.all([
        listCarriers(orgId),
        listCreatedCarrierServices(orgId),
      ]);
      setCarriers(carrierList);
      setServices(serviceList);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createCarrier(orgId, { code, name });
      setCode("");
      setName("");
      setNotice("Đã thêm hãng vận chuyển.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setError(null);
    try {
      await updateCarrier(orgId, editing.id, {
        name: editName,
        active: editActive,
      });
      setEditing(null);
      setNotice("Đã cập nhật hãng vận chuyển.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const remove = async (carrier: Carrier) => {
    setError(null);
    try {
      await deleteCarrier(orgId, carrier.id);
      setNotice(`Đã xoá hãng ${carrier.code}.`);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const createService = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createCarrierService(orgId, svcCarrierId, {
        code: svcCode,
        name: svcName,
        estimatedTransitHours: Number(svcHours) || 0,
      });
      setSvcCode("");
      setSvcName("");
      setNotice("Đã thêm dịch vụ cho hãng vận chuyển.");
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
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title">Hãng vận chuyển</h5>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Mã hãng</th>
                      <th>Tên hãng</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 170 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {carriers.map(c => (
                      <tr key={c.id}>
                        <td className="fw-medium">{c.code}</td>
                        <td>{c.name}</td>
                        <td>
                          <Badge color={c.active ? "success" : "secondary"}>
                            {c.active ? "Đang dùng" : "Ngừng dùng"}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            color="light"
                            className="me-1"
                            onClick={() => {
                              setEditing(c);
                              setEditName(c.name);
                              setEditActive(c.active);
                            }}
                          >
                            Sửa
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() => void remove(c)}
                          >
                            Xoá
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {carriers.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          Chưa có hãng vận chuyển nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              {editing && (
                <div className="border rounded p-3 mt-3">
                  <h6>Sửa hãng {editing.code}</h6>
                  <Row>
                    <Col md={6}>
                      <FormGroup>
                        <Label>Tên hãng</Label>
                        <Input
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={3}>
                      <FormGroup check className="mt-4">
                        <Input
                          type="checkbox"
                          checked={editActive}
                          onChange={e => setEditActive(e.target.checked)}
                        />{" "}
                        <Label check>Đang dùng</Label>
                      </FormGroup>
                    </Col>
                    <Col md={3} className="d-flex align-items-end gap-2">
                      <Button color="primary" size="sm" onClick={() => void saveEdit()}>
                        Lưu
                      </Button>
                      <Button size="sm" onClick={() => setEditing(null)}>
                        Huỷ
                      </Button>
                    </Col>
                  </Row>
                </div>
              )}
              <h6 className="mt-4">Dịch vụ của hãng</h6>
              <p className="text-muted">
                API hiện chỉ có endpoint tạo dịch vụ (không có endpoint đọc danh
                sách) — bảng dưới đây hiển thị các dịch vụ đã tạo trong phiên
                (chế độ mock). Kiểm chứng dịch vụ qua công cụ báo giá.
              </p>
              <Table responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Hãng</th>
                    <th>Mã dịch vụ</th>
                    <th>Tên dịch vụ</th>
                    <th className="text-end">Thời gian dự kiến (giờ)</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map(s => (
                    <tr key={s.id}>
                      <td>{carriers.find(c => c.id === s.carrierId)?.code ?? s.carrierId}</td>
                      <td className="fw-medium">{s.code}</td>
                      <td>{s.name}</td>
                      <td className="text-end">{s.estimatedTransitHours}</td>
                    </tr>
                  ))}
                  {services.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-muted">
                        Chưa có dịch vụ nào được tạo trong phiên này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title">Thêm hãng vận chuyển</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã hãng</Label>
                  <Input
                    required
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="ghn / ghtk / viettel-post…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên hãng</Label>
                  <Input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Thêm hãng
                </Button>
              </Form>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title">Thêm dịch vụ cho hãng</h5>
              <Form onSubmit={createService}>
                <FormGroup>
                  <Label>Hãng vận chuyển</Label>
                  <Input
                    type="select"
                    required
                    value={svcCarrierId}
                    onChange={e => setSvcCarrierId(e.target.value)}
                  >
                    <option value="">— Chọn hãng —</option>
                    {carriers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Mã dịch vụ</Label>
                  <Input
                    required
                    value={svcCode}
                    onChange={e => setSvcCode(e.target.value)}
                    placeholder="express / standard…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên dịch vụ</Label>
                  <Input
                    required
                    value={svcName}
                    onChange={e => setSvcName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Thời gian vận chuyển dự kiến (giờ)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={svcHours}
                    onChange={e => setSvcHours(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Thêm dịch vụ
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const RateTablesView = () => {
  const orgId = logisticsOrgId();
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [tables, setTables] = useState<RateTable[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [carrierId, setCarrierId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [zone, setZone] = useState("inner");
  const [minDistance, setMinDistance] = useState("0");
  const [maxDistance, setMaxDistance] = useState("20");
  const [minWeight, setMinWeight] = useState("0");
  const [maxWeight, setMaxWeight] = useState("5000");
  const [baseFee, setBaseFee] = useState("");
  const [perKm, setPerKm] = useState("");
  const [perKg, setPerKg] = useState("");
  const [bulky, setBulky] = useState("");

  useEffect(() => {
    listCarriers(orgId).then(setCarriers).catch(() => undefined);
    listCreatedRateTables(orgId).then(setTables).catch(() => undefined);
  }, [orgId]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createRateTable(orgId, {
        carrierId,
        serviceId: serviceId || undefined,
        zone,
        minDistanceKm: Number(minDistance) || 0,
        maxDistanceKm: Number(maxDistance) || 0,
        minWeightGrams: Number(minWeight) || 0,
        maxWeightGrams: Number(maxWeight) || 0,
        baseFee: Number(baseFee) || 0,
        perKmFee: perKm ? Number(perKm) : undefined,
        perKgFee: perKg ? Number(perKg) : undefined,
        bulkySurcharge: bulky ? Number(bulky) : undefined,
      });
      setNotice("Đã tạo dòng bảng giá hãng vận chuyển.");
      setTables(await listCreatedRateTables(orgId));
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
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title">Tạo dòng bảng giá</h5>
              <p className="text-muted">
                Bảng giá là đầu vào của công cụ báo giá: mỗi dòng khớp theo hãng,
                vùng, khoảng cách và cân nặng. API hiện là POST-only (không có
                endpoint đọc lại danh sách) — kiểm chứng bằng công cụ báo giá ở
                menu Báo giá cước.
              </p>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Hãng vận chuyển</Label>
                  <Input
                    type="select"
                    required
                    value={carrierId}
                    onChange={e => setCarrierId(e.target.value)}
                  >
                    <option value="">— Chọn hãng —</option>
                    {carriers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Mã dịch vụ (tuỳ chọn)</Label>
                  <Input
                    value={serviceId}
                    onChange={e => setServiceId(e.target.value)}
                    placeholder="service id…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Vùng (zone)</Label>
                  <Input value={zone} onChange={e => setZone(e.target.value)} />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Khoảng cách từ (km)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={minDistance}
                        onChange={e => setMinDistance(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Đến (km)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={maxDistance}
                        onChange={e => setMaxDistance(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Cân nặng từ (gram)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={minWeight}
                        onChange={e => setMinWeight(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Đến (gram)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={maxWeight}
                        onChange={e => setMaxWeight(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Phí gốc</Label>
                  <Input
                    type="number"
                    min={0}
                    required
                    value={baseFee}
                    onChange={e => setBaseFee(e.target.value)}
                  />
                </FormGroup>
                <Row>
                  <Col md={4}>
                    <FormGroup>
                      <Label>Phí/km</Label>
                      <Input
                        type="number"
                        min={0}
                        value={perKm}
                        onChange={e => setPerKm(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={4}>
                    <FormGroup>
                      <Label>Phí/kg</Label>
                      <Input
                        type="number"
                        min={0}
                        value={perKg}
                        onChange={e => setPerKg(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={4}>
                    <FormGroup>
                      <Label>Phụ phí cồng kềnh</Label>
                      <Input
                        type="number"
                        min={0}
                        value={bulky}
                        onChange={e => setBulky(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Button color="primary" type="submit">
                  Tạo dòng bảng giá
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title">Dòng giá đã tạo trong phiên (mock)</h5>
              <Table responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Hãng</th>
                    <th>Vùng</th>
                    <th>Khoảng cách</th>
                    <th>Cân nặng</th>
                    <th className="text-end">Phí gốc</th>
                    <th className="text-end">Phí/km</th>
                    <th className="text-end">Phí/kg</th>
                  </tr>
                </thead>
                <tbody>
                  {tables.map(t => (
                    <tr key={t.id}>
                      <td>{carriers.find(c => c.id === t.carrierId)?.code ?? t.carrierId}</td>
                      <td>{t.zone}</td>
                      <td>
                        {t.minDistanceKm} – {t.maxDistanceKm} km
                      </td>
                      <td>
                        {t.minWeightGrams} – {t.maxWeightGrams} g
                      </td>
                      <td className="text-end">{fmtVnd(t.baseFee)}</td>
                      <td className="text-end">{fmtVnd(t.perKmFee)}</td>
                      <td className="text-end">{fmtVnd(t.perKgFee)}</td>
                    </tr>
                  ))}
                  {tables.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-muted">
                        Chưa có dòng giá nào trong phiên này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const PromisesView = () => {
  const orgId = logisticsOrgId();
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [promises, setPromises] = useState<DeliveryPromise[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [carrierId, setCarrierId] = useState("");
  const [zone, setZone] = useState("inner");
  const [minHours, setMinHours] = useState("4");
  const [maxHours, setMaxHours] = useState("24");

  useEffect(() => {
    listCarriers(orgId).then(setCarriers).catch(() => undefined);
    listCreatedPromises(orgId).then(setPromises).catch(() => undefined);
  }, [orgId]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createPromise(orgId, {
        carrierId,
        zone,
        minHours: Number(minHours) || 0,
        maxHours: Number(maxHours) || 0,
      });
      setNotice("Đã tạo cam kết thời gian giao.");
      setPromises(await listCreatedPromises(orgId));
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
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title">Tạo cam kết giao hàng (promise)</h5>
              <p className="text-muted">
                Cam kết theo hãng + vùng được đính kèm vào kết quả báo giá để
                hiển thị cho khách. API là POST-only — danh sách bên phải là các
                cam kết đã tạo trong phiên (chế độ mock).
              </p>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Hãng vận chuyển</Label>
                  <Input
                    type="select"
                    required
                    value={carrierId}
                    onChange={e => setCarrierId(e.target.value)}
                  >
                    <option value="">— Chọn hãng —</option>
                    {carriers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Vùng (zone)</Label>
                  <Input value={zone} onChange={e => setZone(e.target.value)} />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Nhanh nhất (giờ)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={minHours}
                        onChange={e => setMinHours(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Chậm nhất (giờ)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={maxHours}
                        onChange={e => setMaxHours(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Button color="primary" type="submit">
                  Tạo cam kết
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title">Cam kết đã tạo trong phiên (mock)</h5>
              <Table responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Hãng</th>
                    <th>Vùng</th>
                    <th>Khung cam kết</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {promises.map(p => (
                    <tr key={p.id}>
                      <td>{carriers.find(c => c.id === p.carrierId)?.code ?? p.carrierId}</td>
                      <td>{p.zone}</td>
                      <td>
                        {p.minHours} – {p.maxHours} giờ
                      </td>
                      <td>
                        <Badge color={p.active ? "success" : "secondary"}>
                          {p.active ? "Đang áp dụng" : "Tắt"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {promises.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-muted">
                        Chưa có cam kết nào trong phiên này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const RateQuotesView = () => {
  const orgId = logisticsOrgId();
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [result, setResult] = useState<RateQuoteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [zone, setZone] = useState("inner");
  const [distanceKm, setDistanceKm] = useState("8");
  const [weightGrams, setWeightGrams] = useState("800");
  const [bulky, setBulky] = useState(false);
  const [orderValue, setOrderValue] = useState("");
  const [carrierId, setCarrierId] = useState("");

  useEffect(() => {
    listCarriers(orgId).then(setCarriers).catch(() => undefined);
  }, [orgId]);

  const run = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setLoading(true);
    setError(null);
    try {
      setResult(
        await quoteRates(orgId, {
          zone,
          distanceKm: Number(distanceKm) || 0,
          weightGrams: Number(weightGrams) || 0,
          bulky,
          orderValue: orderValue ? Number(orderValue) : undefined,
          carrierId: carrierId || undefined,
        })
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Thử báo giá cước</h5>
              <Form onSubmit={run}>
                <FormGroup>
                  <Label>Vùng (zone)</Label>
                  <Input value={zone} onChange={e => setZone(e.target.value)} />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Khoảng cách (km)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={distanceKm}
                        onChange={e => setDistanceKm(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Cân nặng (gram)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={weightGrams}
                        onChange={e => setWeightGrams(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Giá trị đơn (cho phí nội bộ GAP-10)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={orderValue}
                    onChange={e => setOrderValue(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Giới hạn một hãng (tuỳ chọn)</Label>
                  <Input
                    type="select"
                    value={carrierId}
                    onChange={e => setCarrierId(e.target.value)}
                  >
                    <option value="">Tất cả hãng</option>
                    {carriers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup check>
                  <Input
                    type="checkbox"
                    checked={bulky}
                    onChange={e => setBulky(e.target.checked)}
                  />{" "}
                  <Label check>Hàng cồng kềnh</Label>
                </FormGroup>
                <Button color="primary" type="submit" className="mt-2">
                  Báo giá
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title">Kết quả báo giá</h5>
              {loading && <Spinner size="sm" />}
              {result && (
                <React.Fragment>
                  <Table responsive hover className="align-middle">
                    <thead>
                      <tr>
                        <th>Hãng</th>
                        <th>Dịch vụ</th>
                        <th>Cam kết</th>
                        <th className="text-end">Cước phí</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.quotes.map((q, idx) => (
                        <tr key={idx}>
                          <td className="fw-medium">{q.carrierCode}</td>
                          <td>{q.serviceCode ?? "—"}</td>
                          <td>
                            {q.promiseMinHours !== undefined
                              ? `${q.promiseMinHours} – ${q.promiseMaxHours} giờ`
                              : q.estimatedTransitHours !== undefined
                                ? `~${q.estimatedTransitHours} giờ`
                                : "—"}
                          </td>
                          <td className="text-end fw-bold">{fmtVnd(q.fee)}</td>
                        </tr>
                      ))}
                      {result.quotes.length === 0 && (
                        <tr>
                          <td colSpan={4} className="text-muted">
                            Không có dòng bảng giá nào khớp — kiểm tra lại vùng,
                            khoảng cách và cân nặng.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                  {result.platformFee && (
                    <p className="mb-0">
                      Phương án giao nội bộ (bảng phí GAP-10):{" "}
                      <strong>{fmtVnd(result.platformFee.fee)}</strong>
                      {result.platformFee.promisedHours !== undefined
                        ? ` · Cam kết ${result.platformFee.promisedHours} giờ`
                        : ""}
                    </p>
                  )}
                </React.Fragment>
              )}
              {!result && !loading && (
                <p className="text-muted mb-0">
                  Nhập thông số bên trái để so sánh cước giữa các hãng — kết quả
                  sắp xếp theo phí tăng dần.
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const ShipmentsView = () => {
  const orgId = logisticsOrgId();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [sourceType, setSourceType] = useState("manual");
  const [sourceId, setSourceId] = useState("");
  const [carrierId, setCarrierId] = useState("");
  const [zone, setZone] = useState("inner");
  const [distanceKm, setDistanceKm] = useState("");
  const [weightGrams, setWeightGrams] = useState("");
  const [address, setAddress] = useState("");
  const [codAmount, setCodAmount] = useState("");
  const [shippingFee, setShippingFee] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listShipments(
        orgId,
        { status: (statusFilter || undefined) as Shipment["status"] | undefined },
        page,
        pageSize
      );
      setShipments(result.items);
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

  useEffect(() => {
    listCarriers(orgId).then(setCarriers).catch(() => undefined);
  }, [orgId]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createShipment(orgId, {
        sourceType: sourceType as Shipment["sourceType"],
        sourceId: sourceId || undefined,
        carrierId: carrierId || undefined,
        zone,
        distanceKm: distanceKm ? Number(distanceKm) : undefined,
        weightGrams: weightGrams ? Number(weightGrams) : undefined,
        address,
        codAmount: codAmount ? Number(codAmount) : undefined,
        shippingFee: shippingFee ? Number(shippingFee) : undefined,
      });
      setAddress("");
      setNotice("Đã tạo vận đơn.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const toggleSelect = (id: string) =>
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );

  const dispatchSelected = async () => {
    setError(null);
    setNotice(null);
    try {
      const done = await bulkDispatch(orgId, selectedIds);
      setNotice(`Đã bàn giao ${done.length} vận đơn cho hãng vận chuyển.`);
      setSelectedIds([]);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const cancel = async (shipment: Shipment) => {
    setError(null);
    setNotice(null);
    try {
      await cancelShipment(orgId, shipment.id);
      setNotice(`Đã huỷ vận đơn ${shipment.number}.`);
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
          <div className="d-flex flex-wrap align-items-center justify-content-between mb-3">
            <h5 className="card-title mb-0">Vận đơn</h5>
            <div className="d-flex gap-2 align-items-center">
              <Input
                type="select"
                bsSize="sm"
                style={{ width: 180 }}
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả trạng thái</option>
                {Object.keys(STATUS_LABEL)
                  .filter(s => s !== "open" && s !== "resolved")
                  .map(s => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
              </Input>
              <Button
                size="sm"
                color="primary"
                disabled={selectedIds.length === 0}
                onClick={() => void dispatchSelected()}
              >
                Bàn giao hãng ({selectedIds.length})
              </Button>
            </div>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th style={{ width: 36 }}></th>
                  <th>Số vận đơn</th>
                  <th>Nguồn</th>
                  <th>Hãng</th>
                  <th>Mã vận đơn hãng</th>
                  <th>Địa chỉ</th>
                  <th className="text-end">Cước</th>
                  <th className="text-end">COD</th>
                  <th>Trạng thái</th>
                  <th style={{ width: 90 }}></th>
                </tr>
              </thead>
              <tbody>
                {shipments.map(s => (
                  <tr key={s.id}>
                    <td>
                      <Input
                        type="checkbox"
                        checked={selectedIds.includes(s.id)}
                        disabled={s.status !== "created"}
                        onChange={() => toggleSelect(s.id)}
                      />
                    </td>
                    <td className="fw-medium">{s.number}</td>
                    <td>
                      {s.sourceType}
                      {s.sourceId ? ` · ${s.sourceId}` : ""}
                    </td>
                    <td>{carriers.find(c => c.id === s.carrierId)?.code ?? s.carrierId ?? "—"}</td>
                    <td>{s.trackingCode ?? "—"}</td>
                    <td>{s.address}</td>
                    <td className="text-end">{fmtVnd(s.shippingFee)}</td>
                    <td className="text-end">{fmtVnd(s.codAmount)}</td>
                    <td>
                      <Badge color={statusColor(s.status)}>
                        {STATUS_LABEL[s.status] ?? s.status}
                      </Badge>
                    </td>
                    <td>
                      {(s.status === "created" || s.status === "dispatched") && (
                        <Button
                          size="sm"
                          color="light"
                          onClick={() => void cancel(s)}
                        >
                          Huỷ
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {shipments.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-muted">
                      Chưa có vận đơn nào.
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
          <h5 className="card-title">Tạo vận đơn thủ công</h5>
          <Form onSubmit={create}>
            <Row>
              <Col md={2}>
                <FormGroup>
                  <Label>Nguồn</Label>
                  <Input
                    type="select"
                    value={sourceType}
                    onChange={e => setSourceType(e.target.value)}
                  >
                    <option value="manual">Thủ công</option>
                    <option value="pos-order">Đơn POS</option>
                    <option value="omni-order">Đơn đa kênh</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Mã đơn nguồn</Label>
                  <Input
                    value={sourceId}
                    onChange={e => setSourceId(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Hãng</Label>
                  <Input
                    type="select"
                    value={carrierId}
                    onChange={e => setCarrierId(e.target.value)}
                  >
                    <option value="">— Chưa chọn —</option>
                    {carriers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={1}>
                <FormGroup>
                  <Label>Vùng</Label>
                  <Input value={zone} onChange={e => setZone(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={1}>
                <FormGroup>
                  <Label>Km</Label>
                  <Input
                    type="number"
                    min={0}
                    value={distanceKm}
                    onChange={e => setDistanceKm(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={1}>
                <FormGroup>
                  <Label>Gram</Label>
                  <Input
                    type="number"
                    min={0}
                    value={weightGrams}
                    onChange={e => setWeightGrams(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={1}>
                <FormGroup>
                  <Label>Cước phí</Label>
                  <Input
                    type="number"
                    min={0}
                    value={shippingFee}
                    onChange={e => setShippingFee(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Tiền COD</Label>
                  <Input
                    type="number"
                    min={0}
                    value={codAmount}
                    onChange={e => setCodAmount(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            <FormGroup>
              <Label>Địa chỉ giao</Label>
              <Input
                required
                value={address}
                onChange={e => setAddress(e.target.value)}
              />
            </FormGroup>
            <Button color="primary" type="submit">
              Tạo vận đơn
            </Button>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const TrackingView = () => {
  const orgId = logisticsOrgId();
  const [shipmentId, setShipmentId] = useState("");
  const [tracking, setTracking] = useState<TrackingView | null>(null);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listShipments(orgId, {}, 1, 50)
      .then(r => setShipments(r.items))
      .catch(() => undefined);
  }, [orgId]);

  const run = async () => {
    if (!shipmentId) return;
    setLoading(true);
    setError(null);
    try {
      setTracking(await getTracking(orgId, shipmentId));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Hành trình vận đơn (tracking)</h5>
          <p className="text-muted">
            Trạng thái hãng được dịch một lần tại cổng webhook về bộ trạng thái
            chuẩn của hệ thống; sự kiện thô vẫn được giữ trong cột mã gốc để đối
            chiếu.
          </p>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Vận đơn</Label>
              <Input
                type="select"
                value={shipmentId}
                onChange={e => setShipmentId(e.target.value)}
              >
                <option value="">— Chọn vận đơn —</option>
                {shipments.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.number} · {s.trackingCode ?? "chưa có mã"} · {STATUS_LABEL[s.status] ?? s.status}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Hoặc nhập mã vận đơn (id)</Label>
              <Input
                value={shipmentId}
                onChange={e => setShipmentId(e.target.value)}
                placeholder="shipment id…"
              />
            </FormGroup>
            <Button color="primary" onClick={() => void run()}>
              Xem hành trình
            </Button>
          </div>
          {loading && <Spinner size="sm" />}
          {tracking && (
            <React.Fragment>
              <p className="mb-2">
                <strong>{tracking.shipment.number}</strong> ·{" "}
                {tracking.shipment.address} · Trạng thái hiện tại:{" "}
                <Badge color={statusColor(tracking.shipment.status)}>
                  {STATUS_LABEL[tracking.shipment.status] ?? tracking.shipment.status}
                </Badge>
                {tracking.shipment.exceptionReason
                  ? ` · Ngoại lệ: ${tracking.shipment.exceptionReason}`
                  : ""}
              </p>
              <Table responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Trạng thái chuẩn</th>
                    <th>Mã gốc của hãng</th>
                    <th>Nguồn sự kiện</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {tracking.events.map(ev => (
                    <tr key={ev.id}>
                      <td>{fmtTime(ev.occurredAt)}</td>
                      <td>{STATUS_LABEL[ev.status] ?? ev.status}</td>
                      <td>{ev.rawStatus ?? "—"}</td>
                      <td>{ev.source}</td>
                      <td>{ev.note ?? "—"}</td>
                    </tr>
                  ))}
                  {tracking.events.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-muted">
                        Chưa có sự kiện hành trình nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const LabelBatchesView = () => {
  const orgId = logisticsOrgId();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batch, setBatch] = useState<LabelBatch | null>(null);
  const [lookupId, setLookupId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    listShipments(orgId, {}, 1, 50)
      .then(r => setShipments(r.items))
      .catch(() => undefined);
  }, [orgId]);

  const toggle = (id: string) =>
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      const created = await createLabelBatch(orgId, selectedIds);
      setBatch(created);
      setNotice(`Đã tạo lô tem gồm ${created.labels.length} tem vận chuyển.`);
    } catch (e) {
      setError(errText(e));
    }
  };

  const lookup = async () => {
    if (!lookupId) return;
    setError(null);
    try {
      setBatch(await getLabelBatch(orgId, lookupId));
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
        <Col xl={6}>
          <Card>
            <CardBody>
              <h5 className="card-title">Chọn vận đơn để in tem</h5>
              <Table responsive className="align-middle">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}></th>
                    <th>Số vận đơn</th>
                    <th>Mã hãng</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {shipments.map(s => (
                    <tr key={s.id}>
                      <td>
                        <Input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={() => toggle(s.id)}
                        />
                      </td>
                      <td className="fw-medium">{s.number}</td>
                      <td>{s.trackingCode ?? "—"}</td>
                      <td>{STATUS_LABEL[s.status] ?? s.status}</td>
                    </tr>
                  ))}
                  {shipments.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-muted">
                        Chưa có vận đơn nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Button
                color="primary"
                disabled={selectedIds.length === 0}
                onClick={() => void create()}
              >
                Tạo lô tem ({selectedIds.length})
              </Button>
              <div className="d-flex gap-2 align-items-end mt-3">
                <FormGroup className="mb-0 flex-grow-1">
                  <Label>Tra cứu lô tem theo id</Label>
                  <Input
                    value={lookupId}
                    onChange={e => setLookupId(e.target.value)}
                    placeholder="label batch id…"
                  />
                </FormGroup>
                <Button onClick={() => void lookup()}>Tra cứu</Button>
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col xl={6}>
          <Card>
            <CardBody>
              <h5 className="card-title">Tem trong lô</h5>
              {batch ? (
                <Table responsive className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Vận đơn</th>
                      <th>Mã vận đơn hãng</th>
                      <th>Hãng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batch.labels.map((label, idx) => (
                      <tr key={idx}>
                        <td>{label.shipmentId}</td>
                        <td className="fw-medium">{label.trackingCode}</td>
                        <td>{label.carrierCode ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="text-muted mb-0">
                  Tạo hoặc tra cứu một lô tem để xem danh sách tem. Việc in thực
                  tế dùng payload tem của hãng tại điểm đóng gói.
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const CodReconciliationsView = () => {
  const orgId = logisticsOrgId();
  const [recs, setRecs] = useState<CodReconciliation[]>([]);
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resolveNote, setResolveNote] = useState<Record<string, string>>({});

  const [carrierId, setCarrierId] = useState("");
  const [shipmentIds, setShipmentIds] = useState("");
  const [remittedAmount, setRemittedAmount] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listCodReconciliations(
        orgId,
        { status: (statusFilter || undefined) as "open" | "resolved" | undefined },
        page,
        pageSize
      );
      setRecs(result.items);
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

  useEffect(() => {
    listCarriers(orgId).then(setCarriers).catch(() => undefined);
  }, [orgId]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const created = await createCodReconciliation(orgId, {
        carrierId,
        shipmentIds: shipmentIds
          .split(/[,\s]+/)
          .map(s => s.trim())
          .filter(Boolean),
        remittedAmount: Number(remittedAmount) || 0,
      });
      setNotice(
        `Đã mở đối soát: kỳ vọng ${fmtVnd(created.expectedAmount)}, hãng nộp ${fmtVnd(created.remittedAmount)}, chênh lệch ${fmtVnd(created.difference)}.`
      );
      setShipmentIds("");
      setRemittedAmount("");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const resolve = async (rec: CodReconciliation) => {
    setError(null);
    setNotice(null);
    try {
      await resolveCodReconciliation(orgId, rec.id, resolveNote[rec.id]);
      setNotice("Đã đóng đối soát COD.");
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
                <h5 className="card-title mb-0">Đối soát COD với hãng vận chuyển</h5>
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
                  <option value="open">Đang mở</option>
                  <option value="resolved">Đã xử lý</option>
                </Input>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Hãng</th>
                      <th>Số vận đơn</th>
                      <th className="text-end">Kỳ vọng</th>
                      <th className="text-end">Hãng nộp</th>
                      <th className="text-end">Chênh lệch</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 240 }}>Xử lý</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recs.map(r => (
                      <tr key={r.id}>
                        <td>{fmtTime(r.createdAt)}</td>
                        <td>{carriers.find(c => c.id === r.carrierId)?.code ?? r.carrierId}</td>
                        <td>{r.shipmentIds.length}</td>
                        <td className="text-end">{fmtVnd(r.expectedAmount)}</td>
                        <td className="text-end">{fmtVnd(r.remittedAmount)}</td>
                        <td className="text-end">
                          <span className={r.difference !== 0 ? "text-danger fw-bold" : ""}>
                            {fmtVnd(r.difference)}
                          </span>
                        </td>
                        <td>
                          <Badge color={statusColor(r.status)}>
                            {STATUS_LABEL[r.status] ?? r.status}
                          </Badge>
                        </td>
                        <td>
                          {r.status === "open" ? (
                            <div className="d-flex gap-1">
                              <Input
                                bsSize="sm"
                                placeholder="Ghi chú xử lý…"
                                value={resolveNote[r.id] ?? ""}
                                onChange={e =>
                                  setResolveNote({
                                    ...resolveNote,
                                    [r.id]: e.target.value,
                                  })
                                }
                              />
                              <Button
                                size="sm"
                                color="success"
                                onClick={() => void resolve(r)}
                              >
                                Đóng
                              </Button>
                            </div>
                          ) : (
                            <span className="text-muted">{r.resolutionNote ?? ""}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {recs.length === 0 && (
                      <tr>
                        <td colSpan={8} className="text-muted">
                          Chưa có kỳ đối soát nào.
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
              <h5 className="card-title">Mở đối soát COD</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Hãng vận chuyển</Label>
                  <Input
                    type="select"
                    required
                    value={carrierId}
                    onChange={e => setCarrierId(e.target.value)}
                  >
                    <option value="">— Chọn hãng —</option>
                    {carriers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Mã các vận đơn (phân tách bằng dấu phẩy)</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    required
                    value={shipmentIds}
                    onChange={e => setShipmentIds(e.target.value)}
                    placeholder="shipment id 1, shipment id 2…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Số tiền hãng đã nộp</Label>
                  <Input
                    type="number"
                    min={0}
                    required
                    value={remittedAmount}
                    onChange={e => setRemittedAmount(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Mở đối soát
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0">
                Số kỳ vọng được tính từ các vận đơn đã giao có COD; chênh lệch
                phải được ghi chú xử lý trước khi đóng.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const RoutingRulesView = () => {
  const orgId = logisticsOrgId();
  const [rules, setRules] = useState<WarehouseRoutingRule[]>([]);
  const [zoneFilter, setZoneFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [zone, setZone] = useState("inner");
  const [warehouseId, setWarehouseId] = useState("");
  const [distanceKm, setDistanceKm] = useState("");
  const [priority, setPriority] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRules(await listRoutingRules(orgId, zoneFilter || undefined));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, zoneFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createRoutingRule(orgId, {
        zone,
        warehouseId,
        distanceKm: Number(distanceKm) || 0,
        priority: priority ? Number(priority) : undefined,
      });
      setWarehouseId("");
      setNotice("Đã thêm quy tắc chọn kho theo vùng.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const toggle = async (rule: WarehouseRoutingRule) => {
    setError(null);
    try {
      await updateRoutingRule(orgId, rule.id, { active: !rule.active });
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const remove = async (rule: WarehouseRoutingRule) => {
    setError(null);
    try {
      await deleteRoutingRule(orgId, rule.id);
      setNotice("Đã xoá quy tắc chọn kho.");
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
                <h5 className="card-title mb-0">Quy tắc chọn kho theo vùng</h5>
                <Input
                  bsSize="sm"
                  style={{ width: 200 }}
                  value={zoneFilter}
                  onChange={e => setZoneFilter(e.target.value)}
                  placeholder="Lọc theo vùng…"
                />
              </div>
              <p className="text-muted">
                Khi tạo vận đơn không chỉ định kho, hệ thống chọn kho theo vùng
                giao: quy tắc có độ ưu tiên nhỏ nhất thắng; hoà thì chọn kho gần
                nhất.
              </p>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Vùng</th>
                      <th>Kho xuất hàng</th>
                      <th className="text-end">Khoảng cách (km)</th>
                      <th className="text-end">Ưu tiên</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 150 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map(r => (
                      <tr key={r.id}>
                        <td className="fw-medium">{r.zone}</td>
                        <td>{r.warehouseId}</td>
                        <td className="text-end">{r.distanceKm}</td>
                        <td className="text-end">{r.priority}</td>
                        <td>
                          <Badge color={r.active ? "success" : "secondary"}>
                            {r.active ? "Đang áp dụng" : "Tắt"}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            color="light"
                            className="me-1"
                            onClick={() => void toggle(r)}
                          >
                            {r.active ? "Tắt" : "Bật"}
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() => void remove(r)}
                          >
                            Xoá
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {rules.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Chưa có quy tắc chọn kho nào.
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
              <h5 className="card-title">Thêm quy tắc</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Vùng (zone)</Label>
                  <Input value={zone} onChange={e => setZone(e.target.value)} />
                </FormGroup>
                <FormGroup>
                  <Label>Mã kho xuất hàng</Label>
                  <Input
                    required
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                    placeholder="warehouse id…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Khoảng cách tới vùng (km)</Label>
                  <Input
                    type="number"
                    min={0}
                    required
                    value={distanceKm}
                    onChange={e => setDistanceKm(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Độ ưu tiên (nhỏ = ưu tiên cao, mặc định 100)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={priority}
                    onChange={e => setPriority(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Thêm quy tắc
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const LogisticsSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Vận chuyển & fulfilment" pageTitle="Chuỗi cung ứng" />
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
    </React.Fragment>
  );
};

export default LogisticsSection;
