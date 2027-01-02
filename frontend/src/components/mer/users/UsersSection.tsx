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
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import {
  ErrorNotice,
  Pager,
  PanelErrorNotice,
  SuccessNotice,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";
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
  listRoleTemplates,
  listRoles,
  listSessions,
  simulatePermissions,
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
  type PermissionSimulation,
  type RoleName,
  type RoleTemplate,
} from "@/lib/mer/users";
import { useTranslation } from "react-i18next";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// user-accounts admin screens (frontend Phase 6 — FE-15, system).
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

const STATUS_LABEL_KEYS: Record<AccountStatus, string> = {
  invited: "mer.users.invited",
  active: "mer.users.active",
  suspended: "mer.users.suspend",
  closed: "mer.users.closed",
};

const JOB_ROLES: JobRoleName[] = [
  "cashier",
  "salesperson",
  "warehouse",
  "technician",
  "store-manager",
  "accountant",
  "seller",
];

const AccountsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(usersOrgId);
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<AccountView> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [selected, setSelected] = useState<AccountView | null>(null);
  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [roleSel, setRoleSel] = useState<RoleName>("staff");
  const [jobRoleSel, setJobRoleSel] = useState<JobRoleName>("cashier");
  const [duplicateId, setDuplicateId] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaEnrollInfo, setMfaEnrollInfo] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<AccountView | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState<AccountView | null>(null);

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
      setError(errText(e, t("mer.users.couldNotLoadTheAccountList")));
    }
  }, [orgId, kind, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (account: AccountView) => {
    setSelected(account);
    setError(null);
    // Sessions/permissions are related panels: their failure must
    // not hide the account detail behind a page-wide banner.
    const result = await settlePanelLoads([
      {
        key: "detail",
        load: () => getAccount(orgId, account.id),
        apply: detail => setSelected(detail as AccountView),
      },
      {
        key: "sessions",
        load: () => listSessions(orgId, account.id),
        apply: sess => setSessions(sess as AccountSession[]),
      },
      {
        key: "permissions",
        load: () => getEffectivePermissions(orgId, account.id),
        apply: eff =>
          setPermissions(
            (eff as { permissions?: string[] }).permissions ?? []
          ),
      },
    ]);
    const texts = panelErrorTexts(result.errors, e =>
      errText(e, t("mer.users.couldNotLoadAccountDetails"))
    );
    setPanelErrors(texts);
    if (texts.detail) setError(texts.detail);
  };

  const act = async (label: string, run: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await run();
      notifySuccess(label);
      await load();
      if (selected) await openDetail(selected);
    } catch (e) {
      setError(errText(e, t("mer.users.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      {Object.entries(panelErrors)
        .filter(([key]) => key !== "detail")
        .map(([key, message]) => (
          <PanelErrorNotice key={key} error={message} />
        ))}
      <SuccessNotice message={success} />
      <Row>
        <Col xl={selected ? 7 : 12}>
          <CrudDataTable<AccountView>
            title={t("mer.users.userAccounts")}
            rows={page?.items ?? []}
            rowKey={a => a.id}
            loading={!page}
            total={page?.total ?? 0}
            page={pageNum}
            pageSize={20}
            onPageChange={setPageNum}
            toolbar={
              <React.Fragment>
                <Input
                  type="select"
                  style={{ width: 150 }}
                  value={kind}
                  onChange={e => {
                    setKind(e.target.value);
                    setPageNum(1);
                  }}
                  aria-label={t("mer.users.filterByAccountType")}
                >
                  <option value="">{t("mer.users.allTypes")}</option>
                  <option value="staff">{t("mer.users.staff")}</option>
                  <option value="customer">{t("mer.users.customer")}</option>
                </Input>
                <Input
                  type="select"
                  style={{ width: 170 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                  aria-label={t("mer.users.filterByStatus")}
                >
                  <option value="">{t("mer.users.allStatuses")}</option>
                  {Object.entries(STATUS_LABEL_KEYS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {t(v)}
                    </option>
                  ))}
                </Input>
              </React.Fragment>
            }
            onAdd={() => setInviteOpen(true)}
            addLabel={t("mer.users.inviteStaff")}
            emptyTitle={t("mer.users.noAccountsYet")}
            emptyHint={t("mer.users.inviteTheFirstStaffMemberOrChange")}
            selectedKey={selected?.id ?? null}
            onRowClick={a => void openDetail(a)}
            columns={[
              {
                key: "user",
                header: t("mer.users.user"),
                render: a => (
                  <React.Fragment>
                    <div className="fw-medium">{a.displayName}</div>
                    <div className="text-muted fs-12">{a.email}</div>
                  </React.Fragment>
                ),
              },
              {
                key: "kind",
                header: t("mer.users.type"),
                render: a => (a.kind === "staff" ? t("mer.users.staff") : t("mer.users.customer")),
              },
              {
                key: "roles",
                header: t("mer.users.role"),
                render: a => (
                  <React.Fragment>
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
                  </React.Fragment>
                ),
              },
              {
                key: "status",
                header: t("mer.users.status"),
                render: a => (
                  <StatusBadge
                    color={
                      STATUS_BADGE[a.status] as
                        | "success"
                        | "danger"
                        | "warning"
                        | "dark"
                    }
                  >
                    {t(STATUS_LABEL_KEYS[a.status])}
                  </StatusBadge>
                ),
              },
              {
                key: "mfa",
                header: "MFA",
                render: a => (a.mfaEnabled ? t("mer.users.enabled") : "—"),
              },
              {
                key: "actions",
                header: t("mer.users.action"),
                headerClassName: "text-end",
                className: "text-end",
                render: a => (
                  <CrudRowActions
                    actions={[
                      {
                        label: t("mer.users.details"),
                        icon: "ri-eye-line",
                        onClick: () => void openDetail(a),
                      },
                      {
                        label: t("mer.users.edit"),
                        icon: "ri-pencil-fill",
                        disabled: a.status === "closed",
                        onClick: () => {
                          setEditing(a);
                          setEditOpen(true);
                        },
                      },
                      {
                        label:
                          a.status === "suspended"
                            ? t("mer.users.reactivate")
                            : t("mer.users.suspend"),
                        icon:
                          a.status === "suspended"
                            ? "ri-play-circle-line"
                            : "ri-pause-circle-line",
                        hidden: a.status === "closed",
                        onClick: () =>
                          void act(
                            a.status === "suspended"
                              ? t("mer.users.accountActivated")
                              : t("mer.users.accountSuspended"),
                            () =>
                              a.status === "suspended"
                                ? activateAccount(orgId, a.id)
                                : suspendAccount(orgId, a.id)
                          ),
                      },
                      {
                        label: t("mer.users.closeAccount"),
                        icon: "ri-delete-bin-line",
                        color: "danger",
                        hidden: a.status === "closed",
                        onClick: () => setDeleting(a),
                      },
                    ]}
                  />
                ),
              },
            ]}
          />
        </Col>
        {selected && (
          <Col xl={5}>
            <Card>
              <CardBody>
                <h5 className="card-title mb-1">{selected.displayName}</h5>
                <p className="text-muted fs-13 mb-3">
                  {selected.email}  {t("mer.users.created")} {fmtTime(selected.createdAt)}
                </p>
                <div className="d-flex gap-2 flex-wrap mb-3">
                  <Button
                    size="sm"
                    color="success"
                    disabled={busy}
                    onClick={() =>
                      void act(t("mer.users.accountActivated"), () =>
                        activateAccount(orgId, selected.id)
                      )
                    }
                  >
                    
                    {t("mer.users.activate")}
                  </Button>
                  <Button
                    size="sm"
                    color="warning"
                    disabled={busy}
                    onClick={() =>
                      void act(t("mer.users.accountSuspended"), () =>
                        suspendAccount(orgId, selected.id)
                      )
                    }
                  >
                    
                    {t("mer.users.suspend")}
                  </Button>
                  <Button
                    size="sm"
                    color="danger"
                    disabled={busy}
                    onClick={() =>
                      void act(t("mer.users.accountClosed"), () =>
                        closeAccount(orgId, selected.id)
                      )
                    }
                  >
                    
                    {t("mer.users.close")}
                  </Button>
                </div>
                <FormGroup>
                  <Label>{t("mer.users.profileNewDisplayName")}</Label>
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
                        void act(t("mer.users.profileUpdated"), () =>
                          updateProfile(orgId, selected.id, {
                            displayName: el?.value,
                          })
                        );
                      }}
                    >
                      
                      {t("mer.users.save")}
                    </Button>
                  </div>
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>{t("mer.users.assignPlatformRole")}</Label>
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
                            void act(t("mer.users.roleAssigned"), () =>
                              assignRole(orgId, selected.id, roleSel)
                            )
                          }
                        >
                          
                          {t("mer.users.assign")}
                        </Button>
                      </div>
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>{t("mer.users.assignJobRolesGap20")}</Label>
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
                            void act(t("mer.users.jobRolesAssigned"), () =>
                              assignJobRole(orgId, selected.id, jobRoleSel)
                            )
                          }
                        >
                          
                          {t("mer.users.assign")}
                        </Button>
                      </div>
                    </FormGroup>
                  </Col>
                </Row>
                <div className="mb-3">
                  <span className="text-muted fs-13">{t("mer.users.currentJobRoles")} </span>
                  {selected.jobRoles.map(r => (
                    <Badge
                      key={r}
                      color="info"
                      className="me-1"
                      style={{ cursor: "pointer" }}
                      title={t("mer.users.clickToRemove")}
                      onClick={() =>
                        void act(t("mer.users.roleRemovedValue", { v0: r }), () =>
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
                        void act(t("mer.users.roleContextSwitchedToTheFirstHeld"), () =>
                          switchRoleContext(
                            orgId,
                            selected.id,
                            selected.jobRoles.slice(0, 1)
                          )
                        )
                      }
                    >
                      
                      {t("mer.users.enableFirstRoleContext")}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="light"
                      disabled={busy}
                      onClick={() =>
                        void act(t("mer.users.roleContextCleared"), () =>
                          switchRoleContext(orgId, selected.id, [])
                        )
                      }
                    >
                      
                      {t("mer.users.clearContext")}
                    </Button>
                  </div>
                </div>
                <FormGroup>
                  <Label>{t("mer.users.mergeDuplicateAccountDuplicateAccountId")}</Label>
                  <div className="d-flex gap-2">
                    <Input
                      value={duplicateId}
                      onChange={e => setDuplicateId(e.target.value)}
                      placeholder={t("mer.users.duplicateAccountUuid")}
                    />
                    <Button
                      size="sm"
                      color="secondary"
                      disabled={busy || !duplicateId}
                      onClick={() =>
                        void act(t("mer.users.accountsMerged"), () =>
                          mergeAccounts(orgId, selected.id, duplicateId)
                        )
                      }
                    >
                      
                      {t("mer.users.merge")}
                    </Button>
                  </div>
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.users.setANewPassword")}</Label>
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
                        void act(t("mer.users.passwordChanged"), () =>
                          changePassword(orgId, selected.id, newPassword)
                        )
                      }
                    >
                      
                      {t("mer.users.change")}
                    </Button>
                  </div>
                </FormGroup>
                <hr />
                <h6>{t("mer.users.effectivePermissions")}{permissions.length})</h6>
                <p className="fs-12 text-muted">
                  {permissions.length > 0
                    ? permissions.join(" · ")
                    : t("mer.users.notLoadedYetOrTheAccountHas")}
                </p>
                <h6>{t("mer.users.signInSessions")}{sessions.length})</h6>
                <Table responsive size="sm" className="align-middle">
                  <tbody>
                    {sessions.map(s => (
                      <tr key={s.id}>
                        <td>
                          {s.deviceLabel}
                          {s.trustedDevice ? t("mer.users.trustedDevice") : ""}
                          <div className="text-muted fs-12">
                            
                            {t("mer.users.activec170")} {fmtTime(s.lastSeenAt)}
                            {s.revokedAt ? t("mer.users.revokedValue", { v0: fmtTime(s.revokedAt) }) : ""}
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
                                  void act(t("mer.users.deviceMarkedAsTrusted"), () =>
                                    trustDevice(orgId, selected.id, s.id)
                                  )
                                }
                              >
                                
                                {t("mer.users.trusted")}
                              </Button>{" "}
                              <Button
                                size="sm"
                                color="light"
                                disabled={busy}
                                onClick={() =>
                                  void act(t("mer.users.sessionRevoked"), () =>
                                    revokeSession(orgId, selected.id, s.id)
                                  )
                                }
                              >
                                
                                {t("mer.users.revoke")}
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
                      void act(t("mer.users.newSessionOpened"), () =>
                        createSession(orgId, selected.id, {
                          deviceLabel: "MER Admin (web)",
                          trustedDevice: false,
                        })
                      )
                    }
                  >
                    
                    {t("mer.users.openNewSession")}
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    disabled={busy}
                    onClick={() =>
                      void act(t("mer.users.allSessionsRevoked"), () =>
                        revokeAllSessions(orgId, selected.id)
                      )
                    }
                  >
                    
                    {t("mer.users.revokeAllSessions")}
                  </Button>
                </div>
                <hr />
                <h6>MFA (TOTP)</h6>
                {mfaEnrollInfo && (
                  <div className="fs-13 mb-2">
                    <div>
                      <span className="text-muted">{t("mer.users.mfaSecretKey")}: </span>
                      <code className="text-break">{mfaEnrollInfo.secret}</code>
                    </div>
                    <div>
                      <span className="text-muted">{t("mer.users.mfaSetupLink")}: </span>
                      <a href={mfaEnrollInfo.otpauthUrl} className="text-break">
                        {mfaEnrollInfo.otpauthUrl}
                      </a>
                    </div>
                  </div>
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
                          setMfaEnrollInfo(await enrollMfa(orgId, selected.id));
                        } catch (e) {
                          setError(errText(e, t("mer.users.couldNotEnrolMfa")));
                        } finally {
                          setBusy(false);
                        }
                      })()
                    }
                  >
                    
                    {t("mer.users.enrolMfa")}
                  </Button>
                  <FormGroup className="mb-0">
                    <Input
                      placeholder={t("mer.users.n6DigitCode")}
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
                      void act(t("mer.users.mfaCodeVerified"), () =>
                        verifyMfa(orgId, selected.id, mfaCode)
                      )
                    }
                  >
                    
                    {t("mer.users.verifyEnrolment")}
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    disabled={busy || mfaCode.length < 6}
                    onClick={() =>
                      void act(t("mer.users.mfaCodeChecked"), () =>
                        challengeMfa(orgId, selected.id, mfaCode)
                      )
                    }
                  >
                    
                    {t("mer.users.checkCode")}
                  </Button>
                </div>
              </CardBody>
            </Card>
          </Col>
        )}
      </Row>
      <CrudFormModal
        isOpen={inviteOpen}
        title={t("mer.users.inviteNewStaffMember")}
        fields={[
          {
            name: "displayName",
            label: t("mer.users.displayName"),
            required: true,
            col: 6,
          },
          { name: "email", label: "Email", type: "email", required: true, col: 6 },
          {
            name: "role",
            label: t("mer.users.platformRole"),
            type: "select",
            col: 6,
            options: [
              { value: "staff", label: t("mer.users.staffStaff") },
              { value: "admin", label: t("mer.users.adminAdmin") },
              { value: "owner", label: t("mer.users.ownerOwner") },
            ],
            helpText: t("mer.users.theStaffMemberReceivesAnInvitationAnd"),
          },
        ]}
        initialValues={{ displayName: "", email: "", role: "staff" }}
        submitLabel={t("mer.users.sendInvitation")}
        onClose={() => setInviteOpen(false)}
        onSubmit={async values => {
          await inviteStaff(orgId, {
            email: String(values.email),
            displayName: String(values.displayName),
            role: values.role as RoleName,
          });
          notifySuccess(t("mer.users.staffInvitationSent"));
          await load();
        }}
      />
      <CrudFormModal
        isOpen={editOpen}
        title={editing ? t("mer.users.editAccountValue", { v0: editing.email }) : t("mer.users.editAccount")}
        fields={[
          { name: "displayName", label: t("mer.users.displayName"), required: true },
          {
            name: "role",
            label: t("mer.users.platformRole"),
            type: "select",
            options: [
              { value: "owner", label: t("mer.users.ownerOwner") },
              { value: "admin", label: t("mer.users.adminAdmin") },
              { value: "staff", label: t("mer.users.staffStaff") },
              { value: "customer", label: t("mer.users.customerCustomer") },
            ],
          },
        ]}
        initialValues={
          editing
            ? {
                displayName: editing.displayName,
                role: editing.roles[0] ?? "staff",
              }
            : { displayName: "", role: "staff" }
        }
        submitLabel={t("mer.users.saveChanges")}
        onClose={() => setEditOpen(false)}
        onSubmit={async values => {
          if (!editing) return;
          await updateProfile(orgId, editing.id, {
            displayName: String(values.displayName),
          });
          if (values.role !== (editing.roles[0] ?? "staff")) {
            await assignRole(orgId, editing.id, values.role as RoleName);
          }
          notifySuccess(t("mer.users.accountUpdated"));
          await load();
          if (selected?.id === editing.id) await openDetail(editing);
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.users.closeAccountd43d")}
        message={
          deleting
            ? t("mer.users.accountValueValueWillBeClosedAnd", { v0: deleting.displayName, v1: deleting.email })
            : ""
        }
        confirmLabel={t("mer.users.closeAccount")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await closeAccount(orgId, deleting.id);
          notifySuccess(t("mer.users.accountClosed"));
          if (selected?.id === deleting.id) setSelected(null);
          await load();
        }}
      />
    </React.Fragment>
  );
};

const InviteView = () => {
  const { t } = useTranslation();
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
      setSuccess(t("mer.users.invitationSentTheAccountStaysInInvited"));
      setForm({ email: "", displayName: "", role: "staff" });
    } catch (e) {
      setError(errText(e, t("mer.users.couldNotInviteTheUser")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.users.inviteStaff")}</h5>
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
                <Label>{t("mer.users.fullName")}</Label>
                <Input
                  value={form.displayName}
                  onChange={e => setForm({ ...form, displayName: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.users.role")}</Label>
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
            {busy ? <Spinner size="sm" /> : t("mer.users.sendInvitation")}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.users.ownerAdminRolesMustCompleteMfaEnrolment")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const RegisterView = () => {
  const { t } = useTranslation();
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
      setSuccess(t("mer.users.customerAccountRegistered"));
      setForm({ email: "", displayName: "", password: "" });
    } catch (e) {
      setError(errText(e, t("mer.users.couldNotRegisterTheAccount")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.users.registerCustomerAccount")}</h5>
          <Row>
            <Col md={4}>
              <FormGroup>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.users.fullName")}</Label>
                <Input value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.users.password")}</Label>
                <Input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.email || form.password.length < 8} onClick={() => void submit()}>
            {busy ? <Spinner size="sm" /> : t("mer.users.register")}
          </Button>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const TokenFlowView = ({ mode }: { mode: "accept-invite" | "verify-email" }) => {
  const { t } = useTranslation();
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
        setSuccess(t("mer.users.invitationAcceptedAndPasswordSet"));
      } else {
        await verifyEmail(orgId, { token });
        setSuccess(t("mer.users.emailVerified"));
      }
    } catch (e) {
      setError(errText(e, t("mer.users.actionFailedTheTokenMayHaveExpired")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {mode === "accept-invite" ? t("mer.users.acceptInvitation") : t("mer.users.verifyEmail")}
          </h5>
          <Row>
            <Col md={6}>
              <FormGroup>
                <Label>{t("mer.users.token")}</Label>
                <Input value={token} onChange={e => setToken(e.target.value)} placeholder={t("mer.users.tokenFromEmail")} />
              </FormGroup>
            </Col>
            {mode === "accept-invite" && (
              <Col md={6}>
                <FormGroup>
                  <Label>{t("mer.users.newPassword")}</Label>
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
            {busy ? <Spinner size="sm" /> : t("mer.users.confirm")}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.users.thisIsTheAdminSurfaceForToken")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AuthView = () => {
  const { t } = useTranslation();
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
        r.credentialsVerified
          ? t("mer.users.credentialsValidValue", { v0: r.mfaRequired ? t("mer.users.theAccountRequiresAnAdditionalMfaStep") : "" })
          : t("mer.users.credentialsNotValidUsr09UniformResponse")
      );
    } catch (e) {
      setError(errText(e, t("mer.users.couldNotCheckTheCredentials")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      {result && <SuccessNotice message={result} />}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.users.checkCredentialsUsr09")}</h5>
          <Row>
            <Col md={5}>
              <FormGroup>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>{t("mer.users.password")}</Label>
                <Input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <FormGroup className="w-100">
                <Button color="primary" block disabled={busy || !form.email || !form.password} onClick={() => void submit()}>
                  {busy ? <Spinner size="sm" /> : t("mer.users.validate")}
                </Button>
              </FormGroup>
            </Col>
          </Row>
          <p className="text-muted fs-13 mb-0">
            
            {t("mer.users.thePostAuthVerifyCredentialsEndpointHas")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const RolesView = ({ kind }: { kind: "roles" | "job-roles" }) => {
  const { t } = useTranslation();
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
      .catch(e => setError(errText(e, t("mer.users.couldNotLoadTheRoleList"))));
  }, [orgId, kind]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {kind === "roles" ? t("mer.users.platformRolesPermissions") : t("mer.users.jobRolesPermissionsGap20")}
          </h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.users.role")}</th>
                <th>{t("mer.users.permissions")}</th>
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
            
            {t("mer.users.anAccountSEffectivePermissionsAreThe")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const RoleTemplatesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(usersOrgId);
  const [rows, setRows] = useState<RoleTemplate[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listRoleTemplates(orgId)
      .then(setRows)
      .catch(e => setError(errText(e, t("mer.users.couldNotLoadRoleTemplates"))));
  }, [orgId]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.users.roleTemplatesByIndustry")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.users.roleTemplate")}</th>
                <th>{t("mer.users.role")}</th>
                <th>{t("mer.users.permissionCount")}</th>
                <th>{t("mer.users.permissions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td>
                    <div className="fw-medium">{r.name}</div>
                    <div className="text-muted fs-13">{r.description}</div>
                  </td>
                  <td className="fs-13">
                    {[...r.roles, ...r.jobRoles].join(" · ")}
                  </td>
                  <td>{r.permissions.length}</td>
                  <td className="fs-13">{r.permissions.join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {rows.length === 0 && !error ? (
            <p className="text-muted mt-3 mb-0">{t("mer.users.noRoleTemplatesYet")}</p>
          ) : null}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PermissionsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(usersOrgId);
  const [role, setRole] = useState<RoleName>("owner");
  const [jobRoles, setJobRoles] = useState<JobRoleName[]>([]);
  const [check, setCheck] = useState("");
  const [result, setResult] = useState<PermissionSimulation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleJobRole = (jobRole: JobRoleName) =>
    setJobRoles(prev =>
      prev.includes(jobRole)
        ? prev.filter(r => r !== jobRole)
        : [...prev, jobRole]
    );

  const submit = async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        await simulatePermissions(orgId, {
          roles: [role],
          jobRoles,
          checks: check.trim() ? [{ permission: check.trim() }] : [],
        })
      );
    } catch (e) {
      setError(errText(e, t("mer.users.couldNotSimulatePermissions")));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void submit();
    // Run once on mount so the page opens with the owner's real set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.users.simulateEffectivePermissions")}</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.users.platformRole")}</Label>
                <Input
                  type="select"
                  value={role}
                  onChange={e => setRole(e.target.value as RoleName)}
                >
                  <option value="owner">{t("mer.users.ownerOwner")}</option>
                  <option value="admin">{t("mer.users.administratorAdmin")}</option>
                  <option value="staff">{t("mer.users.staffStaff")}</option>
                  <option value="customer">{t("mer.users.customerCustomer")}</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>{t("mer.users.jobRole")}</Label>
                <div className="d-flex flex-wrap gap-3 pt-2">
                  {JOB_ROLES.map(jobRole => (
                    <Label key={jobRole} check className="mb-0">
                      <Input
                        type="checkbox"
                        checked={jobRoles.includes(jobRole)}
                        onChange={() => toggleJobRole(jobRole)}
                      />{" "}
                      {jobRole}
                    </Label>
                  ))}
                </div>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.users.permissionToCheck")}</Label>
                <Input
                  value={check}
                  onChange={e => setCheck(e.target.value)}
                  placeholder="vd: reporting.read"
                />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <FormGroup className="w-100">
                <Button
                  color="primary"
                  block
                  disabled={busy}
                  onClick={() => void submit()}
                >
                  {busy ? <Spinner size="sm" /> : t("mer.users.simulate")}
                </Button>
              </FormGroup>
            </Col>
          </Row>
          {result ? (
            <React.Fragment>
              <p className="mb-2">
                
                {t("mer.users.totalEffectivePermissions")}{" "}
                <Badge color="primary">{result.permissions.length}</Badge>
                {result.checks.map(c => (
                  <Badge
                    key={c.permission}
                    color={c.allowed ? "success" : "danger"}
                    className="ms-2"
                  >
                    {c.permission}: {c.allowed ? t("mer.users.allowed") : t("mer.users.notPermitted")}
                  </Badge>
                ))}
              </p>
              <p className="text-muted fs-13 mb-0">
                {result.permissions.length > 0
                  ? result.permissions.join(" · ")
                  : t("mer.users.thisRoleCombinationHasNoModulePermissions")}
              </p>
            </React.Fragment>
          ) : null}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const UsersSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    "user-accounts": t("mer.users.userAccounts"),
    invite: t("mer.users.inviteUsers"),
    register: t("mer.users.accountRegistration"),
    "accept-invite": t("mer.users.acceptInvitation"),
    "verify-email": t("mer.users.verifyEmail"),
    auth: t("mer.users.verificationSessions"),
    "job-roles": t("mer.users.jobRole"),
    roles: t("mer.users.rolesPermissions"),
    onboarding: t("mer.users.setupGuide"),
    "role-templates": t("mer.users.roleTemplate"),
    permissions: t("mer.users.permissions"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.users.usersPermissions")}
          pageTitle={t("mer.users.systemUsers")}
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
        {section === "role-templates" && <RoleTemplatesView />}
        {section === "permissions" && <PermissionsView />}
      </div>
    </div>
  );
};

export default UsersSection;
