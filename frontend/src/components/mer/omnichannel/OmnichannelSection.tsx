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
import type { PageResult } from "@/lib/mer/api";
import {
  cancelPreOrder,
  confirmPickup,
  createChannel,
  createPreOrder,
  expireOverduePreOrders,
  getChannel,
  getChannelAvailability,
  getChannelOrder,
  getPriceDrift,
  getPriceSyncPolicy,
  listChannelOrders,
  listChannelPrices,
  listChannels,
  listPreOrders,
  listPriceChangeLog,
  omniOrgId,
  reservePreOrder,
  runPriceSync,
  setChannelPrice,
  setPriceSyncPolicy,
  updateChannel,
  type ChannelAvailability,
  type ChannelPrice,
  type ChannelType,
  type ImportedOrder,
  type PreOrder,
  type PreOrderStatus,
  type PriceChangeLogEntry,
  type PriceDriftEntry,
  type PriceSyncMode,
  type PriceSyncPolicy,
  type PriceSyncRun,
  type SalesChannel,
} from "@/lib/mer/omnichannel";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";

// ─────────────────────────────────────────────────────────────────────────────
// omnichannel screens (frontend Phase 2 — FE-12, this module's half).
// One dispatcher per module, one component per submenu — the
// catalog-inventory pattern. Covers channel orders, pre-orders /
// click & collect, channel configuration (incl. per-channel prices and
// live availability) and the price-sync / drift surface
// (OMNI-PRICE-01). B2B screens are the other half of FE-12 and stay
// for their own wave.
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_TITLE = "Omnichannel — Đa kênh";

const CHANNEL_TYPE_LABELS: Record<ChannelType, string> = {
  "web-storefront": "Website bán hàng",
  marketplace: "Sàn TMĐT",
  social: "Mạng xã hội",
};

const PREORDER_STATUS: Record<PreOrderStatus, { label: string; color: string }> = {
  pending: { label: "Chờ giữ hàng", color: "warning" },
  reserved: { label: "Đã giữ hàng", color: "info" },
  "ready-for-pickup": { label: "Sẵn sàng nhận", color: "primary" },
  "picked-up": { label: "Đã nhận hàng", color: "success" },
  cancelled: { label: "Đã huỷ", color: "secondary" },
  expired: { label: "Hết hạn giữ", color: "dark" },
};

const DRIFT_STATUS: Record<string, { label: string; color: string }> = {
  "in-sync": { label: "Đồng bộ", color: "success" },
  drifted: { label: "Lệch giá", color: "danger" },
  corrected: { label: "Đã sửa về giá gốc", color: "info" },
  "no-master-price": { label: "Chưa có giá gốc", color: "secondary" },
};

function useChannels(orgId: string) {
  const [channels, setChannels] = useState<SalesChannel[]>([]);
  const reload = useCallback(() => {
    listChannels(orgId, {}, 1, 100)
      .then(r => setChannels(r.items))
      .catch(() => setChannels([]));
  }, [orgId]);
  useEffect(reload, [reload]);
  return { channels, reload };
}

const channelName = (channels: SalesChannel[], id: string) =>
  channels.find(c => c.id === id)?.name || id;

// ── Channel orders (functions) ─────────────────────────────────────────────
function OrdersSection() {
  const orgId = useOrgId(omniOrgId);
  const { channels } = useChannels(orgId);
  const [channelId, setChannelId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<ImportedOrder> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<ImportedOrder | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listChannelOrders(
      orgId,
      { channelId: channelId || undefined, customerId: customerId || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e => setError(errText(e, "Không tải được đơn hàng đa kênh.")))
      .finally(() => setLoading(false));
  }, [orgId, channelId, customerId, page]);

  useEffect(load, [load]);

  const openDetail = (id: string) => {
    getChannelOrder(orgId, id)
      .then(setSelected)
      .catch(e => setError(errText(e, "Không tải được chi tiết đơn.")));
  };

  const rows = result?.items ?? [];

  return (
    <React.Fragment>
      <BreadCrumb title="Đơn hàng" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <Input
                type="select"
                value={channelId}
                onChange={e => { setChannelId(e.target.value); setPage(1); }}
              >
                <option value="">Mọi kênh</option>
                {channels.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={3}>
              <Input
                value={customerId}
                onChange={e => { setCustomerId(e.target.value); setPage(1); }}
                placeholder="Lọc theo mã khách hàng…"
              />
            </Col>
            <Col md={2}>
              <Button color="primary" onClick={load} disabled={loading}>
                {loading ? <Spinner size="sm" /> : "Tải lại"}
              </Button>
            </Col>
          </Row>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Mã đơn kênh</th>
                <th>Kênh</th>
                <th>Khách hàng</th>
                <th>Trạng thái</th>
                <th className="text-end">Tổng tiền</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(o => (
                <tr key={o.id} className={selected?.id === o.id ? "table-active" : ""}>
                  <td>{fmtTime(o.createdAt)}</td>
                  <td>
                    <code>{o.externalOrderId}</code>
                  </td>
                  <td>{channelName(channels, o.channelId)}</td>
                  <td>
                    <code>{o.customerId.slice(0, 8)}…</code>
                  </td>
                  <td>
                    <Badge color="success">Đã nhập</Badge>
                  </td>
                  <td className="text-end">{fmtVnd(o.total)}</td>
                  <td className="text-end">
                    <Button size="sm" color="light" onClick={() => openDetail(o.id)}>
                      Chi tiết
                    </Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    Không có đơn nào khớp bộ lọc. Đơn từ kênh được nhập
                    một lần duy nhất theo (kênh, mã đơn ngoài).
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={result} onChange={setPage} />
        </CardBody>
      </Card>
      {selected && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              Đơn {selected.externalOrderId} — {channelName(channels, selected.channelId)}
            </h5>
            <Table className="table-striped align-middle mb-0">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th className="text-end">SL</th>
                  <th className="text-end">Đơn giá</th>
                  <th className="text-end">VAT</th>
                  <th className="text-end">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {selected.lines.map((line, i) => (
                  <tr key={`${line.sku}-${i}`}>
                    <td>
                      <code>{line.sku}</code>
                    </td>
                    <td className="text-end">{line.quantity}</td>
                    <td className="text-end">{fmtVnd(line.unitPrice)}</td>
                    <td className="text-end">{fmtVnd(line.vatAmount)}</td>
                    <td className="text-end">{fmtVnd(line.total)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="text-muted mt-3 mb-0 fs-13">
              Tạm tính {fmtVnd(selected.subtotal)} · VAT{" "}
              {fmtVnd(selected.vatAmount)} · kho xuất{" "}
              <code>{selected.warehouseId}</code>
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
}

// ── Pre-orders (functions, GAP-08/11) ──────────────────────────────────────
function PreOrdersSection() {
  const orgId = useOrgId(omniOrgId);
  const [status, setStatus] = useState<"" | PreOrderStatus>("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<PreOrder> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pickupCodes, setPickupCodes] = useState<Record<string, string>>({});
  const [customerId, setCustomerId] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [deposit, setDeposit] = useState("0");
  const [fulfillment, setFulfillment] = useState<"store-pickup" | "delivery">("store-pickup");

  const load = useCallback(() => {
    setError(null);
    listPreOrders(orgId, { status: status || undefined }, page, 20)
      .then(setResult)
      .catch(e => setError(errText(e, "Không tải được đơn đặt trước.")));
  }, [orgId, status, page]);

  useEffect(load, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      load();
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await act(
      () =>
        createPreOrder(orgId, {
          customerId,
          sku,
          quantity: Number(quantity),
          unitPrice: Number(unitPrice),
          depositAmount: Number(deposit),
          fulfillment,
        }),
      "Đã tạo đơn đặt trước."
    );
    setSku("");
  };

  const rows = result?.items ?? [];

  return (
    <React.Fragment>
      <BreadCrumb title="Đơn đặt trước" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={8}>
          <Card>
            <CardBody>
              <Row className="g-2 mb-3">
                <Col md={4}>
                  <Input
                    type="select"
                    value={status}
                    onChange={e => { setStatus(e.target.value as "" | PreOrderStatus); setPage(1); }}
                  >
                    <option value="">Mọi trạng thái</option>
                    {Object.entries(PREORDER_STATUS).map(([value, meta]) => (
                      <option key={value} value={value}>
                        {meta.label}
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col md={3}>
                  <Button color="primary" onClick={load}>
                    Tải lại
                  </Button>
                </Col>
                <Col md={5} className="text-end">
                  <Button
                    color="light"
                    disabled={busy}
                    onClick={() =>
                      act(
                        () => expireOverduePreOrders(orgId),
                        "Đã quét và hết hạn các đơn quá thời gian giữ hàng."
                      )
                    }
                  >
                    Hết hạn đơn quá hạn giữ
                  </Button>
                </Col>
              </Row>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th className="text-end">SL</th>
                    <th>Hình thức</th>
                    <th>Trạng thái</th>
                    <th>Giữ tới</th>
                    <th>Mã nhận hàng / thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(p => (
                    <tr key={p.id}>
                      <td>
                        <code>{p.sku}</code>
                      </td>
                      <td className="text-end">{p.quantity}</td>
                      <td>{p.fulfillment === "store-pickup" ? "Nhận tại cửa hàng" : "Giao hàng"}</td>
                      <td>
                        <Badge color={PREORDER_STATUS[p.status].color}>
                          {PREORDER_STATUS[p.status].label}
                        </Badge>
                      </td>
                      <td>{fmtTime(p.holdUntil)}</td>
                      <td>
                        {p.status === "pending" && (
                          <Button size="sm" color="primary" disabled={busy} onClick={() => act(() => reservePreOrder(orgId, p.id), "Đã giữ hàng cho đơn đặt trước.")}>
                            Giữ hàng
                          </Button>
                        )}
                        {p.status === "ready-for-pickup" && (
                          <div className="d-flex gap-2">
                            <Input
                              bsSize="sm"
                              placeholder={p.pickupCode}
                              value={pickupCodes[p.id] || ""}
                              onChange={e =>
                                setPickupCodes(prev => ({ ...prev, [p.id]: e.target.value }))
                              }
                            />
                            <Button
                              size="sm"
                              color="success"
                              disabled={busy || !pickupCodes[p.id]}
                              onClick={() =>
                                act(
                                  () => confirmPickup(orgId, p.id, pickupCodes[p.id]),
                                  "Đã xác nhận khách nhận hàng; tồn được xuất đúng một lần."
                                )
                              }
                            >
                              Nhận hàng
                            </Button>
                          </div>
                        )}
                        {(p.status === "pending" || p.status === "reserved") && (
                          <Button size="sm" color="light" disabled={busy} onClick={() => act(() => cancelPreOrder(orgId, p.id), "Đã huỷ đơn đặt trước.")}>
                            Huỷ
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted">
                        Không có đơn đặt trước nào khớp bộ lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={result} onChange={setPage} />
            </CardBody>
          </Card>
        </Col>
        <Col lg={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo đơn đặt trước</h5>
              <Form onSubmit={submitCreate}>
                <FormGroup>
                  <Label>Khách hàng (customerId)</Label>
                  <Input value={customerId} onChange={e => setCustomerId(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>SKU</Label>
                  <Input value={sku} onChange={e => setSku(e.target.value)} required />
                </FormGroup>
                <Row>
                  <Col md={4}>
                    <FormGroup>
                      <Label>Số lượng</Label>
                      <Input type="number" min={1} value={quantity} onChange={e => setQuantity(e.target.value)} required />
                    </FormGroup>
                  </Col>
                  <Col md={8}>
                    <FormGroup>
                      <Label>Đơn giá (VND)</Label>
                      <Input type="number" min={0} value={unitPrice} onChange={e => setUnitPrice(e.target.value)} required />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Tiền cọc (VND)</Label>
                  <Input type="number" min={0} value={deposit} onChange={e => setDeposit(e.target.value)} />
                </FormGroup>
                <FormGroup>
                  <Label>Hình thức</Label>
                  <Input
                    type="select"
                    value={fulfillment}
                    onChange={e => setFulfillment(e.target.value as "store-pickup" | "delivery")}
                  >
                    <option value="store-pickup">Nhận tại cửa hàng (click &amp; collect)</option>
                    <option value="delivery">Giao hàng</option>
                  </Input>
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Tạo đơn đặt trước"}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Channels (configuration) ───────────────────────────────────────────────
function ChannelsSection() {
  const orgId = useOrgId(omniOrgId);
  const { channels, reload } = useChannels(orgId);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState<ChannelType>("marketplace");
  const [name, setName] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [stockBuffer, setStockBuffer] = useState("0");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<SalesChannel | null>(null);
  const [availability, setAvailability] = useState<ChannelAvailability[]>([]);
  const [prices, setPrices] = useState<PageResult<ChannelPrice> | null>(null);
  const [pricePage, setPricePage] = useState(1);
  const [priceSku, setPriceSku] = useState("");
  const [priceValue, setPriceValue] = useState("");
  const [editName, setEditName] = useState("");
  const [editBuffer, setEditBuffer] = useState("");
  const [editActive, setEditActive] = useState(true);

  const openChannel = (id: string) => {
    setSelectedId(id);
    setPricePage(1);
    getChannel(orgId, id)
      .then(c => {
        setSelected(c);
        setEditName(c.name);
        setEditBuffer(String(c.stockBuffer));
        setEditActive(c.active);
      })
      .catch(e => setError(errText(e, "Không tải được kênh.")));
    getChannelAvailability(orgId, id)
      .then(setAvailability)
      .catch(() => setAvailability([]));
  };

  useEffect(() => {
    if (!selectedId) return;
    listChannelPrices(orgId, selectedId, pricePage, 10)
      .then(setPrices)
      .catch(() => setPrices(null));
  }, [orgId, selectedId, pricePage]);

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createChannel(orgId, {
        type,
        name,
        warehouseId,
        stockBuffer: Number(stockBuffer),
      });
      setNotice("Đã tạo kênh bán.");
      setName("");
      reload();
    } catch (err) {
      setError(errText(err, "Không tạo được kênh."));
    } finally {
      setBusy(false);
    }
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateChannel(orgId, selected.id, {
        name: editName,
        stockBuffer: Number(editBuffer),
        active: editActive,
      });
      setSelected(updated);
      setNotice("Đã cập nhật kênh.");
      reload();
    } catch (err) {
      setError(errText(err, "Không cập nhật được kênh."));
    } finally {
      setBusy(false);
    }
  };

  const submitPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await setChannelPrice(orgId, selected.id, {
        sku: priceSku,
        price: Number(priceValue),
      });
      setNotice("Đã đặt giá kênh; thay đổi đã vào nhật ký giá.");
      setPriceSku("");
      setPriceValue("");
      listChannelPrices(orgId, selected.id, pricePage, 10).then(setPrices);
    } catch (err) {
      setError(errText(err, "Không đặt được giá kênh."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Kênh bán" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Danh sách kênh</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tên kênh</th>
                    <th>Loại</th>
                    <th className="text-end">Đệm tồn</th>
                    <th>Trạng thái</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {channels.map(c => (
                    <tr key={c.id} className={selectedId === c.id ? "table-active" : ""}>
                      <td>{c.name}</td>
                      <td>{CHANNEL_TYPE_LABELS[c.type]}</td>
                      <td className="text-end">{c.stockBuffer}</td>
                      <td>
                        <Badge color={c.active ? "success" : "secondary"}>
                          {c.active ? "Đang bán" : "Tạm dừng"}
                        </Badge>
                      </td>
                      <td className="text-end">
                        <Button size="sm" color="light" onClick={() => openChannel(c.id)}>
                          Quản lý
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {channels.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted">
                        Chưa có kênh bán nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
          {selected && (
            <React.Fragment>
              <Card>
                <CardBody>
                  <h5 className="card-title mb-3">Cấu hình — {selected.name}</h5>
                  <Form onSubmit={submitEdit}>
                    <Row>
                      <Col md={5}>
                        <FormGroup>
                          <Label>Tên kênh</Label>
                          <Input value={editName} onChange={e => setEditName(e.target.value)} required />
                        </FormGroup>
                      </Col>
                      <Col md={3}>
                        <FormGroup>
                          <Label>Đệm tồn an toàn</Label>
                          <Input type="number" min={0} value={editBuffer} onChange={e => setEditBuffer(e.target.value)} required />
                        </FormGroup>
                      </Col>
                      <Col md={2}>
                        <FormGroup check className="mt-4">
                          <Input
                            type="checkbox"
                            checked={editActive}
                            onChange={e => setEditActive(e.target.checked)}
                          />
                          <Label check>Đang bán</Label>
                        </FormGroup>
                      </Col>
                      <Col md={2} className="d-flex align-items-end">
                        <FormGroup className="w-100">
                          <Button color="primary" type="submit" disabled={busy} block>
                            {busy ? <Spinner size="sm" /> : "Lưu"}
                          </Button>
                        </FormGroup>
                      </Col>
                    </Row>
                  </Form>
                  <p className="text-muted mb-0 fs-13">
                    Kho bán: <code>{selected.warehouseId}</code> · tồn kênh =
                    tồn khả dụng của kho trừ đệm an toàn.
                  </p>
                </CardBody>
              </Card>
              <Card>
                <CardBody>
                  <h5 className="card-title mb-3">Tồn khả dụng trên kênh</h5>
                  <Table className="table-striped align-middle mb-0">
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th className="text-end">Tồn thực</th>
                        <th className="text-end">Khả dụng</th>
                        <th className="text-end">Đệm</th>
                        <th className="text-end">Kênh còn bán</th>
                      </tr>
                    </thead>
                    <tbody>
                      {availability.map(a => (
                        <tr key={a.sku}>
                          <td>
                            <code>{a.sku}</code>
                          </td>
                          <td className="text-end">{a.onHand}</td>
                          <td className="text-end">{a.available}</td>
                          <td className="text-end">{a.buffer}</td>
                          <td className="text-end">{a.channelAvailable}</td>
                        </tr>
                      ))}
                      {availability.length === 0 && (
                        <tr>
                          <td colSpan={5} className="text-center text-muted">
                            Chưa có dữ liệu tồn cho kênh này.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </CardBody>
              </Card>
              <Card>
                <CardBody>
                  <h5 className="card-title mb-3">Bảng giá của kênh</h5>
                  <Table className="table-striped align-middle mb-0">
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th className="text-end">Giá kênh</th>
                        <th>Cập nhật</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(prices?.items ?? []).map(p => (
                        <tr key={p.id}>
                          <td>
                            <code>{p.sku}</code>
                          </td>
                          <td className="text-end">{fmtVnd(p.price)}</td>
                          <td>{fmtTime(p.updatedAt)}</td>
                        </tr>
                      ))}
                      {(prices?.items ?? []).length === 0 && (
                        <tr>
                          <td colSpan={3} className="text-center text-muted">
                            Kênh chưa có giá riêng.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                  <Pager page={prices} onChange={setPricePage} />
                  <Form onSubmit={submitPrice} className="mt-3">
                    <Row>
                      <Col md={5}>
                        <FormGroup>
                          <Label>SKU</Label>
                          <Input value={priceSku} onChange={e => setPriceSku(e.target.value)} required />
                        </FormGroup>
                      </Col>
                      <Col md={4}>
                        <FormGroup>
                          <Label>Giá kênh (VND)</Label>
                          <Input type="number" min={0} value={priceValue} onChange={e => setPriceValue(e.target.value)} required />
                        </FormGroup>
                      </Col>
                      <Col md={3} className="d-flex align-items-end">
                        <FormGroup className="w-100">
                          <Button color="primary" type="submit" disabled={busy} block>
                            {busy ? <Spinner size="sm" /> : "Đặt giá"}
                          </Button>
                        </FormGroup>
                      </Col>
                    </Row>
                  </Form>
                </CardBody>
              </Card>
            </React.Fragment>
          )}
        </Col>
        <Col lg={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo kênh bán</h5>
              <Form onSubmit={submitCreate}>
                <FormGroup>
                  <Label>Loại kênh</Label>
                  <Input
                    type="select"
                    value={type}
                    onChange={e => setType(e.target.value as ChannelType)}
                  >
                    <option value="marketplace">Sàn TMĐT</option>
                    <option value="web-storefront">Website bán hàng</option>
                    <option value="social">Mạng xã hội</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Tên kênh</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Kho bán (warehouseId)</Label>
                  <Input value={warehouseId} onChange={e => setWarehouseId(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Đệm tồn an toàn (đơn vị)</Label>
                  <Input type="number" min={0} value={stockBuffer} onChange={e => setStockBuffer(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Tạo kênh"}
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0 fs-13">
                POST /orgs/:orgId/omnichannel/channels · quyền{" "}
                <code>omnichannel.manage</code>
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Price sync (configuration, OMNI-PRICE-01) ──────────────────────────────
function PriceSyncSection() {
  const orgId = useOrgId(omniOrgId);
  const { channels } = useChannels(orgId);
  const [policy, setPolicy] = useState<PriceSyncPolicy | null>(null);
  const [mode, setMode] = useState<PriceSyncMode>("report-only");
  const [threshold, setThreshold] = useState("0");
  const [drift, setDrift] = useState<PriceDriftEntry[]>([]);
  const [driftChannel, setDriftChannel] = useState("");
  const [run, setRun] = useState<PriceSyncRun | null>(null);
  const [logPage, setLogPage] = useState(1);
  const [log, setLog] = useState<PageResult<PriceChangeLogEntry> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadDrift = useCallback(() => {
    getPriceDrift(orgId, driftChannel || undefined)
      .then(setDrift)
      .catch(e => setError(errText(e, "Không tải được báo cáo lệch giá.")));
  }, [orgId, driftChannel]);

  useEffect(() => {
    getPriceSyncPolicy(orgId)
      .then(p => {
        setPolicy(p);
        setMode(p.mode);
        setThreshold(String(p.driftThresholdPercent));
      })
      .catch(e => setError(errText(e, "Không tải được chính sách đồng bộ giá.")));
  }, [orgId]);

  useEffect(loadDrift, [loadDrift]);

  useEffect(() => {
    listPriceChangeLog(orgId, {}, logPage, 10)
      .then(setLog)
      .catch(() => setLog(null));
  }, [orgId, logPage]);

  const submitPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await setPriceSyncPolicy(orgId, {
        mode,
        driftThresholdPercent: Number(threshold),
      });
      setPolicy(saved);
      setNotice("Đã lưu chính sách đồng bộ giá.");
    } catch (err) {
      setError(errText(err, "Không lưu được chính sách."));
    } finally {
      setBusy(false);
    }
  };

  const doRun = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await runPriceSync(orgId, {
        channelId: driftChannel || undefined,
      });
      setRun(result);
      setNotice(
        `Đã chạy đồng bộ: kiểm tra ${result.checked}, lệch ${result.drifted}, đã sửa ${result.corrected}.`
      );
      loadDrift();
      setLogPage(1);
      listPriceChangeLog(orgId, {}, 1, 10).then(setLog);
    } catch (err) {
      setError(errText(err, "Không chạy được đồng bộ giá."));
    } finally {
      setBusy(false);
    }
  };

  const driftRows = run ? run.entries : drift;

  return (
    <React.Fragment>
      <BreadCrumb title="Đồng bộ giá đa kênh" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Chính sách đồng bộ (OMNI-PRICE-01)</h5>
              <Form onSubmit={submitPolicy}>
                <FormGroup>
                  <Label>Chế độ</Label>
                  <Input
                    type="select"
                    value={mode}
                    onChange={e => setMode(e.target.value as PriceSyncMode)}
                  >
                    <option value="report-only">Chỉ báo cáo lệch giá</option>
                    <option value="apply-master">Tự sửa về giá gốc (master)</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Ngưỡng lệch (%) — vượt mới tính là lệch</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.1"
                    value={threshold}
                    onChange={e => setThreshold(e.target.value)}
                    required
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Lưu chính sách"}
                </Button>
              </Form>
              {policy && (
                <p className="text-muted mt-3 mb-0 fs-13">
                  Đang áp dụng:{" "}
                  {policy.mode === "report-only" ? "chỉ báo cáo" : "tự sửa về giá gốc"},
                  ngưỡng {policy.driftThresholdPercent}%. Giá gốc luôn nằm ở
                  module Danh mục — màn hình này chỉ so sánh và (khi bật)
                  sửa giá kênh.
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg={8}>
          <Card>
            <CardBody>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="card-title mb-0">Báo cáo lệch giá</h5>
                <div className="d-flex gap-2">
                  <Input
                    type="select"
                    bsSize="sm"
                    value={driftChannel}
                    onChange={e => setDriftChannel(e.target.value)}
                    style={{ width: 220 }}
                  >
                    <option value="">Mọi kênh</option>
                    {channels.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                  <Button size="sm" color="primary" disabled={busy} onClick={doRun}>
                    {busy ? <Spinner size="sm" /> : "Chạy đồng bộ"}
                  </Button>
                </div>
              </div>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Kênh</th>
                    <th>SKU</th>
                    <th className="text-end">Giá kênh</th>
                    <th className="text-end">Giá gốc</th>
                    <th className="text-end">Lệch (%)</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {driftRows.map((d, i) => (
                    <tr key={`${d.channelId}-${d.sku}-${i}`}>
                      <td>{channelName(channels, d.channelId)}</td>
                      <td>
                        <code>{d.sku}</code>
                      </td>
                      <td className="text-end">{fmtVnd(d.channelPrice)}</td>
                      <td className="text-end">{fmtVnd(d.masterPrice)}</td>
                      <td className="text-end">
                        {d.driftPercent !== undefined ? d.driftPercent.toFixed(2) : "—"}
                      </td>
                      <td>
                        <Badge color={DRIFT_STATUS[d.status].color}>
                          {DRIFT_STATUS[d.status].label}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {driftRows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted">
                        Không có dữ liệu lệch giá.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Nhật ký thay đổi giá</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Kênh</th>
                    <th>SKU</th>
                    <th className="text-end">Giá cũ</th>
                    <th className="text-end">Giá mới</th>
                    <th>Nguồn</th>
                  </tr>
                </thead>
                <tbody>
                  {(log?.items ?? []).map(entry => (
                    <tr key={entry.id}>
                      <td>{fmtTime(entry.createdAt)}</td>
                      <td>{channelName(channels, entry.channelId)}</td>
                      <td>
                        <code>{entry.sku}</code>
                      </td>
                      <td className="text-end">{fmtVnd(entry.oldPrice)}</td>
                      <td className="text-end">{fmtVnd(entry.newPrice)}</td>
                      <td>{entry.source === "manual" ? "Thủ công" : "Đồng bộ giá"}</td>
                    </tr>
                  ))}
                  {(log?.items ?? []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted">
                        Chưa có thay đổi giá nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={log} onChange={setLogPage} />
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function OmnichannelSection({ section }: { section: string }) {
  switch (section) {
    case "orders":
      return <OrdersSection />;
    case "pre-orders":
      return <PreOrdersSection />;
    case "channels":
      return <ChannelsSection />;
    case "price-sync":
      return <PriceSyncSection />;
    default:
      return <OrdersSection />;
  }
}
