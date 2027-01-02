"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import { getDefaultOrgId } from "@/lib/mer/auth";
import { matchesSearch } from "@/lib/mer/text";
import {
  composeSolution,
  deleteSavedSolution,
  getComposerOptions,
  getEntitlements,
  listSavedSolutions,
  saveSolution,
  updateEntitlements,
  type ComposedSolution,
  type ComposerOptions,
  type EntitlementsDashboard,
  type QuotaKey,
  type SavedSolution,
} from "@/lib/mer/entitlements";
import { errText, useOrgId, WriteButton } from "@/components/mer/shared";
import { EntityPage } from "@/components/mer/shared/EntityPage";

const QUOTA_KEYS: QuotaKey[] = [
  "activeUsers",
  "orders30d",
  "products",
  "storageMb",
];
const MANAGE = "platform-core.manage";

function PageShell({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="page-content">
      <div className="container-fluid">
        <Row>
          <Col xs={12}>
            <div className="page-title-box d-sm-flex align-items-center justify-content-between">
              <h4 className="mb-sm-0">{title}</h4>
            </div>
            <p className="text-muted">{hint}</p>
          </Col>
        </Row>
        {children}
      </div>
    </div>
  );
}

// ── Package entitlements ─────────────────────────────────────────────

export function EntitlementsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [data, setData] = useState<EntitlementsDashboard | null>(null);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [quotaInputs, setQuotaInputs] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      const dashboard = await getEntitlements(orgId);
      setData(dashboard);
      setOverrides({ ...dashboard.effective.moduleOverrides });
      const quotas: Record<string, string> = {};
      for (const key of QUOTA_KEYS) {
        const value = dashboard.effective.quotaOverrides[key];
        quotas[key] =
          value === undefined || value === null ? "" : String(value);
      }
      setQuotaInputs(quotas);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const modules = useMemo(() => {
    if (!data) return [];
    return data.effective.modules.filter(
      m => !search || matchesSearch(search, m.name, m.slug)
    );
  }, [data, search]);

  const save = async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const quotaOverrides: Partial<Record<QuotaKey, number | null>> = {};
      for (const key of QUOTA_KEYS) {
        const raw = (quotaInputs[key] ?? "").trim();
        if (raw !== "") quotaOverrides[key] = Number(raw);
      }
      await updateEntitlements(orgId, {
        moduleOverrides: overrides,
        quotaOverrides,
      });
      setNotice(t("mer.platform.entitlementsSaved"));
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  if (!data && !error)
    return (
      <PageShell
        title={t("mer.platform.entitlements")}
        hint={t("mer.platform.entitlementsHint")}
      >
        <Spinner />
      </PageShell>
    );

  const effective = data?.effective;
  return (
    <PageShell
      title={t("mer.platform.entitlements")}
      hint={t("mer.platform.entitlementsHint")}
    >
      {error && <Alert color="danger">{error}</Alert>}
      {notice && <Alert color="success">{notice}</Alert>}
      {effective && data && (
        <React.Fragment>
          <Row>
            {data.packages.map(pkg => (
              <Col key={pkg.tier} md={3} sm={6}>
                <Card
                  className={
                    pkg.tier === effective.packageTier
                      ? "border border-primary"
                      : undefined
                  }
                >
                  <CardBody>
                    <div className="d-flex justify-content-between align-items-center">
                      <h5 className="text-capitalize mb-0">{pkg.tier}</h5>
                      {pkg.tier === effective.packageTier && (
                        <Badge color="primary">
                          {t("mer.platform.currentPackage")}
                        </Badge>
                      )}
                    </div>
                    <div className="text-muted mt-2">
                      {t("mer.platform.packageModulesCount", {
                        count: pkg.moduleCount,
                      })}
                    </div>
                    <ul className="list-unstyled small mt-2 mb-0">
                      {QUOTA_KEYS.map(key => (
                        <li key={key}>
                          {t(`mer.platform.quota.${key}`)}:{" "}
                          {pkg.quotas[key] === null
                            ? t("mer.platform.quotaUnlimited")
                            : pkg.quotas[key]?.toLocaleString()}
                        </li>
                      ))}
                    </ul>
                  </CardBody>
                </Card>
              </Col>
            ))}
          </Row>
          <p className="text-muted small">
            {effective.packageTierSource === "platform-registry"
              ? t("mer.platform.packageSourceRegistry")
              : t("mer.platform.packageSourceDefault")}{" "}
            · {t("mer.platform.entitledModules")}: {effective.entitledCount}/
            {effective.totalModules}
          </p>
          <Card>
            <CardHeader>
              <h5 className="card-title mb-0">{t("mer.platform.quotas")}</h5>
            </CardHeader>
            <CardBody>
              <Row>
                {QUOTA_KEYS.map(key => (
                  <Col key={key} md={3} sm={6}>
                    <Label>{t(`mer.platform.quota.${key}`)}</Label>
                    <Input
                      type="number"
                      min={0}
                      value={quotaInputs[key] ?? ""}
                      placeholder={
                        effective.quotas[key] === null
                          ? t("mer.platform.quotaUnlimited")
                          : String(effective.quotas[key])
                      }
                      onChange={e =>
                        setQuotaInputs(prev => ({
                          ...prev,
                          [key]: e.target.value,
                        }))
                      }
                    />
                  </Col>
                ))}
              </Row>
              <div className="form-text">
                {t("mer.platform.quotaOverrideHint")}
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center gap-2">
              <h5 className="card-title mb-0">
                {t("mer.platform.entitledModules")}
              </h5>
              <Input
                style={{ maxWidth: 320 }}
                value={search}
                placeholder={t("mer.shared.search", {
                  defaultValue: "Search…",
                })}
                onChange={e => setSearch(e.target.value)}
              />
            </CardHeader>
            <CardBody className="p-0">
              <div className="table-responsive">
                <Table hover className="mb-0 align-middle">
                  <thead>
                    <tr>
                      <th>{t("mer.shared.module")}</th>
                      <th>
                        {t("mer.platform.tier", { defaultValue: "Tier" })}
                      </th>
                      <th>
                        {t("mer.platform.status", { defaultValue: "Status" })}
                      </th>
                      <th className="text-end">
                        {t("mer.platform.action", { defaultValue: "Action" })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {modules.map(m => {
                      const override = overrides[m.slug];
                      const entitled =
                        m.core ||
                        (override !== undefined ? override : m.entitled);
                      return (
                        <tr key={m.slug}>
                          <td>
                            <div className="fw-medium">{m.name}</div>
                            <div className="text-muted small">{m.slug}</div>
                          </td>
                          <td>{m.tier}</td>
                          <td>
                            <Badge color={entitled ? "success" : "secondary"}>
                              {entitled
                                ? t("mer.platform.moduleEntitled")
                                : t("mer.platform.moduleNotEntitled")}
                            </Badge>{" "}
                            <span className="text-muted small">
                              {t(`mer.platform.entitlementReason.${m.reason}`, {
                                defaultValue: m.reason,
                              })}
                              {m.missingDependencies.length > 0 &&
                                `: ${m.missingDependencies.join(", ")}`}
                            </span>
                          </td>
                          <td className="text-end">
                            {!m.core && (
                              <div className="d-inline-flex gap-1">
                                <Button
                                  size="sm"
                                  color={
                                    override === true ? "success" : "light"
                                  }
                                  onClick={() =>
                                    setOverrides(prev => ({
                                      ...prev,
                                      [m.slug]: true,
                                    }))
                                  }
                                >
                                  {t("mer.platform.grantModule")}
                                </Button>
                                <Button
                                  size="sm"
                                  color={
                                    override === false ? "danger" : "light"
                                  }
                                  onClick={() =>
                                    setOverrides(prev => ({
                                      ...prev,
                                      [m.slug]: false,
                                    }))
                                  }
                                >
                                  {t("mer.platform.revokeModule")}
                                </Button>
                                {override !== undefined && (
                                  <Button
                                    size="sm"
                                    color="light"
                                    onClick={() =>
                                      setOverrides(prev => {
                                        const next = { ...prev };
                                        delete next[m.slug];
                                        return next;
                                      })
                                    }
                                  >
                                    {t("mer.platform.clearOverride")}
                                  </Button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </div>
            </CardBody>
          </Card>
          <WriteButton
            permission={MANAGE}
            color="primary"
            disabled={busy}
            onClick={() => void save()}
          >
            {busy ? <Spinner size="sm" /> : t("mer.platform.saveEntitlements")}
          </WriteButton>
        </React.Fragment>
      )}
    </PageShell>
  );
}

// ── Solution composer ────────────────────────────────────────────────

export function SolutionComposerSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [options, setOptions] = useState<ComposerOptions | null>(null);
  const [packCode, setPackCode] = useState("");
  const [scale, setScale] = useState("single-store");
  const [branches, setBranches] = useState("1");
  const [users, setUsers] = useState("5");
  const [extraModules, setExtraModules] = useState<string[]>([]);
  const [moduleSearch, setModuleSearch] = useState("");
  const [result, setResult] = useState<ComposedSolution | null>(null);
  const [saved, setSaved] = useState<SavedSolution[]>([]);
  const [deleteRecord, setDeleteRecord] = useState<SavedSolution | null>(null);
  const [savedSearch, setSavedSearch] = useState("");
  const [saveName, setSaveName] = useState("");
  const [saveNote, setSaveNote] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSaved = useCallback(
    async (search?: string) => {
      if (!orgId) return;
      const page = await listSavedSolutions(orgId, search).catch(() => null);
      if (page) setSaved(page.items);
    },
    [orgId]
  );

  useEffect(() => {
    if (!orgId) return;
    void getComposerOptions(orgId)
      .then(setOptions)
      .catch(e => setError(errText(e)));
    void loadSaved();
  }, [orgId, loadSaved]);

  const input = () => ({
    industryPackCode: packCode || undefined,
    scale,
    branches: Number(branches) || 1,
    users: Number(users) || 1,
    extraModules,
  });

  const compose = async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await composeSolution(orgId, input()));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const record = await saveSolution(orgId, {
        ...input(),
        name: saveName.trim(),
        note: saveNote.trim() || undefined,
        contact:
          contactName.trim() && contactPhone.trim()
            ? {
                name: contactName.trim(),
                phone: contactPhone.trim(),
                email: contactEmail.trim() || undefined,
              }
            : undefined,
      });
      setResult(record.solution);
      setNotice(t("mer.platform.composer.saved"));
      await loadSaved(savedSearch);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const visibleModules = useMemo(() => {
    if (!options) return [];
    return options.modules.filter(
      m =>
        !m.core &&
        (!moduleSearch || matchesSearch(moduleSearch, m.name, m.slug))
    );
  }, [options, moduleSearch]);

  return (
    <PageShell
      title={t("mer.platform.composer")}
      hint={t("mer.platform.composerHint")}
    >
      {error && <Alert color="danger">{error}</Alert>}
      {notice && <Alert color="success">{notice}</Alert>}
      <Row>
        <Col lg={5}>
          <Card>
            <CardBody>
              <Label>{t("mer.platform.composer.industry")}</Label>
              <Input
                type="select"
                value={packCode}
                onChange={e => setPackCode(e.target.value)}
              >
                <option value="">
                  {t("mer.platform.composer.noIndustry")}
                </option>
                {options?.industryPacks.map(pack => (
                  <option key={pack.code} value={pack.code}>
                    {pack.nameKey
                      ? t(pack.nameKey, { defaultValue: pack.name })
                      : pack.name}
                  </option>
                ))}
              </Input>
              <Label className="mt-3">{t("mer.platform.composer.scale")}</Label>
              <Input
                type="select"
                value={scale}
                onChange={e => setScale(e.target.value)}
              >
                {(options?.scales ?? []).map(entry => (
                  <option key={entry.scale} value={entry.scale}>
                    {t(`mer.platform.composer.scale.${entry.scale}`, {
                      defaultValue: entry.scale,
                    })}
                  </option>
                ))}
              </Input>
              <Row className="mt-3">
                <Col sm={6}>
                  <Label>{t("mer.platform.composer.branches")}</Label>
                  <Input
                    type="number"
                    min={1}
                    value={branches}
                    onChange={e => setBranches(e.target.value)}
                  />
                </Col>
                <Col sm={6}>
                  <Label>{t("mer.platform.composer.users")}</Label>
                  <Input
                    type="number"
                    min={1}
                    value={users}
                    onChange={e => setUsers(e.target.value)}
                  />
                </Col>
              </Row>
              <Label className="mt-3">
                {t("mer.platform.composer.extraModules")} ({extraModules.length}
                )
              </Label>
              <Input
                value={moduleSearch}
                placeholder={t("mer.shared.search", {
                  defaultValue: "Search…",
                })}
                onChange={e => setModuleSearch(e.target.value)}
              />
              <div
                className="border rounded mt-2 p-2"
                style={{ maxHeight: 220, overflowY: "auto" }}
              >
                {visibleModules.map(m => (
                  <div key={m.slug} className="form-check">
                    <Input
                      type="checkbox"
                      id={`composer-module-${m.slug}`}
                      checked={extraModules.includes(m.slug)}
                      onChange={e =>
                        setExtraModules(prev =>
                          e.target.checked
                            ? [...prev, m.slug]
                            : prev.filter(slug => slug !== m.slug)
                        )
                      }
                    />
                    <Label
                      className="form-check-label"
                      htmlFor={`composer-module-${m.slug}`}
                    >
                      {m.name}{" "}
                      <span className="text-muted small">({m.slug})</span>
                    </Label>
                  </div>
                ))}
              </div>
              <Button
                color="primary"
                className="mt-3"
                disabled={busy || !options}
                onClick={() => void compose()}
              >
                {busy ? (
                  <Spinner size="sm" />
                ) : (
                  t("mer.platform.composer.compose")
                )}
              </Button>
            </CardBody>
          </Card>
        </Col>
        <Col lg={7}>
          {result && (
            <Card>
              <CardBody>
                <div className="d-flex flex-wrap gap-3 align-items-center">
                  <div>
                    <div className="text-muted small">
                      {t("mer.platform.composer.recommendedTier")}
                    </div>
                    <h4 className="text-capitalize mb-0">
                      {result.recommendedTier}
                    </h4>
                  </div>
                  <div>
                    <div className="text-muted small">
                      {t("mer.platform.composer.complexity")}
                    </div>
                    <h4 className="mb-0">{result.estimate.complexityPoints}</h4>
                  </div>
                  <div>
                    <div className="text-muted small">
                      {t("mer.platform.composer.modulesResolved")}
                    </div>
                    <h4 className="mb-0">{result.modules.length}</h4>
                  </div>
                </div>
                {result.estimate.quotaWarnings.map(warning => (
                  <Alert key={warning.quota} color="warning" className="mt-3">
                    {t("mer.platform.composer.quotaWarning", {
                      quota: t(`mer.platform.quota.${warning.quota}`),
                      limit: warning.limit,
                      needed: warning.needed,
                    })}
                  </Alert>
                ))}
                {result.estimate.rolloutWaves.map(wave => (
                  <div key={wave.wave} className="mt-3">
                    <div className="fw-medium">
                      {t(wave.labelKey, { defaultValue: `Wave ${wave.wave}` })}
                    </div>
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      {wave.modules.map(slug => (
                        <Badge key={slug} color="light" className="text-dark">
                          {slug}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
                {result.dependencyModules.length > 0 && (
                  <p className="text-muted small mt-3 mb-0">
                    {t("mer.platform.composer.dependencyModules")}:{" "}
                    {result.dependencyModules.join(", ")}
                  </p>
                )}
                <p className="text-muted small mt-2 mb-0">
                  {t(result.estimate.estimateNoteKey)}
                </p>
              </CardBody>
            </Card>
          )}
          <Card>
            <CardHeader>
              <h5 className="card-title mb-0">
                {t("mer.platform.composer.save")}
              </h5>
            </CardHeader>
            <CardBody>
              <Row>
                <Col md={6}>
                  <Label>{t("mer.platform.composer.saveName")}</Label>
                  <Input
                    value={saveName}
                    onChange={e => setSaveName(e.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Label>{t("mer.platform.composer.saveNote")}</Label>
                  <Input
                    value={saveNote}
                    onChange={e => setSaveNote(e.target.value)}
                  />
                </Col>
                <Col md={4} className="mt-3">
                  <Label>{t("mer.platform.composer.contactName")}</Label>
                  <Input
                    value={contactName}
                    onChange={e => setContactName(e.target.value)}
                  />
                </Col>
                <Col md={4} className="mt-3">
                  <Label>{t("mer.platform.composer.contactPhone")}</Label>
                  <Input
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                  />
                </Col>
                <Col md={4} className="mt-3">
                  <Label>{t("mer.platform.composer.contactEmail")}</Label>
                  <Input
                    type="email"
                    value={contactEmail}
                    onChange={e => setContactEmail(e.target.value)}
                  />
                </Col>
              </Row>
              <WriteButton
                permission={MANAGE}
                color="success"
                className="mt-3"
                disabled={busy || !saveName.trim()}
                onClick={() => void save()}
              >
                {t("mer.platform.composer.save")}
              </WriteButton>
            </CardBody>
          </Card>
        </Col>
      </Row>
      <Card>
        <CardHeader className="d-flex justify-content-between align-items-center gap-2">
          <h5 className="card-title mb-0">
            {t("mer.platform.composer.savedList")}
          </h5>
          <Input
            style={{ maxWidth: 360 }}
            value={savedSearch}
            placeholder={t("mer.platform.composer.searchSaved")}
            onChange={e => {
              setSavedSearch(e.target.value);
              void loadSaved(e.target.value);
            }}
          />
        </CardHeader>
        <CardBody className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0 align-middle">
              <thead>
                <tr>
                  <th>{t("mer.platform.composer.saveName")}</th>
                  <th>{t("mer.platform.composer.industry")}</th>
                  <th>{t("mer.platform.composer.scale")}</th>
                  <th>{t("mer.platform.composer.recommendedTier")}</th>
                  <th>{t("mer.shared.module")}</th>
                  <th>{t("mer.platform.composer.crmLead")}</th>
                  <th className="text-end">
                    {t("mer.platform.action", { defaultValue: "Action" })}
                  </th>
                </tr>
              </thead>
              <tbody>
                {saved.map(record => (
                  <tr key={record.id}>
                    <td>
                      <div className="fw-medium">{record.name}</div>
                      {record.note && (
                        <div className="text-muted small">{record.note}</div>
                      )}
                    </td>
                    <td>{record.solution.industryPackCode ?? "—"}</td>
                    <td>
                      {t(
                        `mer.platform.composer.scale.${record.solution.scale}`,
                        { defaultValue: record.solution.scale }
                      )}
                    </td>
                    <td className="text-capitalize">
                      {record.solution.recommendedTier}
                    </td>
                    <td>{record.solution.modules.length}</td>
                    <td>
                      {record.crmLeadId ? (
                        <a href="/modules/customer-crm/leads">
                          {t("mer.platform.composer.crmLead")}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="text-end">
                      <WriteButton
                        permission={MANAGE}
                        size="sm"
                        color="light"
                        onClick={() => setDeleteRecord(record)}
                      >
                        <i className="ri-delete-bin-line" />
                      </WriteButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
      <EntityPage
        isOpen={deleteRecord !== null}
        title={t("mer.platform.composer.deleteSaved")}
        mode="delete"
        entityId={deleteRecord?.id}
        onClose={() => setDeleteRecord(null)}
        footer={
          <>
            <Button color="light" onClick={() => setDeleteRecord(null)}>
              {t("mer.common.cancel")}
            </Button>
            <Button
              color="danger"
              onClick={() => {
                const record = deleteRecord;
                if (!record) return;
                setDeleteRecord(null);
                void deleteSavedSolution(orgId, record.id)
                  .then(() => loadSaved(savedSearch))
                  .catch(e => setError(errText(e)));
              }}
            >
              {t("mer.common.delete")}
            </Button>
          </>
        }
      >
        {deleteRecord && (
          <p className="mb-0">
            <span className="fw-medium">{deleteRecord.name}</span>
            {deleteRecord.note && (
              <span className="text-muted"> · {deleteRecord.note}</span>
            )}
          </p>
        )}
      </EntityPage>
    </PageShell>
  );
}

/**
 * Package screen: entitlements + solution composer as Velzon tabs under
 * one sidebar item (menu stays compact); the composer also stays
 * reachable directly at /modules/platform-core/solution-composer.
 */
export function PackageSection() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"entitlements" | "composer">("entitlements");
  return (
    <div>
      <ul className="nav nav-tabs nav-tabs-custom mb-3" role="tablist">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === "entitlements" ? "active" : ""}`}
            onClick={() => setTab("entitlements")}
          >
            {t("mer.entitlements.title")}
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === "composer" ? "active" : ""}`}
            onClick={() => setTab("composer")}
          >
            {t("mer.composer.title")}
          </button>
        </li>
      </ul>
      {tab === "entitlements" ? (
        <EntitlementsSection />
      ) : (
        <SolutionComposerSection />
      )}
    </div>
  );
}
