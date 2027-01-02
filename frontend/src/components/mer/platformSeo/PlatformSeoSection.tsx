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
  fmtNum,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import { formatRatioPercent } from "@/lib/mer/money";
import {
  addSeoDomain,
  createBranch,
  createCluster,
  createRedirect,
  deleteRedirect,
  evaluateCluster,
  evaluateRendering,
  evaluateSerpAlerts,
  exportGbp,
  getBranchGbp,
  getBranchSchema,
  getGbpConsistency,
  getLinkGraph,
  getLinkSuggestions,
  getLocalBusiness,
  getRegion,
  getRegionSelection,
  getRenderingRules,
  getRobots,
  getSearchboxConfig,
  getSearchboxSchema,
  getSearchConsoleStatus,
  getSeoAudit,
  getSeoGate,
  getSeoSettings,
  getSerpTrends,
  getSitemapIndex,
  getSitelinksReadiness,
  listBranches,
  listClusters,
  listCwvBreaches,
  listCwvBudgets,
  listEntities,
  listIndexUrls,
  listMetadataTemplates,
  listRedirects,
  listRegions,
  listSchemaRegistry,
  listSearchMetrics,
  listSeoAudits,
  listSerpRecords,
  listSitemapProviders,
  listSlugs,
  markGbpReviewHandled,
  markSlugGone,
  platformSeoOrgId,
  recordCwvMeasurement,
  registerEntity,
  registerIndexUrl,
  registerSchemaTemplate,
  registerSitemapProvider,
  registerSlug,
  renderJsonLd,
  resolveMetadata,
  resolvePath,
  runIndexationCrawl,
  runSeoAudit,
  selectRegion,
  syncBranchGbp,
  syncSearchConsole,
  syncSerp,
  updateCwvBudget,
  updateLocalBusiness,
  updateSearchboxConfig,
  updateSeoSettings,
  upsertMetadataTemplate,
  validateJsonLd,
  validateSearchbox,
  verifySeoDomain,
  createRegion,
  SEO_PAGE_TYPES,
  type BranchProfile,
  type CwvBreach,
  type CwvBudget,
  type EntitySeoData,
  type GbpSyncRecord,
  type LinkGraph,
  type LocalBusinessConfig,
  type MetadataTemplate,
  type RedirectRule,
  type RegionPage,
  type RenderingEvaluation,
  type RenderingRules,
  type ResolvedMetadata,
  type SearchActionConfig,
  type SearchConsoleStatus,
  type SearchMetricRecord,
  type SeoAuditRun,
  type SeoGateResult,
  type SeoPageType,
  type SeoSettings,
  type SerpTrends,
  type SitelinksReadinessReport,
  type SitemapProviderRegistration,
  type SlugRecord,
  type TopicCluster,
  type UrlIndexRecord,
} from "@/lib/mer/platformSeo";
import { useTranslation } from "react-i18next";
import {
  KeyValueFieldsEditor,
  ReadableValue,
  keyValueRowsToObject,
  resultSummaryText,
  type KeyValueRow,
} from "@/components/mer/shared/KeyValue";
import { enumLabel } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// platform-seo screens (frontend Phase 6 — PSEO-01..22).
// 21 submenus (from the generated menu map): settings / metadata /
// rendering / entities / slugs / redirects / sitemaps / schema /
// local / cwv / links / indexation / search-console / audits / gate
// + Batch 14: sitelinks / searchbox / branches / gbp / regions /
// clusters.
// Honest boundary repeated in the UI: Search Console, GBP and SERP
// data arrives through provider seams whose bundled providers are
// deterministic mocks (payloads carry mockData flags); real Google
// data is the PSEO-NC05 pilot. Sitelinks themselves are chosen by
// Google — MER can only maximise readiness, never assign them.
// ─────────────────────────────────────────────────────────────────────────────

const Json = ({ value }: { value: unknown }) => (
  <div
    className="border rounded p-3 bg-light"
    style={{ maxHeight: 420, overflow: "auto" }}
  >
    <ReadableValue value={value} />
  </div>
);

const useLoad = <T,>(fn: () => Promise<T>, deps: unknown[]) => {
  const { t } = useTranslation();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setData(await fn());
    } catch (e) {
      setError(errText(e, t("mer.platformSeo.couldNotLoadData")));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, reload, setData };
};

// ── Settings & domains ──────────────────────────────────────────────────────
const SettingsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: settings, error, setData } = useLoad<SeoSettings>(() => getSeoSettings(orgId), [orgId]);
  const [form, setForm] = useState({ siteName: "", titleSeparator: " | ", defaultLocale: "vi-VN", twitterHandle: "", defaultOgImageUrl: "" });
  const [domainForm, setDomainForm] = useState({ domain: "", token: "" });
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (settings)
      setForm({
        siteName: settings.siteName,
        titleSeparator: settings.titleSeparator,
        defaultLocale: settings.defaultLocale,
        twitterHandle: settings.twitterHandle ?? "",
        defaultOgImageUrl: settings.defaultOgImageUrl ?? "",
      });
  }, [settings]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.siteWideSeoSettings")}</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.siteName")}</Label>
                <Input value={form.siteName} onChange={e => setForm({ ...form, siteName: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.titleSeparator")}</Label>
                <Input value={form.titleSeparator} onChange={e => setForm({ ...form, titleSeparator: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.defaultLocale")}</Label>
                <Input value={form.defaultLocale} onChange={e => setForm({ ...form, defaultLocale: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.common.twitterHandle")}</Label>
                <Input value={form.twitterHandle} onChange={e => setForm({ ...form, twitterHandle: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.defaultOgImageUrl")}</Label>
                <Input value={form.defaultOgImageUrl} onChange={e => setForm({ ...form, defaultOgImageUrl: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !settings}
            onClick={() =>
              void (async () => {
                setBusy(true);
                try {
                  setData(
                    await updateSeoSettings(orgId, {
                      siteName: form.siteName,
                      titleSeparator: form.titleSeparator,
                      defaultLocale: form.defaultLocale,
                      twitterHandle: form.twitterHandle || undefined,
                      defaultOgImageUrl: form.defaultOgImageUrl || undefined,
                    })
                  );
                  setNotice(t("mer.platformSeo.seoSettingsSaved"));
                } catch (e) {
                  setNotice(null);
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : t("mer.platformSeo.saveSettings")}
          </Button>
          {settings && (
            <p className="text-muted fs-13 mt-3 mb-0">
              
              {t("mer.platformSeo.seoGateThresholdsHealthScore")} {settings.gate.minHealthScore}  {t("mer.platformSeo.atMost")} {settings.gate.maxCriticalFindings}{" "}
              
              {t("mer.platformSeo.criticalFindingsAtMost")} {settings.gate.maxCwvBreaches}  {t("mer.platformSeo.cwvViolationsVersionV")}{settings.version}  {t("mer.platformSeo.updated")} {fmtTime(settings.updatedAt)}.
            </p>
          )}
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.domainsVerificationMercmsShop")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.domain")}</th>
                <th>{t("mer.platformSeo.primary")}</th>
                <th>{t("mer.platformSeo.gscProperty")}</th>
                <th>GA4</th>
                <th>{t("mer.platformSeo.verified")}</th>
                <th>{t("mer.platformSeo.additionalDisallow")}</th>
              </tr>
            </thead>
            <tbody>
              {(settings?.domains ?? []).map(d => (
                <tr key={d.domain}>
                  <td className="fw-medium">{d.domain}</td>
                  <td>{d.isPrimary ? <Badge color="primary">primary</Badge> : "—"}</td>
                  <td className="fs-12">{d.gscProperty ?? "—"}</td>
                  <td className="fs-12">{d.ga4PropertyId ?? "—"}</td>
                  <td>
                    <Badge color={d.verificationStatus === "verified" ? "success" : d.verificationStatus === "failed" ? "danger" : "warning"}>
                      {d.verificationStatus}
                    </Badge>
                    {d.verificationToken ? <div className="text-muted fs-12">TXT: {d.verificationToken}  {t("mer.platformSeo.shownOnlyOnceSaveItNow")}</div> : d.verificationStatus !== "verified" ? <div className="text-muted fs-12">{t("mer.platformSeo.addTheVerificationTxtRecordThenClick")}</div> : null}
                  </td>
                  <td className="fs-12">{d.extraDisallow.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="d-flex gap-2 flex-wrap">
            <Input value={domainForm.domain} onChange={e => setDomainForm({ ...domainForm, domain: e.target.value })} placeholder={t("mer.platformSeo.newDomainEGWwwMercmsShop")} style={{ maxWidth: 280 }} />
            <Button
              color="primary"
              outline
              disabled={!domainForm.domain}
              onClick={() =>
                void (async () => {
                  const added = await addSeoDomain(orgId, { domain: domainForm.domain });
                  setData(settings ? { ...settings, domains: [...settings.domains.filter(d => d.domain !== added.domain), added] } : settings);
                  setNotice(t("mer.platformSeo.domainAddedPendingUntilTheTokenIs"));
                })()
              }
            >
              
              {t("mer.platformSeo.addDomain")}
            </Button>
            <Input value={domainForm.token} onChange={e => setDomainForm({ ...domainForm, token: e.target.value })} placeholder={t("mer.platformSeo.tokenPublishedInDnsTxt")} style={{ maxWidth: 320 }} />
            <Button
              color="success"
              outline
              disabled={!domainForm.domain}
              onClick={() =>
                void (async () => {
                  const verified = await verifySeoDomain(orgId, domainForm.domain);
                  setData(settings ? { ...settings, domains: settings.domains.map(d => d.domain === verified.domain ? verified : d) } : settings);
                  setNotice(t("mer.platformSeo.domainVerificationSubmitted"));
                })()
              }
            >
              
              {t("mer.platformSeo.verified")}
            </Button>
          </div>
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.platformSeo.adminMercmsShopAndApiMercmsShop")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Metadata ────────────────────────────────────────────────────────────────
const MetadataView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: templates, error, reload } = useLoad<MetadataTemplate[]>(() => listMetadataTemplates(orgId), [orgId]);
  const [form, setForm] = useState({ pageType: "product" as SeoPageType, titleTemplate: "", descriptionTemplate: "", ogType: "website", robots: "index,follow" });
  const [resolveForm, setResolveForm] = useState({ path: "/dien-thoai/xiaomi-14", entityId: "" });
  const [resolved, setResolved] = useState<ResolvedMetadata | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.metadataTemplatesByPageType")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.pageType")}</th>
                <th>{t("mer.platformSeo.titleTemplate")}</th>
                <th>{t("mer.platformSeo.descriptionTemplate")}</th>
                <th>{t("mer.platformSeo.ogType")}</th>
                <th>{t("mer.platformSeo.robots")}</th>
              </tr>
            </thead>
            <tbody>
              {(templates ?? []).map(t => (
                <tr key={t.pageType}>
                  <td>{t.pageType}</td>
                  <td className="fs-13">{t.titleTemplate}</td>
                  <td className="fs-13">{t.descriptionTemplate}</td>
                  <td>{t.ogType}</td>
                  <td>{t.robots}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.pageType")}</Label>
                <Input type="select" value={form.pageType} onChange={e => setForm({ ...form, pageType: e.target.value as SeoPageType })}>
                  {SEO_PAGE_TYPES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.platformSeo.titleTemplate")}</Label>
                <Input value={form.titleTemplate} onChange={e => setForm({ ...form, titleTemplate: e.target.value })} placeholder="{name} | {site}" />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.platformSeo.descriptionTemplate")}</Label>
                <Input value={form.descriptionTemplate} onChange={e => setForm({ ...form, descriptionTemplate: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.robots")}</Label>
                <Input type="select" value={form.robots} onChange={e => setForm({ ...form, robots: e.target.value })}>
                  {["index,follow", "noindex,follow", "noindex,nofollow"].map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={!form.titleTemplate}
            onClick={() =>
              void (async () => {
                await upsertMetadataTemplate(orgId, form.pageType, {
                  titleTemplate: form.titleTemplate,
                  descriptionTemplate: form.descriptionTemplate,
                  ogType: form.ogType,
                  robots: form.robots as MetadataTemplate["robots"],
                });
                setNotice(t("mer.platformSeo.metadataTemplateSaved"));
                await reload();
              })()
            }
          >
            
            {t("mer.platformSeo.saveTemplate")}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.testMetadataRendering")}</h5>
          <div className="d-flex gap-2 flex-wrap mb-3">
            <Input value={resolveForm.path} onChange={e => setResolveForm({ ...resolveForm, path: e.target.value })} style={{ maxWidth: 320 }} />
            <Input value={resolveForm.entityId} onChange={e => setResolveForm({ ...resolveForm, entityId: e.target.value })} placeholder={t("mer.platformSeo.entityidOptional")} style={{ maxWidth: 240 }} />
            <Button
              color="primary"
              onClick={() =>
                void (async () => {
                  setResolved(
                    await resolveMetadata(orgId, {
                      pageType: form.pageType,
                      path: resolveForm.path,
                      entityId: resolveForm.entityId || undefined,
                    })
                  );
                })()
              }
            >
              
              {t("mer.platformSeo.testRender")}
            </Button>
          </div>
          {resolved && <Json value={resolved} />}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Rendering ───────────────────────────────────────────────────────────────
const RenderingView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: rules, error } = useLoad<RenderingRules>(() => getRenderingRules(orgId), [orgId]);
  const [form, setForm] = useState({ path: "/dien-thoai/xiaomi-14", userAgent: "" });
  const [evaluation, setEvaluation] = useState<RenderingEvaluation | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.renderPrerenderRules")}</h5>
          <ul className="fs-13">
            {(rules?.rules ?? []).map(r => (
              <li key={r.key}>
                {r.description}
              </li>
            ))}
          </ul>
          <p className="text-muted fs-13">{t("mer.platformSeo.applicablePageTypes")} {(rules?.pageTypes ?? []).join(", ")}</p>
          <div className="d-flex gap-2 flex-wrap">
            <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} style={{ maxWidth: 300 }} />
            <Input value={form.userAgent} onChange={e => setForm({ ...form, userAgent: e.target.value })} placeholder={t("mer.platformSeo.userAgentEmptyBrowser")} style={{ maxWidth: 380 }} />
            <Button
              color="primary"
              onClick={() =>
                void (async () => {
                  setEvaluation(await evaluateRendering(orgId, { path: form.path, userAgent: form.userAgent || undefined }));
                })()
              }
            >
              
              {t("mer.platformSeo.evaluate")}
            </Button>
          </div>
          {evaluation && (
            <p className="fs-13 mt-3 mb-0">
              {evaluation.path} → HTTP {evaluation.statusCode}  {t("mer.platformSeo.action")} {evaluation.action}
              {evaluation.location ? ` → ${evaluation.location}` : ""} · prerender: {evaluation.prerender ? t("mer.platformSeo.yes") : t("mer.platformSeo.no")}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Entities ────────────────────────────────────────────────────────────────
const EntitiesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const [page, setPage] = useState<PageResult<EntitySeoData> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ module: "product-seo", entityType: "product", entityId: "", pageType: "product" as SeoPageType, path: "", title: "" });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listEntities(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.platformSeo.couldNotLoadSeoEntities")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.registeredSeoEntities")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.path")}</th>
                <th>{t("mer.platformSeo.moduleType")}</th>
                <th>{t("mer.platformSeo.title")}</th>
                <th>{t("mer.platformSeo.index")}</th>
                <th>{t("mer.platformSeo.linksTo")}</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(e => (
                <tr key={e.id}>
                  <td><code>{e.path}</code></td>
                  <td className="fs-13">{e.module} / {e.entityType} ({e.pageType})</td>
                  <td className="fs-13">{e.title ?? "—"}</td>
                  <td><Badge color={e.indexable ? "success" : "secondary"}>{e.indexable ? t("mer.platformSeo.indexable") : t("mer.platformSeo.noindex")}</Badge></td>
                  <td className="fs-12">{e.linksTo.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <Row className="mt-3">
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.shared.module")}</Label>
                <Input value={form.module} onChange={e => setForm({ ...form, module: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.entityType")}</Label>
                <Input value={form.entityType} onChange={e => setForm({ ...form, entityType: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.common.entityId")}</Label>
                <Input value={form.entityId} onChange={e => setForm({ ...form, entityId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.path")}</Label>
                <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} placeholder="/dien-thoai/xiaomi-14" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.title")}</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={!form.entityId || !form.path}
            onClick={() =>
              void (async () => {
                await registerEntity(orgId, { module: form.module, entityType: form.entityType, entityId: form.entityId, pageType: form.pageType, path: form.path, title: form.title || undefined });
                setNotice(t("mer.platformSeo.entityRegistered"));
                await load();
              })()
            }
          >
            
            {t("mer.platformSeo.registerEntity")}
          </Button>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Slugs ───────────────────────────────────────────────────────────────────
const SlugsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const [page, setPage] = useState<PageResult<SlugRecord> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ path: "", entityType: "product", entityId: "", module: "product-seo" });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listSlugs(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.platformSeo.couldNotLoadTheSlugRegistry")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.sharedSlugRegistry")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.path")}</th>
                <th>{t("mer.platformSeo.entity")}</th>
                <th>{t("mer.shared.module")}</th>
                <th>{t("mer.platformSeo.status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(s => (
                <tr key={s.id}>
                  <td><code>{s.path}</code></td>
                  <td className="fs-13">{enumLabel(t, s.entityType)}</td>
                  <td>{enumLabel(t, s.module)}</td>
                  <td><Badge color={s.status === "active" ? "success" : "danger"}>{enumLabel(t, s.status)}</Badge></td>
                  <td>
                    {s.status === "active" && (
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        onClick={() =>
                          void (async () => {
                            await markSlugGone(orgId, s.path);
                            setNotice(t("mer.platformSeo.markedValueAsARemovedPage", { v0: s.path }));
                            await load();
                          })()
                        }
                      >
                        
                        {t("mer.platformSeo.markGone410")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <div className="d-flex gap-2 flex-wrap mt-3">
            <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} placeholder="/duong-dan" style={{ maxWidth: 260 }} />
            <Input value={form.entityType} onChange={e => setForm({ ...form, entityType: e.target.value })} style={{ maxWidth: 140 }} />
            <Input value={form.entityId} onChange={e => setForm({ ...form, entityId: e.target.value })} placeholder={t("mer.common.entityId")} style={{ maxWidth: 200 }} />
            <Input value={form.module} onChange={e => setForm({ ...form, module: e.target.value })} style={{ maxWidth: 160 }} />
            <Button
              color="primary"
              disabled={!form.path || !form.entityId}
              onClick={() =>
                void (async () => {
                  await registerSlug(orgId, form);
                  setNotice(t("mer.platformSeo.slugRegistered"));
                  await load();
                })()
              }
            >
              
              {t("mer.platformSeo.registerSlug")}
            </Button>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Redirects ───────────────────────────────────────────────────────────────
const RedirectsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const [page, setPage] = useState<PageResult<RedirectRule> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ fromPath: "", toPath: "", statusCode: "301" });
  const [probe, setProbe] = useState("");
  const [decision, setDecision] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listRedirects(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.platformSeo.couldNotLoadRedirectRules")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.redirectRules")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.from")}</th>
                <th>{t("mer.platformSeo.to")}</th>
                <th>{t("mer.platformSeo.code")}</th>
                <th>{t("mer.shared.module")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td><code>{r.fromPath}</code></td>
                  <td><code>{r.toPath}</code></td>
                  <td><Badge color={r.statusCode === 301 ? "info" : "danger"}>{r.statusCode}</Badge></td>
                  <td>{r.module ?? "—"}</td>
                  <td>
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          await deleteRedirect(orgId, r.id);
                          setNotice(t("mer.platformSeo.ruleDeleted"));
                          await load();
                        })()
                      }
                    >
                      
                      {t("mer.platformSeo.delete")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <div className="d-flex gap-2 flex-wrap mt-3">
            <Input value={form.fromPath} onChange={e => setForm({ ...form, fromPath: e.target.value })} placeholder="/duong-cu" style={{ maxWidth: 240 }} />
            <Input value={form.toPath} onChange={e => setForm({ ...form, toPath: e.target.value })} placeholder="/duong-moi" style={{ maxWidth: 240 }} />
            <Input type="select" value={form.statusCode} onChange={e => setForm({ ...form, statusCode: e.target.value })} style={{ maxWidth: 110 }}>
              <option value="301">301</option>
              <option value="410">410</option>
            </Input>
            <Button
              color="primary"
              disabled={!form.fromPath || !form.toPath}
              onClick={() =>
                void (async () => {
                  await createRedirect(orgId, { fromPath: form.fromPath, toPath: form.toPath, statusCode: Number(form.statusCode) as 301 | 410 });
                  setNotice(t("mer.platformSeo.redirectRuleCreated"));
                  await load();
                })()
              }
            >
              
              {t("mer.platformSeo.createRule")}
            </Button>
          </div>
          <div className="d-flex gap-2 flex-wrap mt-3">
            <Input value={probe} onChange={e => setProbe(e.target.value)} placeholder={t("mer.platformSeo.testResolutionOldPath")} style={{ maxWidth: 300 }} />
            <Button
              color="secondary"
              outline
              disabled={!probe}
              onClick={() =>
                void (async () => {
                  const d = await resolvePath(orgId, probe);
                  setDecision(`${probe} → ${d.action} (HTTP ${d.statusCode})${d.location ? ` → ${d.location}` : ""}`);
                })()
              }
            >
              
              {t("mer.platformSeo.testResolve")}
            </Button>
            {decision && <span className="fs-13 align-self-center">{decision}</span>}
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Sitemaps ────────────────────────────────────────────────────────────────
const SitemapsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: providers, error, reload } = useLoad<SitemapProviderRegistration[]>(() => listSitemapProviders(orgId), [orgId]);
  const [index, setIndex] = useState<{ indexName: string; totalUrls: number; files: { name: string; urlCount: number }[] } | null>(null);
  const [robots, setRobots] = useState<string | null>(null);
  const [form, setForm] = useState({ module: "", type: "", urls: "" });
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.aggregatedSitemap")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.shared.module")}</th>
                <th>{t("mer.platformSeo.type")}</th>
                <th>{t("mer.platformSeo.urlCount")}</th>
                <th>{t("mer.platformSeo.registeredAt")}</th>
              </tr>
            </thead>
            <tbody>
              {(providers ?? []).map(p => (
                <tr key={p.id}>
                  <td>{p.module}</td>
                  <td>{enumLabel(t, p.type)}</td>
                  <td>{fmtNum(p.urls.length)}</td>
                  <td className="fs-13">{fmtTime(p.registeredAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="d-flex gap-2 flex-wrap mb-3">
            <Input value={form.module} onChange={e => setForm({ ...form, module: e.target.value })} placeholder="module" style={{ maxWidth: 180 }} />
            <Input value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} placeholder="type (products…)" style={{ maxWidth: 180 }} />
            <Input value={form.urls} onChange={e => setForm({ ...form, urls: e.target.value })} placeholder={t("mer.platformSeo.commaSeparatedUrls")} style={{ maxWidth: 380 }} />
            <Button
              color="primary"
              disabled={!form.module || !form.urls}
              onClick={() =>
                void (async () => {
                  await registerSitemapProvider(orgId, {
                    module: form.module,
                    type: form.type || "pages",
                    urls: form.urls.split(",").map(u => ({ path: u.trim() })).filter(u => u.path),
                  });
                  setNotice(t("mer.platformSeo.sitemapProviderRegistered"));
                  await reload();
                })()
              }
            >
              
              {t("mer.platformSeo.registerProvider")}
            </Button>
          </div>
          <div className="d-flex gap-2">
            <Button
              color="primary"
              outline
              onClick={() =>
                void (async () => {
                  const idx = await getSitemapIndex(orgId);
                  setIndex(idx);
                })()
              }
            >
              
              {t("mer.platformSeo.buildSitemapIndex")}
            </Button>
            <Button
              color="secondary"
              outline
              onClick={() =>
                void (async () => {
                  const r = await getRobots(orgId);
                  setRobots(typeof r === "string" ? r : r.robots);
                })()
              }
            >
              Xem robots.txt
            </Button>
          </div>
          {index && (
            <p className="fs-13 mt-3 mb-0">
              {index.indexName}{t("mer.platformSeo.total")} {fmtNum(index.totalUrls)} URL · {index.files.map(f => `${f.name} (${f.urlCount})`).join(" · ")}
            </p>
          )}
          {robots && <pre className="fs-12 bg-light p-3 rounded mt-3 mb-0">{robots}</pre>}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Schema / JSON-LD ────────────────────────────────────────────────────────
const SchemaView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: registry, error, reload } = useLoad(() => listSchemaRegistry(orgId), [orgId]);
  const [form, setForm] = useState({ entityType: "", schemaType: "", requiredFields: "" });
  const [validateForm, setValidateForm] = useState({
    entityType: "product",
    schemaType: "Product",
    name: t("mer.platformSeo.exampleProductName"),
  });
  const [validateRows, setValidateRows] = useState<KeyValueRow[]>([
    { name: "description", type: "text", value: "" },
    { name: "url", type: "text", value: "" },
  ]);
  const [renderForm, setRenderForm] = useState({ entityType: "product", entityId: "" });
  const [result, setResult] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.registerJsonLd")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.entityType")}</th>
                <th>{t("mer.platformSeo.schema")}</th>
                <th>{t("mer.platformSeo.requiredFields")}</th>
              </tr>
            </thead>
            <tbody>
              {(registry ?? []).map(t => (
                <tr key={t.entityType}>
                  <td>{t.entityType}</td>
                  <td>{t.schemaType}</td>
                  <td className="fs-13">{t.requiredFields.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="d-flex gap-2 flex-wrap mb-4">
            <Input value={form.entityType} onChange={e => setForm({ ...form, entityType: e.target.value })} placeholder="entityType" style={{ maxWidth: 160 }} />
            <Input value={form.schemaType} onChange={e => setForm({ ...form, schemaType: e.target.value })} placeholder={t("mer.common.schemaType")} style={{ maxWidth: 160 }} />
            <Input value={form.requiredFields} onChange={e => setForm({ ...form, requiredFields: e.target.value })} placeholder={t("mer.platformSeo.requiredFieldsCommaSeparated")} style={{ maxWidth: 340 }} />
            <Button
              color="primary"
              disabled={!form.entityType || !form.schemaType}
              onClick={() =>
                void (async () => {
                  await registerSchemaTemplate(orgId, {
                    entityType: form.entityType,
                    schemaType: form.schemaType,
                    requiredFields: form.requiredFields.split(",").map(s => s.trim()).filter(Boolean),
                  });
                  setNotice(t("mer.platformSeo.jsonLdTemplateRegistered"));
                  await reload();
                })()
              }
            >
              
              {t("mer.platformSeo.registerTemplate")}
            </Button>
          </div>
          <Row>
            <Col md={6}>
              <FormGroup>
                <Label>{t("mer.platformSeo.validateStructuredData")}</Label>
                <Row className="g-2 mb-2">
                  <Col md={4}>
                    <Label>{t("mer.platformSeo.entityType")}</Label>
                    <Input
                      value={validateForm.entityType}
                      onChange={e =>
                        setValidateForm({ ...validateForm, entityType: e.target.value })
                      }
                    />
                  </Col>
                  <Col md={4}>
                    <Label>{t("mer.common.schemaType")}</Label>
                    <Input
                      type="select"
                      value={validateForm.schemaType}
                      onChange={e =>
                        setValidateForm({ ...validateForm, schemaType: e.target.value })
                      }
                    >
                      {[
                        "Product",
                        "Organization",
                        "LocalBusiness",
                        "FAQPage",
                        "BreadcrumbList",
                        "WebSite",
                        "Article",
                        "ItemList",
                      ].map(schemaType => (
                        <option key={schemaType} value={schemaType}>
                          {schemaType}
                        </option>
                      ))}
                    </Input>
                  </Col>
                  <Col md={4}>
                    <Label>{t("mer.platformSeo.schemaName")}</Label>
                    <Input
                      value={validateForm.name}
                      onChange={e =>
                        setValidateForm({ ...validateForm, name: e.target.value })
                      }
                    />
                  </Col>
                </Row>
                <Label>{t("mer.platformSeo.schemaProperties")}</Label>
                <KeyValueFieldsEditor
                  rows={validateRows}
                  onChange={setValidateRows}
                  namePlaceholder="description"
                />
              </FormGroup>
              <Button
                color="primary"
                outline
                disabled={!validateForm.entityType || !validateForm.name}
                onClick={() =>
                  void (async () => {
                    const properties = Object.fromEntries(
                      Object.entries(keyValueRowsToObject(validateRows)).filter(
                        ([, value]) => value !== ""
                      )
                    );
                    setResult(
                      await validateJsonLd(orgId, {
                        entityType: validateForm.entityType,
                        jsonLd: {
                          "@context": "https://schema.org",
                          "@type": validateForm.schemaType,
                          name: validateForm.name,
                          ...properties,
                        },
                      })
                    );
                  })()
                }
              >
                
                {t("mer.platformSeo.validate")}
              </Button>
            </Col>
            <Col md={6}>
              <FormGroup>
                <Label>{t("mer.platformSeo.buildJsonLdForEntity")}</Label>
                <div className="d-flex gap-2">
                  <Input value={renderForm.entityType} onChange={e => setRenderForm({ ...renderForm, entityType: e.target.value })} />
                  <Input value={renderForm.entityId} onChange={e => setRenderForm({ ...renderForm, entityId: e.target.value })} placeholder={t("mer.common.entityId")} />
                  <Button
                    color="primary"
                    outline
                    disabled={!renderForm.entityId}
                    onClick={() =>
                      void (async () => {
                        setResult(await renderJsonLd(orgId, renderForm));
                      })()
                    }
                  >
                    
                    {t("mer.platformSeo.build")}
                  </Button>
                </div>
              </FormGroup>
              {result !== null && <Json value={result} />}
            </Col>
          </Row>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Local business ──────────────────────────────────────────────────────────
const LocalView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: local, error, setData } = useLoad<LocalBusinessConfig>(() => getLocalBusiness(orgId), [orgId]);
  const [form, setForm] = useState({ name: "", phone: "", street: "", locality: "", country: "VN", openingHours: "" });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (local)
      setForm({
        name: local.name,
        phone: local.phone ?? "",
        street: local.address.street,
        locality: local.address.locality,
        country: local.address.country,
        openingHours: local.openingHours.join("\n"),
      });
  }, [local]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.localBusiness")}</h5>
          <Row>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.platformSeo.businessName")}</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.phone")}</Label>
                <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.street")}</Label>
                <Input value={form.street} onChange={e => setForm({ ...form, street: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.provinceCity")}</Label>
                <Input value={form.locality} onChange={e => setForm({ ...form, locality: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup>
                <Label>{t("mer.platformSeo.country")}</Label>
                <Input value={form.country} onChange={e => setForm({ ...form, country: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup>
                <Label>{t("mer.platformSeo.openingHoursOneRangePerLineE")}</Label>
                <Input type="textarea" rows={3} value={form.openingHours} onChange={e => setForm({ ...form, openingHours: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={!local}
            onClick={() =>
              void (async () => {
                setData(
                  await updateLocalBusiness(orgId, {
                    name: form.name,
                    phone: form.phone || undefined,
                    address: { street: form.street, locality: form.locality, country: form.country },
                    openingHours: form.openingHours.split("\n").map(s => s.trim()).filter(Boolean),
                  })
                );
                setNotice(t("mer.platformSeo.localBusinessConfigurationSaved"));
              })()
            }
          >
            
            {t("mer.platformSeo.saveConfiguration")}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.platformSeo.thisConfigurationIsTheSourceForThe")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── CWV ─────────────────────────────────────────────────────────────────────
const CwvView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: budgets, error, reload } = useLoad<CwvBudget[]>(() => listCwvBudgets(orgId), [orgId]);
  const { data: breaches } = useLoad<CwvBreach[]>(() => listCwvBreaches(orgId), [orgId]);
  const [budgetForm, setBudgetForm] = useState({ pageType: "product" as SeoPageType, lcpMs: "2500", inpMs: "200", cls: "0.1" });
  const [measureForm, setMeasureForm] = useState({ pageType: "product", path: "", lcpMs: "", inpMs: "", cls: "" });
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.coreWebVitalsBudgets")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.pageType")}</th>
                <th>LCP (ms)</th>
                <th>INP (ms)</th>
                <th>CLS</th>
              </tr>
            </thead>
            <tbody>
              {(budgets ?? []).map(b => (
                <tr key={b.pageType}>
                  <td>{b.pageType}</td>
                  <td>{fmtNum(b.lcpMs)}</td>
                  <td>{fmtNum(b.inpMs)}</td>
                  <td>{b.cls}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="d-flex gap-2 flex-wrap mb-4">
            <Input type="select" value={budgetForm.pageType} onChange={e => setBudgetForm({ ...budgetForm, pageType: e.target.value as SeoPageType })} style={{ maxWidth: 160 }}>
              {SEO_PAGE_TYPES.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Input>
            <Input type="number" value={budgetForm.lcpMs} onChange={e => setBudgetForm({ ...budgetForm, lcpMs: e.target.value })} style={{ maxWidth: 120 }} />
            <Input type="number" value={budgetForm.inpMs} onChange={e => setBudgetForm({ ...budgetForm, inpMs: e.target.value })} style={{ maxWidth: 120 }} />
            <Input type="number" step="0.01" value={budgetForm.cls} onChange={e => setBudgetForm({ ...budgetForm, cls: e.target.value })} style={{ maxWidth: 100 }} />
            <Button
              color="primary"
              onClick={() =>
                void (async () => {
                  await updateCwvBudget(orgId, budgetForm.pageType, { lcpMs: Number(budgetForm.lcpMs), inpMs: Number(budgetForm.inpMs), cls: Number(budgetForm.cls) });
                  setNotice(t("mer.platformSeo.cwvBudgetsSaved"));
                  await reload();
                })()
              }
            >
              
              {t("mer.platformSeo.saveBudgets")}
            </Button>
          </div>
          <h6>{t("mer.platformSeo.recordMeasurement")}</h6>
          <div className="d-flex gap-2 flex-wrap mb-4">
            <Input value={measureForm.path} onChange={e => setMeasureForm({ ...measureForm, path: e.target.value })} placeholder="/duong-dan" style={{ maxWidth: 260 }} />
            <Input type="number" value={measureForm.lcpMs} onChange={e => setMeasureForm({ ...measureForm, lcpMs: e.target.value })} placeholder="LCP ms" style={{ maxWidth: 110 }} />
            <Input type="number" value={measureForm.inpMs} onChange={e => setMeasureForm({ ...measureForm, inpMs: e.target.value })} placeholder="INP ms" style={{ maxWidth: 110 }} />
            <Input type="number" step="0.01" value={measureForm.cls} onChange={e => setMeasureForm({ ...measureForm, cls: e.target.value })} placeholder="CLS" style={{ maxWidth: 100 }} />
            <Button
              color="primary"
              outline
              disabled={!measureForm.path}
              onClick={() =>
                void (async () => {
                  await recordCwvMeasurement(orgId, {
                    pageType: measureForm.pageType,
                    path: measureForm.path,
                    lcpMs: Number(measureForm.lcpMs),
                    inpMs: Number(measureForm.inpMs),
                    cls: Number(measureForm.cls),
                  });
                  setNotice(t("mer.platformSeo.cwvMeasurementRecorded"));
                })()
              }
            >
              
              {t("mer.platformSeo.record")}
            </Button>
          </div>
          <h6>{t("mer.platformSeo.recentBudgetViolations")}</h6>
          {(breaches ?? []).length === 0 ? (
            <p className="text-muted fs-13 mb-0">{t("mer.platformSeo.noViolations")}</p>
          ) : (
            <ul className="fs-13 mb-0">
              {(breaches ?? []).map((b, i) => (
                <li key={i}>
                  {b.path} ({b.pageType}): {b.detail}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Links ───────────────────────────────────────────────────────────────────
const LinksView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: graph, error } = useLoad<LinkGraph>(() => getLinkGraph(orgId), [orgId]);
  const [target, setTarget] = useState("");
  const [suggestions, setSuggestions] = useState<{ fromPath: string; toPath: string; score: number; reasons: string[] }[] | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.internalLinkGraph")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.path")}</th>
                <th>{t("mer.shared.module")}</th>
                <th>{t("mer.platformSeo.inboundLinks")}</th>
                <th>{t("mer.platformSeo.outboundLinks")}</th>
              </tr>
            </thead>
            <tbody>
              {(graph?.nodes ?? []).map(n => (
                <tr key={n.path}>
                  <td><code>{n.path}</code></td>
                  <td>{n.module}</td>
                  <td>{n.inbound === 0 ? <Badge color="warning">{t("mer.platformSeo.orphan0")}</Badge> : fmtNum(n.inbound)}</td>
                  <td>{fmtNum(n.outbound)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted fs-13">{graph ? t("mer.platformSeo.valueLinkEdgesInTheGraph", { v0: fmtNum(graph.edges.length) }) : ""}</p>
          <div className="d-flex gap-2 flex-wrap">
            <Input value={target} onChange={e => setTarget(e.target.value)} placeholder={t("mer.platformSeo.targetPageNeedingLinkSuggestions")} style={{ maxWidth: 340 }} />
            <Button
              color="primary"
              disabled={!target}
              onClick={() =>
                void (async () => {
                  setSuggestions(await getLinkSuggestions(orgId, target));
                })()
              }
            >
              
              {t("mer.platformSeo.suggestLinks")}
            </Button>
          </div>
          {suggestions && (
            <ul className="fs-13 mt-3 mb-0">
              {suggestions.map((s, i) => (
                <li key={i}>
                  {s.fromPath} → {s.toPath}  {t("mer.platformSeo.score")} {s.score} · {s.reasons.join("; ")}
                </li>
              ))}
              {suggestions.length === 0 && <li>{t("mer.platformSeo.noSuggestionsYet")}</li>}
            </ul>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Indexation ──────────────────────────────────────────────────────────────
const IndexationView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const [page, setPage] = useState<PageResult<UrlIndexRecord> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ path: "", module: "" });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listIndexUrls(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.platformSeo.couldNotLoadIndexStatus")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">{t("mer.platformSeo.indexMonitoring")}</h5>
            <Button
              size="sm"
              color="primary"
              onClick={() =>
                void (async () => {
                  const r = await runIndexationCrawl(orgId);
                  setNotice(t("mer.platformSeo.indexCrawlRunValue", { v0: resultSummaryText(r, t) }));
                  await load();
                })()
              }
            >
              
              {t("mer.platformSeo.runCrawlNow")}
            </Button>
          </div>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.path")}</th>
                <th>HTTP</th>
                <th>{t("mer.platformSeo.index")}</th>
                <th>{t("mer.common.botHits")}</th>
                <th>{t("mer.platformSeo.wordCount")}</th>
                <th>{t("mer.platformSeo.issues")}</th>
                <th>{t("mer.platformSeo.lastCrawl")}</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(u => (
                <tr key={u.id}>
                  <td><code>{u.path}</code></td>
                  <td>{u.statusCode ?? "—"}</td>
                  <td>
                    <Badge color={u.indexStatus === "indexed" ? "success" : u.indexStatus === "error" ? "danger" : "secondary"}>{u.indexStatus}</Badge>
                  </td>
                  <td>{fmtNum(u.botHits)}</td>
                  <td>{u.wordCount !== undefined ? fmtNum(u.wordCount) : "—"}</td>
                  <td className="fs-12">{u.issues.join("; ") || "—"}</td>
                  <td className="fs-13">{u.lastCrawledAt ? fmtTime(u.lastCrawledAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <div className="d-flex gap-2 flex-wrap mt-3">
            <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} placeholder="/duong-dan-can-theo-doi" style={{ maxWidth: 320 }} />
            <Input value={form.module} onChange={e => setForm({ ...form, module: e.target.value })} placeholder="module" style={{ maxWidth: 180 }} />
            <Button
              color="primary"
              disabled={!form.path}
              onClick={() =>
                void (async () => {
                  await registerIndexUrl(orgId, { path: form.path, module: form.module || undefined });
                  setNotice(t("mer.platformSeo.trackedUrlRegistered"));
                  await load();
                })()
              }
            >
              
              {t("mer.platformSeo.registerUrl")}
            </Button>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Search Console + SERP ───────────────────────────────────────────────────
const SearchConsoleView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: status, error } = useLoad<SearchConsoleStatus>(() => getSearchConsoleStatus(orgId), [orgId]);
  const { data: metrics } = useLoad<SearchMetricRecord[]>(() => listSearchMetrics(orgId), [orgId]);
  const { data: trends } = useLoad<SerpTrends>(() => getSerpTrends(orgId), [orgId]);
  const [serpPage, setSerpPage] = useState<PageResult<import("@/lib/mer/platformSeo").SerpFeatureRecord> | null>(null);
  const [serpNum, setSerpNum] = useState(1);
  const [domain, setDomain] = useState("mercms.shop");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listSerpRecords(orgId, {}, serpNum, 20).then(setSerpPage).catch(() => undefined);
  }, [orgId, serpNum]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <div className="alert alert-warning fs-13">
        
        {t("mer.platformSeo.searchConsoleFiguresAreNotYetConnected")}
      </div>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.searchConsoleStatus")}</h5>
          <Table responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.domain")}</th>
                <th>{t("mer.platformSeo.verifiede728")}</th>
                <th>{t("mer.platformSeo.property")}</th>
                <th>GA4</th>
              </tr>
            </thead>
            <tbody>
              {(status?.domains ?? []).map(d => (
                <tr key={d.domain}>
                  <td>{d.domain}</td>
                  <td><Badge color={d.verified ? "success" : "warning"}>{d.verified ? t("mer.platformSeo.verified") : t("mer.platformSeo.pending")}</Badge></td>
                  <td className="fs-13">{d.property}</td>
                  <td className="fs-13">{d.ga4PropertyId ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted fs-13">{status?.note}</p>
          <div className="d-flex gap-2 flex-wrap">
            <Input value={domain} onChange={e => setDomain(e.target.value)} style={{ maxWidth: 220 }} />
            <Button
              color="primary"
              onClick={() =>
                void (async () => {
                  const r = await syncSearchConsole(orgId, { domain });
                  setNotice(t("mer.platformSeo.searchConsoleSyncedValue", { v0: resultSummaryText(r, t) }));
                })()
              }
            >
              
              {t("mer.platformSeo.syncGsc")}
            </Button>
            <Button
              color="secondary"
              outline
              onClick={() =>
                void (async () => {
                  const r = await syncSerp(orgId, { domain });
                  setNotice(t("mer.platformSeo.serpSyncedValue", { v0: resultSummaryText(r, t) }));
                })()
              }
            >
              
              {t("mer.platformSeo.syncSerp")}
            </Button>
            <Button
              color="secondary"
              outline
              onClick={() =>
                void (async () => {
                  const r = await evaluateSerpAlerts(orgId, new Date().toISOString().slice(0, 10));
                  setNotice(t("mer.platformSeo.serpAlertEvaluationValue", { v0: resultSummaryText(r, t) }));
                })()
              }
            >
              
              {t("mer.platformSeo.evaluateSerpFeatureLossAlerts")}
            </Button>
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.dailySearchMetrics")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.date")}</th>
                <th>{t("mer.platformSeo.domain")}</th>
                <th className="text-end">{t("mer.platformSeo.clicks")}</th>
                <th className="text-end">{t("mer.platformSeo.impressions")}</th>
                <th className="text-end">CTR</th>
                <th className="text-end">{t("mer.platformSeo.avgPosition")}</th>
                <th className="text-end">{t("mer.platformSeo.sessionsGa4")}</th>
              </tr>
            </thead>
            <tbody>
              {(metrics ?? []).map((m, i) => (
                <tr key={i}>
                  <td>{m.date}</td>
                  <td>{m.domain}</td>
                  <td className="text-end">{fmtNum(m.clicks)}</td>
                  <td className="text-end">{fmtNum(m.impressions)}</td>
                  <td className="text-end">{formatRatioPercent(m.ctr, i18n.language, 2)}</td>
                  <td className="text-end">{m.position}</td>
                  <td className="text-end">{fmtNum(m.sessions)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.serpFeaturesByPage")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.date")}</th>
                <th>{t("mer.platformSeo.page")}</th>
                <th>{t("mer.platformSeo.query")}</th>
                <th>{t("mer.platformSeo.feature")}</th>
                <th>{t("mer.platformSeo.presence")}</th>
                <th className="text-end">{t("mer.platformSeo.clicks")}</th>
              </tr>
            </thead>
            <tbody>
              {(serpPage?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td>{r.date}</td>
                  <td><code>{r.page}</code></td>
                  <td className="fs-13">{r.query}</td>
                  <td><Badge color="info">{r.feature}</Badge></td>
                  <td><Badge color={r.present ? "success" : "danger"}>{r.present ? t("mer.platformSeo.yes") : t("mer.platformSeo.lost")}</Badge></td>
                  <td className="text-end">{fmtNum(r.clicks)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={serpPage} onChange={setSerpNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Audits ──────────────────────────────────────────────────────────────────
const AuditsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const [page, setPage] = useState<PageResult<SeoAuditRun> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [selected, setSelected] = useState<SeoAuditRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listSeoAudits(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.platformSeo.couldNotLoadAuditHistory")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">{t("mer.platformSeo.siteWideSeoAudit")}</h5>
            <Button
              size="sm"
              color="primary"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  try {
                    const run = await runSeoAudit(orgId);
                    setSelected(run);
                    await load();
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : t("mer.platformSeo.runAuditNow")}
            </Button>
          </div>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.time")}</th>
                <th>{t("mer.platformSeo.healthScore")}</th>
                <th>{t("mer.platformSeo.critical")}</th>
                <th>{t("mer.platformSeo.major")}</th>
                <th>{t("mer.platformSeo.minor")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(a => (
                <tr key={a.id}>
                  <td className="fs-13">{fmtTime(a.ranAt)}</td>
                  <td>
                    <Badge color={a.healthScore >= 80 ? "success" : a.healthScore >= 50 ? "warning" : "danger"}>{a.healthScore}</Badge>
                  </td>
                  <td>{a.counts.critical}</td>
                  <td>{a.counts.major}</td>
                  <td>{a.counts.minor}</td>
                  <td>
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          setSelected(await getSeoAudit(orgId, a.id));
                        })()
                      }
                    >
                      
                      {t("mer.platformSeo.details")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          {selected && (
            <React.Fragment>
              <h6 className="mt-3">{t("mer.platformSeo.findingsAudit")} {fmtTime(selected.ranAt)}</h6>
              <Table responsive size="sm" className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.platformSeo.severity")}</th>
                    <th>{t("mer.platformSeo.code")}</th>
                    <th>{t("mer.platformSeo.content")}</th>
                    <th>{t("mer.platformSeo.path")}</th>
                    <th>{t("mer.shared.module")}</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.findings.map((f, i) => (
                    <tr key={i}>
                      <td><Badge color={f.severity === "critical" ? "danger" : f.severity === "major" ? "warning" : "secondary"}>{enumLabel(t, f.severity)}</Badge></td>
                      <td><code>{f.code}</code></td>
                      <td className="fs-13">{f.message}</td>
                      <td className="fs-12">{f.path ?? "—"}</td>
                      <td>{f.module ? enumLabel(t, f.module) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Gate ────────────────────────────────────────────────────────────────────
const GateView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const [releaseId, setReleaseId] = useState("");
  const [gate, setGate] = useState<SeoGateResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.seoReleaseGate")}</h5>
          <div className="d-flex gap-2 flex-wrap mb-3">
            <Input value={releaseId} onChange={e => setReleaseId(e.target.value)} placeholder={t("mer.platformSeo.releaseidOptional")} style={{ maxWidth: 280 }} />
            <Button
              color="primary"
              onClick={() =>
                void (async () => {
                  try {
                    setGate(await getSeoGate(orgId, releaseId || undefined));
                  } catch (e) {
                    setError(errText(e, t("mer.platformSeo.couldNotEvaluateTheSeoGate")));
                  }
                })()
              }
            >
              
              {t("mer.platformSeo.evaluateGate")}
            </Button>
          </div>
          {gate && (
            <React.Fragment>
              <p className="fs-14">
                
                {t("mer.platformSeo.result")}{" "}
                <Badge color={gate.passed ? "success" : "danger"}>{gate.passed ? t("mer.platformSeo.passMayRelease") : t("mer.platformSeo.failReleaseBlocked")}</Badge>{" "}
                
                {t("mer.platformSeo.healthScore3bcd")} {gate.healthScore ?? "—"}  {t("mer.platformSeo.threshold")} {gate.thresholds.minHealthScore}  {t("mer.platformSeo.atMost")}{" "}
                {gate.thresholds.maxCriticalFindings}  {t("mer.platformSeo.criticalAtMost")} {gate.thresholds.maxCwvBreaches}  {t("mer.platformSeo.cwvViolations")}
              </p>
              {gate.reasons.length > 0 && (
                <ul className="fs-13 text-danger mb-0">
                  {gate.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
            </React.Fragment>
          )}
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.platformSeo.theSeoGateIsReferencedByThe")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Sitelinks (Batch 14) ────────────────────────────────────────────────────
const SitelinksView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: report, error } = useLoad<SitelinksReadinessReport>(() => getSitelinksReadiness(orgId), [orgId]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.sitelinksReadiness")}</h5>
          <div className="alert alert-info fs-13">
            
            {t("mer.platformSeo.googleChoosesSitelinksItselfFromTheSite")}
          </div>
          {report && (
            <React.Fragment>
              <p className="fs-14">
                
                {t("mer.platformSeo.readinessScore")} <strong>{report.score}/100</strong> · {report.summary.candidateCount}  {t("mer.platformSeo.candidates")}{" "}
                {report.summary.orphanCount}  {t("mer.platformSeo.orphanPages")} {report.summary.beyondMaxDepth}  {t("mer.platformSeo.pagesTooDeep")}
                {report.summary.duplicateTitles.length > 0 && t("mer.platformSeo.duplicateTitlesValue", { v0: report.summary.duplicateTitles.join(", ") })}
              </p>
              <Table hover responsive className="align-middle">
                <thead>
                  <tr>
                    <th>{t("mer.platformSeo.candidatePage")}</th>
                    <th>{t("mer.platformSeo.type")}</th>
                    <th>{t("mer.platformSeo.depth")}</th>
                    <th>{t("mer.platformSeo.score32e8")}</th>
                    <th>{t("mer.platformSeo.validate")}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.candidates.map(c => (
                    <tr key={c.path}>
                      <td><code>{c.path}</code></td>
                      <td>{c.pageType}</td>
                      <td>{c.depth ?? "—"}</td>
                      <td><Badge color={c.score >= 80 ? "success" : "warning"}>{c.score}</Badge></td>
                      <td className="fs-12">
                        {c.checks.map(ch => `${ch.passed ? "✓" : "✗"} ${ch.key}`).join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <ul className="fs-13 text-muted mb-0">
                {report.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Searchbox (Batch 14) ────────────────────────────────────────────────────
const SearchboxView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: config, error, setData } = useLoad<SearchActionConfig>(() => getSearchboxConfig(orgId), [orgId]);
  const [form, setForm] = useState({ searchPath: "/search", queryParam: "q", targetTemplate: "", enabled: true });
  const [schema, setSchema] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (config)
      setForm({
        searchPath: config.searchPath,
        queryParam: config.queryParam,
        targetTemplate: config.targetTemplate,
        enabled: config.enabled,
      });
  }, [config]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.sitelinksSearchBox")}</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.searchPath")}</Label>
                <Input value={form.searchPath} onChange={e => setForm({ ...form, searchPath: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.queryParameter")}</Label>
                <Input value={form.queryParam} onChange={e => setForm({ ...form, queryParam: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>{t("mer.platformSeo.targetTemplateMustContain")} {"{search_term_string}"})</Label>
                <Input value={form.targetTemplate} onChange={e => setForm({ ...form, targetTemplate: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.status")}</Label>
                <Input type="select" value={form.enabled ? "on" : "off"} onChange={e => setForm({ ...form, enabled: e.target.value === "on" })}>
                  <option value="on">{t("mer.platformSeo.on")}</option>
                  <option value="off">{t("mer.platformSeo.off")}</option>
                </Input>
              </FormGroup>
            </Col>
          </Row>
          <div className="d-flex gap-2 flex-wrap">
            <Button
              color="primary"
              onClick={() =>
                void (async () => {
                  setData(await updateSearchboxConfig(orgId, form));
                  setNotice(t("mer.platformSeo.searchactionConfigurationSaved"));
                })()
              }
            >
              
              {t("mer.platformSeo.saveConfiguration")}
            </Button>
            <Button
              color="secondary"
              outline
              onClick={() =>
                void (async () => {
                  setSchema(await getSearchboxSchema(orgId));
                })()
              }
            >
              Xem schema WebSite
            </Button>
            <Button
              color="secondary"
              outline
              onClick={() =>
                void (async () => {
                  const r = await validateSearchbox(orgId);
                  setNotice(t("mer.platformSeo.searchactionCheckValue", { v0: resultSummaryText(r, t) }));
                })()
              }
            >
              
              {t("mer.platformSeo.validate396f")}
            </Button>
          </div>
          {schema !== null && (
            <div className="mt-3">
              <Json value={schema} />
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Branches (Batch 14) ─────────────────────────────────────────────────────
const BranchesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const [page, setPage] = useState<PageResult<BranchProfile> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ branchEntityId: "", name: "", path: "", regionCode: "hcm", category: "", phone: "", street: "", locality: "" });
  const [gbp, setGbp] = useState<GbpSyncRecord | null>(null);
  const [schema, setSchema] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listBranches(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.platformSeo.couldNotLoadBranches")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.branchProfiles")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.branch")}</th>
                <th>{t("mer.platformSeo.path")}</th>
                <th>{t("mer.platformSeo.region")}</th>
                <th>{t("mer.platformSeo.address")}</th>
                <th>{t("mer.platformSeo.status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(b => (
                <tr key={b.id}>
                  <td className="fw-medium">
                    {b.name}
                    <div className="text-muted fs-12">{b.category ?? ""} · {b.phone ?? ""}</div>
                  </td>
                  <td><code>{b.path}</code></td>
                  <td>{b.regionCode}</td>
                  <td className="fs-13">{b.address.street}, {b.address.locality}</td>
                  <td><Badge color={b.status === "active" ? "success" : "secondary"}>{enumLabel(t, b.status)}</Badge></td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          setSchema(await getBranchSchema(orgId, b.id));
                        })()
                      }
                    >
                      Schema
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="primary"
                      outline
                      onClick={() =>
                        void (async () => {
                          const r = await syncBranchGbp(orgId, b.id);
                          setGbp(r);
                          setNotice(t("mer.platformSeo.gbpSyncedForValueStatusValue", { v0: b.name, v1: r.status }));
                        })()
                      }
                    >
                      
                      {t("mer.platformSeo.syncGbp")}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="secondary"
                      outline
                      onClick={() =>
                        void (async () => {
                          setGbp(await getBranchGbp(orgId, b.id));
                        })()
                      }
                    >
                      Xem GBP
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <Row className="mt-3">
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.common.branchEntityId")}</Label>
                <Input value={form.branchEntityId} onChange={e => setForm({ ...form, branchEntityId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.branchName")}</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.path")}</Label>
                <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} placeholder="/stores/…" />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.regionCode")}</Label>
                <Input value={form.regionCode} onChange={e => setForm({ ...form, regionCode: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.platformSeo.phone")}</Label>
                <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.platformSeo.street")}</Label>
                <Input value={form.street} onChange={e => setForm({ ...form, street: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.provinceCity")}</Label>
                <Input value={form.locality} onChange={e => setForm({ ...form, locality: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.platformSeo.category")}</Label>
                <Input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder={t("mer.common.electronicsStoreExample")} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={!form.branchEntityId || !form.name || !form.path}
            onClick={() =>
              void (async () => {
                await createBranch(orgId, {
                  branchEntityId: form.branchEntityId,
                  name: form.name,
                  path: form.path,
                  regionCode: form.regionCode,
                  category: form.category || undefined,
                  phone: form.phone || undefined,
                  address: { street: form.street, locality: form.locality, country: "VN" },
                });
                setNotice(t("mer.platformSeo.branchProfileCreated"));
                await load();
              })()
            }
          >
            
            {t("mer.platformSeo.createBranch")}
          </Button>
          {schema !== null && (
            <div className="mt-3">
              <Json value={schema} />
            </div>
          )}
          {gbp && (
            <div className="mt-3">
              <p className="fs-13 mb-1">
                
                {t("mer.platformSeo.googleBusinessProfileStatus")} {gbp.status}  {t("mer.platformSeo.synced")}{" "}
                {fmtTime(gbp.lastSyncedAt)}
                {gbp.reviewResponseHandledAt ? t("mer.platformSeo.reviewResponseHandledValue", { v0: fmtTime(gbp.reviewResponseHandledAt) }) : ""}
              </p>
              <Button
                size="sm"
                color="secondary"
                outline
                onClick={() =>
                  void (async () => {
                    setGbp(await markGbpReviewHandled(orgId, gbp.branchId));
                    setNotice(t("mer.platformSeo.gbpReviewResponseMarkedAsHandled"));
                  })()
                }
              >
                
                {t("mer.platformSeo.markReviewResponded")}
              </Button>
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── GBP overview (Batch 14) ─────────────────────────────────────────────────
const GbpView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: consistency, error } = useLoad(() => getGbpConsistency(orgId), [orgId]);
  const [exported, setExported] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.googleBusinessProfileBusinessInformationConsistency")}</h5>
          <div className="alert alert-warning fs-13">
            
            {t("mer.platformSeo.googleBusinessProfileSyncIsNotYet")}
          </div>
          {consistency !== null && consistency !== undefined && <Json value={consistency} />}
          <div className="mt-3">
            <Button
              color="primary"
              outline
              onClick={() =>
                void (async () => {
                  setExported(await exportGbp(orgId));
                  setNotice(t("mer.platformSeo.googleBusinessProfileDataExported"));
                })()
              }
            >
              
              {t("mer.platformSeo.exportGbpData")}
            </Button>
          </div>
          {exported !== null && (
            <div className="mt-3">
              <Json value={exported} />
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Regions (Batch 14) ──────────────────────────────────────────────────────
const RegionsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: regions, error, reload } = useLoad<RegionPage[]>(() => listRegions(orgId), [orgId]);
  const [form, setForm] = useState({ regionCode: "", name: "", path: "", title: "", description: "" });
  const [visitorForm, setVisitorForm] = useState({ visitorId: "", regionCode: "hcm" });
  const [selection, setSelection] = useState<string | null>(null);
  const [detail, setDetail] = useState<RegionPage | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.regionalLocalPages")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.region")}</th>
                <th>{t("mer.platformSeo.path")}</th>
                <th>{t("mer.platformSeo.title")}</th>
                <th>{t("mer.platformSeo.branch")}</th>
                <th>{t("mer.platformSeo.status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(regions ?? []).map(r => (
                <tr key={r.id}>
                  <td className="fw-medium">{r.name} <span className="text-muted fs-12">({r.regionCode})</span></td>
                  <td><code>{r.path}</code></td>
                  <td className="fs-13">{r.title}</td>
                  <td>{fmtNum(r.branchIds.length)}</td>
                  <td><Badge color={r.status === "active" ? "success" : "secondary"}>{enumLabel(t, r.status)}</Badge></td>
                  <td>
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          setDetail(await getRegion(orgId, r.regionCode));
                        })()
                      }
                    >
                      
                      {t("mer.platformSeo.details")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {detail && (
            <p className="fs-13">
              {detail.description}  {t("mer.platformSeo.contentItems")} {detail.sections.length}  {t("mer.platformSeo.featuredPage")} {detail.featuredPaths.join(", ") || "—"} ·
              contentHash {detail.contentHash}
            </p>
          )}
          <div className="d-flex gap-2 flex-wrap mb-4">
            <Input value={form.regionCode} onChange={e => setForm({ ...form, regionCode: e.target.value })} placeholder="regionCode" style={{ maxWidth: 140 }} />
            <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder={t("mer.platformSeo.regionName")} style={{ maxWidth: 200 }} />
            <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} placeholder="/regions/…" style={{ maxWidth: 200 }} />
            <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder={t("mer.platformSeo.pageTitle")} style={{ maxWidth: 260 }} />
            <Button
              color="primary"
              disabled={!form.regionCode || !form.name || !form.path}
              onClick={() =>
                void (async () => {
                  await createRegion(orgId, { regionCode: form.regionCode!, name: form.name!, path: form.path!, title: form.title || form.name!, description: form.description || "" });
                  setNotice(t("mer.platformSeo.regionalPageCreated"));
                  await reload();
                })()
              }
            >
              
              {t("mer.platformSeo.createRegionalPage")}
            </Button>
          </div>
          <h6>{t("mer.platformSeo.chooseARegionForTheVisitor")}</h6>
          <div className="d-flex gap-2 flex-wrap">
            <Input value={visitorForm.visitorId} onChange={e => setVisitorForm({ ...visitorForm, visitorId: e.target.value })} placeholder="visitorId" style={{ maxWidth: 220 }} />
            <Input value={visitorForm.regionCode} onChange={e => setVisitorForm({ ...visitorForm, regionCode: e.target.value })} placeholder="regionCode" style={{ maxWidth: 140 }} />
            <Button
              color="primary"
              outline
              disabled={!visitorForm.visitorId}
              onClick={() =>
                void (async () => {
                  const s = await selectRegion(orgId, visitorForm);
                  setSelection(t("mer.platformSeo.visitorIsInRegionValueUpdatedValue", { v0: s.regionCode, v1: fmtTime(s.updatedAt) }));
                })()
              }
            >
              
              {t("mer.platformSeo.saveSelection")}
            </Button>
            <Button
              color="secondary"
              outline
              disabled={!visitorForm.visitorId}
              onClick={() =>
                void (async () => {
                  const s = await getRegionSelection(orgId, visitorForm.visitorId);
                  setSelection(t("mer.platformSeo.visitorIsInRegionValue", { v0: s.regionCode }));
                })()
              }
            >
              
              {t("mer.platformSeo.readSelection")}
            </Button>
            {selection && <span className="fs-13 align-self-center">{selection}</span>}
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Clusters (Batch 14) ─────────────────────────────────────────────────────
const ClustersView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(platformSeoOrgId);
  const { data: clusters, error, reload } = useLoad<TopicCluster[]>(() => listClusters(orgId), [orgId]);
  const [form, setForm] = useState({ name: "", pillarPath: "", members: "" });
  const [conflicts, setConflicts] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.platformSeo.topicClusters")}</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.platformSeo.cluster")}</th>
                <th>{t("mer.platformSeo.pillarPage")}</th>
                <th>{t("mer.platformSeo.members")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(clusters ?? []).map(c => (
                <tr key={c.id}>
                  <td className="fw-medium">{c.name}</td>
                  <td><code>{c.pillarPath}</code></td>
                  <td className="fs-12">
                    {c.members.map(m => `${m.path} (${m.role}: ${m.intent})`).join(" · ")}
                  </td>
                  <td>
                    <Button
                      size="sm"
                      color="primary"
                      outline
                      onClick={() =>
                        void (async () => {
                          setConflicts(await evaluateCluster(orgId, c.id));
                        })()
                      }
                    >
                      
                      {t("mer.platformSeo.checkConflicts")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {conflicts !== null && <Json value={conflicts} />}
          <div className="d-flex gap-2 flex-wrap mt-3">
            <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder={t("mer.platformSeo.clusterName")} style={{ maxWidth: 220 }} />
            <Input value={form.pillarPath} onChange={e => setForm({ ...form, pillarPath: e.target.value })} placeholder={t("mer.platformSeo.pillarPage")} style={{ maxWidth: 220 }} />
            <Input value={form.members} onChange={e => setForm({ ...form, members: e.target.value })} placeholder={t("mer.platformSeo.membersPathRoleIntentSeparatedBy")} style={{ maxWidth: 420 }} />
            <Button
              color="primary"
              disabled={!form.name || !form.pillarPath}
              onClick={() =>
                void (async () => {
                  const members = form.members
                    .split(";")
                    .map(s => s.trim())
                    .filter(Boolean)
                    .map(s => {
                      const [path, role, intent] = s.split("|").map(x => x.trim());
                      return { path, role: (role === "pillar" ? "pillar" : "satellite") as "pillar" | "satellite", intent: intent ?? "" };
                    });
                  await createCluster(orgId, {
                    name: form.name,
                    pillarPath: form.pillarPath,
                    members: members.length > 0 ? members : [{ path: form.pillarPath, role: "pillar", intent: "" }],
                  });
                  setNotice(t("mer.platformSeo.topicClusterCreated"));
                  await reload();
                })()
              }
            >
              
              {t("mer.platformSeo.createCluster")}
            </Button>
          </div>
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.platformSeo.conflictChecksDetectDuplicateSearchIntentDuplicate")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PlatformSeoSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    settings: t("mer.platformSeo.seoDomainSettings"),
    metadata: t("mer.platformSeo.metadataTemplates"),
    rendering: "Render & prerender",
    entities: t("mer.platformSeo.seoEntities"),
    slugs: t("mer.platformSeo.sharedSlugRegistryb2b9"),
    redirects: t("mer.platformSeo.redirects"),
    sitemaps: "Sitemaps & robots",
    schema: "JSON-LD / Schema",
    local: t("mer.platformSeo.localBusiness"),
    cwv: "Core Web Vitals",
    links: t("mer.platformSeo.internalLinks"),
    indexation: t("mer.platformSeo.indexMonitoring"),
    "search-console": "Search Console & SERP",
    audits: t("mer.platformSeo.siteWideSeoAudit"),
    gate: t("mer.platformSeo.seoGate"),
    sitelinks: t("mer.platformSeo.sitelinksReadiness5e05"),
    searchbox: t("mer.platformSeo.searchBoxSearchaction"),
    branches: t("mer.platformSeo.branch"),
    gbp: "Google Business Profile",
    regions: t("mer.platformSeo.regionalPages"),
    clusters: t("mer.platformSeo.topicClusters"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? t("mer.platformSeo.platformSeo")} pageTitle={t("mer.platformSeo.systemPlatformSeo")} />
        {section === "settings" && <SettingsView />}
        {section === "metadata" && <MetadataView />}
        {section === "rendering" && <RenderingView />}
        {section === "entities" && <EntitiesView />}
        {section === "slugs" && <SlugsView />}
        {section === "redirects" && <RedirectsView />}
        {section === "sitemaps" && <SitemapsView />}
        {section === "schema" && <SchemaView />}
        {section === "local" && <LocalView />}
        {section === "cwv" && <CwvView />}
        {section === "links" && <LinksView />}
        {section === "indexation" && <IndexationView />}
        {section === "search-console" && <SearchConsoleView />}
        {section === "audits" && <AuditsView />}
        {section === "gate" && <GateView />}
        {section === "sitelinks" && <SitelinksView />}
        {section === "searchbox" && <SearchboxView />}
        {section === "branches" && <BranchesView />}
        {section === "gbp" && <GbpView />}
        {section === "regions" && <RegionsView />}
        {section === "clusters" && <ClustersView />}
      </div>
    </div>
  );
};

export default PlatformSeoSection;
