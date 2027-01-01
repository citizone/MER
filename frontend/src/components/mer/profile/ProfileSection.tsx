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
import { useTranslation } from "react-i18next";
import {
  changePassword,
  disableMfa,
  enrollMfa,
  getOwnProfile,
  listSessions,
  updateOwnProfile,
  verifyCredentials,
  verifyMfa,
  type AccountSession,
  type AccountView,
} from "@/lib/mer/users";

// ─────────────────────────────────────────────────────────────────────────────
// Personal profile — Velzon profile view (template_admin
// src/app/(with-layout)/profile + pages/profile-settings) adapted to MER:
// same profile-foreground / profile-wid-bg cover, avatar-lg header block
// and animation-nav profile-nav tabs, but every value is the signed-in
// account's real data (session + user-accounts API). No demo person, no
// follower counts. Settings tab wires display-name/locale/timezone
// (PATCH profile), change-password (current password verified first via
// auth/verify-credentials) and voluntary MFA enrol/disable.
// ─────────────────────────────────────────────────────────────────────────────

const ROLE_LABEL_KEYS: Record<string, string> = {
  owner: "mer.profile.role.owner",
  admin: "mer.profile.role.admin",
  staff: "mer.profile.role.staff",
  customer: "mer.profile.role.customer",
};

const STATUS_LABEL_KEYS: Record<string, string> = {
  invited: "mer.profile.status.invited",
  active: "mer.profile.status.active",
  suspended: "mer.profile.status.suspended",
  closed: "mer.profile.status.closed",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "M";
  return (
    parts[0]![0]! + (parts.length > 1 ? parts[parts.length - 1]![0]! : "")
  ).toUpperCase();
}

export default function ProfileSection({
  initialTab = "overview",
}: {
  initialTab?: string;
}) {
  const { t } = useTranslation();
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
      const data = await getOwnProfile(orgId);
      setAccount(data);
      setDisplayName(data.displayName);
      setLocale(data.profile?.locale ?? "vi");
      setTimezone(data.profile?.timezone ?? "Asia/Ho_Chi_Minh");
    } catch (e) {
      setError(errText(e, t("mer.profile.loadFailed")));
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
    account?.displayName ||
    session?.displayName ||
    session?.email ||
    t("mer.shell.merUser");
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
      const updated = await updateOwnProfile(orgId, {
        displayName: displayName.trim(),
        locale,
        timezone: timezone.trim(),
      });
      setAccount(updated);
    }, t("mer.profile.saved"));

  const submitPassword = () =>
    run(async () => {
      if (newPassword !== confirmPassword) {
        throw new Error(t("mer.profile.passwordMismatch"));
      }
      // Verify the current password before using the manage endpoint.
      await verifyCredentials(orgId, { email, password: currentPassword });
      await changePassword(orgId, accountId, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }, t("mer.profile.passwordChanged"));

  const startEnroll = () =>
    run(async () => {
      const result: any = await enrollMfa(orgId, accountId);
      setMfaSecret(result?.secret ?? null);
      setRecoveryCodes([]);
    }, t("mer.profile.mfaSecretCreated"));

  const confirmEnroll = () =>
    run(async () => {
      const result: any = await verifyMfa(orgId, accountId, mfaCode.trim());
      setRecoveryCodes(
        Array.isArray(result?.recoveryCodes) ? result.recoveryCodes : []
      );
      setMfaSecret(null);
      setMfaCode("");
      await load();
    }, t("mer.profile.mfaEnabledMsg"));

  const submitDisableMfa = () =>
    run(async () => {
      await disableMfa(orgId, accountId, mfaCode.trim());
      setMfaCode("");
      await load();
    }, t("mer.profile.mfaDisabledMsg"));

  return (
    <div className="page-content">
      <Container fluid>
        <div className="profile-foreground position-relative mx-n4 mt-n4">
          <div
            className="profile-wid-bg"
            style={{
              minHeight: 180,
              background:
                "linear-gradient(135deg, var(--vz-primary) 0%, #5a3418 100%)",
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
                    ? roles
                        .map(r =>
                          ROLE_LABEL_KEYS[r] ? t(ROLE_LABEL_KEYS[r]) : r
                        )
                        .join(" · ")
                    : t("mer.profile.merAccount")}
                </p>
                <div className="hstack text-white-50 gap-1">
                  <div className="me-2">
                    <i className="ri-mail-line me-1 text-white text-opacity-75 fs-16 align-middle"></i>
                    {email}
                  </div>
                  <div>
                    <i className="ri-shield-check-line me-1 text-white text-opacity-75 fs-16 align-middle"></i>
                    MFA:{" "}
                    {mfaEnabled
                      ? t("mer.profile.mfaOnShort")
                      : t("mer.profile.mfaOffShort")}
                  </div>
                </div>
              </div>
            </Col>
            <Col xs={12} className="col-lg-auto order-last order-lg-0">
              <Row className="text text-white-50 text-center">
                <Col lg={6} xs={4}>
                  <div className="p-2">
                    <h4 className="text-white mb-1">{permissions.length}</h4>
                    <p className="fs-14 mb-0">
                      {t("mer.profile.effectivePermissions")}
                    </p>
                  </div>
                </Col>
                <Col lg={6} xs={4}>
                  <div className="p-2">
                    <h4 className="text-white mb-1">
                      {sessions.filter(s => !s.revokedAt).length}
                    </h4>
                    <p className="fs-14 mb-0">
                      {t("mer.profile.openSessions")}
                    </p>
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
                    <span className="d-none d-md-inline-block">
                      {t("mer.common.overview")}
                    </span>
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
                      {t("mer.shell.profileSettings")}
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
                        <h5 className="card-title mb-3">
                          {t("mer.profile.accountInfo")}
                        </h5>
                        <Table
                          responsive
                          className="table-borderless align-middle mb-0"
                        >
                          <tbody>
                            <tr>
                              <th scope="row" style={{ width: 180 }}>
                                {t("mer.profile.fullName")}
                              </th>
                              <td>{displayNameShown}</td>
                            </tr>
                            <tr>
                              <th scope="row">{t("mer.common.email")}</th>
                              <td>{email}</td>
                            </tr>
                            <tr>
                              <th scope="row">{t("mer.profile.role")}</th>
                              <td>
                                {roles.length > 0
                                  ? roles.map(r => (
                                      <Badge
                                        key={r}
                                        color="primary"
                                        className="me-1"
                                      >
                                        {ROLE_LABEL_KEYS[r]
                                          ? t(ROLE_LABEL_KEYS[r])
                                          : r}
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
                              <th scope="row">{t("mer.profile.status")}</th>
                              <td>
                                {account
                                  ? STATUS_LABEL_KEYS[account.status]
                                    ? t(STATUS_LABEL_KEYS[account.status])
                                    : account.status
                                  : t("mer.profile.status.active")}
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{t("mer.profile.language")}</th>
                              <td>
                                {locale === "en" ? "English" : "Tiếng Việt"}
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{t("mer.profile.timezone")}</th>
                              <td>{timezone}</td>
                            </tr>
                            <tr>
                              <th scope="row">{t("mer.profile.createdAt")}</th>
                              <td>
                                {account ? fmtTime(account.createdAt) : "—"}
                              </td>
                            </tr>
                          </tbody>
                        </Table>
                      </CardBody>
                    </Card>
                  </Col>
                  <Col lg={6}>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">
                          {t("mer.profile.loginSessions")}
                        </h5>
                        {sessions.length > 0 ? (
                          <Table hover responsive className="align-middle mb-0">
                            <thead>
                              <tr>
                                <th>{t("mer.profile.device")}</th>
                                <th>{t("mer.profile.createdAtTime")}</th>
                                <th>{t("mer.profile.status")}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {sessions.map(s => (
                                <tr key={s.id}>
                                  <td className="fs-13">{s.deviceLabel}</td>
                                  <td className="fs-13">
                                    {fmtTime(s.createdAt)}
                                  </td>
                                  <td>
                                    <Badge
                                      color={
                                        s.revokedAt ? "secondary" : "success"
                                      }
                                    >
                                      {s.revokedAt
                                        ? t("mer.profile.revoked")
                                        : t("mer.profile.open")}
                                    </Badge>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        ) : (
                          <p className="text-muted mb-0">
                            {t("mer.profile.noSessionData")}
                          </p>
                        )}
                      </CardBody>
                    </Card>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">
                          {t("mer.profile.effectivePermissionsCount", {
                            count: permissions.length,
                          })}
                        </h5>
                        <p className="text-muted fs-13 mb-0">
                          {permissions.length > 0
                            ? permissions.join(" · ")
                            : t("mer.profile.noPermissions")}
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
                        <h5 className="card-title mb-3">
                          {t("mer.profile.displayInfo")}
                        </h5>
                        <FormGroup>
                          <Label>{t("mer.profile.displayName")}</Label>
                          <Input
                            value={displayName}
                            onChange={e => setDisplayName(e.target.value)}
                          />
                        </FormGroup>
                        <FormGroup>
                          <Label>{t("mer.profile.language")}</Label>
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
                          <Label>{t("mer.profile.timezone")}</Label>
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
                          {busy ? (
                            <Spinner size="sm" />
                          ) : (
                            t("mer.profile.saveChanges")
                          )}
                        </Button>
                      </CardBody>
                    </Card>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">
                          {t("mer.profile.changePassword")}
                        </h5>
                        <FormGroup>
                          <Label>{t("mer.profile.currentPassword")}</Label>
                          <Input
                            type="password"
                            value={currentPassword}
                            onChange={e => setCurrentPassword(e.target.value)}
                            autoComplete="current-password"
                          />
                        </FormGroup>
                        <FormGroup>
                          <Label>{t("mer.profile.newPassword")}</Label>
                          <Input
                            type="password"
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            autoComplete="new-password"
                          />
                        </FormGroup>
                        <FormGroup>
                          <Label>{t("mer.profile.confirmNewPassword")}</Label>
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
                            busy ||
                            !currentPassword ||
                            !newPassword ||
                            !confirmPassword
                          }
                          onClick={() => void submitPassword()}
                        >
                          {busy ? (
                            <Spinner size="sm" />
                          ) : (
                            t("mer.profile.changePassword")
                          )}
                        </Button>
                      </CardBody>
                    </Card>
                  </Col>
                  <Col lg={6}>
                    <Card>
                      <CardBody>
                        <h5 className="card-title mb-3">
                          {t("mer.profile.mfaTitle")}
                        </h5>
                        <p className="text-muted">
                          {t("mer.profile.mfaStatus")}{" "}
                          <Badge color={mfaEnabled ? "success" : "secondary"}>
                            {mfaEnabled
                              ? t("mer.profile.mfaOn")
                              : t("mer.profile.mfaOff")}
                          </Badge>{" "}
                          {t("mer.profile.mfaNote")}
                        </p>
                        {!mfaEnabled && !mfaSecret ? (
                          <Button
                            color="primary"
                            disabled={busy}
                            onClick={() => void startEnroll()}
                          >
                            {busy ? (
                              <Spinner size="sm" />
                            ) : (
                              t("mer.profile.enableMfa")
                            )}
                          </Button>
                        ) : null}
                        {mfaSecret ? (
                          <React.Fragment>
                            <FormGroup>
                              <Label>{t("mer.profile.mfaSecretLabel")}</Label>
                              <Input value={mfaSecret} readOnly />
                            </FormGroup>
                            <FormGroup>
                              <Label>{t("mer.profile.mfaCodeLabel")}</Label>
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
                              {busy ? (
                                <Spinner size="sm" />
                              ) : (
                                t("mer.profile.confirmEnableMfa")
                              )}
                            </Button>
                          </React.Fragment>
                        ) : null}
                        {recoveryCodes.length > 0 ? (
                          <div className="mt-3">
                            <Label>{t("mer.profile.recoveryCodes")}</Label>
                            <p className="fs-13 mb-0">
                              {recoveryCodes.map(code => (
                                <code key={code} className="me-2">
                                  {code}
                                </code>
                              ))}
                            </p>
                          </div>
                        ) : null}
                        {mfaEnabled ? (
                          <React.Fragment>
                            <FormGroup>
                              <Label>
                                {t("mer.profile.mfaDisableCodeLabel")}
                              </Label>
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
                              {busy ? (
                                <Spinner size="sm" />
                              ) : (
                                t("mer.profile.disableMfa")
                              )}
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
