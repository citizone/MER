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
  ErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  deleteTenant,
  getOwnBranding,
  getTenantBrandingAdmin,
  listTenants,
  platformOrgId,
  provisionTenant,
  setTenantSuspended,
  updateTenant,
  updateTenantBranding,
  type PlatformTenant,
  type TenantBranding,
  type UpdateBrandingBody,
} from "@/lib/mer/platformAdmin";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// platform-admin screens (frontend Phase 6 — FEA-42).
// Submenus (from the generated menu map): root / branding.
// - root: the platform operator console — tenant provisioning
//   (idempotent by request key), lifecycle suspend / activate.
//   Platform routes are NOT org-scoped; only platform operators
//   carrying platform.tenants.read / platform.tenants.manage reach
//   them, and no tenant role ever carries those permissions.
// - branding: per-tenant branding editor (platform write, PUT
//   /platform/tenants/:id/branding) plus the tenant-facing own
//   branding read (GET /orgs/:orgId/branding) — the exact record the
//   admin shell applies as its theme via BrandingProvider. The
//   tenant-side route is read-only by design (CORE-06): a tenant
//   cannot restyle itself; the operator edits branding here and the
//   shell re-themes on the mer:branding-updated event.
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  active: "success",
  suspended: "danger",
};

const BrandingForm = ({
  branding,
  onSave,
  saving,
}: {
  branding: TenantBranding;
  onSave: (patch: UpdateBrandingBody) => Promise<void>;
  saving: boolean;
}) => {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    appName: branding.appName,
    logoUrl: branding.logoUrl ?? "",
    primaryColor: branding.primaryColor,
    accentColor: branding.accentColor,
    timezone: branding.timezone,
    locale: branding.locale,
    industryTemplateId: branding.industryTemplateId ?? "",
  });

  useEffect(() => {
    setForm({
      appName: branding.appName,
      logoUrl: branding.logoUrl ?? "",
      primaryColor: branding.primaryColor,
      accentColor: branding.accentColor,
      timezone: branding.timezone,
      locale: branding.locale,
      industryTemplateId: branding.industryTemplateId ?? "",
    });
  }, [branding]);

  return (
    <React.Fragment>
      <Row>
        <Col md={4}>
          <FormGroup>
            <Label>{t("mer.platformAdmin.applicationName")}</Label>
            <Input
              value={form.appName}
              onChange={e => setForm({ ...form, appName: e.target.value })}
            />
          </FormGroup>
        </Col>
        <Col md={4}>
          <FormGroup>
            <Label>Logo (URL)</Label>
            <Input
              value={form.logoUrl}
              onChange={e => setForm({ ...form, logoUrl: e.target.value })}
              placeholder="https://…/logo.png"
            />
          </FormGroup>
        </Col>
        <Col md={2}>
          <FormGroup>
            <Label>{t("mer.platformAdmin.timeZone")}</Label>
            <Input
              value={form.timezone}
              onChange={e => setForm({ ...form, timezone: e.target.value })}
            />
          </FormGroup>
        </Col>
        <Col md={2}>
          <FormGroup>
            <Label>{t("mer.platformAdmin.language")}</Label>
            <Input
              value={form.locale}
              onChange={e => setForm({ ...form, locale: e.target.value })}
            />
          </FormGroup>
        </Col>
        <Col md={3}>
          <FormGroup>
            <Label>{t("mer.platformAdmin.primaryColour")}</Label>
            <div className="d-flex gap-2 align-items-center">
              <Input
                type="color"
                value={form.primaryColor}
                onChange={e =>
                  setForm({ ...form, primaryColor: e.target.value })
                }
                style={{ width: 56, padding: 2 }}
              />
              <Input
                value={form.primaryColor}
                onChange={e =>
                  setForm({ ...form, primaryColor: e.target.value })
                }
              />
            </div>
          </FormGroup>
        </Col>
        <Col md={3}>
          <FormGroup>
            <Label>{t("mer.platformAdmin.accentColour")}</Label>
            <div className="d-flex gap-2 align-items-center">
              <Input
                type="color"
                value={form.accentColor}
                onChange={e =>
                  setForm({ ...form, accentColor: e.target.value })
                }
                style={{ width: 56, padding: 2 }}
              />
              <Input
                value={form.accentColor}
                onChange={e =>
                  setForm({ ...form, accentColor: e.target.value })
                }
              />
            </div>
          </FormGroup>
        </Col>
        <Col md={3}>
          <FormGroup>
            <Label>
              {t("mer.platformAdmin.industryTemplateIndustrytemplateid")}
            </Label>
            <Input
              value={form.industryTemplateId}
              onChange={e =>
                setForm({ ...form, industryTemplateId: e.target.value })
              }
              placeholder="retail-electronics"
            />
          </FormGroup>
        </Col>
        <Col md={3}>
          <FormGroup>
            <Label>{t("mer.platformAdmin.preview")}</Label>
            <div
              className="rounded p-3 d-flex align-items-center gap-3"
              style={{ background: form.primaryColor, color: "#fff" }}
            >
              {form.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.logoUrl}
                  alt={form.appName}
                  style={{ height: 28 }}
                />
              ) : (
                <span className="fw-bold">{form.appName}</span>
              )}
              <span
                className="badge"
                style={{ background: form.accentColor, color: "#fff" }}
              >
                {form.appName}
              </span>
            </div>
          </FormGroup>
        </Col>
      </Row>
      <Button
        color="primary"
        disabled={saving || !form.appName}
        onClick={() =>
          void onSave({
            appName: form.appName,
            logoUrl: form.logoUrl || undefined,
            primaryColor: form.primaryColor,
            accentColor: form.accentColor,
            timezone: form.timezone,
            locale: form.locale,
            industryTemplateId: form.industryTemplateId || undefined,
          })
        }
      >
        {saving ? <Spinner size="sm" /> : t("mer.platformAdmin.saveBranding")}
      </Button>
      <span className="text-muted fs-12 ms-3">
        {t("mer.platformAdmin.currentVersionV")}
        {branding.version} {t("mer.platformAdmin.updated")}{" "}
        {fmtTime(branding.updatedAt)}
      </span>
    </React.Fragment>
  );
};

const TenantsView = ({
  onSelectTenant,
}: {
  onSelectTenant: (tenant: PlatformTenant) => void;
}) => {
  const { t } = useTranslation();
  const [page, setPage] = useState<PageResult<PlatformTenant> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    slug: "",
    name: "",
    packageTier: "starter",
    ownerEmail: "",
    ownerDisplayName: "",
    requestKey: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<PlatformTenant | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    packageTier: "starter",
  });

  const load = useCallback(async () => {
    try {
      setPage(
        await listTenants(
          statusFilter
            ? { status: statusFilter as PlatformTenant["status"] }
            : {},
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e, t("mer.platformAdmin.couldNotLoadTheTenantList")));
    }
  }, [pageNum, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.platformAdmin.createANewTenantProvisioningCore01")}
          </h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformAdmin.slug")}</Label>
                <Input
                  value={form.slug}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                  placeholder="cua-hang-a"
                />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformAdmin.organisationName")}</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformAdmin.plan")}</Label>
                <Input
                  type="select"
                  value={form.packageTier}
                  onChange={e =>
                    setForm({ ...form, packageTier: e.target.value })
                  }
                >
                  {["starter", "growth", "business", "enterprise"].map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformAdmin.ownerEmail")}</Label>
                <Input
                  value={form.ownerEmail}
                  onChange={e =>
                    setForm({ ...form, ownerEmail: e.target.value })
                  }
                  placeholder="owner@shop.vn"
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformAdmin.ownerName")}</Label>
                <Input
                  value={form.ownerDisplayName}
                  onChange={e =>
                    setForm({ ...form, ownerDisplayName: e.target.value })
                  }
                />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>
                  {t("mer.platformAdmin.requestKeyIdempotencyOptional")}
                </Label>
                <Input
                  value={form.requestKey}
                  onChange={e =>
                    setForm({ ...form, requestKey: e.target.value })
                  }
                  placeholder="req-2026-0001"
                />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.slug || !form.name || !form.ownerEmail}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  const tenant = await provisionTenant({
                    slug: form.slug,
                    name: form.name,
                    packageTier: form.packageTier,
                    ownerEmail: form.ownerEmail,
                    ownerDisplayName: form.ownerDisplayName || undefined,
                    requestKey: form.requestKey || undefined,
                  });
                  setSuccess(
                    t(
                      "mer.platformAdmin.tenantValueCreatedWithOwnerAccountValue",
                      { v0: tenant.slug, v1: tenant.ownerEmail }
                    )
                  );
                  await load();
                } catch (e) {
                  setError(
                    errText(
                      e,
                      t("mer.platformAdmin.couldNotCreateTheTenantTheSlug")
                    )
                  );
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : t("mer.platformAdmin.createTenant")}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            {t("mer.platformAdmin.tenantCreationIsIdempotentByRequestKey")}
          </p>
        </CardBody>
      </Card>
      {editing && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {t("mer.platformAdmin.editTenant")} · <code>{editing.slug}</code>
            </h5>
            <Row>
              <Col md={5}>
                <FormGroup>
                  <Label>{t("mer.platformAdmin.organisationName")}</Label>
                  <Input
                    value={editForm.name}
                    onChange={e =>
                      setEditForm({ ...editForm, name: e.target.value })
                    }
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.platformAdmin.plan")}</Label>
                  <Input
                    type="select"
                    value={editForm.packageTier}
                    onChange={e =>
                      setEditForm({ ...editForm, packageTier: e.target.value })
                    }
                  >
                    {["starter", "growth", "business", "enterprise"].map(
                      tier => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      )
                    )}
                  </Input>
                </FormGroup>
              </Col>
            </Row>
            <Button
              color="primary"
              disabled={busy || !editForm.name.trim()}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  try {
                    await updateTenant(editing.id, {
                      name: editForm.name.trim(),
                      packageTier: editForm.packageTier,
                    });
                    setSuccess(t("mer.platformAdmin.tenantUpdated"));
                    setEditing(null);
                    await load();
                  } catch (e) {
                    setError(
                      errText(
                        e,
                        t("mer.platformAdmin.couldNotChangeTheTenantStatus")
                      )
                    );
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {t("mer.platformAdmin.saveTenant")}
            </Button>{" "}
            <Button color="light" onClick={() => setEditing(null)}>
              {t("mer.platformAdmin.cancelEdit")}
            </Button>
          </CardBody>
        </Card>
      )}
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">
              {t("mer.platformAdmin.tenantsOnThePlatform")}
            </h5>
            <Input
              type="select"
              style={{ maxWidth: 200 }}
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setPageNum(1);
              }}
            >
              <option value="">{t("mer.platformAdmin.allStatuses")}</option>
              <option value="active">{enumLabel(t, "active")}</option>
              <option value="suspended">{enumLabel(t, "suspended")}</option>
            </Input>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.platformAdmin.slug")}</th>
                <th>{t("mer.platformAdmin.name")}</th>
                <th>{t("mer.platformAdmin.plan")}</th>
                <th>{t("mer.platformAdmin.owner")}</th>
                <th>{t("mer.platformAdmin.status")}</th>
                <th>{t("mer.platformAdmin.createdAt")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(entry => (
                <tr key={entry.id}>
                  <td>
                    <code>{entry.slug}</code>
                  </td>
                  <td className="fw-medium">{entry.name}</td>
                  <td>{enumLabel(t, entry.packageTier)}</td>
                  <td className="fs-13">{entry.ownerEmail}</td>
                  <td>
                    <Badge color={STATUS_BADGE[entry.status]}>
                      {enumLabel(t, entry.status)}
                    </Badge>
                  </td>
                  <td className="fs-13">{fmtTime(entry.createdAt)}</td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="primary"
                      outline
                      onClick={() => onSelectTenant(entry)}
                    >
                      {t("mer.platformAdmin.branding")}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color={entry.status === "active" ? "danger" : "success"}
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await setTenantSuspended(
                              entry.id,
                              entry.status === "active"
                            );
                            setSuccess(
                              entry.status === "active"
                                ? t(
                                    "mer.platformAdmin.tenantValueSuspendedTheTenancyGuardBlocks",
                                    { v0: entry.slug }
                                  )
                                : t(
                                    "mer.platformAdmin.tenantValueReactivated",
                                    { v0: entry.slug }
                                  )
                            );
                            await load();
                          } catch (e) {
                            setError(
                              errText(
                                e,
                                t(
                                  "mer.platformAdmin.couldNotChangeTheTenantStatus"
                                )
                              )
                            );
                          }
                        })()
                      }
                    >
                      {entry.status === "active"
                        ? t("mer.platformAdmin.paused")
                        : t("mer.platformAdmin.activate")}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="secondary"
                      outline
                      onClick={() => {
                        setEditing(entry);
                        setEditForm({
                          name: entry.name,
                          packageTier: entry.packageTier,
                        });
                      }}
                    >
                      {t("mer.platformAdmin.editTenant")}
                    </Button>{" "}
                    {entry.status === "active" && (
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        onClick={() =>
                          void (async () => {
                            try {
                              await deleteTenant(entry.id);
                              setSuccess(
                                t(
                                  "mer.platformAdmin.tenantValueSuspendedTheTenancyGuardBlocks",
                                  { v0: entry.slug }
                                )
                              );
                              await load();
                            } catch (e) {
                              setError(
                                errText(
                                  e,
                                  t(
                                    "mer.platformAdmin.couldNotChangeTheTenantStatus"
                                  )
                                )
                              );
                            }
                          })()
                        }
                      >
                        {t("mer.platformAdmin.deleteTenant")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const BrandingView = ({ tenant }: { tenant: PlatformTenant | null }) => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformOrgId);
  const [branding, setBranding] = useState<TenantBranding | null>(null);
  const [ownBranding, setOwnBranding] = useState<TenantBranding | null>(null);
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listTenants({}, 1, 100)
      .then(p => {
        setTenants(p.items);
        setSelectedId(tenant?.id ?? p.items[0]?.id ?? "");
      })
      .catch(() => undefined);
  }, [tenant]);

  useEffect(() => {
    if (!selectedId) return;
    getTenantBrandingAdmin(selectedId)
      .then(setBranding)
      .catch(e =>
        setError(errText(e, t("mer.platformAdmin.couldNotLoadTenantBranding")))
      );
  }, [selectedId]);

  useEffect(() => {
    if (!orgId) return;
    getOwnBranding(orgId)
      .then(setOwnBranding)
      .catch(() => undefined);
  }, [orgId]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.platformAdmin.perTenantBrandingPlatformSideCore06")}
          </h5>
          <FormGroup style={{ maxWidth: 420 }}>
            <Label>{t("mer.platformAdmin.tenant")}</Label>
            <Input
              type="select"
              value={selectedId}
              onChange={e => setSelectedId(e.target.value)}
            >
              {tenants.map(t => (
                <option key={t.id} value={t.id}>
                  {t.slug} — {t.name}
                </option>
              ))}
            </Input>
          </FormGroup>
          {branding && (
            <BrandingForm
              branding={branding}
              saving={busy}
              onSave={async patch => {
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  const updated = await updateTenantBranding(selectedId, patch);
                  setBranding(updated);
                  window.dispatchEvent(
                    new CustomEvent("mer:branding-updated", { detail: updated })
                  );
                  setSuccess(
                    t("mer.platformAdmin.tenantBrandingSavedTheShellAppliesIt")
                  );
                } catch (e) {
                  setError(
                    errText(e, t("mer.platformAdmin.couldNotSaveBranding"))
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
          )}
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.platformAdmin.brandingOfTheSignedInOrganisationTenant")}
          </h5>
          <p className="text-muted fs-13">
            {t("mer.platformAdmin.thisIsTheBrandingTheAdminShell")}
          </p>
          {ownBranding ? (
            <Table
              responsive
              className="align-middle mb-0"
              style={{ maxWidth: 720 }}
            >
              <tbody>
                <tr>
                  <th style={{ width: 220 }}>
                    {t("mer.platformAdmin.applicationName")}
                  </th>
                  <td>{ownBranding.appName}</td>
                </tr>
                <tr>
                  <th>{t("mer.platformAdmin.logo")}</th>
                  <td className="fs-13">
                    {ownBranding.logoUrl ??
                      t("mer.platformAdmin.usingTheTemplateDefaultLogo")}
                  </td>
                </tr>
                <tr>
                  <th>{t("mer.platformAdmin.primaryAccentColour")}</th>
                  <td>
                    <span
                      className="badge me-2"
                      style={{ background: ownBranding.primaryColor }}
                    >
                      {ownBranding.primaryColor}
                    </span>
                    <span
                      className="badge"
                      style={{ background: ownBranding.accentColor }}
                    >
                      {ownBranding.accentColor}
                    </span>
                  </td>
                </tr>
                <tr>
                  <th>{t("mer.platformAdmin.timeZoneLanguage")}</th>
                  <td>
                    {ownBranding.timezone} · {ownBranding.locale}
                  </td>
                </tr>
                <tr>
                  <th>{t("mer.platformAdmin.version")}</th>
                  <td>
                    v{ownBranding.version} {t("mer.platformAdmin.updated")}{" "}
                    {fmtTime(ownBranding.updatedAt)}
                  </td>
                </tr>
              </tbody>
            </Table>
          ) : (
            <p className="text-muted fs-13 mb-0">
              {t(
                "mer.platformAdmin.couldNotLoadTheCurrentOrganisationBranding"
              )}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PlatformAdminSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const [selectedTenant, setSelectedTenant] = useState<PlatformTenant | null>(
    null
  );
  const [active, setActive] = useState(section);

  useEffect(() => {
    setActive(section);
  }, [section]);

  const titles: Record<string, string> = {
    root: t("mer.platformAdmin.tenantsOnThePlatform"),
    branding: t("mer.platformAdmin.brandIdentity"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={
            titles[active] ?? t("mer.platformAdmin.platformAdministration")
          }
          pageTitle={t("mer.platformAdmin.systemPlatform")}
        />
        {active === "root" && (
          <TenantsView
            onSelectTenant={t => {
              setSelectedTenant(t);
              setActive("branding");
            }}
          />
        )}
        {active === "branding" && <BrandingView tenant={selectedTenant} />}
      </div>
    </div>
  );
};

export default PlatformAdminSection;
