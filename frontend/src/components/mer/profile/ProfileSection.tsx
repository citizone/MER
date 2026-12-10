"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Container,
  FormGroup,
  Input,
  Label,
  Nav,
  NavItem,
  NavLink,
  Row,
  Spinner,
  TabContent,
  TabPane,
  Table,
} from "reactstrap";
import classnames from "classnames";
import {
  ErrorNotice,
  SuccessNotice,
  errText,
  fmtTime,
} from "@/components/mer/shared";
import { getStoredSession } from "@/lib/mer/api";
import {
  changePassword,
  disableMfa,
  enrollMfa,
  getAccount,
  listSessions,
  updateProfile,
  verifyCredentials,
  verifyMfa,
  type AccountSession,
  type AccountView,
} from "@/lib/mer/users";

// ─────────────────────────────────────────────────────────────────────────────
// Hồ sơ cá nhân — Velzon profile view (template_admin
// src/app/(with-layout)/profile + pages/profile-settings) adapted to MER:
// same profile-foreground / profile-wid-bg cover, avatar-lg header block
// and animation-nav profile-nav tabs, but every value is the signed-in
// account's real data (session + user-accounts API). No demo person, no
// follower counts. Settings tab wires display-name/locale/timezone
// (PATCH profile), change-password (current password verified first via
// auth/verify-credentials) and voluntary MFA enrol/disable.
// ─────────────────────────────────────────────────────────────────────────────

const ROLE_LABEL: Record<string, string> = {
  owner: "Chủ sở hữu",
  admin: "Quản trị viên",
  staff: "Nhân viên",
  customer: "Khách hàng",
};

const STATUS_LABEL: Record<string, string> = {
  invited: "Đã mời",
  active: "Đang hoạt động",
  suspended: "Tạm ngưng",
  closed: "Đã đóng",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "M";
  return (parts[0]![0]! + (parts.length > 1 ? parts[parts.length - 1]![0]! : ""))
    .toUpperCase();
}

export default function ProfileSection({
  initialTab = "overview",
}: {
  initialTab?: string;
}) {
  const [activeTab, setActiveTab] = useState(
    initialTab === "settings" ? "settings" : "overview"
  );
  const [session] = useState<any | null>(() => getStoredSession());
  const orgId: string = session?.orgId ?? "";
  const accountId: string = session?.accountId ?? "";
  const [account, setAccount] = useState<AccountView | null>(null);
  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [locale, setLocale] = useState("vi");
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!orgId || !accountId) return;
    try {
      const data = await getAccount(orgId, accountId);
      setAccount(data);
      setDisplayName(data.displayName);
      setLocale(data.profile?.locale ?? "vi");
      setTimezone(data.profile?.timezone ?? "Asia/Ho_Chi_Minh");
    } catch (e) {
      setError(
        errText(e, "Không tải được thông tin tài khoản, đang hiện dữ liệu phiên đăng nhập.")
      );
    }
    try {
      setSessions(await listSessions(orgId, accountId));
    } catch {
      setSessions([]);
    }
  }, [orgId, accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const displayNameShown =
    account?.displayName || session?.displayName || session?.email || "Người dùng MER";
  const email = account?.email || session?.email || "—";
  const roles = account?.roles ?? [];
  const permissions = account?.permissions ?? session?.permissions ?? [];
  const mfaEnabled = account?.mfaEnabled ?? false;

  const run = async (fn: () => Promise<void>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = () =>
    run(async () => {
      const updated = await updateProfile(orgId, accountId, {
        displayName: displayName.trim(),
        locale,
        timezone: timezone.trim(),
      });
      setAccount(updated);
    }, "Đã lưu thông tin hồ sơ.");

  const submitPassword = () =>
    run(async () => {
      if (newPassword !== confirmPassword) {
        throw new Error("Mật khẩu mới và phần xác nhận chưa khớp.");
      }
      // Verify the current password before using the manage endpoint.
      await verifyCredentials(orgId, { email, password: currentPassword });
      await changePassword(orgId, accountId, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }, "Đã đổi mật khẩu. Hãy dùng mật khẩu mới cho lần đăng nhập tiếp theo.");

  const startEnroll = () =>
    run(async () => {
      const result: any = await enrollMfa(orgId, accountId);
      setMfaSecret(result?.secret ?? null);
      setRecoveryCodes([]);
    }, "Đã tạo khoá MFA. Nhập khoá vào ứng dụng xác thực rồi xác nhận bằng mã 6 số.");

  const confirmEnroll = () =>
    run(async () => {
      const result: any = await verifyMfa(orgId, accountId, mfaCode.trim());
      setRecoveryCodes(
        Array.isArray(result?.recoveryCodes) ? result.recoveryCodes : []
      );
      setMfaSecret(null);
      setMfaCode("");
      await load();
    }, "Đã bật xác thực hai lớp (MFA). Lưu mã khôi phục ở nơi an toàn.");

  const submitDisableMfa = () =>
    run(async () => {
      await disableMfa(orgId, accountId, mfaCode.trim());
      setMfaCode("");
      await load();
    }, "Đã tắt xác thực hai lớp (MFA).");

  return (
    <div className="page-content">
      <Container fluid>
        <div className="profile-foreground position-relative mx-n4 mt-n4">
          <div
            className="profile-wid-bg"
            style={{
              minHeight: 180,
              background:
                "linear-gradient(135deg, var(--vz-primary) 0%, #405189 100%)",
            }}
          ></div>
        </div>
        <div className="pt-4 mb-4 mb-lg-3 pb-lg-4">
          <Row className="g-4">
            <div className="col-auto">
              <div className="avatar-lg">
                {account?.profile?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={account.profile.avatarUrl}
                    alt={displayNameShown}
                    className="img-thumbnail rounded-circle"
                    width={96}
                    height={96}
                  />
                ) : (
                  <span className="avatar-title bg-primary-subtle text-primary img-thumbnail rounded-circle fs-24">
                    {initials(displayNameShown)}
                  </span>
                )}
              </div>
            </div>
            <Col>
              <div className="p-2">
                <h3 className="text-white mb-1">{displayNameShown}</h3>
                <p className="text-white text-opacity-75">
                  {roles.length > 0
                    ? roles.map(r => ROLE_LABEL[r] ?? r).join(" · ")
                    : "Tài khoản MER"}
                </p>
                <div className="hstack text-white-50 gap-1">
                  <div className="me-2">
                    <i className="ri-mail-line me-1 text-white text-opacity-75 fs-16 align-middle"></i>
                    {email}
                  </div>
                  <div>
                    <i className="ri-shield-check-line me-1 text-white text-opacity-75 fs-16 align-middle"></i>
                    MFA: {mfaEnabled ? "đang bật" : "chưa bật"}
                  </div>
                </div>
              </div>
            </Col>
            <Col xs={12} className="col-lg-auto order-last order-lg-0">
              <Row className="text text-white-50 text-center">
                <Col lg={6} xs={4}>
                  <div className="p-2">
                    <h4 className="text-white mb-1">{permissions.length}</h4>
                    <p className="fs-14 mb-0">Quyền hiệu lực</p>
                  </div>
                </Col>
                <Col lg={6} xs={4}>
                  <div className="p-2">
                    <h4 className="text-white mb-1">
                      {sessions.filter(s => !s.revokedAt).length}
                    </h4>
                    <p className="fs-14 mb-0">Phiên đang mở</p>
                  </div>
                </Col>
              </Row>
            </Col>
          </Row>
        </div>

        <ErrorNotice error={error} />
        <SuccessNotice message={success} />

        <Row>
          <Col lg={12}>
            <div className="d-flex">
              <Nav
                pills
                className="animation-nav profile-nav gap-2 gap-lg-3 flex-grow-1"
                role="tablist"
              >
                <NavItem className="fs-14">
                  <NavLink
                    href="#overview-tab"
                    className={classnames({ active: activeTab === "overview" })}
                    onClick={e => {
                      e.preventDefault();
                      setActiveTab("overview");
                    }}
                  >
                    <i className="ri-airplay-fill d-inline-block d-md-none"></i>{" "}
                    <span className="d-none d-md-inline-block">Tổng quan</span>
                  </NavLink>
                </NavItem>
                <NavItem className="fs-14">
                  <NavLink
                    href="#settings-tab"
                    className={classnames({ active: activeTab === "settings" })}
                    onClick={e => {
                      e.preventDefault();
                      setActiveTab("settings");
                    }}
                  >
                    <i className="ri-settings-3-fill d-inline-block d-md-none"></i>{" "}
                    <span className="d-none d-md-inline-block">
                      Cài đặt hồ sơ
                    </span>
                  </NavLink>
                </NavItem>
              </Nav>
            </div>
            <TabContent activeTab={activeTab} className="pt-4">
              <TabPane tabId="overview">
                <Row>
                  <Col lg={6}>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">Thông tin tài khoản</h5>
                        <Table className="table-borderless align-middle mb-0">
                          <tbody>
                            <tr>
                              <th scope="row" style={{ width: 180 }}>Họ tên</th>
                              <td>{displayNameShown}</td>
                            </tr>
                            <tr>
                              <th scope="row">Email</th>
                              <td>{email}</td>
                            </tr>
                            <tr>
                              <th scope="row">Vai trò</th>
                              <td>
                                {roles.length > 0
                                  ? roles.map(r => (
                                      <Badge key={r} color="primary" className="me-1">
                                        {ROLE_LABEL[r] ?? r}
                                      </Badge>
                                    ))
                                  : "—"}
                                {(account?.jobRoles ?? []).map(r => (
                                  <Badge key={r} color="info" className="me-1">
                                    {r}
                                  </Badge>
                                ))}
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">Trạng thái</th>
                              <td>
                                {account
                                  ? (STATUS_LABEL[account.status] ?? account.status)
                                  : "Đang hoạt động"}
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">Ngôn ngữ</th>
                              <td>{locale === "en" ? "English" : "Tiếng Việt"}</td>
                            </tr>
                            <tr>
                              <th scope="row">Múi giờ</th>
                              <td>{timezone}</td>
                            </tr>
                            <tr>
                              <th scope="row">Ngày tạo</th>
                              <td>{account ? fmtTime(account.createdAt) : "—"}</td>
                            </tr>
                          </tbody>
                        </Table>
                      </CardBody>
                    </Card>
                  </Col>
                  <Col lg={6}>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">Phiên đăng nhập</h5>
                        {sessions.length > 0 ? (
                          <Table hover responsive className="align-middle mb-0">
                            <thead>
                              <tr>
                                <th>Thiết bị</th>
                                <th>Tạo lúc</th>
                                <th>Trạng thái</th>
                              </tr>
                            </thead>
                            <tbody>
                              {sessions.map(s => (
                                <tr key={s.id}>
                                  <td className="fs-13">{s.deviceLabel}</td>
                                  <td className="fs-13">{fmtTime(s.createdAt)}</td>
                                  <td>
                                    <Badge color={s.revokedAt ? "secondary" : "success"}>
                                      {s.revokedAt ? "Đã thu hồi" : "Đang mở"}
                                    </Badge>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        ) : (
                          <p className="text-muted mb-0">
                            Không có dữ liệu phiên để hiển thị.
                          </p>
                        )}
                      </CardBody>
                    </Card>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">
                          Quyền hiệu lực ({permissions.length})
                        </h5>
                        <p className="text-muted fs-13 mb-0">
                          {permissions.length > 0
                            ? permissions.join(" · ")
                            : "Phiên hiện tại không ghi nhận quyền module nào."}
                        </p>
                      </CardBody>
                    </Card>
                  </Col>
                </Row>
              </TabPane>
              <TabPane tabId="settings">
                <Row>
                  <Col lg={6}>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">Thông tin hiển thị</h5>
                        <FormGroup>
                          <Label>Họ tên hiển thị</Label>
                          <Input
                            value={displayName}
                            onChange={e => setDisplayName(e.target.value)}
                          />
                        </FormGroup>
                        <FormGroup>
                          <Label>Ngôn ngữ</Label>
                          <Input
                            type="select"
                            value={locale}
                            onChange={e => setLocale(e.target.value)}
                          >
                            <option value="vi">Tiếng Việt</option>
                            <option value="en">English</option>
                          </Input>
                        </FormGroup>
                        <FormGroup>
                          <Label>Múi giờ</Label>
                          <Input
                            value={timezone}
                            onChange={e => setTimezone(e.target.value)}
                          />
                        </FormGroup>
                        <Button
                          color="primary"
                          disabled={busy || !displayName.trim()}
                          onClick={() => void saveProfile()}
                        >
                          {busy ? <Spinner size="sm" /> : "Lưu thay đổi"}
                        </Button>
                      </CardBody>
                    </Card>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">Đổi mật khẩu</h5>
                        <FormGroup>
                          <Label>Mật khẩu hiện tại</Label>
                          <Input
                            type="password"
                            value={currentPassword}
                            onChange={e => setCurrentPassword(e.target.value)}
                            autoComplete="current-password"
                          />
                        </FormGroup>
                        <FormGroup>
                          <Label>Mật khẩu mới</Label>
                          <Input
                            type="password"
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            autoComplete="new-password"
                          />
                        </FormGroup>
                        <FormGroup>
                          <Label>Nhập lại mật khẩu mới</Label>
                          <Input
                            type="password"
                            value={confirmPassword}
                            onChange={e => setConfirmPassword(e.target.value)}
                            autoComplete="new-password"
                          />
                        </FormGroup>
                        <Button
                          color="primary"
                          disabled={
                            busy || !currentPassword || !newPassword || !confirmPassword
                          }
                          onClick={() => void submitPassword()}
                        >
                          {busy ? <Spinner size="sm" /> : "Đổi mật khẩu"}
                        </Button>
                      </CardBody>
                    </Card>
                  </Col>
                  <Col lg={6}>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">
                          Xác thực hai lớp (MFA)
                        </h5>
                        <p className="text-muted">
                          Trạng thái:{" "}
                          <Badge color={mfaEnabled ? "success" : "secondary"}>
                            {mfaEnabled ? "Đang bật" : "Chưa bật"}
                          </Badge>{" "}
                          MFA là tự nguyện; khi đã bật, đăng nhập sẽ yêu cầu mã
                          từ ứng dụng xác thực.
                        </p>
                        {!mfaEnabled && !mfaSecret ? (
                          <Button
                            color="primary"
                            disabled={busy}
                            onClick={() => void startEnroll()}
                          >
                            {busy ? <Spinner size="sm" /> : "Bật MFA"}
                          </Button>
                        ) : null}
                        {mfaSecret ? (
                          <React.Fragment>
                            <FormGroup>
                              <Label>Khoá bí mật (nhập vào ứng dụng xác thực)</Label>
                              <Input value={mfaSecret} readOnly />
                            </FormGroup>
                            <FormGroup>
                              <Label>Mã xác thực 6 số</Label>
                              <Input
                                value={mfaCode}
                                onChange={e => setMfaCode(e.target.value)}
                                inputMode="numeric"
                                placeholder="123456"
                              />
                            </FormGroup>
                            <Button
                              color="success"
                              disabled={busy || !mfaCode.trim()}
                              onClick={() => void confirmEnroll()}
                            >
                              {busy ? <Spinner size="sm" /> : "Xác nhận bật MFA"}
                            </Button>
                          </React.Fragment>
                        ) : null}
                        {recoveryCodes.length > 0 ? (
                          <div className="mt-3">
                            <Label>Mã khôi phục (chỉ hiện một lần)</Label>
                            <p className="fs-13 mb-0">
                              {recoveryCodes.map(code => (
                                <code key={code} className="me-2">{code}</code>
                              ))}
                            </p>
                          </div>
                        ) : null}
                        {mfaEnabled ? (
                          <React.Fragment>
                            <FormGroup>
                              <Label>Mã xác thực hoặc mã khôi phục để tắt MFA</Label>
                              <Input
                                value={mfaCode}
                                onChange={e => setMfaCode(e.target.value)}
                                inputMode="numeric"
                                placeholder="123456"
                              />
                            </FormGroup>
                            <Button
                              color="danger"
                              disabled={busy || !mfaCode.trim()}
                              onClick={() => void submitDisableMfa()}
                            >
                              {busy ? <Spinner size="sm" /> : "Tắt MFA"}
                            </Button>
                          </React.Fragment>
                        ) : null}
                      </CardBody>
                    </Card>
                  </Col>
                </Row>
              </TabPane>
            </TabContent>
          </Col>
        </Row>
      </Container>
    </div>
  );
}
