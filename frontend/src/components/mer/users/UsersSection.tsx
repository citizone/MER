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
import OnboardingChecklist from "@/components/mer/onboarding/OnboardingChecklist";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  acceptInvite,
  activateAccount,
  assignJobRole,
  assignRole,
  challengeMfa,
  changePassword,
  closeAccount,
  createSession,
  enrollMfa,
  getAccount,
  getEffectivePermissions,
  inviteStaff,
  listAccounts,
  listJobRoles,
  listRoles,
  listSessions,
  mergeAccounts,
  registerCustomer,
  removeJobRole,
  revokeAllSessions,
  revokeSession,
  suspendAccount,
  switchRoleContext,
  trustDevice,
  updateProfile,
  usersOrgId,
  verifyCredentials,
  verifyEmail,
  verifyMfa,
  type AccountSession,
  type AccountStatus,
  type AccountView,
  type JobRoleName,
  type RoleName,
} from "@/lib/mer/users";

// ─────────────────────────────────────────────────────────────────────────────
// user-accounts admin screens (frontend Phase 6 — FE-15, hệ thống).
// Submenus: user-accounts / invite / register / accept-invite /
// verify-email / auth / job-roles / roles. Account detail carries the
// lifecycle actions, role + job-role assignment with role context,
// sessions and MFA — all against the real ARCH-03 endpoints.
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<AccountStatus, string> = {
  invited: "warning",
  active: "success",
  suspended: "danger",
  closed: "dark",
};

const STATUS_LABEL: Record<AccountStatus, string> = {
  invited: "Đã mời",
  active: "Đang hoạt động",
  suspended: "Tạm ngưng",
  closed: "Đã đóng",
};

const JOB_ROLES: JobRoleName[] = [
  "cashier",
  "salesperson",
  "warehouse",
  "technician",
  "store-manager",
  "accountant",
];

const AccountsView = () => {
  const orgId = useOrgId(usersOrgId);
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<AccountView> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [selected, setSelected] = useState<AccountView | null>(null);
  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [roleSel, setRoleSel] = useState<RoleName>("staff");
  const [jobRoleSel, setJobRoleSel] = useState<JobRoleName>("cashier");
  const [duplicateId, setDuplicateId] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaEnrollInfo, setMfaEnrollInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const result = await listAccounts(
        orgId,
        {
          kind: (kind || undefined) as AccountView["kind"],
          status: (status || undefined) as AccountStatus,
        },
        pageNum,
        20
      );
      setPage(result);
    } catch (e) {
      setError(errText(e, "Không tải được danh sách tài khoản."));
    }
  }, [orgId, kind, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (account: AccountView) => {
    setSelected(account);
    setError(null);
    try {
      const [detail, sess, eff] = await Promise.all([
        getAccount(orgId, account.id),
        listSessions(orgId, account.id),
        getEffectivePermissions(orgId, account.id),
      ]);
      setSelected(detail);
      setSessions(sess);
      setPermissions(eff.permissions ?? []);
    } catch (e) {
      setError(errText(e, "Không tải được chi tiết tài khoản."));
    }
  };

  const act = async (label: string, run: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await run();
      setSuccess(label);
      await load();
      if (selected) await openDetail(selected);
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Row>
        <Col xl={selected ? 7 : 12}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
                <h5 className="card-title mb-0 flex-grow-1">Tài khoản người dùng</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 150 }}
                  value={kind}
                  onChange={e => {
                    setKind(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi loại</option>
                  <option value="staff">Nhân viên</option>
                  <option value="customer">Khách hàng</option>
                </Input>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 160 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(STATUS_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Input>
              </div>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Người dùng</th>
                    <th>Loại</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>MFA</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {(page?.items ?? []).map(a => (
                    <tr key={a.id}>
                      <td>
                        <div className="fw-medium">{a.displayName}</div>
                        <div className="text-muted fs-12">{a.email}</div>
                      </td>
                      <td>{a.kind === "staff" ? "Nhân viên" : "Khách hàng"}</td>
                      <td>
                        {a.roles.map(r => (
                          <Badge key={r} color="primary" className="me-1">
                            {r}
                          </Badge>
                        ))}
                        {a.jobRoles.map(r => (
                          <Badge key={r} color="info" className="me-1">
                            {r}
                          </Badge>
                        ))}
                      </td>
                      <td>
                        <Badge color={STATUS_BADGE[a.status]}>
                          {STATUS_LABEL[a.status]}
                        </Badge>
                      </td>
                      <td>{a.mfaEnabled ? "Đã bật" : a.mfaRequired ? "Bắt buộc" : "—"}</td>
                      <td>
                        <Button
                          size="sm"
                          color="light"
                          onClick={() => void openDetail(a)}
                        >
                          Chi tiết
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {(page?.items ?? []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Chưa có tài khoản nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={page} onChange={setPageNum} />
            </CardBody>
          </Card>
        </Col>
        {selected && (
          <Col xl={5}>
            <Card>
              <CardBody>
                <h5 className="card-title mb-1">{selected.displayName}</h5>
                <p className="text-muted fs-13 mb-3">
                  {selected.email} · tạo {fmtTime(selected.createdAt)}
                </p>
                <div className="d-flex gap-2 flex-wrap mb-3">
                  <Button
                    size="sm"
                    color="success"
                    disabled={busy}
                    onClick={() =>
                      void act("Đã kích hoạt tài khoản.", () =>
                        activateAccount(orgId, selected.id)
                      )
                    }
                  >
                    Kích hoạt
                  </Button>
                  <Button
                    size="sm"
                    color="warning"
                    disabled={busy}
                    onClick={() =>
                      void act("Đã tạm ngưng tài khoản.", () =>
                        suspendAccount(orgId, selected.id)
                      )
                    }
                  >
                    Tạm ngưng
                  </Button>
                  <Button
                    size="sm"
                    color="danger"
                    disabled={busy}
                    onClick={() =>
                      void act("Đã đóng tài khoản.", () =>
                        closeAccount(orgId, selected.id)
                      )
                    }
                  >
                    Đóng
                  </Button>
                </div>
                <FormGroup>
                  <Label>Hồ sơ — tên hiển thị mới</Label>
                  <div className="d-flex gap-2">
                    <Input
                      defaultValue={selected.displayName}
                      id="ua-display-name"
                    />
                    <Button
                      size="sm"
                      color="primary"
                      disabled={busy}
                      onClick={() => {
                        const el = document.getElementById(
                          "ua-display-name"
                        ) as HTMLInputElement | null;
                        void act("Đã cập nhật hồ sơ.", () =>
                          updateProfile(orgId, selected.id, {
                            displayName: el?.value,
                          })
                        );
                      }}
                    >
                      Lưu
                    </Button>
                  </div>
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Gán vai trò nền tảng</Label>
                      <div className="d-flex gap-2">
                        <Input
                          type="select"
                          value={roleSel}
                          onChange={e => setRoleSel(e.target.value as RoleName)}
                        >
                          {["owner", "admin", "staff", "customer"].map(r => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </Input>
                        <Button
                          size="sm"
                          color="primary"
                          disabled={busy}
                          onClick={() =>
                            void act("Đã gán vai trò.", () =>
                              assignRole(orgId, selected.id, roleSel)
                            )
                          }
                        >
                          Gán
                        </Button>
                      </div>
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Gán vai trò công việc (GAP-20)</Label>
                      <div className="d-flex gap-2">
                        <Input
                          type="select"
                          value={jobRoleSel}
                          onChange={e =>
                            setJobRoleSel(e.target.value as JobRoleName)
                          }
                        >
                          {JOB_ROLES.map(r => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </Input>
                        <Button
                          size="sm"
                          color="primary"
                          disabled={busy}
                          onClick={() =>
                            void act("Đã gán vai trò công việc.", () =>
                              assignJobRole(orgId, selected.id, jobRoleSel)
                            )
                          }
                        >
                          Gán
                        </Button>
                      </div>
                    </FormGroup>
                  </Col>
                </Row>
                <div className="mb-3">
                  <span className="text-muted fs-13">Vai trò công việc đang giữ: </span>
                  {selected.jobRoles.map(r => (
                    <Badge
                      key={r}
                      color="info"
                      className="me-1"
                      style={{ cursor: "pointer" }}
                      title="Bấm để gỡ"
                      onClick={() =>
                        void act(`Đã gỡ vai trò ${r}.`, () =>
                          removeJobRole(orgId, selected.id, r)
                        )
                      }
                    >
                      {r} ×
                    </Badge>
                  ))}
                  <div className="mt-2">
                    <Button
                      size="sm"
                      color="light"
                      disabled={busy}
                      onClick={() =>
                        void act("Đã chuyển ngữ cảnh vai trò sang vai trò đầu tiên đang giữ.", () =>
                          switchRoleContext(
                            orgId,
                            selected.id,
                            selected.jobRoles.slice(0, 1)
                          )
                        )
                      }
                    >
                      Bật ngữ cảnh vai trò đầu tiên
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="light"
                      disabled={busy}
                      onClick={() =>
                        void act("Đã xoá ngữ cảnh vai trò.", () =>
                          switchRoleContext(orgId, selected.id, [])
                        )
                      }
                    >
                      Xoá ngữ cảnh
                    </Button>
                  </div>
                </div>
                <FormGroup>
                  <Label>Gộp tài khoản trùng — ID tài khoản trùng</Label>
                  <div className="d-flex gap-2">
                    <Input
                      value={duplicateId}
                      onChange={e => setDuplicateId(e.target.value)}
                      placeholder="UUID tài khoản trùng"
                    />
                    <Button
                      size="sm"
                      color="secondary"
                      disabled={busy || !duplicateId}
                      onClick={() =>
                        void act("Đã gộp tài khoản.", () =>
                          mergeAccounts(orgId, selected.id, duplicateId)
                        )
                      }
                    >
                      Gộp
                    </Button>
                  </div>
                </FormGroup>
                <FormGroup>
                  <Label>Đặt mật khẩu mới</Label>
                  <div className="d-flex gap-2">
                    <Input
                      type="password"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                    />
                    <Button
                      size="sm"
                      color="secondary"
                      disabled={busy || newPassword.length < 8}
                      onClick={() =>
                        void act("Đã đổi mật khẩu.", () =>
                          changePassword(orgId, selected.id, newPassword)
                        )
                      }
                    >
                      Đổi
                    </Button>
                  </div>
                </FormGroup>
                <hr />
                <h6>Quyền hiệu lực ({permissions.length})</h6>
                <p className="fs-12 text-muted">
                  {permissions.length > 0
                    ? permissions.join(" · ")
                    : "Chưa tải hoặc tài khoản không có quyền nào."}
                </p>
                <h6>Phiên đăng nhập ({sessions.length})</h6>
                <Table size="sm" className="align-middle">
                  <tbody>
                    {sessions.map(s => (
                      <tr key={s.id}>
                        <td>
                          {s.deviceLabel}
                          {s.trustedDevice ? " · thiết bị tin cậy" : ""}
                          <div className="text-muted fs-12">
                            Hoạt động {fmtTime(s.lastSeenAt)}
                            {s.revokedAt ? ` · đã thu hồi ${fmtTime(s.revokedAt)}` : ""}
                          </div>
                        </td>
                        <td className="text-end">
                          {!s.revokedAt && (
                            <React.Fragment>
                              <Button
                                size="sm"
                                color="light"
                                disabled={busy}
                                onClick={() =>
                                  void act("Đã đánh dấu thiết bị tin cậy.", () =>
                                    trustDevice(orgId, selected.id, s.id)
                                  )
                                }
                              >
                                Tin cậy
                              </Button>{" "}
                              <Button
                                size="sm"
                                color="light"
                                disabled={busy}
                                onClick={() =>
                                  void act("Đã thu hồi phiên.", () =>
                                    revokeSession(orgId, selected.id, s.id)
                                  )
                                }
                              >
                                Thu hồi
                              </Button>
                            </React.Fragment>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <div className="d-flex gap-2 flex-wrap">
                  <Button
                    size="sm"
                    color="light"
                    disabled={busy}
                    onClick={() =>
                      void act("Đã mở phiên mới.", () =>
                        createSession(orgId, selected.id, {
                          deviceLabel: "MER Admin (web)",
                          trustedDevice: false,
                        })
                      )
                    }
                  >
                    Mở phiên mới
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    disabled={busy}
                    onClick={() =>
                      void act("Đã thu hồi mọi phiên.", () =>
                        revokeAllSessions(orgId, selected.id)
                      )
                    }
                  >
                    Thu hồi mọi phiên
                  </Button>
                </div>
                <hr />
                <h6>MFA (TOTP)</h6>
                {mfaEnrollInfo && (
                  <p className="fs-12 text-break">{mfaEnrollInfo}</p>
                )}
                <div className="d-flex gap-2 flex-wrap align-items-end">
                  <Button
                    size="sm"
                    color="primary"
                    disabled={busy}
                    onClick={() =>
                      void (async () => {
                        setBusy(true);
                        try {
                          const info = await enrollMfa(orgId, selected.id);
                          setMfaEnrollInfo(
                            `Thông tin đăng ký MFA: ${JSON.stringify(info)}`
                          );
                        } catch (e) {
                          setError(errText(e, "Không đăng ký được MFA."));
                        } finally {
                          setBusy(false);
                        }
                      })()
                    }
                  >
                    Đăng ký MFA
                  </Button>
                  <FormGroup className="mb-0">
                    <Input
                      placeholder="Mã 6 số"
                      value={mfaCode}
                      onChange={e => setMfaCode(e.target.value)}
                      style={{ width: 120 }}
                    />
                  </FormGroup>
                  <Button
                    size="sm"
                    color="light"
                    disabled={busy || mfaCode.length < 6}
                    onClick={() =>
                      void act("Đã xác thực mã MFA.", () =>
                        verifyMfa(orgId, selected.id, mfaCode)
                      )
                    }
                  >
                    Xác thực đăng ký
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    disabled={busy || mfaCode.length < 6}
                    onClick={() =>
                      void act("Đã kiểm tra mã MFA.", () =>
                        challengeMfa(orgId, selected.id, mfaCode)
                      )
                    }
                  >
                    Kiểm tra mã
                  </Button>
                </div>
              </CardBody>
            </Card>
          </Col>
        )}
      </Row>
    </React.Fragment>
  );
};

const InviteView = () => {
  const orgId = useOrgId(usersOrgId);
  const [form, setForm] = useState({ email: "", displayName: "", role: "staff" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await inviteStaff(orgId, {
        email: form.email,
        displayName: form.displayName,
        role: form.role as RoleName,
      });
      setSuccess("Đã gửi lời mời. Tài khoản ở trạng thái Đã mời cho tới khi chấp nhận.");
      setForm({ email: "", displayName: "", role: "staff" });
    } catch (e) {
      setError(errText(e, "Không mời được người dùng."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Mời nhân viên</h5>
          <Row>
            <Col md={4}>
              <FormGroup>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Họ tên</Label>
                <Input
                  value={form.displayName}
                  onChange={e => setForm({ ...form, displayName: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Vai trò</Label>
                <Input
                  type="select"
                  value={form.role}
                  onChange={e => setForm({ ...form, role: e.target.value })}
                >
                  {["owner", "admin", "staff"].map(r => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.email || !form.displayName} onClick={() => void submit()}>
            {busy ? <Spinner size="sm" /> : "Gửi lời mời"}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            Vai trò owner/admin bắt buộc hoàn tất đăng ký MFA trước khi được cấp phiên (USR-05).
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const RegisterView = () => {
  const orgId = useOrgId(usersOrgId);
  const [form, setForm] = useState({ email: "", displayName: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await registerCustomer(orgId, form);
      setSuccess("Đã đăng ký tài khoản khách hàng.");
      setForm({ email: "", displayName: "", password: "" });
    } catch (e) {
      setError(errText(e, "Không đăng ký được tài khoản."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Đăng ký tài khoản khách hàng</h5>
          <Row>
            <Col md={4}>
              <FormGroup>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Họ tên</Label>
                <Input value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Mật khẩu</Label>
                <Input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.email || form.password.length < 8} onClick={() => void submit()}>
            {busy ? <Spinner size="sm" /> : "Đăng ký"}
          </Button>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const TokenFlowView = ({ mode }: { mode: "accept-invite" | "verify-email" }) => {
  const orgId = useOrgId(usersOrgId);
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (mode === "accept-invite") {
        await acceptInvite(orgId, { token, password });
        setSuccess("Đã chấp nhận lời mời và đặt mật khẩu.");
      } else {
        await verifyEmail(orgId, { token });
        setSuccess("Đã xác thực email.");
      }
    } catch (e) {
      setError(errText(e, "Thao tác thất bại — token có thể đã hết hạn."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {mode === "accept-invite" ? "Chấp nhận lời mời" : "Xác thực email"}
          </h5>
          <Row>
            <Col md={6}>
              <FormGroup>
                <Label>Token</Label>
                <Input value={token} onChange={e => setToken(e.target.value)} placeholder="Token từ email" />
              </FormGroup>
            </Col>
            {mode === "accept-invite" && (
              <Col md={6}>
                <FormGroup>
                  <Label>Mật khẩu mới</Label>
                  <Input type="password" value={password} onChange={e => setPassword(e.target.value)} />
                </FormGroup>
              </Col>
            )}
          </Row>
          <Button
            color="primary"
            disabled={busy || !token || (mode === "accept-invite" && password.length < 8)}
            onClick={() => void submit()}
          >
            {busy ? <Spinner size="sm" /> : "Xác nhận"}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            Đây là bề mặt quản trị cho các luồng token; người dùng cuối thực hiện chúng từ email của họ.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AuthView = () => {
  const orgId = useOrgId(usersOrgId);
  const [form, setForm] = useState({ email: "", password: "" });
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await verifyCredentials(orgId, form);
      setResult(
        r.verified
          ? `Thông tin đăng nhập hợp lệ${r.mfaRequired ? " — tài khoản yêu cầu thêm bước MFA" : ""}.`
          : "Thông tin đăng nhập KHÔNG hợp lệ (USR-09: phản hồi đồng nhất, khoá tạm sau nhiều lần sai)."
      );
    } catch (e) {
      setError(errText(e, "Không kiểm tra được thông tin đăng nhập."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      {result && <SuccessNotice message={result} />}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Kiểm tra thông tin đăng nhập (USR-09)</h5>
          <Row>
            <Col md={5}>
              <FormGroup>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>Mật khẩu</Label>
                <Input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <FormGroup className="w-100">
                <Button color="primary" block disabled={busy || !form.email || !form.password} onClick={() => void submit()}>
                  {busy ? <Spinner size="sm" /> : "Kiểm tra"}
                </Button>
              </FormGroup>
            </Col>
          </Row>
          <p className="text-muted fs-13 mb-0">
            Endpoint POST /auth/verify-credentials là cổng đăng nhập thật của trang quản trị kể từ Batch 8 (USR-09).
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const RolesView = ({ kind }: { kind: "roles" | "job-roles" }) => {
  const orgId = useOrgId(usersOrgId);
  const [rows, setRows] = useState<{ name: string; permissions: string[] }[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    (kind === "roles" ? listRoles(orgId) : listJobRoles(orgId))
      .then(data =>
        setRows(
          (data as any[]).map(d => ({
            name: d.role ?? d.jobRole,
            permissions: d.permissions ?? [],
          }))
        )
      )
      .catch(e => setError(errText(e, "Không tải được danh sách vai trò.")));
  }, [orgId, kind]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {kind === "roles" ? "Vai trò nền tảng & quyền" : "Vai trò công việc & quyền (GAP-20)"}
          </h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Vai trò</th>
                <th>Quyền</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.name}>
                  <td className="fw-medium">{r.name}</td>
                  <td className="fs-13">
                    {r.permissions.length > 0 ? r.permissions.join(" · ") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted fs-13 mt-3 mb-0">
            Quyền hiệu lực của một tài khoản là hợp của vai trò nền tảng và các vai trò công việc đang giữ
            (hoặc chỉ các vai trò trong ngữ cảnh đang bật).
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const UsersSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    "user-accounts": "Tài khoản người dùng",
    invite: "Mời người dùng",
    register: "Đăng ký tài khoản",
    "accept-invite": "Chấp nhận lời mời",
    "verify-email": "Xác thực email",
    auth: "Xác thực & phiên",
    "job-roles": "Vai trò công việc",
    roles: "Vai trò & quyền",
    onboarding: "Hướng dẫn thiết lập",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Người dùng & phân quyền"}
          pageTitle="Hệ thống · Người dùng"
        />
        {section === "user-accounts" && <AccountsView />}
        {section === "invite" && <InviteView />}
        {section === "register" && <RegisterView />}
        {section === "accept-invite" && <TokenFlowView mode="accept-invite" />}
        {section === "verify-email" && <TokenFlowView mode="verify-email" />}
        {section === "auth" && <AuthView />}
        {section === "job-roles" && <RolesView kind="job-roles" />}
        {section === "roles" && <RolesView kind="roles" />}
        {section === "onboarding" && <OnboardingChecklist alwaysShow />}
      </div>
    </div>
  );
};

export default UsersSection;
