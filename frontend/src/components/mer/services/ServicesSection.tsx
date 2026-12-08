"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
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
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  cancelBooking,
  completeBooking,
  confirmBooking,
  createBooking,
  createOffering,
  dispatchReminders,
  listBookings,
  listOfferings,
  listReminders,
  markBookingNoShow,
  servicesOrgId,
  updateOffering,
  type Booking,
  type BookingReminder,
  type BookingStatus,
  type ServiceOffering,
} from "@/lib/mer/services";

// ─────────────────────────────────────────────────────────────────────────────
// services-booking admin screens (frontend Phase 5 — Industry, FE-13).
// Submenus: bookings / offerings / reminders.
// The dispatcher in modules/[module]/[section]/page.tsx renders this
// component with the section id from the generated module menus.
// ─────────────────────────────────────────────────────────────────────────────

const BOOKING_BADGE: Record<BookingStatus, string> = {
  booked: "secondary",
  confirmed: "info",
  done: "success",
  cancelled: "dark",
  "no-show": "danger",
};

const BOOKING_LABEL: Record<BookingStatus, string> = {
  booked: "Đã đặt",
  confirmed: "Đã xác nhận",
  done: "Hoàn thành",
  cancelled: "Đã huỷ",
  "no-show": "Không đến",
};

const toLocalInput = (ms: number): string => {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const BookingsView = () => {
  const orgId = useOrgId(servicesOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<Booking> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [offerings, setOfferings] = useState<ServiceOffering[]>([]);
  const [form, setForm] = useState({
    serviceId: "",
    employeeId: "",
    customerId: "",
    resourceId: "",
    startsAt: toLocalInput(Date.now() + 86400000),
    notes: "",
    reminderOffsetMinutes: "120",
    reminderChannel: "zalo",
    withReminder: true,
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [bookings, offs] = await Promise.all([
        listBookings(
          orgId,
          { status: (status || undefined) as BookingStatus | undefined },
          pageNum,
          20
        ),
        listOfferings(orgId, {}, 1, 100),
      ]);
      setPage(bookings);
      setOfferings(offs.items);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!orgId || !form.serviceId || !form.employeeId) {
      setError("Cần chọn dịch vụ và nhập ID nhân viên thực hiện.");
      return;
    }
    await act(
      () =>
        createBooking(orgId, {
          serviceId: form.serviceId,
          employeeId: form.employeeId,
          customerId: form.customerId || undefined,
          resourceId: form.resourceId || undefined,
          startsAt: new Date(form.startsAt).getTime(),
          notes: form.notes || undefined,
          reminderOffsetMinutes: form.withReminder
            ? Number(form.reminderOffsetMinutes)
            : undefined,
          reminderChannel: form.withReminder ? form.reminderChannel : undefined,
        }),
      "Đã tạo lịch hẹn."
    );
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Lịch hẹn</h5>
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
                  {Object.entries(BOOKING_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Input>
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Số</th>
                          <th>Dịch vụ</th>
                          <th>Bắt đầu</th>
                          <th>Kết thúc</th>
                          <th>Giá</th>
                          <th>Trạng thái</th>
                          <th style={{ width: 300 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(b => (
                          <tr key={b.id}>
                            <td className="fw-medium">{b.number}</td>
                            <td>
                              {offerings.find(o => o.id === b.serviceId)?.name ??
                                b.serviceId.slice(0, 8)}
                            </td>
                            <td>{fmtTime(b.startsAt)}</td>
                            <td>{fmtTime(b.endsAt)}</td>
                            <td>{fmtVnd(b.price)}</td>
                            <td>
                              <Badge color={BOOKING_BADGE[b.status]}>
                                {BOOKING_LABEL[b.status]}
                              </Badge>
                              {b.journalEntryId && (
                                <div className="text-muted fs-11">
                                  Bút toán: {b.journalEntryId.slice(0, 8)}…
                                </div>
                              )}
                            </td>
                            <td>
                              <div className="d-flex flex-wrap gap-1">
                                {b.status === "booked" && (
                                  <Button
                                    size="sm"
                                    color="info"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => confirmBooking(orgId!, b.id),
                                        `Đã xác nhận lịch ${b.number}.`
                                      )
                                    }
                                  >
                                    Xác nhận
                                  </Button>
                                )}
                                {(b.status === "booked" || b.status === "confirmed") && (
                                  <React.Fragment>
                                    <Button
                                      size="sm"
                                      color="success"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () =>
                                            completeBooking(orgId!, b.id, "cash"),
                                          `Đã hoàn thành lịch ${b.number} — phí dịch vụ đã ghi nhận doanh thu.`
                                        )
                                      }
                                    >
                                      Hoàn thành
                                    </Button>
                                    <Button
                                      size="sm"
                                      color="warning"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () => markBookingNoShow(orgId!, b.id),
                                          `Đã đánh dấu không đến: ${b.number}.`
                                        )
                                      }
                                    >
                                      Không đến
                                    </Button>
                                    <Button
                                      size="sm"
                                      color="danger"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () => cancelBooking(orgId!, b.id),
                                          `Đã huỷ lịch ${b.number}.`
                                        )
                                      }
                                    >
                                      Huỷ
                                    </Button>
                                  </React.Fragment>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={7} className="text-muted">
                              Chưa có lịch hẹn nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                Hoàn thành lịch hẹn: backend ghi nhận phí dịch vụ vào sổ kế
                toán (doanh thu + VAT) và ghi lượt thăm vào CRM. Trùng lịch
                theo nhân viên/nguồn lực bị chặn ở backend — lỗi sẽ hiển thị
                nguyên văn.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Đặt lịch mới</h5>
              <FormGroup>
                <Label>Dịch vụ</Label>
                <Input
                  type="select"
                  value={form.serviceId}
                  onChange={e => setForm({ ...form, serviceId: e.target.value })}
                >
                  <option value="">— Chọn dịch vụ —</option>
                  {offerings.map(o => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.durationMinutes} phút · {fmtVnd(o.price)})
                    </option>
                  ))}
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>ID nhân viên thực hiện (HRM)</Label>
                <Input
                  value={form.employeeId}
                  onChange={e => setForm({ ...form, employeeId: e.target.value })}
                  placeholder="UUID nhân viên"
                />
              </FormGroup>
              <FormGroup>
                <Label>ID khách hàng (CRM, tuỳ chọn)</Label>
                <Input
                  value={form.customerId}
                  onChange={e => setForm({ ...form, customerId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>ID nguồn lực/phòng (tuỳ chọn)</Label>
                <Input
                  value={form.resourceId}
                  onChange={e => setForm({ ...form, resourceId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Bắt đầu</Label>
                <Input
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={e => setForm({ ...form, startsAt: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Ghi chú</Label>
                <Input
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                />
              </FormGroup>
              <FormGroup check className="mb-2">
                <Input
                  type="checkbox"
                  checked={form.withReminder}
                  onChange={e => setForm({ ...form, withReminder: e.target.checked })}
                />{" "}
                <Label check>Tạo nhắc lịch</Label>
              </FormGroup>
              {form.withReminder && (
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Trước (phút)</Label>
                      <Input
                        type="number"
                        value={form.reminderOffsetMinutes}
                        onChange={e =>
                          setForm({ ...form, reminderOffsetMinutes: e.target.value })
                        }
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Kênh</Label>
                      <Input
                        type="select"
                        value={form.reminderChannel}
                        onChange={e =>
                          setForm({ ...form, reminderChannel: e.target.value })
                        }
                      >
                        <option value="zalo">Zalo</option>
                        <option value="sms">SMS</option>
                        <option value="email">Email</option>
                      </Input>
                    </FormGroup>
                  </Col>
                </Row>
              )}
              <Button color="primary" disabled={busy} onClick={() => void submit()}>
                Tạo lịch hẹn
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const OfferingsView = () => {
  const orgId = useOrgId(servicesOrgId);
  const [page, setPage] = useState<PageResult<ServiceOffering> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    durationMinutes: "60",
    price: "",
    vatRate: "0.1",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listOfferings(orgId, {}, pageNum, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Danh mục dịch vụ</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Tên dịch vụ</th>
                          <th>Thời lượng</th>
                          <th>Giá</th>
                          <th>VAT</th>
                          <th>Trạng thái</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(o => (
                          <tr key={o.id}>
                            <td className="fw-medium">{o.name}</td>
                            <td>{o.durationMinutes} phút</td>
                            <td>{fmtVnd(o.price)}</td>
                            <td>{Math.round(o.vatRate * 100)}%</td>
                            <td>
                              <Badge color={o.active ? "success" : "secondary"}>
                                {o.active ? "Đang bán" : "Ngừng bán"}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                size="sm"
                                color={o.active ? "warning" : "success"}
                                outline
                                disabled={busy}
                                onClick={() =>
                                  void act(
                                    () =>
                                      updateOffering(orgId!, o.id, {
                                        active: !o.active,
                                      }),
                                    `Đã ${o.active ? "ngừng bán" : "mở bán lại"} dịch vụ ${o.name}.`
                                  )
                                }
                              >
                                {o.active ? "Ngừng bán" : "Mở bán"}
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có dịch vụ nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Thêm dịch vụ</h5>
              <FormGroup>
                <Label>Tên dịch vụ</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Thời lượng (phút)</Label>
                <Input
                  type="number"
                  value={form.durationMinutes}
                  onChange={e => setForm({ ...form, durationMinutes: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Giá (VNĐ, đã gồm VAT)</Label>
                <Input
                  type="number"
                  value={form.price}
                  onChange={e => setForm({ ...form, price: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Thuế suất VAT (0 – 1)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.vatRate}
                  onChange={e => setForm({ ...form, vatRate: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createOffering(orgId!, {
                        name: form.name,
                        durationMinutes: Number(form.durationMinutes),
                        price: Number(form.price),
                        vatRate: Number(form.vatRate),
                      }),
                    "Đã thêm dịch vụ."
                  )
                }
              >
                Thêm dịch vụ
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const RemindersView = () => {
  const orgId = useOrgId(servicesOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<BookingReminder> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listReminders(
          orgId,
          { status: (status || undefined) as BookingReminder["status"] | undefined },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Alert color="info">
        Module này quản lý <strong>bản ghi nhắc lịch</strong> (kênh, thời điểm,
        trạng thái) — việc gửi SMS/Zalo/email thực tế thuộc lớp thông báo
        (notifications) của nền tảng. Nút &quot;Gửi các nhắc đến hạn&quot; gọi
        dispatch ở backend: mọi nhắc đã lên lịch tới hạn được đánh dấu đã gửi.
      </Alert>
      <Card>
        <CardBody>
          <div className="d-flex align-items-center gap-2 mb-3">
            <h5 className="card-title mb-0 flex-grow-1">Nhắc lịch hẹn</h5>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 170 }}
              value={status}
              onChange={e => {
                setStatus(e.target.value);
                setPageNum(1);
              }}
            >
              <option value="">Mọi trạng thái</option>
              <option value="scheduled">Đã lên lịch</option>
              <option value="sent">Đã gửi</option>
              <option value="cancelled">Đã huỷ</option>
            </Input>
            <Button
              size="sm"
              color="primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  const sent = await dispatchReminders(orgId!);
                  setSuccess(`Đã dispatch ${sent.length} nhắc đến hạn.`);
                  await load();
                } catch (e) {
                  setError(errText(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Gửi các nhắc đến hạn
            </Button>
          </div>
          {!page ? (
            <Spinner size="sm" />
          ) : (
            <React.Fragment>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead>
                    <tr>
                      <th>Lịch hẹn</th>
                      <th>Kênh</th>
                      <th>Dự kiến gửi</th>
                      <th>Trạng thái</th>
                      <th>Đã gửi lúc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.items.map(r => (
                      <tr key={r.id}>
                        <td className="font-monospace fs-12">
                          {r.bookingId.slice(0, 8)}…
                        </td>
                        <td>{r.channel}</td>
                        <td>{fmtTime(r.scheduledFor)}</td>
                        <td>
                          <Badge
                            color={
                              r.status === "sent"
                                ? "success"
                                : r.status === "cancelled"
                                  ? "dark"
                                  : "info"
                            }
                          >
                            {r.status === "sent"
                              ? "Đã gửi"
                              : r.status === "cancelled"
                                ? "Đã huỷ"
                                : "Đã lên lịch"}
                          </Badge>
                        </td>
                        <td>{r.sentAt ? fmtTime(r.sentAt) : "—"}</td>
                      </tr>
                    ))}
                    {page.items.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          Chưa có nhắc lịch nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
              <Pager page={page} onChange={setPageNum} />
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ServicesSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    bookings: "Lịch hẹn dịch vụ",
    offerings: "Danh mục dịch vụ",
    reminders: "Nhắc lịch hẹn",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Đặt lịch dịch vụ"}
          pageTitle="Ngành · Dịch vụ & đặt lịch"
        />
        {section === "bookings" && <BookingsView />}
        {section === "offerings" && <OfferingsView />}
        {section === "reminders" && <RemindersView />}
      </div>
    </div>
  );
};

export default ServicesSection;
