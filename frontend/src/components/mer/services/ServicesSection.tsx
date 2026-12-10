"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import ReactApexChart from "react-apexcharts";
import {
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
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import { listCustomers, type Customer } from "@/lib/mer/crm";
import { listEmployees, type Employee } from "@/lib/mer/hrm";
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

// Dịch vụ & đặt lịch — giao diện Velzon: KPI + biểu đồ lịch hẹn thật,
// bảng dùng chung (tự tìm kiếm, mới → cũ), popup đặt lịch/sửa dịch vụ,
// chi tiết lịch hẹn kèm thao tác xác nhận/hoàn thành/huỷ.
const PAGE_SIZE = 10;
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const newest = <T extends { createdAt?: number; updatedAt?: number }>(
  rows: T[]
) =>
  [...rows].sort(
    (a, b) =>
      (b.createdAt ?? b.updatedAt ?? 0) - (a.createdAt ?? a.updatedAt ?? 0)
  );
const matches = (q: string, ...values: (string | number | undefined)[]) =>
  !q ||
  values.some(v =>
    String(v ?? "")
      .toLowerCase()
      .includes(q)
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
    <Row>
      {items.map(k => (
        <Col xl={3} md={6} key={k.label}>
          <Card className="card-animate">
            <CardBody>
              <div className="d-flex align-items-center">
                <div className="flex-grow-1 overflow-hidden">
                  <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                    {k.label}
                  </p>
                  <h4 className="fs-22 fw-semibold ff-secondary mb-0">
                    {k.value}
                  </h4>
                  {k.hint && (
                    <p className="text-muted fs-12 mb-0 mt-1">{k.hint}</p>
                  )}
                </div>
                <div className="avatar-sm flex-shrink-0">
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
        "#405189",
        "#299cdb",
        "#0ab39c",
        "#f7b84b",
        "#f06548",
        "#878a99",
        "#6559cc",
        "#e83e8c",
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
            Chưa có dữ liệu để vẽ biểu đồ.
          </p>
        ) : (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={[{ name: "Số lượng", data: data.map(d => d.value) }]}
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
    q: search.trim().toLowerCase(),
  };
}
const pageSlice = <T,>(rows: T[], pageNum: number) =>
  rows.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

const BOOKING_LABEL: Record<BookingStatus, string> = {
  booked: "Đã đặt",
  confirmed: "Đã xác nhận",
  done: "Hoàn thành",
  cancelled: "Đã huỷ",
  "no-show": "Không đến",
};
const BOOKING_COLOR: Record<BookingStatus, CrudBadgeColor> = {
  booked: "secondary",
  confirmed: "info",
  done: "success",
  cancelled: "dark",
  "no-show": "danger",
};
const REMINDER_LABEL: Record<BookingReminder["status"], string> = {
  scheduled: "Đã lên lịch",
  sent: "Đã gửi",
  cancelled: "Đã huỷ",
};
const CHANNEL_LABEL: Record<string, string> = {
  zalo: "Zalo",
  sms: "Tin nhắn SMS",
  email: "Email",
};
const pad = (n: number) => String(n).padStart(2, "0");
const dateInput = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const timeInput = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const BookingsView = () => {
  const orgId = useOrgId(servicesOrgId);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [offerings, setOfferings] = useState<ServiceOffering[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bookingPage, offeringPage] = await Promise.all([
        listBookings(orgId, {}, 1, 200),
        listOfferings(orgId, {}, 1, 200),
      ]);
      setBookings(newest(bookingPage.items));
      setTotal(bookingPage.total);
      setOfferings(newest(offeringPage.items));
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được lịch hẹn."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
    listEmployees(orgId, {}, 1, 200)
      .then(p => setEmployees(p.items))
      .catch(() => setEmployees([]));
    listCustomers(orgId, {}, 1, 200)
      .then(p => setCustomers(p.items))
      .catch(() => setCustomers([]));
  }, [load, orgId]);

  const act = async (fn: () => Promise<Booking>, message: string) => {
    setBusy(true);
    try {
      setSelected(await fn());
      notifySuccess(message);
      await load();
    } catch (e) {
      notifyError(e, "Không thực hiện được thao tác, vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const offeringName = (id: string) =>
    offerings.find(o => o.id === id)?.name ?? "Dịch vụ";
  const employeeName = (id: string) =>
    employees.find(e => e.id === id)?.fullName ?? "Nhân viên thực hiện";
  const customerName = (id?: string) =>
    id ? (customers.find(c => c.id === id)?.name ?? "Khách hàng") : "Khách lẻ";
  const filtered = bookings.filter(
    b =>
      (!status || b.status === status) &&
      matches(
        q,
        b.number,
        offeringName(b.serviceId),
        employeeName(b.employeeId),
        customerName(b.customerId),
        BOOKING_LABEL[b.status]
      )
  );
  const today = dateInput(Date.now());
  const revenue = bookings
    .filter(b => b.status === "done")
    .reduce((s, b) => s + b.price, 0);

  const personField = (
    name: string,
    label: string,
    people: { id: string; label: string }[],
    required: boolean
  ): CrudField => ({
    name,
    label,
    type: "select",
    required,
    col: 6,
    options: [
      {
        value: "",
        label: required ? `— Chọn ${label.toLowerCase()} —` : "— Không chọn —",
      },
      ...people.map(p => ({ value: p.id, label: p.label })),
    ],
    helpText:
      people.length === 0
        ? `Chưa có ${label.toLowerCase()} để chọn.`
        : undefined,
    validate: v =>
      !required || v ? null : `Vui lòng chọn ${label.toLowerCase()}.`,
  });

  const fields: CrudField[] = [
    {
      name: "serviceId",
      label: "Dịch vụ",
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: "— Chọn dịch vụ —" },
        ...offerings
          .filter(o => o.active)
          .map(o => ({
            value: o.id,
            label: `${o.name} (${o.durationMinutes} phút · ${fmtVnd(o.price)})`,
          })),
      ],
      validate: v => (v ? null : "Vui lòng chọn dịch vụ."),
    },
    personField(
      "employeeId",
      "Nhân viên thực hiện",
      employees.map(e => ({ id: e.id, label: `${e.code} · ${e.fullName}` })),
      true
    ),
    personField(
      "customerId",
      "Khách hàng",
      customers.map(c => ({
        id: c.id,
        label: c.phone ? `${c.name} · ${c.phone}` : c.name,
      })),
      false
    ),
    {
      name: "resourceId",
      label: "Phòng / nguồn lực",
      col: 6,
      placeholder: "Ví dụ: Phòng 2",
    },
    { name: "date", label: "Ngày hẹn", type: "date", required: true, col: 6 },
    {
      name: "time",
      label: "Giờ bắt đầu",
      required: true,
      col: 6,
      placeholder: "09:30",
      pattern: /^([01]\d|2[0-3]):[0-5]\d$/,
      patternMessage: "Giờ cần dạng 24 giờ, ví dụ 09:30.",
    },
    { name: "notes", label: "Ghi chú", type: "textarea" },
    { name: "withReminder", label: "Tạo nhắc lịch", type: "checkbox", col: 6 },
    {
      name: "reminderOffsetMinutes",
      label: "Nhắc trước (phút)",
      type: "number",
      col: 3,
      min: 0,
      step: "1",
    },
    {
      name: "reminderChannel",
      label: "Kênh nhắc",
      type: "select",
      col: 3,
      options: Object.entries(CHANNEL_LABEL).map(([value, label]) => ({
        value,
        label,
      })),
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng lịch hẹn",
            value: fmtNum(total),
            icon: "ri-calendar-check-line",
            color: "primary",
          },
          {
            label: "Lịch hôm nay",
            value: fmtNum(
              bookings.filter(b => dateInput(b.startsAt) === today).length
            ),
            icon: "ri-calendar-event-line",
            color: "info",
          },
          {
            label: "Chờ xác nhận",
            value: fmtNum(bookings.filter(b => b.status === "booked").length),
            icon: "ri-time-line",
            color: "warning",
          },
          {
            label: "Doanh thu đã hoàn thành",
            value: fmtVnd(revenue),
            icon: "ri-money-dollar-circle-line",
            color: "success",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title="Lịch hẹn theo trạng thái"
            data={(Object.keys(BOOKING_LABEL) as BookingStatus[]).map(s => ({
              label: BOOKING_LABEL[s],
              value: bookings.filter(b => b.status === s).length,
            }))}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<Booking>
            title="Lịch hẹn dịch vụ"
            columns={[
              {
                key: "number",
                header: "Lịch hẹn",
                render: b => (
                  <div>
                    <div className="fw-medium">{b.number}</div>
                    <div className="text-muted fs-12">
                      {offeringName(b.serviceId)}
                    </div>
                  </div>
                ),
              },
              {
                key: "customer",
                header: "Khách hàng",
                render: b => customerName(b.customerId),
              },
              {
                key: "employee",
                header: "Nhân viên",
                render: b => employeeName(b.employeeId),
              },
              {
                key: "time",
                header: "Thời gian",
                render: b => (
                  <div>
                    <div>{fmtTime(b.startsAt)}</div>
                    <div className="text-muted fs-12">
                      đến {timeInput(b.endsAt)}
                    </div>
                  </div>
                ),
              },
              { key: "price", header: "Giá", render: b => fmtVnd(b.price) },
              {
                key: "status",
                header: "Trạng thái",
                render: b => (
                  <StatusBadge color={BOOKING_COLOR[b.status]}>
                    {BOOKING_LABEL[b.status]}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "",
                render: b => (
                  <CrudRowActions
                    actions={[
                      {
                        label: "Xem chi tiết",
                        icon: "ri-eye-line",
                        onClick: () => setSelected(b),
                      },
                      {
                        label: "Xác nhận lịch",
                        icon: "ri-check-line",
                        hidden: b.status !== "booked",
                        onClick: () =>
                          void act(
                            () => confirmBooking(orgId, b.id),
                            `Đã xác nhận lịch ${b.number}.`
                          ),
                      },
                      {
                        label: "Hoàn thành",
                        icon: "ri-checkbox-circle-line",
                        color: "success",
                        hidden:
                          b.status !== "booked" && b.status !== "confirmed",
                        onClick: () =>
                          void act(
                            () => completeBooking(orgId, b.id, "cash"),
                            `Đã hoàn thành lịch ${b.number}, phí dịch vụ đã ghi nhận doanh thu.`
                          ),
                      },
                      {
                        label: "Khách không đến",
                        icon: "ri-user-unfollow-line",
                        color: "warning",
                        hidden:
                          b.status !== "booked" && b.status !== "confirmed",
                        onClick: () =>
                          void act(
                            () => markBookingNoShow(orgId, b.id),
                            `Đã đánh dấu khách không đến: ${b.number}.`
                          ),
                      },
                      {
                        label: "Huỷ lịch",
                        icon: "ri-close-circle-line",
                        color: "danger",
                        hidden:
                          b.status !== "booked" && b.status !== "confirmed",
                        onClick: () =>
                          void act(
                            () => cancelBooking(orgId, b.id),
                            `Đã huỷ lịch ${b.number}.`
                          ),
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
            searchPlaceholder="Tìm lịch, khách, nhân viên…"
            onAdd={() => setFormOpen(true)}
            addLabel="Đặt lịch mới"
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
                <option value="">Mọi trạng thái</option>
                {Object.entries(BOOKING_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Input>
            }
            emptyTitle="Chưa có lịch hẹn"
            emptyHint="Đặt lịch đầu tiên cho khách hàng."
            onRowClick={setSelected}
            selectedKey={selected?.id}
          />
        </Col>
      </Row>

      <CrudFormModal
        isOpen={formOpen}
        title="Đặt lịch hẹn mới"
        size="lg"
        fields={fields}
        initialValues={{
          serviceId: "",
          employeeId: "",
          customerId: "",
          resourceId: "",
          date: dateInput(Date.now() + 86400000),
          time: "09:00",
          notes: "",
          withReminder: true,
          reminderOffsetMinutes: "120",
          reminderChannel: "zalo",
        }}
        submitLabel="Tạo lịch hẹn"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const startsAt = new Date(
            `${str(values.date)}T${str(values.time)}:00`
          ).getTime();
          if (!Number.isFinite(startsAt))
            throw new Error("Ngày giờ hẹn chưa hợp lệ.");
          const created = await createBooking(orgId, {
            serviceId: str(values.serviceId),
            employeeId: str(values.employeeId),
            customerId: str(values.customerId) || undefined,
            resourceId: str(values.resourceId) || undefined,
            startsAt,
            notes: str(values.notes) || undefined,
            reminderOffsetMinutes:
              values.withReminder === true
                ? num(values.reminderOffsetMinutes)
                : undefined,
            reminderChannel:
              values.withReminder === true
                ? str(values.reminderChannel)
                : undefined,
          });
          notifySuccess(`Đã tạo lịch hẹn ${created.number}.`);
          setSelected(created);
          await load();
        }}
      />

      <DetailModal
        title={selected ? `Lịch hẹn ${selected.number}` : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Dịch vụ", offeringName(selected.serviceId)],
                [
                  "Trạng thái",
                  <StatusBadge color={BOOKING_COLOR[selected.status]}>
                    {BOOKING_LABEL[selected.status]}
                  </StatusBadge>,
                ],
                ["Khách hàng", customerName(selected.customerId)],
                ["Nhân viên thực hiện", employeeName(selected.employeeId)],
                ["Bắt đầu", fmtTime(selected.startsAt)],
                ["Kết thúc", fmtTime(selected.endsAt)],
                ["Giá dịch vụ", fmtVnd(selected.price)],
                [
                  "Thuế giá trị gia tăng",
                  `${Math.round(selected.vatRate * 100)}%`,
                ],
                ["Phòng / nguồn lực", selected.resourceId ?? "—"],
                ["Ghi chú", selected.notes ?? "—"],
              ]
            : []
        }
      >
        {selected &&
          (selected.status === "booked" || selected.status === "confirmed") && (
            <div className="d-flex flex-wrap gap-2 mt-3">
              {selected.status === "booked" && (
                <Button
                  color="info"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => confirmBooking(orgId, selected.id),
                      "Đã xác nhận lịch hẹn."
                    )
                  }
                >
                  Xác nhận lịch
                </Button>
              )}
              <Button
                color="success"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => completeBooking(orgId, selected.id, "cash"),
                    "Đã hoàn thành lịch, phí dịch vụ đã ghi nhận doanh thu."
                  )
                }
              >
                Hoàn thành
              </Button>
              <Button
                color="warning"
                outline
                disabled={busy}
                onClick={() =>
                  void act(
                    () => markBookingNoShow(orgId, selected.id),
                    "Đã đánh dấu khách không đến."
                  )
                }
              >
                Khách không đến
              </Button>
              <Button
                color="danger"
                outline
                disabled={busy}
                onClick={() =>
                  void act(
                    () => cancelBooking(orgId, selected.id),
                    "Đã huỷ lịch hẹn."
                  )
                }
              >
                Huỷ lịch
              </Button>
            </div>
          )}
      </DetailModal>
    </React.Fragment>
  );
};

const OfferingsView = () => {
  const orgId = useOrgId(servicesOrgId);
  const [offerings, setOfferings] = useState<ServiceOffering[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [editing, setEditing] = useState<ServiceOffering | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<ServiceOffering | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listOfferings(orgId, {}, 1, 200);
      setOfferings(newest(page.items));
      setTotal(page.total);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được danh mục dịch vụ."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = offerings.filter(o => matches(q, o.name, o.price));
  const toggle = async (o: ServiceOffering) => {
    try {
      await updateOffering(orgId, o.id, { active: !o.active });
      notifySuccess(
        `Đã ${o.active ? "ngừng bán" : "mở bán lại"} dịch vụ ${o.name}.`
      );
      await load();
    } catch (e) {
      notifyError(e, "Không cập nhật được dịch vụ.");
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng dịch vụ",
            value: fmtNum(total),
            icon: "ri-service-line",
            color: "primary",
          },
          {
            label: "Đang bán",
            value: fmtNum(offerings.filter(o => o.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: "Ngừng bán",
            value: fmtNum(offerings.filter(o => !o.active).length),
            icon: "ri-pause-circle-line",
            color: "warning",
          },
          {
            label: "Giá trung bình",
            value: offerings.length
              ? fmtVnd(
                  Math.round(
                    offerings.reduce((s, o) => s + o.price, 0) /
                      offerings.length
                  )
                )
              : "—",
            icon: "ri-price-tag-3-line",
            color: "info",
          },
        ]}
      />
      <CrudDataTable<ServiceOffering>
        title="Danh mục dịch vụ"
        columns={[
          {
            key: "name",
            header: "Tên dịch vụ",
            render: o => <span className="fw-medium">{o.name}</span>,
          },
          {
            key: "duration",
            header: "Thời lượng",
            render: o => `${fmtNum(o.durationMinutes)} phút`,
          },
          { key: "price", header: "Giá", render: o => fmtVnd(o.price) },
          {
            key: "vat",
            header: "Thuế GTGT",
            render: o => `${Math.round(o.vatRate * 100)}%`,
          },
          {
            key: "active",
            header: "Trạng thái",
            render: o => (
              <StatusBadge color={o.active ? "success" : "secondary"}>
                {o.active ? "Đang bán" : "Ngừng bán"}
              </StatusBadge>
            ),
          },
          {
            key: "updated",
            header: "Cập nhật",
            render: o => fmtTime(o.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: o => (
              <CrudRowActions
                actions={[
                  {
                    label: "Xem chi tiết",
                    icon: "ri-eye-line",
                    onClick: () => setSelected(o),
                  },
                  {
                    label: "Sửa dịch vụ",
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(o);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: o.active ? "Ngừng bán" : "Mở bán lại",
                    icon: o.active
                      ? "ri-pause-circle-line"
                      : "ri-play-circle-line",
                    color: o.active ? "warning" : "success",
                    onClick: () => void toggle(o),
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
        searchPlaceholder="Tìm tên dịch vụ…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm dịch vụ"
        emptyTitle="Chưa có dịch vụ"
        emptyHint="Thêm dịch vụ để khách hàng đặt lịch."
        onRowClick={setSelected}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={editing ? `Sửa dịch vụ ${editing.name}` : "Thêm dịch vụ"}
        fields={[
          {
            name: "name",
            label: "Tên dịch vụ",
            required: true,
            col: 12,
            placeholder: "Ví dụ: Chăm sóc da cơ bản",
          },
          {
            name: "durationMinutes",
            label: "Thời lượng (phút)",
            type: "number",
            required: true,
            col: 4,
            min: 1,
            step: "1",
          },
          {
            name: "price",
            label: "Giá (đồng)",
            type: "number",
            required: true,
            col: 4,
            min: 0,
            step: "1000",
          },
          {
            name: "vatPercent",
            label: "Thuế GTGT (%)",
            type: "number",
            required: true,
            col: 4,
            min: 0,
            max: 100,
            step: "1",
          },
          ...(editing
            ? [{ name: "active", label: "Đang bán", type: "checkbox" as const }]
            : []),
        ]}
        initialValues={{
          name: editing?.name ?? "",
          durationMinutes: String(editing?.durationMinutes ?? 60),
          price: editing ? String(editing.price) : "",
          vatPercent: String(Math.round((editing?.vatRate ?? 0.1) * 100)),
          active: editing?.active ?? true,
        }}
        submitLabel="Lưu dịch vụ"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            name: str(values.name),
            durationMinutes: num(values.durationMinutes),
            price: num(values.price),
            vatRate: num(values.vatPercent) / 100,
          };
          if (editing) {
            await updateOffering(orgId, editing.id, {
              ...body,
              active: values.active === true,
            });
            notifySuccess("Đã cập nhật dịch vụ.");
          } else {
            await createOffering(orgId, body);
            notifySuccess("Đã thêm dịch vụ.");
          }
          await load();
        }}
      />
      <DetailModal
        title={selected?.name ?? null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                ["Tên dịch vụ", selected.name],
                ["Trạng thái", selected.active ? "Đang bán" : "Ngừng bán"],
                ["Thời lượng", `${fmtNum(selected.durationMinutes)} phút`],
                ["Giá", fmtVnd(selected.price)],
                ["Thuế GTGT", `${Math.round(selected.vatRate * 100)}%`],
                ["Cập nhật", fmtTime(selected.updatedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const RemindersView = () => {
  const orgId = useOrgId(servicesOrgId);
  const [reminders, setReminders] = useState<BookingReminder[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { search, pageNum, setPageNum, onSearchChange, q } = useSearchPage();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [reminderPage, bookingPage] = await Promise.all([
        listReminders(orgId, {}, 1, 200),
        listBookings(orgId, {}, 1, 200),
      ]);
      setReminders(newest(reminderPage.items));
      setTotal(reminderPage.total);
      setBookings(bookingPage.items);
      setError(null);
    } catch (e) {
      setError(errText(e, "Không tải được nhắc lịch."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const bookingNumber = (id: string) =>
    bookings.find(b => b.id === id)?.number ?? "Lịch hẹn";
  const filtered = reminders.filter(
    r =>
      (!status || r.status === status) &&
      matches(
        q,
        bookingNumber(r.bookingId),
        CHANNEL_LABEL[r.channel] ?? r.channel,
        REMINDER_LABEL[r.status]
      )
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: "Tổng nhắc lịch",
            value: fmtNum(total),
            icon: "ri-notification-3-line",
            color: "primary",
          },
          {
            label: "Đã lên lịch",
            value: fmtNum(
              reminders.filter(r => r.status === "scheduled").length
            ),
            icon: "ri-time-line",
            color: "info",
          },
          {
            label: "Đã gửi",
            value: fmtNum(reminders.filter(r => r.status === "sent").length),
            icon: "ri-send-plane-line",
            color: "success",
          },
          {
            label: "Đến hạn chưa gửi",
            value: fmtNum(
              reminders.filter(
                r => r.status === "scheduled" && r.scheduledFor <= Date.now()
              ).length
            ),
            icon: "ri-alarm-warning-line",
            color: "warning",
          },
        ]}
      />
      <CrudDataTable<BookingReminder>
        title="Nhắc lịch hẹn"
        columns={[
          {
            key: "booking",
            header: "Lịch hẹn",
            render: r => (
              <span className="fw-medium">{bookingNumber(r.bookingId)}</span>
            ),
          },
          {
            key: "channel",
            header: "Kênh",
            render: r => CHANNEL_LABEL[r.channel] ?? r.channel,
          },
          {
            key: "scheduled",
            header: "Dự kiến gửi",
            render: r => fmtTime(r.scheduledFor),
          },
          {
            key: "status",
            header: "Trạng thái",
            render: r => (
              <StatusBadge
                color={
                  r.status === "sent"
                    ? "success"
                    : r.status === "cancelled"
                      ? "dark"
                      : "info"
                }
              >
                {REMINDER_LABEL[r.status]}
              </StatusBadge>
            ),
          },
          { key: "sent", header: "Đã gửi lúc", render: r => fmtTime(r.sentAt) },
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
        searchPlaceholder="Tìm lịch hẹn, kênh gửi…"
        toolbar={
          <React.Fragment>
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
              {Object.entries(REMINDER_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Input>
            <Button
              color="primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const sent = await dispatchReminders(orgId);
                  notifySuccess(`Đã gửi ${sent.length} nhắc lịch đến hạn.`);
                  await load();
                } catch (e) {
                  notifyError(e, "Không gửi được nhắc lịch đến hạn.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <i className="ri-send-plane-line align-bottom me-1"></i>
              Gửi nhắc đến hạn
            </Button>
          </React.Fragment>
        }
        emptyTitle="Chưa có nhắc lịch"
        emptyHint="Nhắc lịch được tạo khi đặt lịch hẹn có bật nhắc lịch."
      />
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
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? "Dịch vụ & đặt lịch"}
          pageTitle="Dịch vụ & đặt lịch"
        />
        {section === "bookings" && <BookingsView />}
        {section === "offerings" && <OfferingsView />}
        {section === "reminders" && <RemindersView />}
      </div>
    </div>
  );
};

export default ServicesSection;
