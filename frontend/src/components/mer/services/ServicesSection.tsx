"use client";

import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import { matchesSearch, normalizeSearchText } from "@/lib/mer/text";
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

// Services & booking — Velzon UI: KPIs + charts from real
// appointments, shared table, booking/service popups,
// appointment detail with confirm/complete/cancel actions.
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
            {t("mer.services.noDataToChartYet")}{" "}</p>
        ) : (
          <div dir="ltr">
            <ReactApexChart
              options={options}
              series={[{ name: t("mer.services.quantity"), data: data.map(d => d.value) }]}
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

const BOOKING_LABEL: Record<BookingStatus, string> = {
  booked: "mer.services.booked",
  confirmed: "mer.services.confirmed",
  done: "mer.services.completed",
  cancelled: "mer.services.cancelled",
  "no-show": "mer.services.noShow",
};
const BOOKING_COLOR: Record<BookingStatus, CrudBadgeColor> = {
  booked: "secondary",
  confirmed: "info",
  done: "success",
  cancelled: "dark",
  "no-show": "danger",
};
const REMINDER_LABEL: Record<BookingReminder["status"], string> = {
  scheduled: "mer.services.scheduled",
  sent: "mer.services.sent",
  cancelled: "mer.services.cancelled",
};
const CHANNEL_LABEL: Record<string, string> = {
  zalo: "mer.services.zalo",
  sms: "mer.services.smsMessage",
  email: "mer.services.email",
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
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.services.couldNotLoadAppointments")));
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
      notifyError(e, t("mer.services.couldNotPerformTheActionPleaseTry"));
    } finally {
      setBusy(false);
    }
  };

  const offeringName = (id: string) =>
    offerings.find(o => o.id === id)?.name ?? t("mer.services.service");
  const employeeName = (id: string) =>
    employees.find(e => e.id === id)?.fullName ?? t("mer.services.staffMember");
  const customerName = (id?: string) =>
    id ? (customers.find(c => c.id === id)?.name ?? t("mer.services.customer")) : t("mer.services.walkInCustomer");
  const filtered = bookings.filter(
    b =>
      (!status || b.status === status) &&
      matchesSearch(
        q,
        b.number,
        offeringName(b.serviceId),
        employeeName(b.employeeId),
        customerName(b.customerId),
        t(BOOKING_LABEL[b.status])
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
        label: required ? t("mer.services.select", { v0: label.toLowerCase() }) : t("mer.services.none"),
      },
      ...people.map(p => ({ value: p.id, label: p.label })),
    ],
    helpText:
      people.length === 0
        ? t("mer.services.noAvailableToSelect", { v0: label.toLowerCase() })
        : undefined,
    validate: v =>
      !required || v ? null : t("mer.services.pleaseSelect", { v0: label.toLowerCase() }),
  });

  const fields: CrudField[] = [
    {
      name: "serviceId",
      label: t("mer.services.service"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: t("mer.services.selectService") },
        ...offerings
          .filter(o => o.active)
          .map(o => ({
            value: o.id,
            label: t("mer.services.minutes", { v0: o.name, v1: o.durationMinutes, v2: fmtVnd(o.price) }),
          })),
      ],
      validate: v => (v ? null : t("mer.services.pleaseSelectAService")),
    },
    personField(
      "employeeId",
      t("mer.services.staffMember"),
      employees.map(e => ({ id: e.id, label: `${e.code} · ${e.fullName}` })),
      true
    ),
    personField(
      "customerId",
      t("mer.services.customer"),
      customers.map(c => ({
        id: c.id,
        label: c.phone ? `${c.name} · ${c.phone}` : c.name,
      })),
      false
    ),
    {
      name: "resourceId",
      label: t("mer.services.roomResource"),
      col: 6,
      placeholder: t("mer.services.exampleRoom2"),
    },
    { name: "date", label: t("mer.services.appointmentDate"), type: "date", required: true, col: 6 },
    {
      name: "time",
      label: t("mer.services.startTime"),
      required: true,
      col: 6,
      placeholder: "09:30",
      pattern: /^([01]\d|2[0-3]):[0-5]\d$/,
      patternMessage: t("mer.services.timeMustBe24HourFormatE"),
    },
    { name: "notes", label: t("mer.services.note"), type: "textarea" },
    { name: "withReminder", label: t("mer.services.createReminder"), type: "checkbox", col: 6 },
    {
      name: "reminderOffsetMinutes",
      label: t("mer.services.remindBeforeMinutes"),
      type: "number",
      col: 3,
      min: 0,
      step: "1",
    },
    {
      name: "reminderChannel",
      label: t("mer.services.reminderChannel"),
      type: "select",
      col: 3,
      options: Object.entries(CHANNEL_LABEL).map(([value, label]) => ({
        value,
        label: t(label),
      })),
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.services.totalAppointments"),
            value: fmtNum(total),
            icon: "ri-calendar-check-line",
            color: "primary",
          },
          {
            label: t("mer.services.todaySAppointments"),
            value: fmtNum(
              bookings.filter(b => dateInput(b.startsAt) === today).length
            ),
            icon: "ri-calendar-event-line",
            color: "info",
          },
          {
            label: t("mer.services.awaitingConfirmation"),
            value: fmtNum(bookings.filter(b => b.status === "booked").length),
            icon: "ri-time-line",
            color: "warning",
          },
          {
            label: t("mer.services.completedRevenue"),
            value: fmtVnd(revenue),
            icon: "ri-money-dollar-circle-line",
            color: "success",
          },
        ]}
      />
      <Row>
        <Col xl={4}>
          <StatusChart
            title={t("mer.services.appointmentsByStatus")}
            data={(Object.keys(BOOKING_LABEL) as BookingStatus[]).map(s => ({
              label: t(BOOKING_LABEL[s]),
              value: bookings.filter(b => b.status === s).length,
            }))}
          />
        </Col>
        <Col xl={8}>
          <CrudDataTable<Booking>
            title={t("mer.services.serviceAppointments")}
            columns={[
              {
                key: "number",
                header: t("mer.services.appointments"),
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
                header: t("mer.services.customer"),
                render: b => customerName(b.customerId),
              },
              {
                key: "employee",
                header: t("mer.services.agent"),
                render: b => employeeName(b.employeeId),
              },
              {
                key: "time",
                header: t("mer.services.time"),
                render: b => (
                  <div>
                    <div>{fmtTime(b.startsAt)}</div>
                    <div className="text-muted fs-12">
                      {t("mer.services.to")}{" "}{timeInput(b.endsAt)}
                    </div>
                  </div>
                ),
              },
              { key: "price", header: t("mer.services.price"), render: b => fmtVnd(b.price) },
              {
                key: "status",
                header: t("mer.services.status"),
                render: b => (
                  <StatusBadge color={BOOKING_COLOR[b.status]}>
                    {t(BOOKING_LABEL[b.status])}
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
                        label: t("mer.services.viewDetails"),
                        icon: "ri-eye-line",
                        onClick: () => setSelected(b),
                      },
                      {
                        label: t("mer.services.confirmAppointment"),
                        icon: "ri-check-line",
                        hidden: b.status !== "booked",
                        onClick: () =>
                          void act(
                            () => confirmBooking(orgId, b.id),
                            t("mer.services.confirmedAppointment", { v0: b.number })
                          ),
                      },
                      {
                        label: t("mer.services.completed"),
                        icon: "ri-checkbox-circle-line",
                        color: "success",
                        hidden:
                          b.status !== "booked" && b.status !== "confirmed",
                        onClick: () =>
                          void act(
                            () => completeBooking(orgId, b.id, "cash"),
                            t("mer.services.completedAppointmentServiceFeeRecordedAsRevenue", { v0: b.number })
                          ),
                      },
                      {
                        label: t("mer.services.customerNoShow"),
                        icon: "ri-user-unfollow-line",
                        color: "warning",
                        hidden:
                          b.status !== "booked" && b.status !== "confirmed",
                        onClick: () =>
                          void act(
                            () => markBookingNoShow(orgId, b.id),
                            t("mer.services.markedCustomerAsNoShow", { v0: b.number })
                          ),
                      },
                      {
                        label: t("mer.services.cancelAppointment"),
                        icon: "ri-close-circle-line",
                        color: "danger",
                        hidden:
                          b.status !== "booked" && b.status !== "confirmed",
                        onClick: () =>
                          void act(
                            () => cancelBooking(orgId, b.id),
                            t("mer.services.cancelledAppointment", { v0: b.number })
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
            searchPlaceholder={t("mer.services.searchAppointmentCustomerStaff")}
            onAdd={() => setFormOpen(true)}
            addLabel={t("mer.services.newBooking")}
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
                <option value="">{t("mer.services.allStatuses")}</option>
                {Object.entries(BOOKING_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {t(label)}
                  </option>
                ))}
              </Input>
            }
            emptyTitle={t("mer.services.noAppointmentsYet")}
            emptyHint={t("mer.services.bookTheFirstAppointmentForACustomer")}
            onRowClick={setSelected}
            selectedKey={selected?.id}
          />
        </Col>
      </Row>

      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.services.newAppointmentBooking")}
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
        submitLabel={t("mer.services.createAppointment")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const startsAt = new Date(
            `${str(values.date)}T${str(values.time)}:00`
          ).getTime();
          if (!Number.isFinite(startsAt))
            throw new Error(t("mer.services.appointmentDateTimeIsInvalid"));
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
          notifySuccess(t("mer.services.createdAppointment", { v0: created.number }));
          setSelected(created);
          await load();
        }}
      />

      <DetailModal
        title={selected ? t("mer.services.appointment", { v0: selected.number }) : null}
        onClose={() => setSelected(null)}
        rows={
          selected
            ? [
                [t("mer.services.service"), offeringName(selected.serviceId)],
                [
                  t("mer.services.status"),
                  <StatusBadge color={BOOKING_COLOR[selected.status]}>
                    {t(BOOKING_LABEL[selected.status])}
                  </StatusBadge>,
                ],
                [t("mer.services.customer"), customerName(selected.customerId)],
                [t("mer.services.staffMember"), employeeName(selected.employeeId)],
                [t("mer.services.started"), fmtTime(selected.startsAt)],
                [t("mer.services.end"), fmtTime(selected.endsAt)],
                [t("mer.services.servicePrice"), fmtVnd(selected.price)],
                [
                  t("mer.services.valueAddedTax"),
                  `${Math.round(selected.vatRate * 100)}%`,
                ],
                [t("mer.services.roomResource"), selected.resourceId ?? "—"],
                [t("mer.services.note"), selected.notes ?? "—"],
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
                      t("mer.services.appointmentConfirmed")
                    )
                  }
                >
                  {t("mer.services.confirmAppointment")}{" "}</Button>
              )}
              <Button
                color="success"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => completeBooking(orgId, selected.id, "cash"),
                    t("mer.services.appointmentCompletedServiceFeeRecordedAsRevenue")
                  )
                }
              >
                {t("mer.services.completed")}{" "}</Button>
              <Button
                color="warning"
                outline
                disabled={busy}
                onClick={() =>
                  void act(
                    () => markBookingNoShow(orgId, selected.id),
                    t("mer.services.customerMarkedAsNoShow")
                  )
                }
              >
                {t("mer.services.customerNoShow")}{" "}</Button>
              <Button
                color="danger"
                outline
                disabled={busy}
                onClick={() =>
                  void act(
                    () => cancelBooking(orgId, selected.id),
                    t("mer.services.appointmentCancelled")
                  )
                }
              >
                {t("mer.services.cancelAppointment")}{" "}</Button>
            </div>
          )}
      </DetailModal>
    </React.Fragment>
  );
};

const OfferingsView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.services.couldNotLoadTheServiceCatalogue")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = offerings.filter(o => matchesSearch(q, o.name, o.price));
  const toggle = async (o: ServiceOffering) => {
    try {
      await updateOffering(orgId, o.id, { active: !o.active });
      notifySuccess(
        t("mer.services.service2", { v0: o.active ? t("mer.services.stoppedSelling") : t("mer.services.resumedSelling"), v1: o.name })
      );
      await load();
    } catch (e) {
      notifyError(e, t("mer.services.couldNotUpdateTheService"));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.services.totalServices"),
            value: fmtNum(total),
            icon: "ri-service-line",
            color: "primary",
          },
          {
            label: t("mer.services.onSale"),
            value: fmtNum(offerings.filter(o => o.active).length),
            icon: "ri-check-line",
            color: "success",
          },
          {
            label: t("mer.services.stoppedSelling2"),
            value: fmtNum(offerings.filter(o => !o.active).length),
            icon: "ri-pause-circle-line",
            color: "warning",
          },
          {
            label: t("mer.services.averagePrice"),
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
        title={t("mer.services.serviceCatalogue")}
        columns={[
          {
            key: "name",
            header: t("mer.services.serviceName"),
            render: o => <span className="fw-medium">{o.name}</span>,
          },
          {
            key: "duration",
            header: t("mer.services.duration"),
            render: o => t("mer.services.minutes2", { v0: fmtNum(o.durationMinutes) }),
          },
          { key: "price", header: t("mer.services.price"), render: o => fmtVnd(o.price) },
          {
            key: "vat",
            header: t("mer.services.vat"),
            render: o => `${Math.round(o.vatRate * 100)}%`,
          },
          {
            key: "active",
            header: t("mer.services.status"),
            render: o => (
              <StatusBadge color={o.active ? "success" : "secondary"}>
                {o.active ? t("mer.services.onSale") : t("mer.services.stoppedSelling2")}
              </StatusBadge>
            ),
          },
          {
            key: "updated",
            header: t("mer.services.updated"),
            render: o => fmtTime(o.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: o => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.services.viewDetails"),
                    icon: "ri-eye-line",
                    onClick: () => setSelected(o),
                  },
                  {
                    label: t("mer.services.editService"),
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(o);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: o.active ? t("mer.services.stoppedSelling2") : t("mer.services.resumeSelling"),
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
        searchPlaceholder={t("mer.services.searchServiceName")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.services.addService")}
        emptyTitle={t("mer.services.noServicesYet")}
        emptyHint={t("mer.services.addServicesForCustomersToBook")}
        onRowClick={setSelected}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={editing ? t("mer.services.editService2", { v0: editing.name }) : t("mer.services.addService")}
        fields={[
          {
            name: "name",
            label: t("mer.services.serviceName"),
            required: true,
            col: 12,
            placeholder: t("mer.services.exampleBasicSkinCare"),
          },
          {
            name: "durationMinutes",
            label: t("mer.services.durationMinutes"),
            type: "number",
            required: true,
            col: 4,
            min: 1,
            step: "1",
          },
          {
            name: "price",
            label: t("mer.services.priceVnd"),
            type: "number",
            required: true,
            col: 4,
            min: 0,
            step: "1000",
          },
          {
            name: "vatPercent",
            label: t("mer.services.vat2"),
            type: "number",
            required: true,
            col: 4,
            min: 0,
            max: 100,
            step: "1",
          },
          ...(editing
            ? [{ name: "active", label: t("mer.services.onSale"), type: "checkbox" as const }]
            : []),
        ]}
        initialValues={{
          name: editing?.name ?? "",
          durationMinutes: String(editing?.durationMinutes ?? 60),
          price: editing ? String(editing.price) : "",
          vatPercent: String(Math.round((editing?.vatRate ?? 0.1) * 100)),
          active: editing?.active ?? true,
        }}
        submitLabel={t("mer.services.saveService")}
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
            notifySuccess(t("mer.services.serviceUpdated"));
          } else {
            await createOffering(orgId, body);
            notifySuccess(t("mer.services.serviceAdded"));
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
                [t("mer.services.serviceName"), selected.name],
                [t("mer.services.status"), selected.active ? t("mer.services.onSale") : t("mer.services.stoppedSelling2")],
                [t("mer.services.duration"), t("mer.services.minutes2", { v0: fmtNum(selected.durationMinutes) })],
                [t("mer.services.price"), fmtVnd(selected.price)],
                [t("mer.services.vat"), `${Math.round(selected.vatRate * 100)}%`],
                [t("mer.services.updated"), fmtTime(selected.updatedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const RemindersView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.services.couldNotLoadReminders")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);

  const bookingNumber = (id: string) =>
    bookings.find(b => b.id === id)?.number ?? t("mer.services.appointments");
  const filtered = reminders.filter(
    r =>
      (!status || r.status === status) &&
      matchesSearch(
        q,
        bookingNumber(r.bookingId),
        (CHANNEL_LABEL[r.channel] ? t(CHANNEL_LABEL[r.channel]) : enumLabel(t, r.channel)),
        t(REMINDER_LABEL[r.status])
      )
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <KpiRow
        items={[
          {
            label: t("mer.services.totalReminders"),
            value: fmtNum(total),
            icon: "ri-notification-3-line",
            color: "primary",
          },
          {
            label: t("mer.services.scheduled"),
            value: fmtNum(
              reminders.filter(r => r.status === "scheduled").length
            ),
            icon: "ri-time-line",
            color: "info",
          },
          {
            label: t("mer.services.sent"),
            value: fmtNum(reminders.filter(r => r.status === "sent").length),
            icon: "ri-send-plane-line",
            color: "success",
          },
          {
            label: t("mer.services.dueNotSent"),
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
        title={t("mer.services.bookingReminders")}
        columns={[
          {
            key: "booking",
            header: t("mer.services.appointments"),
            render: r => (
              <span className="fw-medium">{bookingNumber(r.bookingId)}</span>
            ),
          },
          {
            key: "channel",
            header: t("mer.services.channel"),
            render: r => (CHANNEL_LABEL[r.channel] ? t(CHANNEL_LABEL[r.channel]) : enumLabel(t, r.channel)),
          },
          {
            key: "scheduled",
            header: t("mer.services.scheduledToSend"),
            render: r => fmtTime(r.scheduledFor),
          },
          {
            key: "status",
            header: t("mer.services.status"),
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
                {t(REMINDER_LABEL[r.status])}
              </StatusBadge>
            ),
          },
          { key: "sent", header: t("mer.services.sentAt"), render: r => fmtTime(r.sentAt) },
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
        searchPlaceholder={t("mer.services.searchAppointmentSendingChannel")}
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
              <option value="">{t("mer.services.allStatuses")}</option>
              {Object.entries(REMINDER_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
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
                  notifySuccess(t("mer.services.sentDueReminders", { v0: sent.length }));
                  await load();
                } catch (e) {
                  notifyError(e, t("mer.services.couldNotSendDueReminders"));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <i className="ri-send-plane-line align-bottom me-1"></i>
              {t("mer.services.sendDueReminders")}{" "}</Button>
          </React.Fragment>
        }
        emptyTitle={t("mer.services.noRemindersYet")}
        emptyHint={t("mer.services.remindersAreCreatedWhenBookingAnAppointment")}
      />
    </React.Fragment>
  );
};

const ServicesSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    bookings: t("mer.services.serviceAppointments"),
    offerings: t("mer.services.serviceCatalogue"),
    reminders: t("mer.services.bookingReminders"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <CrudToastContainer />
        <BreadCrumb
          title={titles[section] ?? t("mer.services.servicesBooking")}
          pageTitle={t("mer.services.servicesBooking")}
        />
        {section === "bookings" && <BookingsView />}
        {section === "offerings" && <OfferingsView />}
        {section === "reminders" && <RemindersView />}
      </div>
    </div>
  );
};

export default ServicesSection;
