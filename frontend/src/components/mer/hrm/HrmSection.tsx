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
import i18n from "@/components/Common/data/i18n";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { matchesSearch } from "@/lib/mer/text";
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


type T = (key: string) => string;

const fmtLocale = (): string =>
  i18n.language?.startsWith("en") ? "en-US" : "vi-VN";

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString(fmtLocale()) : "—";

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
  matchesSearch(needle, haystack);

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
      departments.find(d => d.id === id)?.name ?? t("mer.hrm.text"),
    positionTitle: id => positions.find(p => p.id === id)?.title ?? t("mer.hrm.text"),
    employeeName: id => {
      const emp = employees.find(e => e.id === id);
      return emp ? `${emp.fullName} (${emp.code})` : t("mer.hrm.employee");
    },
    reload: () => setTick(v => v + 1),
  };
}

const employeeOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("mer.hrm.selectEmployee") },
  ...ref.employees.map(e => ({
    value: e.id,
    label: `${e.fullName} (${e.code})`,
  })),
];

const departmentOptions = (ref: ReferenceData, t: T, optional = true) => [
  ...(optional ? [{ value: "", label: t("mer.hrm.none") }] : []),
  ...ref.departments.map(d => ({ value: d.id, label: d.name })),
];

const positionOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("mer.hrm.none") },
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
  const { t } = useTranslation();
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
          {t("mer.hrm.close")}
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
  const { t } = useTranslation();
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
    errors.code = t("mer.hrm.employeeCodeIsRequired");
  if (!values.fullName.trim())
    errors.fullName = t("mer.hrm.fullNameIsRequired");
  if (values.email && !EMAIL_RE.test(values.email.trim()))
    errors.email = t("mer.hrm.emailAddressIsNotValid");
  if (values.phone && !PHONE_RE.test(values.phone.trim()))
    errors.phone = t("mer.hrm.phoneMustBe10DigitsStartingWith0");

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
        errText(err, t("mer.hrm.couldNotSaveEmployee"))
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
          ? t("mer.hrm.editEmployee")
          : t("mer.hrm.addEmployee")}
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
                  {t("mer.hrm.employeeCode")}{" "}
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
                  {t("mer.hrm.fullName")}{" "}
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
                <Label>{t("mer.hrm.phone")}</Label>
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
                <Label>{t("mer.hrm.department")}</Label>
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
                <Label>{t("mer.hrm.position")}</Label>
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
                <Label>{t("mer.hrm.hireDate")}</Label>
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
                  <Label>{t("mer.hrm.status")}</Label>
                  <Input
                    type="select"
                    value={values.status}
                    disabled={busy}
                    onChange={e => set("status", e.target.value)}
                  >
                    <option value="active">
                      {t("mer.hrm.active")}
                    </option>
                    <option value="terminated">
                      {t("mer.hrm.terminated")}
                    </option>
                  </Input>
                </FormGroup>
              </Col>
            )}
          </Row>
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={onClose} disabled={busy}>
            {t("mer.hrm.cancel")}
          </Button>
          <Button color="primary" type="submit" disabled={busy}>
            {busy ? <Spinner size="sm" /> : t("mer.hrm.save")}
          </Button>
        </ModalFooter>
      </Form>
    </Modal>
  );
}

const EmployeesView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
          search: search.trim().replace(/\s+/g, " ") || undefined,
          status: (statusFilter || undefined) as Employee["status"] | undefined,
        },
        page,
        PAGE_SIZE
      );
      setRows(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(
        errText(e, t("mer.hrm.couldNotLoadEmployees"))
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
        "employee-not-active": t("mer.hrm.employeeIsNotActive"),
        "no-active-contract": t("mer.hrm.noActiveContract"),
        "on-approved-leave": t("mer.hrm.onApprovedLeave"),
      };
      setEligibility(
        result.eligible
          ? t("mer.hrm.eligibleForShiftsToday", { v0: employee.fullName })
          : t("mer.hrm.notEligibleForShifts", { v0: employee.fullName, v1: result.reasons.map(r => reasons[r] ?? r).join("; ") })
      );
    } catch (e) {
      notifyError(
        e,
        t("mer.hrm.couldNotCheckShiftEligibility")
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
        title={t("mer.hrm.employees")}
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
        searchPlaceholder={t("mer.hrm.searchNameCodeEmail")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.hrm.addEmployee")}
        emptyTitle={t("mer.hrm.noEmployeesYet2")}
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
            <option value="">{t("mer.hrm.allStatuses")}</option>
            <option value="active">{t("mer.hrm.active")}</option>
            <option value="terminated">
              {t("mer.hrm.terminated")}
            </option>
          </Input>
        }
        columns={[
          {
            key: "employee",
            header: t("mer.hrm.employee"),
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
            header: t("mer.hrm.contact"),
            render: e => (
              <div>
                <div>{e.email ?? "—"}</div>
                <div className="text-muted fs-12">{e.phone ?? ""}</div>
              </div>
            ),
          },
          {
            key: "dept",
            header: t("mer.hrm.departmentPosition"),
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
            header: t("mer.hrm.hireDate"),
            render: e => fmtDate(e.hiredAt),
          },
          {
            key: "status",
            header: t("mer.hrm.status"),
            render: e => (
              <StatusBadge
                color={e.status === "active" ? "success" : "secondary"}
              >
                {e.status === "active"
                  ? t("mer.hrm.active")
                  : t("mer.hrm.terminated")}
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
                    label: t("mer.hrm.viewDetails"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(e),
                  },
                  {
                    label: t("mer.hrm.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(e);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.hrm.checkShiftEligibility"),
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
            notifySuccess(t("mer.hrm.employeeUpdated"));
          } else {
            await createEmployee(orgId, values);
            notifySuccess(t("mer.hrm.employeeAdded"));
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
                [t("mer.hrm.employeeCode"), detail.code],
                ["Email", detail.email ?? "—"],
                [t("mer.hrm.phone"), detail.phone ?? "—"],
                [
                  t("mer.hrm.department"),
                  refData.departmentName(detail.departmentId),
                ],
                [
                  t("mer.hrm.position"),
                  refData.positionTitle(detail.positionId),
                ],
                [t("mer.hrm.hireDate"), fmtDate(detail.hiredAt)],
                [
                  t("mer.hrm.status"),
                  detail.status === "active"
                    ? t("mer.hrm.active")
                    : t("mer.hrm.terminated"),
                ],
                [t("mer.hrm.updated"), fmtTime(detail.updatedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Contracts ──────────────────────────────────────────────────────────────
const ContractsView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
      indefinite: t("mer.hrm.indefinite"),
      "fixed-term": t("mer.hrm.fixedTerm"),
      probation: t("mer.hrm.probation"),
      seasonal: t("mer.hrm.seasonal"),
    })[type];

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listContracts(orgId));
    } catch (e) {
      setError(
        errText(e, t("mer.hrm.couldNotLoadContracts"))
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
      label: t("mer.hrm.employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "type",
      label: t("mer.hrm.contractType"),
      type: "select",
      col: 6,
      options: (
        ["indefinite", "fixed-term", "probation", "seasonal"] as ContractType[]
      ).map(type => ({ value: type, label: contractType(type) })),
    },
    {
      name: "baseSalary",
      label: t("mer.hrm.baseSalaryVNDMonth"),
      type: "number",
      required: true,
      min: 0,
      col: 4,
    },
    {
      name: "allowances",
      label: t("mer.hrm.allowancesVNDMonth"),
      type: "number",
      min: 0,
      col: 4,
    },
    {
      name: "overtimeRatePerHour",
      label: t("mer.hrm.overtimeRateHour"),
      type: "number",
      min: 0,
      col: 4,
    },
    {
      name: "startDate",
      label: t("mer.hrm.startDate"),
      type: "date",
      col: 6,
    },
    {
      name: "endDate",
      label: t("mer.hrm.endDateOptional"),
      type: "date",
      col: 6,
      validate: (value, values) =>
        value && str(values.startDate) && value < str(values.startDate)
          ? t("mer.hrm.endDateMustNotBeBeforeStartDate")
          : null,
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.hrm.employmentContracts")}
        rows={pageRows}
        rowKey={c => c.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.hrm.searchByEmployee")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.hrm.addContract")}
        emptyTitle={t("mer.hrm.noContractsYet")}
        onRowClick={setDetail}
        columns={[
          {
            key: "employee",
            header: t("mer.hrm.employee"),
            render: c => refData.employeeName(c.employeeId),
          },
          {
            key: "type",
            header: t("mer.hrm.type"),
            render: c => contractType(c.type),
          },
          {
            key: "salary",
            header: t("mer.hrm.baseSalary"),
            render: c => fmtVnd(c.baseSalary),
          },
          {
            key: "allowances",
            header: t("mer.hrm.allowances"),
            render: c => fmtVnd(c.allowances),
          },
          {
            key: "term",
            header: t("mer.hrm.term"),
            render: c =>
              `${fmtDate(c.startDate)} — ${c.endDate ? fmtDate(c.endDate) : "…"}`,
          },
          {
            key: "status",
            header: t("mer.hrm.status"),
            render: c => (
              <StatusBadge
                color={c.status === "active" ? "success" : "secondary"}
              >
                {c.status === "active"
                  ? t("mer.hrm.active2")
                  : t("mer.hrm.ended")}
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
                    label: t("mer.hrm.viewDetails"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(c),
                  },
                  {
                    label: t("mer.hrm.endContract"),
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
        title={t("mer.hrm.addEmploymentContract")}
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
          notifySuccess(t("mer.hrm.contractCreated"));
          void load();
        }}
      />
      <DeleteConfirmModal
        isOpen={ending !== null}
        title={t("mer.hrm.endThisContract")}
        confirmLabel={t("mer.hrm.endContract2")}
        message={
          ending
            ? t("mer.hrm.theContractOfWillBeMarkedEnded", { v0: refData.employeeName(ending.employeeId) })
            : ""
        }
        onClose={() => setEnding(null)}
        onConfirm={async () => {
          if (!ending) return;
          await endContract(orgId, ending.id);
          notifySuccess(t("mer.hrm.contractEnded"));
          void load();
        }}
      />
      <DetailModal
        title={detail ? refData.employeeName(detail.employeeId) : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("mer.hrm.type"), contractType(detail.type)],
                [t("mer.hrm.baseSalary"), fmtVnd(detail.baseSalary)],
                [t("mer.hrm.allowances"), fmtVnd(detail.allowances)],
                [
                  t("mer.hrm.overtimeRateHour"),
                  detail.overtimeRatePerHour
                    ? fmtVnd(detail.overtimeRatePerHour)
                    : "—",
                ],
                [t("mer.hrm.startDate"), fmtDate(detail.startDate)],
                [
                  t("mer.hrm.endDate"),
                  detail.endDate ? fmtDate(detail.endDate) : "—",
                ],
                [
                  t("mer.hrm.status"),
                  detail.status === "active"
                    ? t("mer.hrm.active2")
                    : t("mer.hrm.ended"),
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
  const { t } = useTranslation();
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
        errText(e, t("mer.hrm.couldNotLoadAttendance"))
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
      label: t("mer.hrm.employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "date",
      label: t("mer.hrm.date"),
      type: "date",
      required: true,
      col: 3,
    },
    {
      name: "kind",
      label: t("mer.hrm.punchType"),
      type: "select",
      col: 3,
      options: [
        { value: "in", label: t("mer.hrm.checkIn") },
        { value: "out", label: t("mer.hrm.checkOut") },
      ],
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <Col md={4} sm={6} className="d-flex">
          <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={t("mer.hrm.recordsToday")}>
                {t("mer.hrm.recordsToday")}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                {todayCount.toLocaleString(fmtLocale())}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
            </CardBody>
          </Card>
        </Col>
        <Col md={4} sm={6} className="d-flex">
          <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
            <CardBody>
              <p
                className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                title={t("mer.hrm.workedHoursCurrentList")}
              >
                {t("mer.hrm.workedHoursCurrentList")}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                {(totalMinutes / 60).toLocaleString(fmtLocale(), {
                  maximumFractionDigits: 1,
                })}{" "}
                {t("mer.hrm.hours")}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
            </CardBody>
          </Card>
        </Col>
      </Row>
      <CrudDataTable
        title={t("mer.hrm.attendance")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.hrm.searchByEmployee")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.hrm.recordPunch")}
        emptyTitle={t("mer.hrm.noAttendanceRecordsYet")}
        toolbar={
          <Input
            type="date"
            style={{ width: 170 }}
            value={dateFilter}
            aria-label={t("mer.hrm.filterByDate")}
            onChange={e => setDateFilter(e.target.value)}
          />
        }
        columns={[
          {
            key: "date",
            header: t("mer.hrm.date"),
            render: r => r.date,
          },
          {
            key: "employee",
            header: t("mer.hrm.employee"),
            render: r => refData.employeeName(r.employeeId),
          },
          {
            key: "in",
            header: t("mer.hrm.checkIn2"),
            render: r => (r.checkInAt ? fmtTime(r.checkInAt) : "—"),
          },
          {
            key: "out",
            header: t("mer.hrm.checkOut2"),
            render: r => (r.checkOutAt ? fmtTime(r.checkOutAt) : "—"),
          },
          {
            key: "worked",
            header: t("mer.hrm.worked"),
            render: r =>
              r.workedMinutes > 0
                ? t("mer.hrm.hM", { v0: Math.floor(r.workedMinutes / 60), v1: r.workedMinutes % 60 })
                : "—",
          },
          {
            key: "status",
            header: t("mer.hrm.status"),
            render: r => (
              <StatusBadge
                color={
                  r.checkOutAt ? "success" : r.checkInAt ? "info" : "secondary"
                }
              >
                {r.checkOutAt
                  ? t("mer.hrm.checkedOut")
                  : r.checkInAt
                    ? t("mer.hrm.onShift")
                    : t("mer.hrm.noPunch")}
              </StatusBadge>
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.hrm.recordPunch")}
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
            notifySuccess(t("mer.hrm.checkOutRecorded"));
          } else {
            await checkIn(orgId, body);
            notifySuccess(t("mer.hrm.checkInRecorded"));
          }
          void load();
        }}
      />
    </React.Fragment>
  );
};

// ── Leave requests ─────────────────────────────────────────────────────────
const LeaveView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
      annual: t("mer.hrm.annualLeave"),
      sick: t("mer.hrm.sickLeave"),
      unpaid: t("mer.hrm.unpaidLeave"),
      other: t("mer.hrm.other"),
    })[type];

  const leaveStatus = (
    status: LeaveRequest["status"]
  ): { label: string; color: CrudBadgeColor } =>
    ({
      draft: { label: t("mer.hrm.pending"), color: "warning" as const },
      approved: { label: t("mer.hrm.approved"), color: "success" as const },
      rejected: {
        label: t("mer.hrm.rejected"),
        color: "danger" as const,
      },
      cancelled: {
        label: t("mer.hrm.cancelled"),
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
          t("mer.hrm.couldNotLoadLeaveRequests")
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
          ? t("mer.hrm.leaveApproved")
          : t("mer.hrm.leaveRejected")
      );
      void load();
    } catch (e) {
      notifyError(
        e,
        t("mer.hrm.couldNotProcessTheLeaveRequest")
      );
    }
  };

  const fields: CrudField[] = [
    {
      name: "employeeId",
      label: t("mer.hrm.employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "type",
      label: t("mer.hrm.leaveType"),
      type: "select",
      col: 6,
      options: (["annual", "sick", "unpaid", "other"] as LeaveType[]).map(
        type => ({ value: type, label: leaveType(type) })
      ),
    },
    {
      name: "startDate",
      label: t("mer.hrm.from"),
      type: "date",
      required: true,
      col: 6,
    },
    {
      name: "endDate",
      label: t("mer.hrm.to"),
      type: "date",
      required: true,
      col: 6,
      validate: (value, values) =>
        value && str(values.startDate) && value < str(values.startDate)
          ? t("mer.hrm.endDateMustNotBeBeforeStartDate")
          : null,
    },
    { name: "reason", label: t("mer.hrm.reason"), type: "textarea" },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.hrm.leaveRequests")}
        rows={pageRows}
        rowKey={l => l.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.hrm.searchEmployeeReason")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.hrm.newLeaveRequest")}
        emptyTitle={t("mer.hrm.noLeaveRequestsYet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 180 }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="">{t("mer.hrm.allStatuses")}</option>
            <option value="draft">{t("mer.hrm.pending")}</option>
            <option value="approved">{t("mer.hrm.approved")}</option>
            <option value="rejected">{t("mer.hrm.rejected")}</option>
            <option value="cancelled">{t("mer.hrm.cancelled")}</option>
          </Input>
        }
        columns={[
          {
            key: "employee",
            header: t("mer.hrm.employee"),
            render: l => refData.employeeName(l.employeeId),
          },
          {
            key: "type",
            header: t("mer.hrm.type2"),
            render: l => leaveType(l.type),
          },
          {
            key: "range",
            header: t("mer.hrm.period"),
            render: l => `${l.startDate} — ${l.endDate}`,
          },
          {
            key: "days",
            header: t("mer.hrm.days"),
            render: l => l.days,
          },
          {
            key: "paid",
            header: t("mer.hrm.paid"),
            render: l => (l.paid ? t("mer.hrm.yes") : t("mer.hrm.no")),
          },
          {
            key: "status",
            header: t("mer.hrm.status"),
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
                    label: t("mer.hrm.viewDetails"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(l),
                  },
                  {
                    label: t("mer.hrm.approve"),
                    icon: "ri-check-fill",
                    color: "success",
                    hidden: l.status !== "draft",
                    onClick: () => void decide(l, "approved"),
                  },
                  {
                    label: t("mer.hrm.reject"),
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
        title={t("mer.hrm.newLeaveRequest2")}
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
            t("mer.hrm.leaveRequestCreatedAwaitingApproval")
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
                [t("mer.hrm.type2"), leaveType(detail.type)],
                [
                  t("mer.hrm.period"),
                  `${detail.startDate} — ${detail.endDate} (${detail.days} ${t("mer.hrm.days2")})`,
                ],
                [
                  t("mer.hrm.paid"),
                  detail.paid ? t("mer.hrm.yes") : t("mer.hrm.no"),
                ],
                [t("mer.hrm.reason"), detail.reason ?? "—"],
                [t("mer.hrm.status"), leaveStatus(detail.status).label],
                [
                  t("mer.hrm.decided"),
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
  const { t } = useTranslation();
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
      draft: { label: t("mer.hrm.draft"), color: "warning" as const },
      posted: { label: t("mer.hrm.posted"), color: "info" as const },
      paid: { label: t("mer.hrm.paid2"), color: "success" as const },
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
          t("mer.hrm.couldNotLoadPayrollRuns")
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
        t("mer.hrm.couldNotLoadPayslips")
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
        t("mer.hrm.payrollActionFailed")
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
      label: t("mer.hrm.payrollPeriodYYYYMM"),
      required: true,
      col: 6,
      placeholder: currentPeriod(),
      pattern: /^\d{4}-(0[1-9]|1[0-2])$/,
      patternMessage: t("mer.hrm.periodMustLookLike202612"),
    },
    {
      name: "workingDays",
      label: t("mer.hrm.standardWorkingDays"),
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
        title={t("mer.hrm.payrollRuns")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.hrm.searchByPeriod")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.hrm.newPayrollRun")}
        emptyTitle={t("mer.hrm.noPayrollRunsYet2")}
        onRowClick={r => void openRun(r)}
        selectedKey={selected?.id}
        columns={[
          {
            key: "period",
            header: t("mer.hrm.period2"),
            render: r => <span className="fw-medium">{r.period}</span>,
          },
          {
            key: "status",
            header: t("mer.hrm.status"),
            render: r => {
              const s = runStatus(r.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "employees",
            header: t("mer.hrm.employees"),
            render: r => r.totals.employeeCount,
          },
          {
            key: "gross",
            header: t("mer.hrm.grossTotal"),
            render: r => fmtVnd(r.totals.grossTotal),
          },
          {
            key: "insurance",
            header: t("mer.hrm.insuranceEmployee"),
            render: r => fmtVnd(r.totals.employeeInsuranceTotal),
          },
          {
            key: "tax",
            header: t("mer.hrm.incomeTax"),
            render: r => fmtVnd(r.totals.incomeTaxTotal),
          },
          {
            key: "net",
            header: t("mer.hrm.netTotal"),
            render: r => <strong>{fmtVnd(r.totals.netTotal)}</strong>,
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.hrm.viewPayslips"),
                    icon: "ri-eye-fill",
                    onClick: () => void openRun(r),
                  },
                  {
                    label: t("mer.hrm.includeSalesCommission"),
                    icon: "ri-hand-coin-fill",
                    hidden: r.status !== "draft",
                    onClick: () =>
                      void act(
                        async () => (await includeCommissions(orgId, r.id)).run,
                        t("mer.hrm.commissionIncludedInPayroll")
                      ),
                  },
                  {
                    label: t("mer.hrm.postToAccounting"),
                    icon: "ri-book-open-fill",
                    hidden: r.status !== "draft",
                    onClick: () =>
                      void act(
                        () => postPayrollRun(orgId, r.id),
                        t("mer.hrm.payrollRunPosted")
                      ),
                  },
                  {
                    label: t("mer.hrm.paySalaries"),
                    icon: "ri-money-dollar-circle-fill",
                    color: "success",
                    hidden: r.status !== "posted",
                    onClick: () =>
                      void act(
                        () => payPayrollRun(orgId, r.id),
                        t("mer.hrm.payrollRunPaid")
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
          title={t("mer.hrm.payslipsFor", { v0: selected.period })}
          rows={payslips}
          rowKey={s => s.id}
          total={payslips.length}
          pageSize={Math.max(payslips.length, 1)}
          emptyTitle={t("mer.hrm.noPayslipsInThisRun")}
          onRowClick={setPayslipDetail}
          columns={[
            {
              key: "employee",
              header: t("mer.hrm.employee"),
              render: s => refData.employeeName(s.employeeId),
            },
            {
              key: "base",
              header: t("mer.hrm.baseSalary"),
              render: s => fmtVnd(s.baseSalary),
            },
            {
              key: "overtime",
              header: t("mer.hrm.overtime"),
              render: s => fmtVnd(s.overtimePay),
            },
            {
              key: "commission",
              header: t("mer.hrm.commission"),
              render: s => fmtVnd(s.commission),
            },
            {
              key: "gross",
              header: t("mer.hrm.gross"),
              render: s => fmtVnd(s.grossPay),
            },
            {
              key: "insurance",
              header: t("mer.hrm.insurance"),
              render: s => fmtVnd(s.employeeInsuranceTotal),
            },
            {
              key: "tax",
              header: t("mer.hrm.incomeTax"),
              render: s => fmtVnd(s.incomeTax),
            },
            {
              key: "net",
              header: t("mer.hrm.netPay"),
              render: s => <strong>{fmtVnd(s.netPay)}</strong>,
            },
          ]}
        />
      )}
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.hrm.newPayrollRun")}
        fields={fields}
        initialValues={{ period: currentPeriod(), workingDays: "26" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const run = await createPayrollRun(orgId, {
            period: str(values.period),
            workingDays: num(values.workingDays) || undefined,
          });
          notifySuccess(
            t("mer.hrm.payrollRunCreatedForEmployees", { v0: run.period, v1: run.totals.employeeCount })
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
                [t("mer.hrm.period2"), payslipDetail.period],
                [
                  t("mer.hrm.baseSalary"),
                  fmtVnd(payslipDetail.baseSalary),
                ],
                [t("mer.hrm.allowances"), fmtVnd(payslipDetail.allowances)],
                [
                  t("mer.hrm.overtime"),
                  `${payslipDetail.overtimeHours} ${t("mer.hrm.hours")} · ${fmtVnd(payslipDetail.overtimePay)}`,
                ],
                [t("mer.hrm.commission"), fmtVnd(payslipDetail.commission)],
                [
                  t("mer.hrm.unpaidLeaveDeduction"),
                  fmtVnd(payslipDetail.unpaidLeaveDeduction),
                ],
                [
                  t("mer.hrm.grossPay"),
                  fmtVnd(payslipDetail.grossPay),
                ],
                [
                  t("mer.hrm.socialInsurance"),
                  fmtVnd(payslipDetail.employeeSocial),
                ],
                [
                  t("mer.hrm.healthInsurance"),
                  fmtVnd(payslipDetail.employeeHealth),
                ],
                [
                  t("mer.hrm.unemploymentInsurance"),
                  fmtVnd(payslipDetail.employeeUnemployment),
                ],
                [t("mer.hrm.incomeTax"), fmtVnd(payslipDetail.incomeTax)],
                [
                  t("mer.hrm.otherDeductions"),
                  fmtVnd(payslipDetail.otherDeductions),
                ],
                [
                  t("mer.hrm.netPay"),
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
  const { t } = useTranslation();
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
      label: t("mer.hrm.departmentCode"),
      required: true,
      col: 4,
      disabled: editing !== null,
    },
    {
      name: "name",
      label: t("mer.hrm.departmentName"),
      required: true,
      col: 8,
    },
    {
      name: "parentId",
      label: t("mer.hrm.parentDepartment"),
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
        title={t("mer.hrm.departments")}
        rows={pageRows}
        rowKey={d => d.id}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.hrm.searchDepartments")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.hrm.addDepartment")}
        emptyTitle={t("mer.hrm.noDepartmentsYet")}
        columns={[
          { key: "code", header: t("mer.hrm.code"), render: d => d.code },
          {
            key: "name",
            header: t("mer.hrm.name"),
            render: d => <span className="fw-medium">{d.name}</span>,
          },
          {
            key: "parent",
            header: t("mer.hrm.parent"),
            render: d => refData.departmentName(d.parentId),
          },
          {
            key: "headcount",
            header: t("mer.hrm.employees"),
            render: d =>
              refData.employees.filter(e => e.departmentId === d.id).length,
          },
          {
            key: "updated",
            header: t("mer.hrm.updated2"),
            render: d => fmtTime(d.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: d => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.hrm.edit"),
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
            ? t("mer.hrm.editDepartment")
            : t("mer.hrm.addDepartment")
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
            notifySuccess(t("mer.hrm.departmentUpdated"));
          } else {
            await createDepartment(orgId, {
              code: str(values.code),
              name: str(values.name),
              parentId: str(values.parentId) || undefined,
            });
            notifySuccess(t("mer.hrm.departmentAdded"));
          }
          refData.reload();
        }}
      />
    </React.Fragment>
  );
};

// ── Positions ──────────────────────────────────────────────────────────────
const PositionsView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
      label: t("mer.hrm.positionCode"),
      required: true,
      col: 4,
    },
    {
      name: "title",
      label: t("mer.hrm.positionTitle"),
      required: true,
      col: 8,
    },
    {
      name: "departmentId",
      label: t("mer.hrm.department"),
      type: "select",
      options: departmentOptions(refData, t),
    },
  ];

  return (
    <React.Fragment>
      <CrudDataTable
        title={t("mer.hrm.positions")}
        rows={pageRows}
        rowKey={p => p.id}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.hrm.searchPositions")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.hrm.addPosition")}
        emptyTitle={t("mer.hrm.noPositionsYet")}
        columns={[
          { key: "code", header: t("mer.hrm.code"), render: p => p.code },
          {
            key: "title",
            header: t("mer.hrm.title"),
            render: p => <span className="fw-medium">{p.title}</span>,
          },
          {
            key: "dept",
            header: t("mer.hrm.department"),
            render: p => refData.departmentName(p.departmentId),
          },
          {
            key: "headcount",
            header: t("mer.hrm.employees"),
            render: p =>
              refData.employees.filter(e => e.positionId === p.id).length,
          },
          {
            key: "updated",
            header: t("mer.hrm.updated2"),
            render: p => fmtTime(p.updatedAt),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.hrm.addPosition")}
        fields={fields}
        initialValues={{ code: "", title: "", departmentId: "" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createPosition(orgId, {
            code: str(values.code),
            title: str(values.title),
            departmentId: str(values.departmentId) || undefined,
          });
          notifySuccess(t("mer.hrm.positionAdded"));
          refData.reload();
        }}
      />
    </React.Fragment>
  );
};

// ── Job postings ───────────────────────────────────────────────────────────
const JobPostingsView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
          t("mer.hrm.couldNotLoadJobPostings")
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
      label: t("mer.hrm.postingCode"),
      required: true,
      col: 4,
      disabled: editing !== null,
    },
    {
      name: "title",
      label: t("mer.hrm.jobTitle"),
      required: true,
      col: 8,
    },
    {
      name: "departmentId",
      label: t("mer.hrm.department"),
      type: "select",
      col: 4,
      disabled: editing !== null,
      options: departmentOptions(refData, t),
    },
    {
      name: "positionId",
      label: t("mer.hrm.position"),
      type: "select",
      col: 4,
      disabled: editing !== null,
      options: positionOptions(refData, t),
    },
    {
      name: "openings",
      label: t("mer.hrm.openings"),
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
        t("mer.hrm.postingStatusUpdated")
      );
      void load();
    } catch (e) {
      notifyError(
        e,
        t("mer.hrm.couldNotUpdateThePosting")
      );
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.hrm.jobPostings")}
        rows={pageRows}
        rowKey={p => p.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.hrm.searchPostings")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.hrm.newPosting")}
        emptyTitle={t("mer.hrm.noJobPostingsYet")}
        columns={[
          { key: "code", header: t("mer.hrm.code"), render: p => p.code },
          {
            key: "title",
            header: t("mer.hrm.jobTitle"),
            render: p => <span className="fw-medium">{p.title}</span>,
          },
          {
            key: "dept",
            header: t("mer.hrm.departmentPosition"),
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
            header: t("mer.hrm.openings2"),
            render: p => p.openings,
          },
          {
            key: "status",
            header: t("mer.hrm.status"),
            render: p => (
              <StatusBadge
                color={p.status === "open" ? "success" : "secondary"}
              >
                {p.status === "open"
                  ? t("mer.hrm.open")
                  : t("mer.hrm.closed")}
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
                    label: t("mer.hrm.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(p);
                      setFormOpen(true);
                    },
                  },
                  {
                    label:
                      p.status === "open"
                        ? t("mer.hrm.closePosting")
                        : t("mer.hrm.reopenPosting"),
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
            ? t("mer.hrm.editJobPosting")
            : t("mer.hrm.newJobPosting")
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
            notifySuccess(t("mer.hrm.postingUpdated"));
          } else {
            await createJobPosting(orgId, {
              code: str(values.code),
              title: str(values.title),
              departmentId: str(values.departmentId) || undefined,
              positionId: str(values.positionId) || undefined,
              openings: num(values.openings) || 1,
            });
            notifySuccess(t("mer.hrm.postingPublished"));
          }
          void load();
        }}
      />
    </React.Fragment>
  );
};

// ── Candidates ─────────────────────────────────────────────────────────────
const CandidatesView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
      applied: t("mer.hrm.applied"),
      screening: t("mer.hrm.screening"),
      interview: t("mer.hrm.interview"),
      offer: t("mer.hrm.offer"),
      hired: t("mer.hrm.hired"),
      rejected: t("mer.hrm.rejected2"),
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
        errText(e, t("mer.hrm.couldNotLoadCandidates"))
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
    t("mer.hrm.jobPosting");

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
        t("mer.hrm.candidateConvertedToEmployee", { v0: employee.code, v1: employee.fullName })
      );
      refData.reload();
      void load();
    } catch (e) {
      notifyError(
        e,
        t("mer.hrm.couldNotConvertTheCandidate")
      );
    }
  };

  const fields: CrudField[] = [
    {
      name: "postingId",
      label: t("mer.hrm.jobPosting"),
      type: "select",
      required: true,
      options: [
        {
          value: "",
          label: t("mer.hrm.selectPosting"),
        },
        ...postings.map(p => ({
          value: p.id,
          label: `${p.title} (${p.code})`,
        })),
      ],
    },
    {
      name: "fullName",
      label: t("mer.hrm.candidateName"),
      required: true,
      col: 6,
    },
    { name: "email", label: "Email", type: "email", col: 6 },
    {
      name: "phone",
      label: t("mer.hrm.phone"),
      type: "tel",
      col: 6,
      pattern: PHONE_RE,
      patternMessage: t("mer.hrm.phoneMustBe10DigitsStartingWith0"),
    },
  ];

  const moveFields: CrudField[] = [
    {
      name: "stage",
      label: t("mer.hrm.newStage"),
      type: "select",
      required: true,
      options: CANDIDATE_STAGES.filter(s => s !== moving?.stage).map(s => ({
        value: s,
        label: stageLabel(s),
      })),
    },
    {
      name: "rejectionReason",
      label: t("mer.hrm.rejectionReasonIfRejecting"),
      type: "textarea",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.hrm.candidates")}
        rows={pageRows}
        rowKey={c => c.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.hrm.searchCandidates")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.hrm.addCandidate")}
        emptyTitle={t("mer.hrm.noCandidatesYet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 190 }}
            value={stageFilter}
            onChange={e => setStageFilter(e.target.value)}
          >
            <option value="">{t("mer.hrm.allStages")}</option>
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
            header: t("mer.hrm.candidate"),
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
            header: t("mer.hrm.contact"),
            render: c => (
              <div>
                <div>{c.email ?? "—"}</div>
                <div className="text-muted fs-12">{c.phone ?? ""}</div>
              </div>
            ),
          },
          {
            key: "stage",
            header: t("mer.hrm.stage"),
            render: c => (
              <StatusBadge color={stageColor(c.stage)}>
                {stageLabel(c.stage)}
              </StatusBadge>
            ),
          },
          {
            key: "history",
            header: t("mer.hrm.history"),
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
                    label: t("mer.hrm.viewDetails"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(c),
                  },
                  {
                    label: t("mer.hrm.moveStage"),
                    icon: "ri-arrow-right-circle-fill",
                    onClick: () => setMoving(c),
                  },
                  {
                    label: t("mer.hrm.createEmployeeRecord"),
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
        title={t("mer.hrm.addCandidate")}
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
          notifySuccess(t("mer.hrm.candidateAdded"));
          void load();
        }}
      />
      <CrudFormModal
        isOpen={moving !== null}
        title={
          moving
            ? t("mer.hrm.moveStage2", { v0: moving.fullName })
            : ""
        }
        fields={moveFields}
        initialValues={{ stage: "", rejectionReason: "" }}
        submitLabel={t("mer.hrm.moveStage")}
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
            t("mer.hrm.candidateStageUpdated")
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
                  t("mer.hrm.jobPosting"),
                  postingTitle(detail.postingId),
                ],
                ["Email", detail.email ?? "—"],
                [t("mer.hrm.phone"), detail.phone ?? "—"],
                [t("mer.hrm.stage"), stageLabel(detail.stage)],
                [
                  t("mer.hrm.history"),
                  detail.stageHistory
                    .map(h => `${stageLabel(h.stage)} (${fmtTime(h.at)})`)
                    .join(" → "),
                ],
                [
                  t("mer.hrm.rejectionReason"),
                  detail.rejectionReason ?? "—",
                ],
                [
                  t("mer.hrm.employeeRecord"),
                  detail.employeeId
                    ? refData.employeeName(detail.employeeId)
                    : t("mer.hrm.notCreatedYet"),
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
  const { t } = useTranslation();
  const orgId = hrmOrgId();
  const [config, setConfig] = useState<StoreOrgConfig | null>(null);
  const [model, setModel] = useState("specialist");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const modelLabel = (value: string) =>
    value === "all-in-one"
      ? t("mer.hrm.allInOneOneEmployeeCoversEveryRole")
      : t("mer.hrm.specialistCashierSalesWarehouseRolesAreSeparate");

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
          t("mer.hrm.couldNotLoadStoreOrganisationSettings")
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
        t("mer.hrm.storeOrganisationModelSaved")
      );
    } catch (e) {
      notifyError(e, t("mer.hrm.couldNotSaveSettings"));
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
            {t("mer.hrm.storeOrganisationSettings")}
          </h5>
          <p className="text-muted fs-13">
            {t("mer.hrm.theOrganisationModelDecidesHowThePointOf")}
          </p>
          <Row className="g-2">
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label>{t("mer.hrm.organisationModel")}</Label>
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
                  t("mer.hrm.saveSettings")
                )}
              </Button>
            </Col>
          </Row>
          {config && (
            <p className="text-muted fs-13 mt-3 mb-0">
              {t("mer.hrm.current")}{" "}
              <strong>{modelLabel(config.model)}</strong> ·{" "}
              {t("mer.hrm.updated3")} {fmtTime(config.updatedAt)}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const HrmSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const orgId = hrmOrgId();
  const refData = useReferenceData(orgId, t);
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb
            title={t("mer.hrm.hrPayroll")}
            pageTitle={t("mer.hrm.peopleOperations")}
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
