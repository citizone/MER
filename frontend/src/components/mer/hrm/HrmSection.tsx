"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  Form,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
} from "reactstrap";
import { useTranslation } from "react-i18next";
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
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  CANDIDATE_STAGES,
  checkIn,
  checkOut,
  convertCandidateToEmployee,
  createCandidate,
  createContract,
  createDepartment,
  createEmployee,
  createJobPosting,
  createLeaveRequest,
  createPayrollRun,
  createPosition,
  decideLeaveRequest,
  endContract,
  getShiftEligibility,
  getStoreOrgConfig,
  hrmOrgId,
  includeCommissions,
  listAttendance,
  listCandidates,
  listContracts,
  listDepartments,
  listEmployees,
  listJobPostings,
  listLeaveRequests,
  listPayrollRuns,
  listPayslips,
  listPositions,
  moveCandidateStage,
  payPayrollRun,
  postPayrollRun,
  updateDepartment,
  updateEmployee,
  updateJobPosting,
  updateStoreOrgConfig,
  type AttendanceRecord,
  type Candidate,
  type CandidateStage,
  type ContractType,
  type Department,
  type Employee,
  type EmploymentContract,
  type JobPosting,
  type LeaveRequest,
  type LeaveType,
  type PayrollRun,
  type Payslip,
  type Position,
  type StoreOrgConfig,
} from "@/lib/mer/hrm";
import HrmDashboard from "./HrmDashboard";

// ─────────────────────────────────────────────────────────────────────────────
// hrm-payroll admin screens, rebuilt on the shared Velzon CRUD
// components (template_admin list/modal patterns): dashboard header
// with live KPI/charts, auto-search newest-first tables, popup
// create/edit/detail, and name selects instead of raw record ids.
// Employee phone/email validate as the user types (letters are
// blocked in the phone field immediately). No API paths, record ids
// or step codes are shown anywhere in the UI.
// ─────────────────────────────────────────────────────────────────────────────

type T = (vi: string, en: string) => string;

function useT(): T {
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  return useCallback((vi: string, eng: string) => (en ? eng : vi), [en]);
}

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString("vi-VN") : "—";

const toMs = (value: string): number | undefined => {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const toDateInput = (ms?: number): string =>
  ms ? new Date(ms).toISOString().slice(0, 10) : "";

const today = () => new Date().toISOString().slice(0, 10);
const currentPeriod = () => new Date().toISOString().slice(0, 7);

const str = (v: CrudFormValues[string]): string =>
  typeof v === "string" ? v : "";
const num = (v: CrudFormValues[string]): number => Number(str(v)) || 0;

const PAGE_SIZE = 20;

/** Client-side paging for the non-paginated HRM list endpoints. */
function useClientPage<T>(rows: T[], search: string) {
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [search]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  return {
    page: safePage,
    setPage,
    pageRows: rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
  };
}

const includes = (haystack: string, needle: string) =>
  haystack.toLowerCase().includes(needle.trim().toLowerCase());

// ── Reference data (names for selects + table cells, never raw ids) ───────
interface ReferenceData {
  departments: Department[];
  positions: Position[];
  employees: Employee[];
  departmentName: (id?: string) => string;
  positionTitle: (id?: string) => string;
  employeeName: (id?: string) => string;
  reload: () => void;
}

function useReferenceData(orgId: string, t: T): ReferenceData {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      listDepartments(orgId),
      listPositions(orgId),
      listEmployees(orgId, {}, 1, 200),
    ]).then(([deptRes, posRes, empRes]) => {
      if (cancelled) return;
      if (deptRes.status === "fulfilled") setDepartments(deptRes.value);
      if (posRes.status === "fulfilled") setPositions(posRes.value);
      if (empRes.status === "fulfilled") setEmployees(empRes.value.items);
    });
    return () => {
      cancelled = true;
    };
  }, [orgId, tick]);

  return {
    departments,
    positions,
    employees,
    departmentName: id =>
      departments.find(d => d.id === id)?.name ?? t("—", "—"),
    positionTitle: id => positions.find(p => p.id === id)?.title ?? t("—", "—"),
    employeeName: id => {
      const emp = employees.find(e => e.id === id);
      return emp ? `${emp.fullName} (${emp.code})` : t("Nhân viên", "Employee");
    },
    reload: () => setTick(v => v + 1),
  };
}

const employeeOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("— Chọn nhân viên —", "— Select employee —") },
  ...ref.employees.map(e => ({
    value: e.id,
    label: `${e.fullName} (${e.code})`,
  })),
];

const departmentOptions = (ref: ReferenceData, t: T, optional = true) => [
  ...(optional ? [{ value: "", label: t("— Không gán —", "— None —") }] : []),
  ...ref.departments.map(d => ({ value: d.id, label: d.name })),
];

const positionOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("— Không gán —", "— None —") },
  ...ref.positions.map(p => ({ value: p.id, label: p.title })),
];

// ── Generic detail popup ───────────────────────────────────────────────────
function DetailModal({
  title,
  rows,
  onClose,
}: {
  title: string | null;
  rows: [string, React.ReactNode][];
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Modal isOpen={title !== null} toggle={onClose} centered>
      <ModalHeader toggle={onClose}>{title}</ModalHeader>
      <ModalBody>
        <dl className="row mb-0">
          {rows.map(([label, value]) => (
            <React.Fragment key={label}>
              <dt className="col-sm-5 text-muted fw-medium">{label}</dt>
              <dd className="col-sm-7">{value ?? "—"}</dd>
            </React.Fragment>
          ))}
        </dl>
      </ModalBody>
      <ModalFooter>
        <Button color="light" onClick={onClose}>
          {t("Đóng", "Close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

// ── Employees ──────────────────────────────────────────────────────────────
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(0|\+84)[0-9]{9}$/;

/**
 * Employee create/edit popup with validate-as-you-type: letters are
 * stripped from the phone field the moment they are typed, and
 * email/phone errors appear inline before saving.
 */
function EmployeeFormModal({
  isOpen,
  editing,
  refData,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  editing: Employee | null;
  refData: ReferenceData;
  onClose: () => void;
  onSubmit: (values: {
    code: string;
    fullName: string;
    email?: string;
    phone?: string;
    departmentId?: string;
    positionId?: string;
    hiredAt?: number;
    status?: Employee["status"];
  }) => Promise<void>;
}) {
  const t = useT();
  const [values, setValues] = useState({
    code: "",
    fullName: "",
    email: "",
    phone: "",
    departmentId: "",
    positionId: "",
    hiredAt: today(),
    status: "active",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setValues({
      code: editing?.code ?? "",
      fullName: editing?.fullName ?? "",
      email: editing?.email ?? "",
      phone: editing?.phone ?? "",
      departmentId: editing?.departmentId ?? "",
      positionId: editing?.positionId ?? "",
      hiredAt: editing ? toDateInput(editing.hiredAt) : today(),
      status: editing?.status ?? "active",
    });
    setTouched({});
    setServerError(null);
    setBusy(false);
  }, [isOpen, editing]);

  const errors: Record<string, string> = {};
  if (!values.code.trim())
    errors.code = t(
      "Vui lòng nhập mã nhân viên.",
      "Employee code is required."
    );
  if (!values.fullName.trim())
    errors.fullName = t("Vui lòng nhập họ tên.", "Full name is required.");
  if (values.email && !EMAIL_RE.test(values.email.trim()))
    errors.email = t(
      "Địa chỉ email chưa đúng định dạng.",
      "Email address is not valid."
    );
  if (values.phone && !PHONE_RE.test(values.phone.trim()))
    errors.phone = t(
      "Số điện thoại phải gồm 10 số, bắt đầu bằng 0 (hoặc +84).",
      "Phone must be 10 digits starting with 0 (or +84)."
    );

  const set = (name: string, value: string) => {
    // Block letters in the phone field immediately, while typing.
    const next =
      name === "phone" ? value.replace(/[^0-9+]/g, "").slice(0, 12) : value;
    setValues(prev => ({ ...prev, [name]: next }));
    setTouched(prev => ({ ...prev, [name]: true }));
  };

  const fieldError = (name: string) =>
    touched[name] ? errors[name] : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      code: true,
      fullName: true,
      email: true,
      phone: true,
    });
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    setServerError(null);
    try {
      await onSubmit({
        code: values.code.trim(),
        fullName: values.fullName.trim(),
        email: values.email.trim() || undefined,
        phone: values.phone.trim() || undefined,
        departmentId: values.departmentId || undefined,
        positionId: values.positionId || undefined,
        hiredAt: toMs(values.hiredAt),
        status: editing ? (values.status as Employee["status"]) : undefined,
      });
      onClose();
    } catch (err) {
      setServerError(
        errText(err, t("Không lưu được nhân viên.", "Could not save employee."))
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      toggle={busy ? undefined : onClose}
      centered
      size="lg"
    >
      <ModalHeader toggle={busy ? undefined : onClose}>
        {editing
          ? t("Chỉnh sửa nhân viên", "Edit employee")
          : t("Thêm nhân viên", "Add employee")}
      </ModalHeader>
      <Form onSubmit={handleSubmit} noValidate>
        <ModalBody>
          {serverError && (
            <Alert color="danger" className="py-2">
              {serverError}
            </Alert>
          )}
          <Row>
            <Col md={4}>
              <FormGroup className="mb-3">
                <Label>
                  {t("Mã nhân viên", "Employee code")}{" "}
                  <span className="text-danger">*</span>
                </Label>
                <Input
                  value={values.code}
                  invalid={!!fieldError("code")}
                  disabled={busy}
                  onChange={e => set("code", e.target.value)}
                />
                {fieldError("code") && (
                  <FormFeedback>{fieldError("code")}</FormFeedback>
                )}
              </FormGroup>
            </Col>
            <Col md={8}>
              <FormGroup className="mb-3">
                <Label>
                  {t("Họ tên", "Full name")}{" "}
                  <span className="text-danger">*</span>
                </Label>
                <Input
                  value={values.fullName}
                  invalid={!!fieldError("fullName")}
                  disabled={busy}
                  onChange={e => set("fullName", e.target.value)}
                />
                {fieldError("fullName") && (
                  <FormFeedback>{fieldError("fullName")}</FormFeedback>
                )}
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup className="mb-3">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={values.email}
                  invalid={!!fieldError("email")}
                  disabled={busy}
                  placeholder="ten@congty.vn"
                  onChange={e => set("email", e.target.value)}
                />
                {fieldError("email") && (
                  <FormFeedback>{fieldError("email")}</FormFeedback>
                )}
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup className="mb-3">
                <Label>{t("Điện thoại", "Phone")}</Label>
                <Input
                  type="tel"
                  inputMode="tel"
                  value={values.phone}
                  invalid={!!fieldError("phone")}
                  disabled={busy}
                  placeholder="0901234567"
                  onChange={e => set("phone", e.target.value)}
                />
                {fieldError("phone") && (
                  <FormFeedback>{fieldError("phone")}</FormFeedback>
                )}
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-3">
                <Label>{t("Phòng ban", "Department")}</Label>
                <Input
                  type="select"
                  value={values.departmentId}
                  disabled={busy}
                  onChange={e => set("departmentId", e.target.value)}
                >
                  {departmentOptions(refData, t).map(o => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-3">
                <Label>{t("Chức danh", "Position")}</Label>
                <Input
                  type="select"
                  value={values.positionId}
                  disabled={busy}
                  onChange={e => set("positionId", e.target.value)}
                >
                  {positionOptions(refData, t).map(o => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-3">
                <Label>{t("Ngày vào làm", "Hire date")}</Label>
                <Input
                  type="date"
                  value={values.hiredAt}
                  disabled={busy}
                  onChange={e => set("hiredAt", e.target.value)}
                />
              </FormGroup>
            </Col>
            {editing && (
              <Col md={4}>
                <FormGroup className="mb-3">
                  <Label>{t("Trạng thái", "Status")}</Label>
                  <Input
                    type="select"
                    value={values.status}
                    disabled={busy}
                    onChange={e => set("status", e.target.value)}
                  >
                    <option value="active">
                      {t("Đang làm việc", "Active")}
                    </option>
                    <option value="terminated">
                      {t("Đã nghỉ việc", "Terminated")}
                    </option>
                  </Input>
                </FormGroup>
              </Col>
            )}
          </Row>
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={onClose} disabled={busy}>
            {t("Hủy", "Cancel")}
          </Button>
          <Button color="primary" type="submit" disabled={busy}>
            {busy ? <Spinner size="sm" /> : t("Lưu", "Save")}
          </Button>
        </ModalFooter>
      </Form>
    </Modal>
  );
}

const EmployeesView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [rows, setRows] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [detail, setDetail] = useState<Employee | null>(null);
  const [eligibility, setEligibility] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listEmployees(
        orgId,
        {
          search: search || undefined,
          status: (statusFilter || undefined) as Employee["status"] | undefined,
        },
        page,
        PAGE_SIZE
      );
      setRows(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(
        errText(e, t("Không tải được nhân viên.", "Could not load employees."))
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, search, statusFilter, page, t]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const checkEligibility = async (employee: Employee) => {
    try {
      const result = await getShiftEligibility(orgId, employee.id, today());
      const reasons: Record<string, string> = {
        "employee-not-active": t(
          "nhân viên không còn đang làm việc",
          "employee is not active"
        ),
        "no-active-contract": t(
          "không có hợp đồng đang hiệu lực",
          "no active contract"
        ),
        "on-approved-leave": t(
          "đang trong kỳ nghỉ đã duyệt",
          "on approved leave"
        ),
      };
      setEligibility(
        result.eligible
          ? t(
              `${employee.fullName}: đủ điều kiện xếp ca hôm nay.`,
              `${employee.fullName}: eligible for shifts today.`
            )
          : t(
              `${employee.fullName}: chưa đủ điều kiện xếp ca — ${result.reasons.map(r => reasons[r] ?? r).join("; ")}.`,
              `${employee.fullName}: not eligible for shifts — ${result.reasons.map(r => reasons[r] ?? r).join("; ")}.`
            )
      );
    } catch (e) {
      notifyError(
        e,
        t(
          "Không kiểm tra được điều kiện xếp ca.",
          "Could not check shift eligibility."
        )
      );
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      {eligibility && (
        <Alert
          color="info"
          className="py-2"
          toggle={() => setEligibility(null)}
        >
          {eligibility}
        </Alert>
      )}
      <CrudDataTable
        title={t("Nhân viên", "Employees")}
        rows={rows}
        rowKey={e => e.id}
        loading={loading}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t(
          "Tìm theo tên, mã, email…",
          "Search name, code, email…"
        )}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("Thêm nhân viên", "Add employee")}
        emptyTitle={t("Chưa có nhân viên nào", "No employees yet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 180 }}
            value={statusFilter}
            onChange={e => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("Mọi trạng thái", "All statuses")}</option>
            <option value="active">{t("Đang làm việc", "Active")}</option>
            <option value="terminated">
              {t("Đã nghỉ việc", "Terminated")}
            </option>
          </Input>
        }
        columns={[
          {
            key: "employee",
            header: t("Nhân viên", "Employee"),
            render: e => (
              <div className="d-flex align-items-center gap-2">
                <div className="avatar-xs flex-shrink-0">
                  <span className="avatar-title rounded-circle bg-primary-subtle text-primary fw-semibold">
                    {e.fullName.trim().charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <div className="fw-medium">{e.fullName}</div>
                  <div className="text-muted fs-12">{e.code}</div>
                </div>
              </div>
            ),
          },
          {
            key: "contact",
            header: t("Liên hệ", "Contact"),
            render: e => (
              <div>
                <div>{e.email ?? "—"}</div>
                <div className="text-muted fs-12">{e.phone ?? ""}</div>
              </div>
            ),
          },
          {
            key: "dept",
            header: t("Phòng ban / Chức danh", "Department / Position"),
            render: e => (
              <div>
                <div>{refData.departmentName(e.departmentId)}</div>
                <div className="text-muted fs-12">
                  {refData.positionTitle(e.positionId)}
                </div>
              </div>
            ),
          },
          {
            key: "hired",
            header: t("Ngày vào làm", "Hire date"),
            render: e => fmtDate(e.hiredAt),
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: e => (
              <StatusBadge
                color={e.status === "active" ? "success" : "secondary"}
              >
                {e.status === "active"
                  ? t("Đang làm việc", "Active")
                  : t("Đã nghỉ việc", "Terminated")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: e => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem chi tiết", "View details"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(e),
                  },
                  {
                    label: t("Chỉnh sửa", "Edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(e);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("Kiểm tra xếp ca", "Check shift eligibility"),
                    icon: "ri-calendar-check-fill",
                    onClick: () => void checkEligibility(e),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <EmployeeFormModal
        isOpen={formOpen}
        editing={editing}
        refData={refData}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateEmployee(orgId, editing.id, values);
            notifySuccess(t("Đã cập nhật nhân viên.", "Employee updated."));
          } else {
            await createEmployee(orgId, values);
            notifySuccess(t("Đã thêm nhân viên.", "Employee added."));
          }
          refData.reload();
          void load();
        }}
      />
      <DetailModal
        title={detail ? detail.fullName : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("Mã nhân viên", "Employee code"), detail.code],
                ["Email", detail.email ?? "—"],
                [t("Điện thoại", "Phone"), detail.phone ?? "—"],
                [
                  t("Phòng ban", "Department"),
                  refData.departmentName(detail.departmentId),
                ],
                [
                  t("Chức danh", "Position"),
                  refData.positionTitle(detail.positionId),
                ],
                [t("Ngày vào làm", "Hire date"), fmtDate(detail.hiredAt)],
                [
                  t("Trạng thái", "Status"),
                  detail.status === "active"
                    ? t("Đang làm việc", "Active")
                    : t("Đã nghỉ việc", "Terminated"),
                ],
                [t("Cập nhật lúc", "Updated"), fmtTime(detail.updatedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Contracts ──────────────────────────────────────────────────────────────
const ContractsView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [items, setItems] = useState<EmploymentContract[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<EmploymentContract | null>(null);
  const [ending, setEnding] = useState<EmploymentContract | null>(null);

  const contractType = (type: ContractType): string =>
    ({
      indefinite: t("Không xác định thời hạn", "Indefinite"),
      "fixed-term": t("Có thời hạn", "Fixed term"),
      probation: t("Thử việc", "Probation"),
      seasonal: t("Thời vụ", "Seasonal"),
    })[type];

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listContracts(orgId));
    } catch (e) {
      setError(
        errText(e, t("Không tải được hợp đồng.", "Could not load contracts."))
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      items.filter(c =>
        includes(
          `${refData.employeeName(c.employeeId)} ${contractType(c.type)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, refData.employees]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const fields: CrudField[] = [
    {
      name: "employeeId",
      label: t("Nhân viên", "Employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "type",
      label: t("Loại hợp đồng", "Contract type"),
      type: "select",
      col: 6,
      options: (
        ["indefinite", "fixed-term", "probation", "seasonal"] as ContractType[]
      ).map(type => ({ value: type, label: contractType(type) })),
    },
    {
      name: "baseSalary",
      label: t("Lương cơ bản (VNĐ/tháng)", "Base salary (VND/month)"),
      type: "number",
      required: true,
      min: 0,
      col: 4,
    },
    {
      name: "allowances",
      label: t("Phụ cấp (VNĐ/tháng)", "Allowances (VND/month)"),
      type: "number",
      min: 0,
      col: 4,
    },
    {
      name: "overtimeRatePerHour",
      label: t("Đơn giá tăng ca / giờ", "Overtime rate / hour"),
      type: "number",
      min: 0,
      col: 4,
    },
    {
      name: "startDate",
      label: t("Ngày bắt đầu", "Start date"),
      type: "date",
      col: 6,
    },
    {
      name: "endDate",
      label: t("Ngày kết thúc (nếu có)", "End date (optional)"),
      type: "date",
      col: 6,
      validate: (value, values) =>
        value && str(values.startDate) && value < str(values.startDate)
          ? t(
              "Ngày kết thúc không được trước ngày bắt đầu.",
              "End date must not be before start date."
            )
          : null,
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Hợp đồng lao động", "Employment contracts")}
        rows={pageRows}
        rowKey={c => c.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm theo nhân viên…", "Search by employee…")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Thêm hợp đồng", "Add contract")}
        emptyTitle={t("Chưa có hợp đồng nào", "No contracts yet")}
        onRowClick={setDetail}
        columns={[
          {
            key: "employee",
            header: t("Nhân viên", "Employee"),
            render: c => refData.employeeName(c.employeeId),
          },
          {
            key: "type",
            header: t("Loại hợp đồng", "Type"),
            render: c => contractType(c.type),
          },
          {
            key: "salary",
            header: t("Lương cơ bản", "Base salary"),
            render: c => fmtVnd(c.baseSalary),
          },
          {
            key: "allowances",
            header: t("Phụ cấp", "Allowances"),
            render: c => fmtVnd(c.allowances),
          },
          {
            key: "term",
            header: t("Thời hạn", "Term"),
            render: c =>
              `${fmtDate(c.startDate)} — ${c.endDate ? fmtDate(c.endDate) : "…"}`,
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: c => (
              <StatusBadge
                color={c.status === "active" ? "success" : "secondary"}
              >
                {c.status === "active"
                  ? t("Đang hiệu lực", "Active")
                  : t("Đã kết thúc", "Ended")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem chi tiết", "View details"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(c),
                  },
                  {
                    label: t("Kết thúc hợp đồng", "End contract"),
                    icon: "ri-close-circle-fill",
                    color: "danger",
                    hidden: c.status !== "active",
                    onClick: () => setEnding(c),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Thêm hợp đồng lao động", "Add employment contract")}
        fields={fields}
        initialValues={{
          employeeId: "",
          type: "indefinite",
          baseSalary: "",
          allowances: "0",
          overtimeRatePerHour: "",
          startDate: today(),
          endDate: "",
        }}
        size="lg"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createContract(orgId, {
            employeeId: str(values.employeeId),
            type: str(values.type) as ContractType,
            baseSalary: num(values.baseSalary),
            allowances: num(values.allowances),
            overtimeRatePerHour: str(values.overtimeRatePerHour)
              ? num(values.overtimeRatePerHour)
              : undefined,
            startDate: toMs(str(values.startDate)),
            endDate: toMs(str(values.endDate)),
          });
          notifySuccess(t("Đã tạo hợp đồng.", "Contract created."));
          void load();
        }}
      />
      <DeleteConfirmModal
        isOpen={ending !== null}
        title={t("Kết thúc hợp đồng?", "End this contract?")}
        confirmLabel={t("Kết thúc", "End contract")}
        message={
          ending
            ? t(
                `Hợp đồng của ${refData.employeeName(ending.employeeId)} sẽ chuyển sang đã kết thúc.`,
                `The contract of ${refData.employeeName(ending.employeeId)} will be marked ended.`
              )
            : ""
        }
        onClose={() => setEnding(null)}
        onConfirm={async () => {
          if (!ending) return;
          await endContract(orgId, ending.id);
          notifySuccess(t("Đã kết thúc hợp đồng.", "Contract ended."));
          void load();
        }}
      />
      <DetailModal
        title={detail ? refData.employeeName(detail.employeeId) : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("Loại hợp đồng", "Type"), contractType(detail.type)],
                [t("Lương cơ bản", "Base salary"), fmtVnd(detail.baseSalary)],
                [t("Phụ cấp", "Allowances"), fmtVnd(detail.allowances)],
                [
                  t("Đơn giá tăng ca / giờ", "Overtime rate / hour"),
                  detail.overtimeRatePerHour
                    ? fmtVnd(detail.overtimeRatePerHour)
                    : "—",
                ],
                [t("Ngày bắt đầu", "Start date"), fmtDate(detail.startDate)],
                [
                  t("Ngày kết thúc", "End date"),
                  detail.endDate ? fmtDate(detail.endDate) : "—",
                ],
                [
                  t("Trạng thái", "Status"),
                  detail.status === "active"
                    ? t("Đang hiệu lực", "Active")
                    : t("Đã kết thúc", "Ended"),
                ],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Attendance ─────────────────────────────────────────────────────────────
const AttendanceView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [items, setItems] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(
        await listAttendance(
          orgId,
          dateFilter ? { from: dateFilter, to: dateFilter } : {}
        )
      );
    } catch (e) {
      setError(
        errText(e, t("Không tải được chấm công.", "Could not load attendance."))
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, dateFilter, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      items.filter(r =>
        includes(`${refData.employeeName(r.employeeId)} ${r.date}`, search)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, refData.employees]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const todayCount = items.filter(r => r.date === today()).length;
  const totalMinutes = items.reduce((sum, r) => sum + r.workedMinutes, 0);

  const fields: CrudField[] = [
    {
      name: "employeeId",
      label: t("Nhân viên", "Employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "date",
      label: t("Ngày", "Date"),
      type: "date",
      required: true,
      col: 3,
    },
    {
      name: "kind",
      label: t("Loại chấm công", "Punch type"),
      type: "select",
      col: 3,
      options: [
        { value: "in", label: t("Vào ca", "Check in") },
        { value: "out", label: t("Ra ca", "Check out") },
      ],
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <Col md={4}>
          <Card className="h-100">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12">
                {t("Bản ghi hôm nay", "Records today")}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2">
                {todayCount.toLocaleString("vi-VN")}
              </h4>
            </CardBody>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="h-100">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12">
                {t(
                  "Tổng giờ làm (danh sách hiện tại)",
                  "Worked hours (current list)"
                )}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2">
                {(totalMinutes / 60).toLocaleString("vi-VN", {
                  maximumFractionDigits: 1,
                })}{" "}
                {t("giờ", "hours")}
              </h4>
            </CardBody>
          </Card>
        </Col>
      </Row>
      <CrudDataTable
        title={t("Chấm công", "Attendance")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm theo nhân viên…", "Search by employee…")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Ghi chấm công", "Record punch")}
        emptyTitle={t(
          "Chưa có bản ghi chấm công nào",
          "No attendance records yet"
        )}
        toolbar={
          <Input
            type="date"
            style={{ width: 170 }}
            value={dateFilter}
            aria-label={t("Lọc theo ngày", "Filter by date")}
            onChange={e => setDateFilter(e.target.value)}
          />
        }
        columns={[
          {
            key: "date",
            header: t("Ngày", "Date"),
            render: r => r.date,
          },
          {
            key: "employee",
            header: t("Nhân viên", "Employee"),
            render: r => refData.employeeName(r.employeeId),
          },
          {
            key: "in",
            header: t("Giờ vào", "Check in"),
            render: r => (r.checkInAt ? fmtTime(r.checkInAt) : "—"),
          },
          {
            key: "out",
            header: t("Giờ ra", "Check out"),
            render: r => (r.checkOutAt ? fmtTime(r.checkOutAt) : "—"),
          },
          {
            key: "worked",
            header: t("Thời gian làm việc", "Worked"),
            render: r =>
              r.workedMinutes > 0
                ? t(
                    `${Math.floor(r.workedMinutes / 60)} giờ ${r.workedMinutes % 60} phút`,
                    `${Math.floor(r.workedMinutes / 60)}h ${r.workedMinutes % 60}m`
                  )
                : "—",
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: r => (
              <StatusBadge
                color={
                  r.checkOutAt ? "success" : r.checkInAt ? "info" : "secondary"
                }
              >
                {r.checkOutAt
                  ? t("Đã ra ca", "Checked out")
                  : r.checkInAt
                    ? t("Đang trong ca", "On shift")
                    : t("Chưa chấm công", "No punch")}
              </StatusBadge>
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Ghi chấm công", "Record punch")}
        fields={fields}
        initialValues={{ employeeId: "", date: today(), kind: "in" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            employeeId: str(values.employeeId),
            date: str(values.date),
          };
          if (str(values.kind) === "out") {
            await checkOut(orgId, body);
            notifySuccess(t("Đã ghi nhận giờ ra.", "Check-out recorded."));
          } else {
            await checkIn(orgId, body);
            notifySuccess(t("Đã ghi nhận giờ vào.", "Check-in recorded."));
          }
          void load();
        }}
      />
    </React.Fragment>
  );
};

// ── Leave requests ─────────────────────────────────────────────────────────
const LeaveView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [items, setItems] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<LeaveRequest | null>(null);

  const leaveType = (type: LeaveType): string =>
    ({
      annual: t("Nghỉ phép năm", "Annual leave"),
      sick: t("Nghỉ ốm", "Sick leave"),
      unpaid: t("Nghỉ không lương", "Unpaid leave"),
      other: t("Khác", "Other"),
    })[type];

  const leaveStatus = (
    status: LeaveRequest["status"]
  ): { label: string; color: CrudBadgeColor } =>
    ({
      draft: { label: t("Chờ duyệt", "Pending"), color: "warning" as const },
      approved: { label: t("Đã duyệt", "Approved"), color: "success" as const },
      rejected: {
        label: t("Đã từ chối", "Rejected"),
        color: "danger" as const,
      },
      cancelled: {
        label: t("Đã huỷ", "Cancelled"),
        color: "secondary" as const,
      },
    })[status];

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listLeaveRequests(
        orgId,
        {
          status: (statusFilter || undefined) as
            | LeaveRequest["status"]
            | undefined,
        },
        1,
        200
      );
      setItems(result.items);
    } catch (e) {
      setError(
        errText(
          e,
          t("Không tải được đơn nghỉ phép.", "Could not load leave requests.")
        )
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      items.filter(l =>
        includes(
          `${refData.employeeName(l.employeeId)} ${leaveType(l.type)} ${l.reason ?? ""}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, refData.employees]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const decide = async (
    leave: LeaveRequest,
    decision: "approved" | "rejected"
  ) => {
    try {
      await decideLeaveRequest(orgId, leave.id, decision);
      notifySuccess(
        decision === "approved"
          ? t("Đã duyệt đơn nghỉ.", "Leave approved.")
          : t("Đã từ chối đơn nghỉ.", "Leave rejected.")
      );
      void load();
    } catch (e) {
      notifyError(
        e,
        t("Không xử lý được đơn nghỉ.", "Could not process the leave request.")
      );
    }
  };

  const fields: CrudField[] = [
    {
      name: "employeeId",
      label: t("Nhân viên", "Employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "type",
      label: t("Loại nghỉ", "Leave type"),
      type: "select",
      col: 6,
      options: (["annual", "sick", "unpaid", "other"] as LeaveType[]).map(
        type => ({ value: type, label: leaveType(type) })
      ),
    },
    {
      name: "startDate",
      label: t("Từ ngày", "From"),
      type: "date",
      required: true,
      col: 6,
    },
    {
      name: "endDate",
      label: t("Đến ngày", "To"),
      type: "date",
      required: true,
      col: 6,
      validate: (value, values) =>
        value && str(values.startDate) && value < str(values.startDate)
          ? t(
              "Ngày kết thúc không được trước ngày bắt đầu.",
              "End date must not be before start date."
            )
          : null,
    },
    { name: "reason", label: t("Lý do", "Reason"), type: "textarea" },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Đơn nghỉ phép", "Leave requests")}
        rows={pageRows}
        rowKey={l => l.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t(
          "Tìm theo nhân viên, lý do…",
          "Search employee, reason…"
        )}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Tạo đơn nghỉ", "New leave request")}
        emptyTitle={t("Chưa có đơn nghỉ nào", "No leave requests yet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 180 }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="">{t("Mọi trạng thái", "All statuses")}</option>
            <option value="draft">{t("Chờ duyệt", "Pending")}</option>
            <option value="approved">{t("Đã duyệt", "Approved")}</option>
            <option value="rejected">{t("Đã từ chối", "Rejected")}</option>
            <option value="cancelled">{t("Đã huỷ", "Cancelled")}</option>
          </Input>
        }
        columns={[
          {
            key: "employee",
            header: t("Nhân viên", "Employee"),
            render: l => refData.employeeName(l.employeeId),
          },
          {
            key: "type",
            header: t("Loại nghỉ", "Type"),
            render: l => leaveType(l.type),
          },
          {
            key: "range",
            header: t("Thời gian", "Period"),
            render: l => `${l.startDate} — ${l.endDate}`,
          },
          {
            key: "days",
            header: t("Số ngày", "Days"),
            render: l => l.days,
          },
          {
            key: "paid",
            header: t("Có lương", "Paid"),
            render: l => (l.paid ? t("Có", "Yes") : t("Không", "No")),
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: l => {
              const s = leaveStatus(l.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "actions",
            header: "",
            render: l => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem chi tiết", "View details"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(l),
                  },
                  {
                    label: t("Duyệt đơn", "Approve"),
                    icon: "ri-check-fill",
                    color: "success",
                    hidden: l.status !== "draft",
                    onClick: () => void decide(l, "approved"),
                  },
                  {
                    label: t("Từ chối", "Reject"),
                    icon: "ri-close-fill",
                    color: "danger",
                    hidden: l.status !== "draft",
                    onClick: () => void decide(l, "rejected"),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Tạo đơn nghỉ phép", "New leave request")}
        fields={fields}
        initialValues={{
          employeeId: "",
          type: "annual",
          startDate: today(),
          endDate: today(),
          reason: "",
        }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createLeaveRequest(orgId, {
            employeeId: str(values.employeeId),
            type: str(values.type) as LeaveType,
            startDate: str(values.startDate),
            endDate: str(values.endDate),
            reason: str(values.reason) || undefined,
          });
          notifySuccess(
            t(
              "Đã tạo đơn nghỉ, đang chờ duyệt.",
              "Leave request created, awaiting approval."
            )
          );
          void load();
        }}
      />
      <DetailModal
        title={detail ? refData.employeeName(detail.employeeId) : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("Loại nghỉ", "Type"), leaveType(detail.type)],
                [
                  t("Thời gian", "Period"),
                  `${detail.startDate} — ${detail.endDate} (${detail.days} ${t("ngày", "days")})`,
                ],
                [
                  t("Có lương", "Paid"),
                  detail.paid ? t("Có", "Yes") : t("Không", "No"),
                ],
                [t("Lý do", "Reason"), detail.reason ?? "—"],
                [t("Trạng thái", "Status"), leaveStatus(detail.status).label],
                [
                  t("Xử lý lúc", "Decided"),
                  detail.decidedAt ? fmtTime(detail.decidedAt) : "—",
                ],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Payroll runs + payslips ────────────────────────────────────────────────
const PayrollView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<PayrollRun | null>(null);
  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [payslipDetail, setPayslipDetail] = useState<Payslip | null>(null);

  const runStatus = (
    status: PayrollRun["status"]
  ): { label: string; color: CrudBadgeColor } =>
    ({
      draft: { label: t("Nháp", "Draft"), color: "warning" as const },
      posted: { label: t("Đã ghi sổ", "Posted"), color: "info" as const },
      paid: { label: t("Đã chi trả", "Paid"), color: "success" as const },
    })[status];

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRuns(await listPayrollRuns(orgId));
    } catch (e) {
      setError(
        errText(
          e,
          t("Không tải được kỳ lương.", "Could not load payroll runs.")
        )
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openRun = async (run: PayrollRun) => {
    setSelected(run);
    try {
      setPayslips(await listPayslips(orgId, run.id));
    } catch (e) {
      notifyError(
        e,
        t("Không tải được phiếu lương.", "Could not load payslips.")
      );
    }
  };

  const act = async (fn: () => Promise<PayrollRun>, ok: string) => {
    try {
      const run = await fn();
      notifySuccess(ok);
      setSelected(run);
      setPayslips(run.payslips);
      void load();
    } catch (e) {
      notifyError(
        e,
        t("Thao tác kỳ lương thất bại.", "Payroll action failed.")
      );
    }
  };

  const filtered = useMemo(
    () => runs.filter(r => includes(r.period, search)),
    [runs, search]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const fields: CrudField[] = [
    {
      name: "period",
      label: t("Kỳ lương (tháng-năm)", "Payroll period (YYYY-MM)"),
      required: true,
      col: 6,
      placeholder: currentPeriod(),
      pattern: /^\d{4}-(0[1-9]|1[0-2])$/,
      patternMessage: t(
        "Kỳ lương phải theo dạng năm-tháng, ví dụ 2026-12.",
        "Period must look like 2026-12."
      ),
    },
    {
      name: "workingDays",
      label: t("Số ngày công chuẩn", "Standard working days"),
      type: "number",
      min: 1,
      max: 31,
      col: 6,
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Kỳ lương", "Payroll runs")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm theo kỳ lương…", "Search by period…")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Tạo kỳ lương", "New payroll run")}
        emptyTitle={t("Chưa có kỳ lương nào", "No payroll runs yet")}
        onRowClick={r => void openRun(r)}
        selectedKey={selected?.id}
        columns={[
          {
            key: "period",
            header: t("Kỳ lương", "Period"),
            render: r => <span className="fw-medium">{r.period}</span>,
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: r => {
              const s = runStatus(r.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "employees",
            header: t("Nhân viên", "Employees"),
            render: r => r.totals.employeeCount,
          },
          {
            key: "gross",
            header: t("Tổng thu nhập", "Gross total"),
            render: r => fmtVnd(r.totals.grossTotal),
          },
          {
            key: "insurance",
            header: t("Bảo hiểm (NLĐ)", "Insurance (employee)"),
            render: r => fmtVnd(r.totals.employeeInsuranceTotal),
          },
          {
            key: "tax",
            header: t("Thuế TNCN", "Income tax"),
            render: r => fmtVnd(r.totals.incomeTaxTotal),
          },
          {
            key: "net",
            header: t("Tổng thực lĩnh", "Net total"),
            render: r => <strong>{fmtVnd(r.totals.netTotal)}</strong>,
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem phiếu lương", "View payslips"),
                    icon: "ri-eye-fill",
                    onClick: () => void openRun(r),
                  },
                  {
                    label: t(
                      "Gộp hoa hồng bán hàng",
                      "Include sales commission"
                    ),
                    icon: "ri-hand-coin-fill",
                    hidden: r.status !== "draft",
                    onClick: () =>
                      void act(
                        async () => (await includeCommissions(orgId, r.id)).run,
                        t(
                          "Đã gộp hoa hồng vào kỳ lương.",
                          "Commission included in payroll."
                        )
                      ),
                  },
                  {
                    label: t("Ghi sổ kế toán", "Post to accounting"),
                    icon: "ri-book-open-fill",
                    hidden: r.status !== "draft",
                    onClick: () =>
                      void act(
                        () => postPayrollRun(orgId, r.id),
                        t("Đã ghi sổ kỳ lương.", "Payroll run posted.")
                      ),
                  },
                  {
                    label: t("Chi trả lương", "Pay salaries"),
                    icon: "ri-money-dollar-circle-fill",
                    color: "success",
                    hidden: r.status !== "posted",
                    onClick: () =>
                      void act(
                        () => payPayrollRun(orgId, r.id),
                        t("Đã chi trả kỳ lương.", "Payroll run paid.")
                      ),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {selected && (
        <CrudDataTable
          title={t(
            `Phiếu lương kỳ ${selected.period}`,
            `Payslips for ${selected.period}`
          )}
          rows={payslips}
          rowKey={s => s.id}
          total={payslips.length}
          pageSize={Math.max(payslips.length, 1)}
          emptyTitle={t(
            "Kỳ lương chưa có phiếu lương",
            "No payslips in this run"
          )}
          onRowClick={setPayslipDetail}
          columns={[
            {
              key: "employee",
              header: t("Nhân viên", "Employee"),
              render: s => refData.employeeName(s.employeeId),
            },
            {
              key: "base",
              header: t("Lương cơ bản", "Base salary"),
              render: s => fmtVnd(s.baseSalary),
            },
            {
              key: "overtime",
              header: t("Tăng ca", "Overtime"),
              render: s => fmtVnd(s.overtimePay),
            },
            {
              key: "commission",
              header: t("Hoa hồng", "Commission"),
              render: s => fmtVnd(s.commission),
            },
            {
              key: "gross",
              header: t("Thu nhập", "Gross"),
              render: s => fmtVnd(s.grossPay),
            },
            {
              key: "insurance",
              header: t("Bảo hiểm (NLĐ)", "Insurance"),
              render: s => fmtVnd(s.employeeInsuranceTotal),
            },
            {
              key: "tax",
              header: t("Thuế TNCN", "Income tax"),
              render: s => fmtVnd(s.incomeTax),
            },
            {
              key: "net",
              header: t("Thực lĩnh", "Net pay"),
              render: s => <strong>{fmtVnd(s.netPay)}</strong>,
            },
          ]}
        />
      )}
      <CrudFormModal
        isOpen={formOpen}
        title={t("Tạo kỳ lương", "New payroll run")}
        fields={fields}
        initialValues={{ period: currentPeriod(), workingDays: "26" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const run = await createPayrollRun(orgId, {
            period: str(values.period),
            workingDays: num(values.workingDays) || undefined,
          });
          notifySuccess(
            t(
              `Đã tạo kỳ lương ${run.period} cho ${run.totals.employeeCount} nhân viên.`,
              `Payroll run ${run.period} created for ${run.totals.employeeCount} employees.`
            )
          );
          setSelected(run);
          setPayslips(run.payslips);
          void load();
        }}
      />
      <DetailModal
        title={
          payslipDetail ? refData.employeeName(payslipDetail.employeeId) : null
        }
        onClose={() => setPayslipDetail(null)}
        rows={
          payslipDetail
            ? [
                [t("Kỳ lương", "Period"), payslipDetail.period],
                [
                  t("Lương cơ bản", "Base salary"),
                  fmtVnd(payslipDetail.baseSalary),
                ],
                [t("Phụ cấp", "Allowances"), fmtVnd(payslipDetail.allowances)],
                [
                  t("Tăng ca", "Overtime"),
                  `${payslipDetail.overtimeHours} ${t("giờ", "hours")} · ${fmtVnd(payslipDetail.overtimePay)}`,
                ],
                [t("Hoa hồng", "Commission"), fmtVnd(payslipDetail.commission)],
                [
                  t("Khấu trừ nghỉ không lương", "Unpaid leave deduction"),
                  fmtVnd(payslipDetail.unpaidLeaveDeduction),
                ],
                [
                  t("Tổng thu nhập", "Gross pay"),
                  fmtVnd(payslipDetail.grossPay),
                ],
                [
                  t("Bảo hiểm xã hội (NLĐ)", "Social insurance"),
                  fmtVnd(payslipDetail.employeeSocial),
                ],
                [
                  t("Bảo hiểm y tế (NLĐ)", "Health insurance"),
                  fmtVnd(payslipDetail.employeeHealth),
                ],
                [
                  t("Bảo hiểm thất nghiệp (NLĐ)", "Unemployment insurance"),
                  fmtVnd(payslipDetail.employeeUnemployment),
                ],
                [t("Thuế TNCN", "Income tax"), fmtVnd(payslipDetail.incomeTax)],
                [
                  t("Khấu trừ khác", "Other deductions"),
                  fmtVnd(payslipDetail.otherDeductions),
                ],
                [
                  t("Thực lĩnh", "Net pay"),
                  <strong key="net">{fmtVnd(payslipDetail.netPay)}</strong>,
                ],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Departments ────────────────────────────────────────────────────────────
const DepartmentsView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);

  const filtered = useMemo(
    () =>
      refData.departments.filter(d => includes(`${d.code} ${d.name}`, search)),
    [refData.departments, search]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const fields: CrudField[] = [
    {
      name: "code",
      label: t("Mã phòng ban", "Department code"),
      required: true,
      col: 4,
      disabled: editing !== null,
    },
    {
      name: "name",
      label: t("Tên phòng ban", "Department name"),
      required: true,
      col: 8,
    },
    {
      name: "parentId",
      label: t("Phòng ban cha", "Parent department"),
      type: "select",
      options: departmentOptions(
        {
          ...refData,
          departments: refData.departments.filter(d => d.id !== editing?.id),
        },
        t
      ),
    },
  ];

  return (
    <React.Fragment>
      <CrudDataTable
        title={t("Phòng ban", "Departments")}
        rows={pageRows}
        rowKey={d => d.id}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm phòng ban…", "Search departments…")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("Thêm phòng ban", "Add department")}
        emptyTitle={t("Chưa có phòng ban nào", "No departments yet")}
        columns={[
          { key: "code", header: t("Mã", "Code"), render: d => d.code },
          {
            key: "name",
            header: t("Tên phòng ban", "Name"),
            render: d => <span className="fw-medium">{d.name}</span>,
          },
          {
            key: "parent",
            header: t("Phòng ban cha", "Parent"),
            render: d => refData.departmentName(d.parentId),
          },
          {
            key: "headcount",
            header: t("Nhân viên", "Employees"),
            render: d =>
              refData.employees.filter(e => e.departmentId === d.id).length,
          },
          {
            key: "updated",
            header: t("Cập nhật", "Updated"),
            render: d => fmtTime(d.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: d => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Chỉnh sửa", "Edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(d);
                      setFormOpen(true);
                    },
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
            ? t("Chỉnh sửa phòng ban", "Edit department")
            : t("Thêm phòng ban", "Add department")
        }
        fields={fields}
        initialValues={{
          code: editing?.code ?? "",
          name: editing?.name ?? "",
          parentId: editing?.parentId ?? "",
        }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateDepartment(orgId, editing.id, {
              name: str(values.name),
              parentId: str(values.parentId) || undefined,
            });
            notifySuccess(t("Đã cập nhật phòng ban.", "Department updated."));
          } else {
            await createDepartment(orgId, {
              code: str(values.code),
              name: str(values.name),
              parentId: str(values.parentId) || undefined,
            });
            notifySuccess(t("Đã thêm phòng ban.", "Department added."));
          }
          refData.reload();
        }}
      />
    </React.Fragment>
  );
};

// ── Positions ──────────────────────────────────────────────────────────────
const PositionsView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const filtered = useMemo(
    () =>
      refData.positions.filter(p =>
        includes(
          `${p.code} ${p.title} ${refData.departmentName(p.departmentId)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refData.positions, refData.departments, search]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const fields: CrudField[] = [
    {
      name: "code",
      label: t("Mã chức danh", "Position code"),
      required: true,
      col: 4,
    },
    {
      name: "title",
      label: t("Tên chức danh", "Position title"),
      required: true,
      col: 8,
    },
    {
      name: "departmentId",
      label: t("Phòng ban", "Department"),
      type: "select",
      options: departmentOptions(refData, t),
    },
  ];

  return (
    <React.Fragment>
      <CrudDataTable
        title={t("Chức danh", "Positions")}
        rows={pageRows}
        rowKey={p => p.id}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm chức danh…", "Search positions…")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Thêm chức danh", "Add position")}
        emptyTitle={t("Chưa có chức danh nào", "No positions yet")}
        columns={[
          { key: "code", header: t("Mã", "Code"), render: p => p.code },
          {
            key: "title",
            header: t("Chức danh", "Title"),
            render: p => <span className="fw-medium">{p.title}</span>,
          },
          {
            key: "dept",
            header: t("Phòng ban", "Department"),
            render: p => refData.departmentName(p.departmentId),
          },
          {
            key: "headcount",
            header: t("Nhân viên", "Employees"),
            render: p =>
              refData.employees.filter(e => e.positionId === p.id).length,
          },
          {
            key: "updated",
            header: t("Cập nhật", "Updated"),
            render: p => fmtTime(p.updatedAt),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Thêm chức danh", "Add position")}
        fields={fields}
        initialValues={{ code: "", title: "", departmentId: "" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createPosition(orgId, {
            code: str(values.code),
            title: str(values.title),
            departmentId: str(values.departmentId) || undefined,
          });
          notifySuccess(t("Đã thêm chức danh.", "Position added."));
          refData.reload();
        }}
      />
    </React.Fragment>
  );
};

// ── Job postings ───────────────────────────────────────────────────────────
const JobPostingsView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [items, setItems] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<JobPosting | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listJobPostings(orgId));
    } catch (e) {
      setError(
        errText(
          e,
          t("Không tải được tin tuyển dụng.", "Could not load job postings.")
        )
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      items.filter(p =>
        includes(
          `${p.code} ${p.title} ${refData.departmentName(p.departmentId)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, refData.departments]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const fields: CrudField[] = [
    {
      name: "code",
      label: t("Mã tin", "Posting code"),
      required: true,
      col: 4,
      disabled: editing !== null,
    },
    {
      name: "title",
      label: t("Vị trí tuyển", "Job title"),
      required: true,
      col: 8,
    },
    {
      name: "departmentId",
      label: t("Phòng ban", "Department"),
      type: "select",
      col: 4,
      disabled: editing !== null,
      options: departmentOptions(refData, t),
    },
    {
      name: "positionId",
      label: t("Chức danh", "Position"),
      type: "select",
      col: 4,
      disabled: editing !== null,
      options: positionOptions(refData, t),
    },
    {
      name: "openings",
      label: t("Số lượng tuyển", "Openings"),
      type: "number",
      min: 1,
      col: 4,
    },
  ];

  const toggle = async (posting: JobPosting) => {
    try {
      await updateJobPosting(orgId, posting.id, {
        status: posting.status === "open" ? "closed" : "open",
      });
      notifySuccess(
        t("Đã cập nhật trạng thái tin tuyển dụng.", "Posting status updated.")
      );
      void load();
    } catch (e) {
      notifyError(
        e,
        t(
          "Không cập nhật được tin tuyển dụng.",
          "Could not update the posting."
        )
      );
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Tin tuyển dụng", "Job postings")}
        rows={pageRows}
        rowKey={p => p.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm tin tuyển dụng…", "Search postings…")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("Đăng tin tuyển dụng", "New posting")}
        emptyTitle={t("Chưa có tin tuyển dụng nào", "No job postings yet")}
        columns={[
          { key: "code", header: t("Mã", "Code"), render: p => p.code },
          {
            key: "title",
            header: t("Vị trí tuyển", "Job title"),
            render: p => <span className="fw-medium">{p.title}</span>,
          },
          {
            key: "dept",
            header: t("Phòng ban / Chức danh", "Department / Position"),
            render: p => (
              <div>
                <div>{refData.departmentName(p.departmentId)}</div>
                <div className="text-muted fs-12">
                  {refData.positionTitle(p.positionId)}
                </div>
              </div>
            ),
          },
          {
            key: "openings",
            header: t("Số lượng", "Openings"),
            render: p => p.openings,
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: p => (
              <StatusBadge
                color={p.status === "open" ? "success" : "secondary"}
              >
                {p.status === "open"
                  ? t("Đang tuyển", "Open")
                  : t("Đã đóng", "Closed")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Chỉnh sửa", "Edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(p);
                      setFormOpen(true);
                    },
                  },
                  {
                    label:
                      p.status === "open"
                        ? t("Đóng tin", "Close posting")
                        : t("Mở lại tin", "Reopen posting"),
                    icon:
                      p.status === "open"
                        ? "ri-close-circle-fill"
                        : "ri-checkbox-circle-fill",
                    onClick: () => void toggle(p),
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
            ? t("Chỉnh sửa tin tuyển dụng", "Edit job posting")
            : t("Đăng tin tuyển dụng", "New job posting")
        }
        fields={fields}
        initialValues={{
          code: editing?.code ?? "",
          title: editing?.title ?? "",
          departmentId: editing?.departmentId ?? "",
          positionId: editing?.positionId ?? "",
          openings: String(editing?.openings ?? 1),
        }}
        size="lg"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateJobPosting(orgId, editing.id, {
              title: str(values.title),
              openings: num(values.openings) || 1,
            });
            notifySuccess(t("Đã cập nhật tin tuyển dụng.", "Posting updated."));
          } else {
            await createJobPosting(orgId, {
              code: str(values.code),
              title: str(values.title),
              departmentId: str(values.departmentId) || undefined,
              positionId: str(values.positionId) || undefined,
              openings: num(values.openings) || 1,
            });
            notifySuccess(t("Đã đăng tin tuyển dụng.", "Posting published."));
          }
          void load();
        }}
      />
    </React.Fragment>
  );
};

// ── Candidates ─────────────────────────────────────────────────────────────
const CandidatesView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const [items, setItems] = useState<Candidate[]>([]);
  const [postings, setPostings] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<Candidate | null>(null);
  const [moving, setMoving] = useState<Candidate | null>(null);

  const stageLabel = (stage: CandidateStage): string =>
    ({
      applied: t("Đã ứng tuyển", "Applied"),
      screening: t("Sàng lọc", "Screening"),
      interview: t("Phỏng vấn", "Interview"),
      offer: t("Đề xuất nhận việc", "Offer"),
      hired: t("Đã tuyển", "Hired"),
      rejected: t("Đã loại", "Rejected"),
    })[stage];

  const stageColor = (stage: CandidateStage): CrudBadgeColor =>
    stage === "hired"
      ? "success"
      : stage === "rejected"
        ? "danger"
        : stage === "offer"
          ? "primary"
          : "info";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [candidatePage, postingList] = await Promise.all([
        listCandidates(
          orgId,
          {
            stage: (stageFilter || undefined) as CandidateStage | undefined,
          },
          1,
          200
        ),
        listJobPostings(orgId),
      ]);
      setItems(candidatePage.items);
      setPostings(postingList);
    } catch (e) {
      setError(
        errText(e, t("Không tải được ứng viên.", "Could not load candidates."))
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, stageFilter, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const postingTitle = (id: string) =>
    postings.find(p => p.id === id)?.title ??
    t("Tin tuyển dụng", "Job posting");

  const filtered = useMemo(
    () =>
      items.filter(c =>
        includes(
          `${c.fullName} ${c.email ?? ""} ${c.phone ?? ""} ${postingTitle(c.postingId)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, postings]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const convert = async (candidate: Candidate) => {
    try {
      const employee = await convertCandidateToEmployee(
        orgId,
        candidate.id,
        {}
      );
      notifySuccess(
        t(
          `Đã chuyển ứng viên thành nhân viên ${employee.code} — ${employee.fullName}.`,
          `Candidate converted to employee ${employee.code} — ${employee.fullName}.`
        )
      );
      refData.reload();
      void load();
    } catch (e) {
      notifyError(
        e,
        t(
          "Không chuyển được ứng viên thành nhân viên.",
          "Could not convert the candidate."
        )
      );
    }
  };

  const fields: CrudField[] = [
    {
      name: "postingId",
      label: t("Tin tuyển dụng", "Job posting"),
      type: "select",
      required: true,
      options: [
        {
          value: "",
          label: t("— Chọn tin tuyển dụng —", "— Select posting —"),
        },
        ...postings.map(p => ({
          value: p.id,
          label: `${p.title} (${p.code})`,
        })),
      ],
    },
    {
      name: "fullName",
      label: t("Họ tên ứng viên", "Candidate name"),
      required: true,
      col: 6,
    },
    { name: "email", label: "Email", type: "email", col: 6 },
    {
      name: "phone",
      label: t("Điện thoại", "Phone"),
      type: "tel",
      col: 6,
      pattern: PHONE_RE,
      patternMessage: t(
        "Số điện thoại phải gồm 10 số, bắt đầu bằng 0 (hoặc +84).",
        "Phone must be 10 digits starting with 0 (or +84)."
      ),
    },
  ];

  const moveFields: CrudField[] = [
    {
      name: "stage",
      label: t("Giai đoạn mới", "New stage"),
      type: "select",
      required: true,
      options: CANDIDATE_STAGES.filter(s => s !== moving?.stage).map(s => ({
        value: s,
        label: stageLabel(s),
      })),
    },
    {
      name: "rejectionReason",
      label: t(
        "Lý do loại (nếu loại ứng viên)",
        "Rejection reason (if rejecting)"
      ),
      type: "textarea",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Ứng viên", "Candidates")}
        rows={pageRows}
        rowKey={c => c.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm ứng viên…", "Search candidates…")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Thêm ứng viên", "Add candidate")}
        emptyTitle={t("Chưa có ứng viên nào", "No candidates yet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 190 }}
            value={stageFilter}
            onChange={e => setStageFilter(e.target.value)}
          >
            <option value="">{t("Mọi giai đoạn", "All stages")}</option>
            {CANDIDATE_STAGES.map(s => (
              <option key={s} value={s}>
                {stageLabel(s)}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "candidate",
            header: t("Ứng viên", "Candidate"),
            render: c => (
              <div>
                <div className="fw-medium">{c.fullName}</div>
                <div className="text-muted fs-12">
                  {postingTitle(c.postingId)}
                </div>
              </div>
            ),
          },
          {
            key: "contact",
            header: t("Liên hệ", "Contact"),
            render: c => (
              <div>
                <div>{c.email ?? "—"}</div>
                <div className="text-muted fs-12">{c.phone ?? ""}</div>
              </div>
            ),
          },
          {
            key: "stage",
            header: t("Giai đoạn", "Stage"),
            render: c => (
              <StatusBadge color={stageColor(c.stage)}>
                {stageLabel(c.stage)}
              </StatusBadge>
            ),
          },
          {
            key: "history",
            header: t("Quá trình", "History"),
            render: c => (
              <span className="fs-12 text-muted">
                {c.stageHistory.map(h => stageLabel(h.stage)).join(" → ")}
              </span>
            ),
          },
          {
            key: "actions",
            header: "",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem chi tiết", "View details"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(c),
                  },
                  {
                    label: t("Chuyển giai đoạn", "Move stage"),
                    icon: "ri-arrow-right-circle-fill",
                    onClick: () => setMoving(c),
                  },
                  {
                    label: t("Tạo hồ sơ nhân viên", "Create employee record"),
                    icon: "ri-user-add-fill",
                    color: "success",
                    hidden: !(
                      (c.stage === "offer" || c.stage === "hired") &&
                      !c.employeeId
                    ),
                    onClick: () => void convert(c),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Thêm ứng viên", "Add candidate")}
        fields={fields}
        initialValues={{ postingId: "", fullName: "", email: "", phone: "" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createCandidate(orgId, {
            postingId: str(values.postingId),
            fullName: str(values.fullName),
            email: str(values.email) || undefined,
            phone: str(values.phone) || undefined,
          });
          notifySuccess(t("Đã thêm ứng viên.", "Candidate added."));
          void load();
        }}
      />
      <CrudFormModal
        isOpen={moving !== null}
        title={
          moving
            ? t(
                `Chuyển giai đoạn — ${moving.fullName}`,
                `Move stage — ${moving.fullName}`
              )
            : ""
        }
        fields={moveFields}
        initialValues={{ stage: "", rejectionReason: "" }}
        submitLabel={t("Chuyển giai đoạn", "Move stage")}
        onClose={() => setMoving(null)}
        onSubmit={async values => {
          if (!moving) return;
          const stage = str(values.stage) as CandidateStage;
          await moveCandidateStage(orgId, moving.id, {
            stage,
            rejectionReason:
              stage === "rejected"
                ? str(values.rejectionReason) || undefined
                : undefined,
          });
          notifySuccess(
            t("Đã chuyển giai đoạn ứng viên.", "Candidate stage updated.")
          );
          void load();
        }}
      />
      <DetailModal
        title={detail ? detail.fullName : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [
                  t("Tin tuyển dụng", "Job posting"),
                  postingTitle(detail.postingId),
                ],
                ["Email", detail.email ?? "—"],
                [t("Điện thoại", "Phone"), detail.phone ?? "—"],
                [t("Giai đoạn", "Stage"), stageLabel(detail.stage)],
                [
                  t("Quá trình", "History"),
                  detail.stageHistory
                    .map(h => `${stageLabel(h.stage)} (${fmtTime(h.at)})`)
                    .join(" → "),
                ],
                [
                  t("Lý do loại", "Rejection reason"),
                  detail.rejectionReason ?? "—",
                ],
                [
                  t("Hồ sơ nhân viên", "Employee record"),
                  detail.employeeId
                    ? refData.employeeName(detail.employeeId)
                    : t("Chưa tạo", "Not created yet"),
                ],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Store org config (settings) ────────────────────────────────────────────
const StoreOrgConfigView = () => {
  const t = useT();
  const orgId = hrmOrgId();
  const [config, setConfig] = useState<StoreOrgConfig | null>(null);
  const [model, setModel] = useState("specialist");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const modelLabel = (value: string) =>
    value === "all-in-one"
      ? t(
          "Kiêm nhiệm — một nhân viên làm mọi vai",
          "All-in-one — one employee covers every role"
        )
      : t(
          "Chuyên môn hoá — thu ngân / bán hàng / kho tách vai",
          "Specialist — cashier / sales / warehouse roles are separate"
        );

  const load = useCallback(async () => {
    setError(null);
    try {
      const cfg = await getStoreOrgConfig(orgId);
      setConfig(cfg);
      setModel(cfg.model);
    } catch (e) {
      setError(
        errText(
          e,
          t(
            "Không tải được cấu hình tổ chức cửa hàng.",
            "Could not load store organisation settings."
          )
        )
      );
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setBusy(true);
    try {
      const cfg = await updateStoreOrgConfig(
        orgId,
        model as StoreOrgConfig["model"]
      );
      setConfig(cfg);
      notifySuccess(
        t("Đã lưu mô hình tổ chức cửa hàng.", "Store organisation model saved.")
      );
    } catch (e) {
      notifyError(e, t("Không lưu được cấu hình.", "Could not save settings."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("Cấu hình tổ chức cửa hàng", "Store organisation settings")}
          </h5>
          <p className="text-muted fs-13">
            {t(
              "Mô hình tổ chức quyết định cách điểm bán hàng xử lý nhân viên bán hàng khi xếp ca: chuyên môn hoá tách vai thu ngân, bán hàng và kho; kiêm nhiệm cho phép một nhân viên làm mọi vai.",
              "The organisation model decides how the point of sale treats sales staff when scheduling shifts: specialist keeps cashier, sales and warehouse roles separate; all-in-one lets one employee cover every role."
            )}
          </p>
          <Row className="g-2">
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label>{t("Mô hình tổ chức", "Organisation model")}</Label>
                <Input
                  type="select"
                  value={model}
                  onChange={e => setModel(e.target.value)}
                >
                  <option value="specialist">{modelLabel("specialist")}</option>
                  <option value="all-in-one">{modelLabel("all-in-one")}</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button
                color="primary"
                onClick={() => void save()}
                disabled={busy}
              >
                {busy ? (
                  <Spinner size="sm" />
                ) : (
                  t("Lưu cấu hình", "Save settings")
                )}
              </Button>
            </Col>
          </Row>
          {config && (
            <p className="text-muted fs-13 mt-3 mb-0">
              {t("Hiện tại:", "Current:")}{" "}
              <strong>{modelLabel(config.model)}</strong> ·{" "}
              {t("cập nhật", "updated")} {fmtTime(config.updatedAt)}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const HrmSection = ({ section }: { section: string }) => {
  const t = useT();
  const orgId = hrmOrgId();
  const refData = useReferenceData(orgId, t);
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb
            title={t("Nhân sự & tiền lương", "HR & payroll")}
            pageTitle={t("Con người & Vận hành", "People & Operations")}
          />
          <CrudToastContainer />
          <HrmDashboard />
          {section === "employees" && <EmployeesView refData={refData} />}
          {section === "contracts" && <ContractsView refData={refData} />}
          {section === "attendance" && <AttendanceView refData={refData} />}
          {section === "leave-requests" && <LeaveView refData={refData} />}
          {section === "payroll-runs" && <PayrollView refData={refData} />}
          {section === "job-postings" && <JobPostingsView refData={refData} />}
          {section === "candidates" && <CandidatesView refData={refData} />}
          {section === "departments" && <DepartmentsView refData={refData} />}
          {section === "positions" && <PositionsView refData={refData} />}
          {section === "store-org-config" && <StoreOrgConfigView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default HrmSection;
