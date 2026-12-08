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
  getDelivery,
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
  picked: "Đã lấy hàng",
  "in-transit": "Đang giao",
  delivered: "Đã giao",
  failed: "Giao thất bại",
  returned: "Đã hoàn về",
  none: "Không COD",
  pending: "Chờ thu",
  collected: "Đã thu",
  remitted: "Đã nộp",
};

const statusColor = (status: string): string => {
  switch (status) {
    case "delivered":
    case "remitted":
      return "success";
    case "failed":
    case "returned":
      return "danger";
    case "in-transit":
    case "collected":
      return "info";
    default:
      return "warning";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Delivery & COD — the last mile of a sale that already exists: the
// delivery references its source order by id, and for COD orders this
// module owns the money trail (collected → remitted → difference).
// Fee tables and SLA windows (GAP-10) are the platform's own price
// list for in-house delivery.
// ─────────────────────────────────────────────────────────────────────────────

const DeliveriesView = () => {
  const orgId = deliveryOrgId();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [selected, setSelected] = useState<Delivery | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [sourceType, setSourceType] = useState<DeliverySourceType>("pos-order");
  const [sourceId, setSourceId] = useState("");
  const [address, setAddress] = useState("");
  const [shippingFee, setShippingFee] = useState("");
  const [codAmount, setCodAmount] = useState("");
  const [shipperName, setShipperName] = useState("");

  const [assignName, setAssignName] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [failReason, setFailReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listDeliveries(
        orgId,
        {
          status: (statusFilter || undefined) as Delivery["status"] | undefined,
          sourceType: (sourceFilter || undefined) as DeliverySourceType | undefined,
        },
        page,
        pageSize
      );
      setDeliveries(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, sourceFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (delivery: Delivery) => {
    setError(null);
    try {
      setSelected(await getDelivery(orgId, delivery.id));
    } catch (e) {
      setError(errText(e));
    }
  };

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createDelivery(orgId, {
        sourceType,
        sourceId,
        address,
        shippingFee: shippingFee ? Number(shippingFee) : undefined,
        codAmount: codAmount ? Number(codAmount) : undefined,
        shipperName: shipperName || undefined,
      });
      setSourceId("");
      setAddress("");
      setNotice("Đã tạo chuyến giao hàng.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const act = async (fn: () => Promise<Delivery>, message: string) => {
    setError(null);
    setNotice(null);
    try {
      const updated = await fn();
      setSelected(updated);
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
          <h5 className="card-title">Chuyến giao hàng</h5>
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
                {["created", "picked", "in-transit", "delivered", "failed", "returned"].map(s => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Nguồn đơn</Label>
              <Input
                type="select"
                bsSize="sm"
                value={sourceFilter}
                onChange={e => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                <option value="pos-order">POS</option>
                <option value="b2b-order">B2B</option>
                <option value="omni-order">Đa kênh</option>
              </Input>
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Số chuyến</th>
                  <th>Nguồn</th>
                  <th>Địa chỉ giao</th>
                  <th>Shipper</th>
                  <th className="text-end">Phí ship</th>
                  <th className="text-end">COD</th>
                  <th>Trạng thái</th>
                  <th>COD</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map(d => (
                  <tr
                    key={d.id}
                    onClick={() => void open(d)}
                    style={{ cursor: "pointer" }}
                  >
                    <td className="fw-medium">{d.number}</td>
                    <td>
                      {d.sourceType} · {d.sourceId}
                    </td>
                    <td>{d.address}</td>
                    <td>{d.shipperName ?? "—"}</td>
                    <td className="text-end">{fmtVnd(d.shippingFee)}</td>
                    <td className="text-end">{fmtVnd(d.codAmount)}</td>
                    <td>
                      <Badge color={statusColor(d.status)}>
                        {STATUS_LABEL[d.status] ?? d.status}
                      </Badge>
                    </td>
                    <td>
                      <Badge color={statusColor(d.codStatus)} pill>
                        {STATUS_LABEL[d.codStatus] ?? d.codStatus}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {deliveries.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-muted">
                      Chưa có chuyến giao nào.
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
              <div className="d-flex flex-wrap justify-content-between align-items-center">
                <h6 className="mb-0">
                  {selected.number} — {selected.address}
                </h6>
                <Button size="sm" onClick={() => setSelected(null)}>
                  Đóng
                </Button>
              </div>
              <p className="mt-2 mb-2">
                Tạo lúc {fmtTime(selected.createdAt)}
                {selected.pickedAt ? ` · Lấy hàng ${fmtTime(selected.pickedAt)}` : ""}
                {selected.deliveredAt ? ` · Giao xong ${fmtTime(selected.deliveredAt)}` : ""}
                {selected.proof
                  ? ` · Người nhận: ${selected.proof.receiverName}${selected.proof.note ? ` (${selected.proof.note})` : ""}`
                  : ""}
                {selected.failureReason ? ` · Lý do thất bại: ${selected.failureReason}` : ""}
              </p>
              <div className="d-flex flex-wrap gap-2 align-items-end">
                <FormGroup className="mb-0">
                  <Label>Gán shipper (tên)</Label>
                  <Input
                    bsSize="sm"
                    value={assignName}
                    onChange={e => setAssignName(e.target.value)}
                  />
                </FormGroup>
                <Button
                  size="sm"
                  color="light"
                  onClick={() =>
                    void act(
                      () =>
                        assignShipper(orgId, selected.id, {
                          shipperName: assignName || undefined,
                        }),
                      "Đã gán shipper cho chuyến giao."
                    )
                  }
                >
                  Gán shipper
                </Button>
                {selected.status === "created" && (
                  <Button
                    size="sm"
                    color="primary"
                    outline
                    onClick={() =>
                      void act(
                        () => pickDelivery(orgId, selected.id),
                        "Shipper đã lấy hàng."
                      )
                    }
                  >
                    Đã lấy hàng
                  </Button>
                )}
                {selected.status === "picked" && (
                  <Button
                    size="sm"
                    color="primary"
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
                {(selected.status === "in-transit" || selected.status === "picked") && (
                  <React.Fragment>
                    <FormGroup className="mb-0">
                      <Label>Người nhận</Label>
                      <Input
                        bsSize="sm"
                        value={receiverName}
                        onChange={e => setReceiverName(e.target.value)}
                      />
                    </FormGroup>
                    <FormGroup className="mb-0">
                      <Label>Ghi chú biên nhận</Label>
                      <Input
                        bsSize="sm"
                        value={proofNote}
                        onChange={e => setProofNote(e.target.value)}
                      />
                    </FormGroup>
                    <Button
                      size="sm"
                      color="success"
                      onClick={() =>
                        void act(
                          () =>
                            deliverDelivery(orgId, selected.id, {
                              receiverName,
                              note: proofNote || undefined,
                            }),
                          "Đã giao thành công — COD chuyển sang đã thu."
                        )
                      }
                    >
                      Giao thành công
                    </Button>
                  </React.Fragment>
                )}
                {(selected.status === "in-transit" || selected.status === "picked") && (
                  <React.Fragment>
                    <FormGroup className="mb-0">
                      <Label>Lý do giao thất bại</Label>
                      <Input
                        bsSize="sm"
                        value={failReason}
                        onChange={e => setFailReason(e.target.value)}
                      />
                    </FormGroup>
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void act(
                          () => failDelivery(orgId, selected.id, failReason),
                          "Đã ghi nhận giao thất bại."
                        )
                      }
                    >
                      Giao thất bại
                    </Button>
                  </React.Fragment>
                )}
                {selected.status === "failed" && (
                  <Button
                    size="sm"
                    color="warning"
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
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h5 className="card-title">Tạo chuyến giao thủ công</h5>
          <Form onSubmit={create}>
            <Row>
              <Col md={2}>
                <FormGroup>
                  <Label>Nguồn đơn</Label>
                  <Input
                    type="select"
                    value={sourceType}
                    onChange={e =>
                      setSourceType(e.target.value as DeliverySourceType)
                    }
                  >
                    <option value="pos-order">POS</option>
                    <option value="b2b-order">B2B</option>
                    <option value="omni-order">Đa kênh</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Mã đơn nguồn</Label>
                  <Input
                    required
                    value={sourceId}
                    onChange={e => setSourceId(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>Địa chỉ giao</Label>
                  <Input
                    required
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={1}>
                <FormGroup>
                  <Label>Phí ship</Label>
                  <Input
                    type="number"
                    min={0}
                    value={shippingFee}
                    onChange={e => setShippingFee(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={1}>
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
              <Col md={2}>
                <FormGroup>
                  <Label>Shipper</Label>
                  <Input
                    value={shipperName}
                    onChange={e => setShipperName(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            <Button color="primary" type="submit">
              Tạo chuyến giao
            </Button>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const CodView = () => {
  const orgId = deliveryOrgId();
  const [summary, setSummary] = useState<CodSummary | null>(null);
  const [remittances, setRemittances] = useState<CodRemittance[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [shipperName, setShipperName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [remitShipper, setRemitShipper] = useState("");
  const [remitIds, setRemitIds] = useState("");
  const [remitAmount, setRemitAmount] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filter = shipperName ? { shipperName } : {};
      const [sum, result] = await Promise.all([
        getCodSummary(orgId, filter),
        listRemittances(orgId, filter, page, pageSize),
      ]);
      setSummary(sum);
      setRemittances(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, shipperName, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const remit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const created = await createRemittance(orgId, {
        shipperName: remitShipper || undefined,
        deliveryIds: remitIds
          .split(/[,\s]+/)
          .map(s => s.trim())
          .filter(Boolean),
        remittedAmount: Number(remitAmount) || 0,
      });
      setNotice(
        `Đã ghi nhận nộp tiền: kỳ vọng ${fmtVnd(created.expectedAmount)}, thực nộp ${fmtVnd(created.remittedAmount)}, chênh lệch ${fmtVnd(created.difference)}.`
      );
      setRemitIds("");
      setRemitAmount("");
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
              <div className="d-flex flex-wrap align-items-end justify-content-between mb-3">
                <h5 className="card-title mb-0">Đối soát COD theo shipper</h5>
                <FormGroup className="mb-0">
                  <Label>Tên shipper</Label>
                  <Input
                    bsSize="sm"
                    value={shipperName}
                    onChange={e => {
                      setShipperName(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Để trống = toàn bộ…"
                  />
                </FormGroup>
              </div>
              {summary && (
                <Row className="mb-3">
                  <Col md={3}>
                    <Card className="bg-light">
                      <CardBody>
                        <p className="text-muted mb-1">Đã thu từ khách</p>
                        <h5 className="mb-0">{fmtVnd(summary.collected)}</h5>
                      </CardBody>
                    </Card>
                  </Col>
                  <Col md={3}>
                    <Card className="bg-light">
                      <CardBody>
                        <p className="text-muted mb-1">Đã nộp về</p>
                        <h5 className="mb-0">{fmtVnd(summary.remitted)}</h5>
                      </CardBody>
                    </Card>
                  </Col>
                  <Col md={3}>
                    <Card className="bg-warning text-white">
                      <CardBody>
                        <p className="mb-1">Còn giữ (chưa nộp)</p>
                        <h5 className="mb-0">{fmtVnd(summary.outstanding)}</h5>
                      </CardBody>
                    </Card>
                  </Col>
                  <Col md={3}>
                    <Card className="bg-light">
                      <CardBody>
                        <p className="text-muted mb-1">Số chuyến</p>
                        <h5 className="mb-0">{summary.deliveryCount}</h5>
                      </CardBody>
                    </Card>
                  </Col>
                </Row>
              )}
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Thời gian nộp</th>
                      <th>Shipper</th>
                      <th>Số chuyến</th>
                      <th className="text-end">Kỳ vọng</th>
                      <th className="text-end">Thực nộp</th>
                      <th className="text-end">Chênh lệch</th>
                    </tr>
                  </thead>
                  <tbody>
                    {remittances.map(r => (
                      <tr key={r.id}>
                        <td>{fmtTime(r.createdAt)}</td>
                        <td>{r.shipperName ?? r.shipperId ?? "—"}</td>
                        <td>{r.deliveryIds.length}</td>
                        <td className="text-end">{fmtVnd(r.expectedAmount)}</td>
                        <td className="text-end">{fmtVnd(r.remittedAmount)}</td>
                        <td className="text-end">
                          <span className={r.difference !== 0 ? "text-danger fw-bold" : ""}>
                            {fmtVnd(r.difference)}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {remittances.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Chưa có lần nộp tiền nào.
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
              <h5 className="card-title">Ghi nhận shipper nộp tiền COD</h5>
              <Form onSubmit={remit}>
                <FormGroup>
                  <Label>Tên shipper</Label>
                  <Input
                    value={remitShipper}
                    onChange={e => setRemitShipper(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã các chuyến giao (phân tách bằng dấu phẩy)</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    required
                    value={remitIds}
                    onChange={e => setRemitIds(e.target.value)}
                    placeholder="delivery id 1, delivery id 2…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Số tiền thực nộp</Label>
                  <Input
                    type="number"
                    min={0}
                    required
                    value={remitAmount}
                    onChange={e => setRemitAmount(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Ghi nhận nộp tiền
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0">
                Mọi chuyến trong lần nộp phải đang ở trạng thái đã thu COD;
                chênh lệch khác 0 được giữ nguyên trên sổ để đối soát xử lý,
                không tự động xoá.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const FeeTablesView = () => {
  const orgId = deliveryOrgId();
  const [tables, setTables] = useState<DeliveryFeeTable[]>([]);
  const [zoneFilter, setZoneFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [zone, setZone] = useState("inner");
  const [minDistance, setMinDistance] = useState("0");
  const [maxDistance, setMaxDistance] = useState("15");
  const [minOrder, setMinOrder] = useState("0");
  const [maxOrder, setMaxOrder] = useState("");
  const [baseFee, setBaseFee] = useState("");
  const [perKm, setPerKm] = useState("");
  const [bulky, setBulky] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTables(await listFeeTables(orgId, zoneFilter || undefined));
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
      await createFeeTable(orgId, {
        name,
        zone,
        minDistanceKm: Number(minDistance) || 0,
        maxDistanceKm: Number(maxDistance) || 0,
        minOrderValue: Number(minOrder) || 0,
        maxOrderValue: maxOrder ? Number(maxOrder) : undefined,
        baseFee: Number(baseFee) || 0,
        perKmFee: perKm ? Number(perKm) : undefined,
        bulkySurcharge: bulky ? Number(bulky) : undefined,
      });
      setName("");
      setNotice("Đã thêm dòng bảng phí.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const toggle = async (table: DeliveryFeeTable) => {
    setError(null);
    try {
      await updateFeeTable(orgId, table.id, { active: !table.active });
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const remove = async (table: DeliveryFeeTable) => {
    setError(null);
    try {
      await deleteFeeTable(orgId, table.id);
      setNotice(`Đã xoá dòng phí ${table.name}.`);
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
                <h5 className="card-title mb-0">Bảng phí giao hàng (GAP-10)</h5>
                <Input
                  bsSize="sm"
                  style={{ width: 200 }}
                  value={zoneFilter}
                  onChange={e => setZoneFilter(e.target.value)}
                  placeholder="Lọc theo vùng (zone)…"
                />
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Tên</th>
                      <th>Vùng</th>
                      <th>Khoảng cách (km)</th>
                      <th>Giá trị đơn tối thiểu</th>
                      <th className="text-end">Phí gốc</th>
                      <th className="text-end">Phí/km</th>
                      <th className="text-end">Phụ phí cồng kềnh</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 150 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tables.map(t => (
                      <tr key={t.id}>
                        <td className="fw-medium">{t.name}</td>
                        <td>{t.zone}</td>
                        <td>
                          {t.minDistanceKm} – {t.maxDistanceKm}
                        </td>
                        <td>{fmtVnd(t.minOrderValue)}</td>
                        <td className="text-end">{fmtVnd(t.baseFee)}</td>
                        <td className="text-end">{fmtVnd(t.perKmFee)}</td>
                        <td className="text-end">{fmtVnd(t.bulkySurcharge)}</td>
                        <td>
                          <Badge color={t.active ? "success" : "secondary"}>
                            {t.active ? "Đang áp dụng" : "Tắt"}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            color="light"
                            className="me-1"
                            onClick={() => void toggle(t)}
                          >
                            {t.active ? "Tắt" : "Bật"}
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() => void remove(t)}
                          >
                            Xoá
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {tables.length === 0 && (
                      <tr>
                        <td colSpan={9} className="text-muted">
                          Chưa có dòng phí nào.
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
              <h5 className="card-title">Thêm dòng phí</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Tên dòng phí</Label>
                  <Input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Vùng (zone)</Label>
                  <Input value={zone} onChange={e => setZone(e.target.value)} />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Từ (km)</Label>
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
                      <Label>Đơn tối thiểu</Label>
                      <Input
                        type="number"
                        min={0}
                        value={minOrder}
                        onChange={e => setMinOrder(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Đơn tối đa (trống = ∞)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={maxOrder}
                        onChange={e => setMaxOrder(e.target.value)}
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
                  <Col md={6}>
                    <FormGroup>
                      <Label>Phí mỗi km</Label>
                      <Input
                        type="number"
                        min={0}
                        value={perKm}
                        onChange={e => setPerKm(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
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
                  Thêm dòng phí
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const SlaWindowsView = () => {
  const orgId = deliveryOrgId();
  const [windows, setWindows] = useState<DeliverySlaWindow[]>([]);
  const [zoneFilter, setZoneFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [zone, setZone] = useState("inner");
  const [minDistance, setMinDistance] = useState("0");
  const [maxDistance, setMaxDistance] = useState("15");
  const [promisedHours, setPromisedHours] = useState("8");
  const [cutoffHour, setCutoffHour] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setWindows(await listSlaWindows(orgId, zoneFilter || undefined));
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
      await createSlaWindow(orgId, {
        name,
        zone,
        minDistanceKm: Number(minDistance) || 0,
        maxDistanceKm: Number(maxDistance) || 0,
        promisedHours: Number(promisedHours) || 0,
        cutoffHour: cutoffHour ? Number(cutoffHour) : undefined,
      });
      setName("");
      setNotice("Đã thêm khung SLA.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const toggle = async (win: DeliverySlaWindow) => {
    setError(null);
    try {
      await updateSlaWindow(orgId, win.id, { active: !win.active });
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const remove = async (win: DeliverySlaWindow) => {
    setError(null);
    try {
      await deleteSlaWindow(orgId, win.id);
      setNotice(`Đã xoá khung SLA ${win.name}.`);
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
                <h5 className="card-title mb-0">Khung cam kết thời gian giao (SLA)</h5>
                <Input
                  bsSize="sm"
                  style={{ width: 200 }}
                  value={zoneFilter}
                  onChange={e => setZoneFilter(e.target.value)}
                  placeholder="Lọc theo vùng (zone)…"
                />
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Tên khung</th>
                      <th>Vùng</th>
                      <th>Khoảng cách (km)</th>
                      <th className="text-end">Cam kết (giờ)</th>
                      <th>Giờ chốt đơn</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 150 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {windows.map(w => (
                      <tr key={w.id}>
                        <td className="fw-medium">{w.name}</td>
                        <td>{w.zone}</td>
                        <td>
                          {w.minDistanceKm} – {w.maxDistanceKm}
                        </td>
                        <td className="text-end">{w.promisedHours}</td>
                        <td>{w.cutoffHour !== undefined ? `${w.cutoffHour}:00` : "—"}</td>
                        <td>
                          <Badge color={w.active ? "success" : "secondary"}>
                            {w.active ? "Đang áp dụng" : "Tắt"}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            color="light"
                            className="me-1"
                            onClick={() => void toggle(w)}
                          >
                            {w.active ? "Tắt" : "Bật"}
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() => void remove(w)}
                          >
                            Xoá
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {windows.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-muted">
                          Chưa có khung SLA nào.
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
              <h5 className="card-title">Thêm khung SLA</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Tên khung</Label>
                  <Input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Vùng (zone)</Label>
                  <Input value={zone} onChange={e => setZone(e.target.value)} />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Từ (km)</Label>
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
                      <Label>Cam kết (giờ)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={promisedHours}
                        onChange={e => setPromisedHours(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Giờ chốt đơn (0–23)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={23}
                        value={cutoffHour}
                        onChange={e => setCutoffHour(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Button color="primary" type="submit">
                  Thêm khung SLA
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const DeliverySection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Giao hàng & COD" pageTitle="Chuỗi cung ứng" />
          {section === "deliveries" && <DeliveriesView />}
          {section === "cod" && <CodView />}
          {section === "fee-tables" && <FeeTablesView />}
          {section === "sla-windows" && <SlaWindowsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default DeliverySection;
