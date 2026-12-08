"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  createCustomerBooking,
  createReturnRequest,
  createSelfServiceAccount,
  deactivateSelfServiceAccount,
  getCustomerLoyalty,
  getCustomerOrder,
  getOrderTracking,
  listCustomerBookings,
  listCustomerOrders,
  listCustomerReturns,
  listCustomerWarranty,
  listSelfServiceAccounts,
  selfServiceOrgId,
  updateNotificationPreferences,
  type CustomerAccount,
  type NotificationChannel,
  type NotificationTopic,
  type ReturnRequest,
  type SelfServiceLoyalty,
  type SelfServiceOrder,
  type SelfServiceOrderTracking,
  type SelfServiceWarrantyItem,
  type ServiceBookingLink,
} from "@/lib/mer/selfService";

// ─────────────────────────────────────────────────────────────────────────────
// customer-self-service admin oversight screens (frontend Phase 6).
// Submenus (from the generated menu map): accounts / orders / returns
// / loyalty / warranty / bookings / notification-preferences.
// Customers act through their own portal session; the customer-scoped
// views here carry a userId exactly like the portal does (CSS-01) so
// staff see precisely what the customer sees — nothing more.
// ─────────────────────────────────────────────────────────────────────────────

const TOPICS: NotificationTopic[] = ["order", "promotion", "warranty", "loyalty"];
const CHANNELS: NotificationChannel[] = ["push", "sms", "email", "zalo"];

const AccountsView = ({ onPickUser }: { onPickUser: (userId: string) => void }) => {
  const orgId = useOrgId(selfServiceOrgId);
  const [page, setPage] = useState<PageResult<CustomerAccount> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ userId: "", customerId: "", displayName: "", email: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listSelfServiceAccounts(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được tài khoản tự phục vụ."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Liên kết tài khoản khách (CSS-01)</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>User ID (tài khoản đăng nhập)</Label>
                <Input value={form.userId} onChange={e => setForm({ ...form, userId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Customer ID (CRM)</Label>
                <Input value={form.customerId} onChange={e => setForm({ ...form, customerId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tên hiển thị</Label>
                <Input value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Email</Label>
                <Input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.userId || !form.customerId}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                try {
                  await createSelfServiceAccount(orgId, {
                    userId: form.userId,
                    customerId: form.customerId,
                    displayName: form.displayName || undefined,
                    email: form.email || undefined,
                  });
                  setSuccess("Đã liên kết tài khoản tự phục vụ.");
                  await load();
                } catch (e) {
                  setError(errText(e, "Không liên kết được tài khoản."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Liên kết tài khoản"}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tài khoản tự phục vụ</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Khách</th>
                <th>User ID</th>
                <th>Customer ID</th>
                <th>Tuỳ chọn thông báo</th>
                <th>Đang bật</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(a => (
                <tr key={a.id}>
                  <td className="fw-medium">
                    {a.displayName ?? "—"}
                    <div className="text-muted fs-12">{a.email ?? ""}</div>
                  </td>
                  <td className="fs-12">{a.userId}</td>
                  <td className="fs-12">{a.customerId}</td>
                  <td className="fs-12">
                    {TOPICS.map(t => {
                      const channels = a.notificationPreferences[t];
                      return (
                        <div key={t}>
                          {t}: {channels && channels.length > 0 ? channels.join(", ") : "mặc định"}
                        </div>
                      );
                    })}
                  </td>
                  <td>
                    <Badge color={a.active ? "success" : "secondary"}>{a.active ? "Bật" : "Tắt"}</Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button size="sm" color="primary" outline onClick={() => onPickUser(a.userId)}>
                      Xem dữ liệu khách
                    </Button>{" "}
                    {a.active && (
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        onClick={() =>
                          void (async () => {
                            try {
                              await deactivateSelfServiceAccount(orgId, a.id);
                              setSuccess("Đã vô hiệu hoá tài khoản tự phục vụ.");
                              await load();
                            } catch (e) {
                              setError(errText(e, "Không vô hiệu hoá được tài khoản."));
                            }
                          })()
                        }
                      >
                        Vô hiệu hoá
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const useUserId = (initial: string) => {
  const [userId, setUserId] = useState(initial);
  useEffect(() => {
    if (initial) setUserId(initial);
  }, [initial]);
  return { userId, setUserId };
};

const OrdersView = ({ userId: initialUserId }: { userId: string }) => {
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [page, setPage] = useState<PageResult<SelfServiceOrder> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [tracking, setTracking] = useState<SelfServiceOrderTracking | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId || !userId) return;
    try {
      setPage(await listCustomerOrders(orgId, userId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được đơn hàng của khách."));
    }
  }, [orgId, userId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>User ID của khách</Label>
              <Input value={userId} onChange={e => { setUserId(e.target.value); setPageNum(1); }} placeholder="userId" />
            </FormGroup>
          </div>
          <h5 className="card-title mb-3">Đơn hàng của khách (mọi nguồn: POS · đa kênh · B2B)</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Đơn</th>
                <th>Nguồn</th>
                <th>Trạng thái</th>
                <th>Dòng</th>
                <th className="text-end">Tổng</th>
                <th>Tạo lúc</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(o => (
                <tr key={o.source + o.id}>
                  <td>
                    <code>{o.number ?? o.id}</code>
                  </td>
                  <td>{o.source}</td>
                  <td>
                    <Badge color="info">{o.status}</Badge>
                  </td>
                  <td className="fs-12">
                    {o.lines.map(l => `${l.sku} ×${l.quantity}`).join(" · ")}
                  </td>
                  <td className="text-end fw-medium">{fmtVnd(o.total)}</td>
                  <td className="fs-13">{fmtTime(o.createdAt)}</td>
                  <td>
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            setTracking(await getOrderTracking(orgId, userId, o.source, o.id));
                          } catch (e) {
                            setError(errText(e, "Không tải được hành trình đơn."));
                          }
                        })()
                      }
                    >
                      Hành trình
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          {tracking && (
            <div className="mt-3">
              <h6>
                Hành trình đơn {tracking.orderId} — vận đơn {tracking.shipmentNumber ?? "—"} (
                {tracking.shipmentStatus ?? "chưa có vận đơn"}) · mã theo dõi {tracking.trackingCode ?? "—"}
              </h6>
              <ul className="fs-13 mb-0">
                {tracking.events.map((ev, i) => (
                  <li key={i}>
                    {fmtTime(ev.occurredAt)} — {ev.status}
                    {ev.note ? ` · ${ev.note}` : ""}
                  </li>
                ))}
                {tracking.events.length === 0 && <li>Chưa có sự kiện vận chuyển.</li>}
              </ul>
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ReturnsView = ({ userId: initialUserId }: { userId: string }) => {
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [page, setPage] = useState<PageResult<ReturnRequest> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ source: "pos", orderId: "", reason: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId || !userId) return;
    try {
      setPage(await listCustomerReturns(orgId, userId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được yêu cầu trả hàng."));
    }
  }, [orgId, userId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3 flex-wrap">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>User ID của khách</Label>
              <Input value={userId} onChange={e => { setUserId(e.target.value); setPageNum(1); }} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Nguồn đơn</Label>
              <Input type="select" value={form.source} onChange={e => setForm({ ...form, source: e.target.value })}>
                {["pos", "omnichannel", "b2b"].map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0 flex-grow-1">
              <Label>Order ID</Label>
              <Input value={form.orderId} onChange={e => setForm({ ...form, orderId: e.target.value })} />
            </FormGroup>
            <FormGroup className="mb-0 flex-grow-1">
              <Label>Lý do trả</Label>
              <Input value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
            </FormGroup>
            <Button
              color="primary"
              disabled={busy || !userId || !form.orderId || !form.reason}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await createReturnRequest(orgId, {
                      userId,
                      source: form.source as ReturnRequest["source"],
                      orderId: form.orderId,
                      reason: form.reason,
                    });
                    setSuccess("Đã tạo yêu cầu trả hàng trong cửa sổ chính sách.");
                    await load();
                  } catch (e) {
                    setError(errText(e, "Không tạo được yêu cầu trả (kiểm tra cửa sổ chính sách đổi/trả)."));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : "Tạo yêu cầu trả"}
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Đơn</th>
                <th>Lý do</th>
                <th>Trạng thái</th>
                <th>Cửa sổ chính sách</th>
                <th>Tạo lúc</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td className="fs-13">
                    {r.source} · {r.orderId}
                    <div className="text-muted fs-12">{r.lines.map(l => `${l.sku} ×${l.quantity}`).join(" · ")}</div>
                  </td>
                  <td className="fs-13">{r.reason}</td>
                  <td>
                    <Badge color={r.status === "requested" ? "info" : "secondary"}>{r.status}</Badge>
                  </td>
                  <td className="fs-13">
                    {r.policyWindowDays} ngày · hết {fmtTime(r.policyWindowEndsAt)}
                  </td>
                  <td className="fs-13">{fmtTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <p className="text-muted fs-13 mt-3 mb-0">
            Việc xử lý hoàn tiền / nhập lại kho thuộc module Bán hàng &amp; Hỗ trợ — cổng tự phục vụ chỉ ghi nhận yêu
            cầu trong cửa sổ chính sách còn hiệu lực.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const LoyaltyView = ({ userId: initialUserId }: { userId: string }) => {
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [loyalty, setLoyalty] = useState<SelfServiceLoyalty | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>User ID của khách</Label>
              <Input value={userId} onChange={e => setUserId(e.target.value)} />
            </FormGroup>
            <Button
              color="primary"
              disabled={!userId}
              onClick={() =>
                void (async () => {
                  try {
                    setLoyalty(await getCustomerLoyalty(orgId, userId));
                  } catch (e) {
                    setError(errText(e, "Không tải được điểm thưởng."));
                  }
                })()
              }
            >
              Xem điểm & hạng
            </Button>
          </div>
          {loyalty && (
            <Row>
              {[
                ["Số dư điểm", fmtNum(loyalty.pointsBalance)],
                ["Điểm dùng được", fmtNum(loyalty.pointsSpendable)],
                ["Quy đổi", `1 điểm = ${fmtNum(loyalty.pointsToVnd)} đ`],
                ["Hạng theo điểm", loyalty.pointsTier],
                ["Hạng theo chi tiêu", loyalty.spendTier],
                ["Hạng hiệu lực", loyalty.effectiveTier],
              ].map(([label, value]) => (
                <Col key={label} md={4} xl={2} className="mb-3">
                  <p className="text-muted fs-13 mb-1">{label}</p>
                  <h5 className="mb-0">{value}</h5>
                </Col>
              ))}
              <Col md={12}>
                <p className="text-muted fs-13 mb-0">
                  Ưu đãi theo nhóm hàng:{" "}
                  {Object.entries(loyalty.discountPercentByCategory)
                    .map(([cat, pctValue]) => `${cat}: ${pctValue}%`)
                    .join(" · ") || "—"}
                  . Hạng hiệu lực = hạng cao hơn trong hai cách tính (điểm / chi tiêu) theo quy tắc CRM.
                </p>
              </Col>
            </Row>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const WarrantyView = ({ userId: initialUserId }: { userId: string }) => {
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [items, setItems] = useState<SelfServiceWarrantyItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>User ID của khách</Label>
              <Input value={userId} onChange={e => setUserId(e.target.value)} />
            </FormGroup>
            <Button
              color="primary"
              disabled={!userId}
              onClick={() =>
                void (async () => {
                  try {
                    setItems(await listCustomerWarranty(orgId, userId));
                  } catch (e) {
                    setError(errText(e, "Không tải được bảo hành."));
                  }
                })()
              }
            >
              Xem bảo hành
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Serial</th>
                <th>SKU</th>
                <th>Phạm vi</th>
                <th>Hết hạn</th>
                <th>Yêu cầu đã mở</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.serialId}>
                  <td>
                    <code>{item.serial}</code>
                  </td>
                  <td>{item.sku}</td>
                  <td>
                    <Badge color={item.coverage === "in-warranty" ? "success" : "secondary"}>{item.coverage}</Badge>
                  </td>
                  <td className="fs-13">{fmtTime(item.warrantyExpiresAt)}</td>
                  <td className="fs-13">
                    {item.claims.length === 0
                      ? "—"
                      : item.claims.map(c => `${c.number} (${c.status}): ${c.issue}`).join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const BookingsView = ({ userId: initialUserId }: { userId: string }) => {
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [page, setPage] = useState<PageResult<ServiceBookingLink> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ serviceId: "", employeeId: "", startsAt: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId || !userId) return;
    try {
      setPage(await listCustomerBookings(orgId, userId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được lịch hẹn."));
    }
  }, [orgId, userId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3 flex-wrap">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>User ID của khách</Label>
              <Input value={userId} onChange={e => { setUserId(e.target.value); setPageNum(1); }} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Dịch vụ (id)</Label>
              <Input value={form.serviceId} onChange={e => setForm({ ...form, serviceId: e.target.value })} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Nhân viên (id)</Label>
              <Input value={form.employeeId} onChange={e => setForm({ ...form, employeeId: e.target.value })} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Thời gian bắt đầu</Label>
              <Input type="datetime-local" value={form.startsAt} onChange={e => setForm({ ...form, startsAt: e.target.value })} />
            </FormGroup>
            <Button
              color="primary"
              disabled={busy || !userId || !form.serviceId || !form.employeeId || !form.startsAt}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await createCustomerBooking(orgId, {
                      userId,
                      serviceId: form.serviceId,
                      employeeId: form.employeeId,
                      startsAt: new Date(form.startsAt).getTime(),
                    });
                    setSuccess("Đã đặt lịch — lịch thật nằm ở module Dịch vụ & Đặt lịch, cổng này giữ liên kết tới khách.");
                    await load();
                  } catch (e) {
                    setError(errText(e, "Không đặt được lịch."));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : "Đặt lịch"}
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Liên kết đặt lịch</th>
                <th>Booking ID (module Dịch vụ)</th>
                <th>Tạo lúc</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(b => (
                <tr key={b.id}>
                  <td className="fs-12">{b.id}</td>
                  <td>
                    <code>{b.bookingId}</code>
                  </td>
                  <td className="fs-13">{fmtTime(b.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PreferencesView = () => {
  const orgId = useOrgId(selfServiceOrgId);
  const [accounts, setAccounts] = useState<CustomerAccount[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [draft, setDraft] = useState<Partial<Record<NotificationTopic, NotificationChannel[]>>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    listSelfServiceAccounts(orgId, 1, 100)
      .then(p => {
        setAccounts(p.items);
        if (p.items[0]) {
          setSelectedUser(p.items[0].userId);
          setDraft(p.items[0].notificationPreferences);
        }
      })
      .catch(e => setError(errText(e, "Không tải được tài khoản.")));
  }, [orgId]);

  const toggle = (topic: NotificationTopic, channel: NotificationChannel) => {
    const current = draft[topic] ?? [];
    setDraft({
      ...draft,
      [topic]: current.includes(channel)
        ? current.filter(c => c !== channel)
        : [...current, channel],
    });
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tuỳ chọn thông báo của khách</h5>
          <FormGroup style={{ maxWidth: 420 }}>
            <Label>Khách (User ID)</Label>
            <Input
              type="select"
              value={selectedUser}
              onChange={e => {
                setSelectedUser(e.target.value);
                const acc = accounts.find(a => a.userId === e.target.value);
                setDraft(acc?.notificationPreferences ?? {});
              }}
            >
              {accounts.map(a => (
                <option key={a.id} value={a.userId}>
                  {a.displayName ?? a.userId} ({a.userId})
                </option>
              ))}
            </Input>
          </FormGroup>
          <Table className="align-middle mb-3" style={{ maxWidth: 640 }}>
            <thead>
              <tr>
                <th>Chủ đề</th>
                {CHANNELS.map(c => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TOPICS.map(topic => (
                <tr key={topic}>
                  <td className="fw-medium">{topic}</td>
                  {CHANNELS.map(channel => {
                    const on = (draft[topic] ?? []).includes(channel);
                    return (
                      <td key={channel}>
                        <Button size="sm" color={on ? "success" : "secondary"} outline={!on} onClick={() => toggle(topic, channel)}>
                          {on ? "Bật" : "Tắt"}
                        </Button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </Table>
          <Button
            color="primary"
            disabled={busy || !selectedUser}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                try {
                  await updateNotificationPreferences(orgId, { userId: selectedUser, preferences: draft });
                  setSuccess("Đã lưu tuỳ chọn thông báo.");
                } catch (e) {
                  setError(errText(e, "Không lưu được tuỳ chọn."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Lưu tuỳ chọn"}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            Khách tự quản lý các tuỳ chọn này trong cổng tự phục vụ; màn hình này để đội vận hành kiểm tra và hỗ trợ
            khi khách yêu cầu.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const SelfServiceSection = ({ section }: { section: string }) => {
  const [pickedUser, setPickedUser] = useState("");
  const [active, setActive] = useState(section);

  useEffect(() => {
    setActive(section);
  }, [section]);

  const titles: Record<string, string> = {
    accounts: "Tài khoản tự phục vụ",
    orders: "Đơn hàng của khách",
    returns: "Yêu cầu trả hàng",
    loyalty: "Điểm & hạng khách hàng",
    warranty: "Bảo hành của khách",
    bookings: "Lịch hẹn của khách",
    "notification-preferences": "Tuỳ chọn thông báo",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[active] ?? "Khách tự phục vụ"} pageTitle="Bán hàng · Tự phục vụ" />
        {active === "accounts" && (
          <AccountsView
            onPickUser={userId => {
              setPickedUser(userId);
              setActive("orders");
            }}
          />
        )}
        {active === "orders" && <OrdersView userId={pickedUser} />}
        {active === "returns" && <ReturnsView userId={pickedUser} />}
        {active === "loyalty" && <LoyaltyView userId={pickedUser} />}
        {active === "warranty" && <WarrantyView userId={pickedUser} />}
        {active === "bookings" && <BookingsView userId={pickedUser} />}
        {active === "notification-preferences" && <PreferencesView />}
      </div>
    </div>
  );
};

export default SelfServiceSection;
