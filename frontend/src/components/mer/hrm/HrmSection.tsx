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
  updateJobPosting,
  updateStoreOrgConfig,
  type AttendanceRecord,
  type Candidate,
  type CandidateStage,
  type Department,
  type Employee,
  type EmploymentContract,
  type JobPosting,
  type LeaveRequest,
  type PayrollRun,
  type Payslip,
  type Position,
  type ShiftEligibility,
  type StoreOrgConfig,
} from "@/lib/mer/hrm";
import type { PageResult } from "@/lib/mer/api";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString("vi-VN") : "—";

const toMs = (value: string): number | undefined => {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const today = () => new Date().toISOString().slice(0, 10);

const CONTRACT_TYPE: Record<string, string> = {
  indefinite: "Không xác định thời hạn",
  "fixed-term": "Có thời hạn",
  probation: "Thử việc",
  seasonal: "Thời vụ",
};

const LEAVE_TYPE: Record<string, string> = {
  annual: "Nghỉ phép năm",
  sick: "Nghỉ ốm",
  unpaid: "Nghỉ không lương",
  other: "Khác",
};

const LEAVE_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Chờ duyệt", color: "warning" },
  approved: { label: "Đã duyệt", color: "success" },
  rejected: { label: "Đã từ chối", color: "danger" },
  cancelled: { label: "Đã huỷ", color: "secondary" },
};

const STAGE_LABEL: Record<string, string> = {
  applied: "Đã ứng tuyển",
  screening: "Sàng lọc",
  interview: "Phỏng vấn",
  offer: "Đề xuất nhận việc",
  hired: "Đã tuyển",
  rejected: "Đã loại",
};

const ELIGIBILITY_REASON: Record<string, string> = {
  "employee-not-active": "Nhân viên không còn đang làm việc",
  "no-active-contract": "Không có hợp đồng lao động đang hiệu lực",
  "on-approved-leave": "Đang trong kỳ nghỉ đã duyệt",
};

// ── Departments (configuration) ────────────────────────────────────────────
const DepartmentsView = () => {
  const orgId = hrmOrgId();
  const [items, setItems] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [editId, setEditId] = useState("");
  const [editName, setEditName] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listDepartments(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được phòng ban."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createDepartment(orgId, { code, name, parentId: parentId || undefined });
      setNotice("Đã tạo phòng ban.");
      setCode("");
      setName("");
      setParentId("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được phòng ban."));
    }
  };

  const saveEdit = async () => {
    setError(null);
    setNotice(null);
    try {
      await updateDepartment(orgId, editId, { name: editName || undefined });
      setNotice("Đã cập nhật phòng ban.");
      setEditId("");
      void load();
    } catch (e) {
      setError(errText(e, "Không cập nhật được phòng ban."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Phòng ban</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Mã phòng ban</Label>
                <Input value={code} onChange={e => setCode(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label>Tên phòng ban</Label>
                <Input value={name} onChange={e => setName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Phòng ban cha (ID, tuỳ chọn)</Label>
                <Input value={parentId} onChange={e => setParentId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!code || !name}>
                Tạo phòng ban
              </Button>
            </Col>
          </Row>
          {editId && (
            <Row className="g-2 mb-3">
              <Col md={4}>
                <FormGroup className="mb-0">
                  <Label>Tên mới</Label>
                  <Input value={editName} onChange={e => setEditName(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <Button color="success" onClick={saveEdit}>
                  Lưu thay đổi
                </Button>
              </Col>
            </Row>
          )}
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Tên</th>
                  <th>Phòng ban cha</th>
                  <th>Cập nhật</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map(d => (
                  <tr key={d.id}>
                    <td>{d.code}</td>
                    <td>{d.name}</td>
                    <td>{d.parentId ?? "—"}</td>
                    <td>{fmtTime(d.updatedAt)}</td>
                    <td>
                      <Button
                        size="sm"
                        color="light"
                        onClick={() => {
                          setEditId(d.id);
                          setEditName(d.name);
                        }}
                      >
                        Sửa
                      </Button>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có phòng ban nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Positions (configuration) ──────────────────────────────────────────────
const PositionsView = () => {
  const orgId = hrmOrgId();
  const [items, setItems] = useState<Position[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [departmentId, setDepartmentId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listPositions(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được chức danh."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createPosition(orgId, {
        code,
        title,
        departmentId: departmentId || undefined,
      });
      setNotice("Đã tạo chức danh.");
      setCode("");
      setTitle("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được chức danh."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Chức danh</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Mã chức danh</Label>
                <Input value={code} onChange={e => setCode(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label>Tên chức danh</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Phòng ban (ID, tuỳ chọn)</Label>
                <Input value={departmentId} onChange={e => setDepartmentId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!code || !title}>
                Tạo chức danh
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Chức danh</th>
                  <th>Phòng ban</th>
                  <th>Cập nhật</th>
                </tr>
              </thead>
              <tbody>
                {items.map(p => (
                  <tr key={p.id}>
                    <td>{p.code}</td>
                    <td>{p.title}</td>
                    <td>{p.departmentId ?? "—"}</td>
                    <td>{fmtTime(p.updatedAt)}</td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      Chưa có chức danh nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Employees (+ shift eligibility) ────────────────────────────────────────
const EmployeesView = () => {
  const orgId = hrmOrgId();
  const [page, setPage] = useState<PageResult<Employee> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [eligDate, setEligDate] = useState(today());
  const [eligibility, setEligibility] = useState<ShiftEligibility | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listEmployees(orgId, { search: search || undefined }, pageNo, 20));
    } catch (e) {
      setError(errText(e, "Không tải được danh sách nhân viên."));
    } finally {
      setLoading(false);
    }
  }, [orgId, search, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createEmployee(orgId, {
        code,
        fullName,
        email: email || undefined,
        phone: phone || undefined,
        departmentId: departmentId || undefined,
        positionId: positionId || undefined,
      });
      setNotice("Đã tạo nhân viên.");
      setCode("");
      setFullName("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được nhân viên."));
    }
  };

  const checkEligibility = async (employeeId: string) => {
    setError(null);
    setEligibility(null);
    try {
      setEligibility(await getShiftEligibility(orgId, employeeId, eligDate || undefined));
    } catch (e) {
      setError(errText(e, "Không kiểm tra được điều kiện xếp ca."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Nhân viên</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Mã nhân viên</Label>
                <Input value={code} onChange={e => setCode(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Họ tên</Label>
                <Input value={fullName} onChange={e => setFullName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Email</Label>
                <Input value={email} onChange={e => setEmail(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Điện thoại</Label>
                <Input value={phone} onChange={e => setPhone(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Phòng ban (ID)</Label>
                <Input value={departmentId} onChange={e => setDepartmentId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!code || !fullName}>
                Tạo
              </Button>
            </Col>
          </Row>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Tìm kiếm (tên / mã)</Label>
                <Input
                  value={search}
                  onChange={e => {
                    setSearch(e.target.value);
                    setPageNo(1);
                  }}
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Chức danh (ID, khi tạo)</Label>
                <Input value={positionId} onChange={e => setPositionId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Ngày kiểm tra xếp ca</Label>
                <Input type="date" value={eligDate} onChange={e => setEligDate(e.target.value)} />
              </FormGroup>
            </Col>
          </Row>
          {eligibility && (
            <div
              className={`alert py-2 ${eligibility.eligible ? "alert-success" : "alert-warning"}`}
            >
              Ngày {eligibility.date}:{" "}
              {eligibility.eligible
                ? "Đủ điều kiện xếp ca."
                : `Chưa đủ điều kiện — ${eligibility.reasons
                    .map(r => ELIGIBILITY_REASON[r] ?? r)
                    .join("; ")}`}
            </div>
          )}
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Họ tên</th>
                  <th>Liên hệ</th>
                  <th>Ngày vào làm</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(e => (
                  <tr key={e.id}>
                    <td>{e.code}</td>
                    <td>{e.fullName}</td>
                    <td>
                      {e.email ?? ""} {e.phone ? `· ${e.phone}` : ""}
                    </td>
                    <td>{fmtDate(e.hiredAt)}</td>
                    <td>
                      <Badge color={e.status === "active" ? "success" : "secondary"}>
                        {e.status === "active" ? "Đang làm việc" : "Đã nghỉ việc"}
                      </Badge>
                    </td>
                    <td>
                      <Button size="sm" color="light" onClick={() => void checkEligibility(e.id)}>
                        Kiểm tra xếp ca
                      </Button>
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có nhân viên nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Contracts ──────────────────────────────────────────────────────────────
const ContractsView = () => {
  const orgId = hrmOrgId();
  const [items, setItems] = useState<EmploymentContract[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState("indefinite");
  const [baseSalary, setBaseSalary] = useState("");
  const [allowances, setAllowances] = useState("0");
  const [overtimeRate, setOvertimeRate] = useState("");
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(
        await listContracts(orgId, employeeFilter ? { employeeId: employeeFilter } : {})
      );
    } catch (e) {
      setError(errText(e, "Không tải được hợp đồng."));
    } finally {
      setLoading(false);
    }
  }, [orgId, employeeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createContract(orgId, {
        employeeId,
        type: type as EmploymentContract["type"],
        baseSalary: Number(baseSalary) || 0,
        allowances: Number(allowances) || 0,
        overtimeRatePerHour: overtimeRate ? Number(overtimeRate) : undefined,
        startDate: toMs(startDate),
        endDate: toMs(endDate),
      });
      setNotice("Đã tạo hợp đồng.");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được hợp đồng."));
    }
  };

  const end = async (id: string) => {
    setError(null);
    setNotice(null);
    try {
      await endContract(orgId, id);
      setNotice("Đã kết thúc hợp đồng.");
      void load();
    } catch (e) {
      setError(errText(e, "Không kết thúc được hợp đồng."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hợp đồng lao động</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Nhân viên (ID)</Label>
                <Input value={employeeId} onChange={e => setEmployeeId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Loại hợp đồng</Label>
                <Input type="select" value={type} onChange={e => setType(e.target.value)}>
                  {Object.entries(CONTRACT_TYPE).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Lương cơ bản (tháng)</Label>
                <Input type="number" value={baseSalary} onChange={e => setBaseSalary(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Phụ cấp (tháng)</Label>
                <Input type="number" value={allowances} onChange={e => setAllowances(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Đơn giá tăng ca / giờ</Label>
                <Input type="number" value={overtimeRate} onChange={e => setOvertimeRate(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!employeeId || !baseSalary}>
                Tạo
              </Button>
            </Col>
          </Row>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Ngày bắt đầu</Label>
                <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Ngày kết thúc (nếu có)</Label>
                <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Lọc theo nhân viên (ID)</Label>
                <Input value={employeeFilter} onChange={e => setEmployeeFilter(e.target.value)} />
              </FormGroup>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Nhân viên</th>
                  <th>Loại</th>
                  <th>Lương cơ bản</th>
                  <th>Phụ cấp</th>
                  <th>Thời hạn</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map(c => (
                  <tr key={c.id}>
                    <td>{c.employeeId}</td>
                    <td>{CONTRACT_TYPE[c.type] ?? c.type}</td>
                    <td>{fmtVnd(c.baseSalary)}</td>
                    <td>{fmtVnd(c.allowances)}</td>
                    <td>
                      {fmtDate(c.startDate)} — {c.endDate ? fmtDate(c.endDate) : "…"}
                    </td>
                    <td>
                      <Badge color={c.status === "active" ? "success" : "secondary"}>
                        {c.status === "active" ? "Đang hiệu lực" : "Đã kết thúc"}
                      </Badge>
                    </td>
                    <td>
                      {c.status === "active" && (
                        <Button size="sm" color="danger" outline onClick={() => void end(c.id)}>
                          Kết thúc
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      Chưa có hợp đồng nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Attendance ─────────────────────────────────────────────────────────────
const AttendanceView = () => {
  const orgId = hrmOrgId();
  const [items, setItems] = useState<AttendanceRecord[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(today());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(
        await listAttendance(orgId, employeeFilter ? { employeeId: employeeFilter } : {})
      );
    } catch (e) {
      setError(errText(e, "Không tải được chấm công."));
    } finally {
      setLoading(false);
    }
  }, [orgId, employeeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<AttendanceRecord>, ok: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      void load();
    } catch (e) {
      setError(errText(e, "Thao tác chấm công thất bại."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Chấm công</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Nhân viên (ID)</Label>
                <Input value={employeeId} onChange={e => setEmployeeId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Ngày</Label>
                <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3} className="d-flex align-items-end gap-2">
              <Button
                color="success"
                disabled={!employeeId}
                onClick={() =>
                  void act(() => checkIn(orgId, { employeeId, date }), "Đã ghi nhận giờ vào.")
                }
              >
                Vào ca
              </Button>
              <Button
                color="warning"
                disabled={!employeeId}
                onClick={() =>
                  void act(() => checkOut(orgId, { employeeId, date }), "Đã ghi nhận giờ ra.")
                }
              >
                Ra ca
              </Button>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Lọc theo nhân viên (ID)</Label>
                <Input value={employeeFilter} onChange={e => setEmployeeFilter(e.target.value)} />
              </FormGroup>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Nhân viên</th>
                  <th>Giờ vào</th>
                  <th>Giờ ra</th>
                  <th>Số phút làm việc</th>
                </tr>
              </thead>
              <tbody>
                {items.map(r => (
                  <tr key={r.id}>
                    <td>{r.date}</td>
                    <td>{r.employeeId}</td>
                    <td>{r.checkInAt ? fmtTime(r.checkInAt) : "—"}</td>
                    <td>{r.checkOutAt ? fmtTime(r.checkOutAt) : "—"}</td>
                    <td>{r.workedMinutes}</td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có bản ghi chấm công nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Leave requests ─────────────────────────────────────────────────────────
const LeaveView = () => {
  const orgId = hrmOrgId();
  const [page, setPage] = useState<PageResult<LeaveRequest> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState("annual");
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(today());
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listLeaveRequests(orgId, {}, pageNo, 20));
    } catch (e) {
      setError(errText(e, "Không tải được đơn nghỉ phép."));
    } finally {
      setLoading(false);
    }
  }, [orgId, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createLeaveRequest(orgId, {
        employeeId,
        type: type as LeaveRequest["type"],
        startDate,
        endDate,
        reason: reason || undefined,
      });
      setNotice("Đã tạo đơn nghỉ (trạng thái chờ duyệt).");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được đơn nghỉ."));
    }
  };

  const decide = async (id: string, decision: "approved" | "rejected") => {
    setError(null);
    setNotice(null);
    try {
      await decideLeaveRequest(orgId, id, decision);
      setNotice(decision === "approved" ? "Đã duyệt đơn nghỉ." : "Đã từ chối đơn nghỉ.");
      void load();
    } catch (e) {
      setError(errText(e, "Không xử lý được đơn nghỉ."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Đơn nghỉ phép</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Nhân viên (ID)</Label>
                <Input value={employeeId} onChange={e => setEmployeeId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Loại nghỉ</Label>
                <Input type="select" value={type} onChange={e => setType(e.target.value)}>
                  {Object.entries(LEAVE_TYPE).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Từ ngày</Label>
                <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Đến ngày</Label>
                <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Lý do</Label>
                <Input value={reason} onChange={e => setReason(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!employeeId}>
                Tạo đơn
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Nhân viên</th>
                  <th>Loại</th>
                  <th>Thời gian</th>
                  <th>Số ngày</th>
                  <th>Có lương</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(l => (
                  <tr key={l.id}>
                    <td>{l.employeeId}</td>
                    <td>{LEAVE_TYPE[l.type] ?? l.type}</td>
                    <td>
                      {l.startDate} — {l.endDate}
                    </td>
                    <td>{l.days}</td>
                    <td>{l.paid ? "Có" : "Không"}</td>
                    <td>
                      <Badge color={LEAVE_STATUS[l.status]?.color ?? "secondary"}>
                        {LEAVE_STATUS[l.status]?.label ?? l.status}
                      </Badge>
                    </td>
                    <td className="text-nowrap">
                      {l.status === "draft" && (
                        <React.Fragment>
                          <Button size="sm" color="success" className="me-1" onClick={() => void decide(l.id, "approved")}>
                            Duyệt
                          </Button>
                          <Button size="sm" color="danger" outline onClick={() => void decide(l.id, "rejected")}>
                            Từ chối
                          </Button>
                        </React.Fragment>
                      )}
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      Chưa có đơn nghỉ nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Payroll runs + payslips ────────────────────────────────────────────────
const PayrollView = () => {
  const orgId = hrmOrgId();
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [period, setPeriod] = useState("2026-12");
  const [workingDays, setWorkingDays] = useState("26");
  const [adjustmentsJson, setAdjustmentsJson] = useState("[]");
  const [selectedRun, setSelectedRun] = useState<PayrollRun | null>(null);
  const [payslips, setPayslips] = useState<Payslip[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRuns(await listPayrollRuns(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được kỳ lương."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      const run = await createPayrollRun(orgId, {
        period,
        workingDays: Number(workingDays) || undefined,
        adjustments: JSON.parse(adjustmentsJson || "[]"),
      });
      setNotice(`Đã tạo kỳ lương ${run.period} cho ${run.totals.employeeCount} nhân viên.`);
      setSelectedRun(run);
      setPayslips(run.payslips);
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được kỳ lương (kiểm tra JSON điều chỉnh)."));
    }
  };

  const openRun = async (run: PayrollRun) => {
    setSelectedRun(run);
    setError(null);
    try {
      setPayslips(await listPayslips(orgId, run.id));
    } catch (e) {
      setError(errText(e, "Không tải được phiếu lương."));
    }
  };

  const act = async (fn: () => Promise<PayrollRun>, ok: string) => {
    setError(null);
    setNotice(null);
    try {
      const run = await fn();
      setSelectedRun(run);
      setPayslips(run.payslips);
      setNotice(ok);
      void load();
    } catch (e) {
      setError(errText(e, "Thao tác kỳ lương thất bại."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Kỳ lương & phiếu lương</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Kỳ lương (YYYY-MM)</Label>
                <Input value={period} onChange={e => setPeriod(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Số ngày công chuẩn</Label>
                <Input type="number" value={workingDays} onChange={e => setWorkingDays(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup className="mb-0">
                <Label>Điều chỉnh (JSON: employeeId, overtimeHours, otherDeductions)</Label>
                <Input value={adjustmentsJson} onChange={e => setAdjustmentsJson(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!period}>
                Tạo kỳ lương
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-3">
              <thead>
                <tr>
                  <th>Kỳ</th>
                  <th>Trạng thái</th>
                  <th>Nhân viên</th>
                  <th>Tổng gross</th>
                  <th>Tổng thực lĩnh</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {runs.map(r => (
                  <tr key={r.id}>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openRun(r)}>
                        {r.period}
                      </Button>
                    </td>
                    <td>
                      <Badge color={r.status === "paid" ? "success" : r.status === "posted" ? "info" : "warning"}>
                        {r.status === "paid" ? "Đã chi trả" : r.status === "posted" ? "Đã ghi sổ" : "Nháp"}
                      </Badge>
                    </td>
                    <td>{r.totals.employeeCount}</td>
                    <td>{fmtVnd(r.totals.grossTotal)}</td>
                    <td>{fmtVnd(r.totals.netTotal)}</td>
                    <td className="text-nowrap">
                      {r.status === "draft" && (
                        <React.Fragment>
                          <Button size="sm" color="info" className="me-1" onClick={() => void act(() => includeCommissions(orgId, r.id), "Đã gộp hoa hồng bán hàng vào kỳ lương.")}>
                            Gộp hoa hồng
                          </Button>
                          <Button size="sm" color="primary" onClick={() => void act(() => postPayrollRun(orgId, r.id), "Đã ghi sổ kỳ lương (bút toán vào kế toán).")}>
                            Ghi sổ
                          </Button>
                        </React.Fragment>
                      )}
                      {r.status === "posted" && (
                        <Button size="sm" color="success" onClick={() => void act(() => payPayrollRun(orgId, r.id), "Đã chi trả kỳ lương.")}>
                          Chi trả
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {runs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có kỳ lương nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          {selectedRun && (
            <React.Fragment>
              <h6>
                Phiếu lương kỳ {selectedRun.period} ({payslips.length} phiếu)
              </h6>
              <Table responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Nhân viên</th>
                    <th>Lương cơ bản</th>
                    <th>Tăng ca</th>
                    <th>Hoa hồng</th>
                    <th>Gross</th>
                    <th>BHXH/BHYT/BHTN (NLĐ)</th>
                    <th>Thuế TNCN</th>
                    <th>Thực lĩnh</th>
                  </tr>
                </thead>
                <tbody>
                  {payslips.map(s => (
                    <tr key={s.id}>
                      <td>{s.employeeId}</td>
                      <td>{fmtVnd(s.baseSalary)}</td>
                      <td>{fmtVnd(s.overtimePay)}</td>
                      <td>{fmtVnd(s.commission)}</td>
                      <td>{fmtVnd(s.grossPay)}</td>
                      <td>{fmtVnd(s.employeeInsuranceTotal)}</td>
                      <td>{fmtVnd(s.incomeTax)}</td>
                      <td>
                        <strong>{fmtVnd(s.netPay)}</strong>
                      </td>
                    </tr>
                  ))}
                  {payslips.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-muted">
                        Kỳ lương chưa có phiếu lương.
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

// ── Store org config (configuration) ───────────────────────────────────────
const StoreOrgConfigView = () => {
  const orgId = hrmOrgId();
  const [config, setConfig] = useState<StoreOrgConfig | null>(null);
  const [model, setModel] = useState("specialist");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const cfg = await getStoreOrgConfig(orgId);
      setConfig(cfg);
      setModel(cfg.model);
    } catch (e) {
      setError(errText(e, "Không tải được cấu hình tổ chức cửa hàng."));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setError(null);
    setNotice(null);
    try {
      const cfg = await updateStoreOrgConfig(orgId, model as StoreOrgConfig["model"]);
      setConfig(cfg);
      setNotice("Đã lưu mô hình tổ chức cửa hàng.");
    } catch (e) {
      setError(errText(e, "Không lưu được cấu hình."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Cấu hình tổ chức cửa hàng</h5>
          <p className="text-muted fs-13">
            Mô hình tổ chức quyết định cách POS xử lý nhân viên bán hàng: mô hình
            chuyên môn hoá (thu ngân / bán hàng / kho tách vai) hay mô hình kiêm
            nhiệm (một nhân viên làm mọi vai). Cấu hình này được POS đọc khi xếp ca.
          </p>
          <Row className="g-2">
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label>Mô hình tổ chức</Label>
                <Input type="select" value={model} onChange={e => setModel(e.target.value)}>
                  <option value="specialist">Chuyên môn hoá (specialist)</option>
                  <option value="all-in-one">Kiêm nhiệm (all-in-one)</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={save}>
                Lưu cấu hình
              </Button>
            </Col>
          </Row>
          {config && (
            <p className="text-muted fs-13 mt-3 mb-0">
              Hiện tại: <strong>{config.model}</strong> · cập nhật {fmtTime(config.updatedAt)}
              {config.updatedBy ? ` bởi ${config.updatedBy}` : ""}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Job postings ───────────────────────────────────────────────────────────
const JobPostingsView = () => {
  const orgId = hrmOrgId();
  const [items, setItems] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [openings, setOpenings] = useState("1");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listJobPostings(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được tin tuyển dụng."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createJobPosting(orgId, {
        code,
        title,
        departmentId: departmentId || undefined,
        positionId: positionId || undefined,
        openings: Number(openings) || 1,
      });
      setNotice("Đã tạo tin tuyển dụng.");
      setCode("");
      setTitle("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được tin tuyển dụng."));
    }
  };

  const toggle = async (p: JobPosting) => {
    setError(null);
    setNotice(null);
    try {
      await updateJobPosting(orgId, p.id, {
        status: p.status === "open" ? "closed" : "open",
      });
      setNotice("Đã cập nhật trạng thái tin tuyển dụng.");
      void load();
    } catch (e) {
      setError(errText(e, "Không cập nhật được tin tuyển dụng."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tin tuyển dụng</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Mã tin</Label>
                <Input value={code} onChange={e => setCode(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Vị trí tuyển</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Phòng ban (ID)</Label>
                <Input value={departmentId} onChange={e => setDepartmentId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Chức danh (ID)</Label>
                <Input value={positionId} onChange={e => setPositionId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup className="mb-0">
                <Label>Số lượng</Label>
                <Input type="number" value={openings} onChange={e => setOpenings(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!code || !title}>
                Đăng tin
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Vị trí</th>
                  <th>Số lượng</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map(p => (
                  <tr key={p.id}>
                    <td>{p.code}</td>
                    <td>{p.title}</td>
                    <td>{p.openings}</td>
                    <td>
                      <Badge color={p.status === "open" ? "success" : "secondary"}>
                        {p.status === "open" ? "Đang tuyển" : "Đã đóng"}
                      </Badge>
                    </td>
                    <td>
                      <Button size="sm" color="light" onClick={() => void toggle(p)}>
                        {p.status === "open" ? "Đóng tin" : "Mở lại"}
                      </Button>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có tin tuyển dụng nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Candidates ─────────────────────────────────────────────────────────────
const CandidatesView = () => {
  const orgId = hrmOrgId();
  const [page, setPage] = useState<PageResult<Candidate> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [stageFilter, setStageFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [postingId, setPostingId] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [nextStage, setNextStage] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await listCandidates(
          orgId,
          stageFilter ? { stage: stageFilter as CandidateStage } : {},
          pageNo,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được ứng viên."));
    } finally {
      setLoading(false);
    }
  }, [orgId, stageFilter, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createCandidate(orgId, {
        postingId,
        fullName,
        email: email || undefined,
        phone: phone || undefined,
      });
      setNotice("Đã thêm ứng viên.");
      setFullName("");
      void load();
    } catch (e) {
      setError(errText(e, "Không thêm được ứng viên."));
    }
  };

  const move = async (c: Candidate) => {
    const stage = (nextStage[c.id] || "") as CandidateStage;
    if (!stage) return;
    setError(null);
    setNotice(null);
    try {
      await moveCandidateStage(orgId, c.id, {
        stage,
        rejectionReason:
          stage === "rejected" ? (window.prompt("Lý do loại ứng viên?") ?? undefined) : undefined,
      });
      setNotice("Đã chuyển giai đoạn ứng viên.");
      void load();
    } catch (e) {
      setError(errText(e, "Không chuyển được giai đoạn."));
    }
  };

  const convert = async (c: Candidate) => {
    setError(null);
    setNotice(null);
    try {
      const employee = await convertCandidateToEmployee(orgId, c.id, {});
      setNotice(`Đã chuyển ứng viên thành nhân viên ${employee.code} — ${employee.fullName}.`);
      void load();
    } catch (e) {
      setError(errText(e, "Không chuyển được ứng viên thành nhân viên."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Ứng viên & quy trình tuyển dụng</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Tin tuyển dụng (ID)</Label>
                <Input value={postingId} onChange={e => setPostingId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Họ tên ứng viên</Label>
                <Input value={fullName} onChange={e => setFullName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Email</Label>
                <Input value={email} onChange={e => setEmail(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Điện thoại</Label>
                <Input value={phone} onChange={e => setPhone(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!postingId || !fullName}>
                Thêm ứng viên
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3" style={{ maxWidth: 240 }}>
            <Label>Lọc theo giai đoạn</Label>
            <Input
              type="select"
              value={stageFilter}
              onChange={e => {
                setStageFilter(e.target.value);
                setPageNo(1);
              }}
            >
              <option value="">Tất cả</option>
              {CANDIDATE_STAGES.map(s => (
                <option key={s} value={s}>
                  {STAGE_LABEL[s]}
                </option>
              ))}
            </Input>
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Ứng viên</th>
                  <th>Liên hệ</th>
                  <th>Giai đoạn</th>
                  <th>Lịch sử</th>
                  <th>Chuyển giai đoạn</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(c => (
                  <tr key={c.id}>
                    <td>{c.fullName}</td>
                    <td>
                      {c.email ?? ""} {c.phone ? `· ${c.phone}` : ""}
                    </td>
                    <td>
                      <Badge color={c.stage === "hired" ? "success" : c.stage === "rejected" ? "danger" : "info"}>
                        {STAGE_LABEL[c.stage] ?? c.stage}
                      </Badge>
                      {c.employeeId && (
                        <div className="text-muted fs-12">Nhân viên: {c.employeeId}</div>
                      )}
                    </td>
                    <td className="fs-12">
                      {c.stageHistory.map(h => STAGE_LABEL[h.stage] ?? h.stage).join(" → ")}
                    </td>
                    <td>
                      <div className="d-flex gap-1">
                        <Input
                          type="select"
                          bsSize="sm"
                          style={{ maxWidth: 150 }}
                          value={nextStage[c.id] ?? ""}
                          onChange={e =>
                            setNextStage(prev => ({ ...prev, [c.id]: e.target.value }))
                          }
                        >
                          <option value="">Chọn…</option>
                          {CANDIDATE_STAGES.filter(s => s !== c.stage).map(s => (
                            <option key={s} value={s}>
                              {STAGE_LABEL[s]}
                            </option>
                          ))}
                        </Input>
                        <Button size="sm" color="primary" onClick={() => void move(c)}>
                          Chuyển
                        </Button>
                      </div>
                    </td>
                    <td>
                      {(c.stage === "offer" || c.stage === "hired") && !c.employeeId && (
                        <Button size="sm" color="success" onClick={() => void convert(c)}>
                          Tạo nhân viên
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có ứng viên nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const HrmSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Nhân sự & tiền lương" pageTitle="Con người & Vận hành" />
          {section === "departments" && <DepartmentsView />}
          {section === "positions" && <PositionsView />}
          {section === "employees" && <EmployeesView />}
          {section === "contracts" && <ContractsView />}
          {section === "attendance" && <AttendanceView />}
          {section === "leave-requests" && <LeaveView />}
          {section === "payroll-runs" && <PayrollView />}
          {section === "store-org-config" && <StoreOrgConfigView />}
          {section === "job-postings" && <JobPostingsView />}
          {section === "candidates" && <CandidatesView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default HrmSection;
