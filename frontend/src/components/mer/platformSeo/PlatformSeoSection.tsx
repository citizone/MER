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
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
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
  <pre className="fs-12 bg-light p-3 rounded mb-0" style={{ maxHeight: 320, overflow: "auto" }}>
    {JSON.stringify(value, null, 2)}
  </pre>
);

const useLoad = <T,>(fn: () => Promise<T>, deps: unknown[]) => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setData(await fn());
    } catch (e) {
      setError(errText(e, "Không tải được dữ liệu."));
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
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Thiết lập SEO toàn site (PSEO-01)</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Tên site</Label>
                <Input value={form.siteName} onChange={e => setForm({ ...form, siteName: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Dấu phân cách tiêu đề</Label>
                <Input value={form.titleSeparator} onChange={e => setForm({ ...form, titleSeparator: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Locale mặc định</Label>
                <Input value={form.defaultLocale} onChange={e => setForm({ ...form, defaultLocale: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Twitter handle</Label>
                <Input value={form.twitterHandle} onChange={e => setForm({ ...form, twitterHandle: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Ảnh OG mặc định (URL)</Label>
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
                  setNotice("Đã lưu thiết lập SEO.");
                } catch (e) {
                  setNotice(null);
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Lưu thiết lập"}
          </Button>
          {settings && (
            <p className="text-muted fs-13 mt-3 mb-0">
              Ngưỡng cổng SEO: điểm sức khoẻ ≥ {settings.gate.minHealthScore} · tối đa {settings.gate.maxCriticalFindings}{" "}
              phát hiện nghiêm trọng · tối đa {settings.gate.maxCwvBreaches} vi phạm CWV. Phiên bản v{settings.version} ·
              cập nhật {fmtTime(settings.updatedAt)}.
            </p>
          )}
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tên miền & xác minh (mercms.shop)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Tên miền</th>
                <th>Chính</th>
                <th>GSC property</th>
                <th>GA4</th>
                <th>Xác minh</th>
                <th>Disallow thêm</th>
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
                    <div className="text-muted fs-12">{d.verificationToken}</div>
                  </td>
                  <td className="fs-12">{d.extraDisallow.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="d-flex gap-2 flex-wrap">
            <Input value={domainForm.domain} onChange={e => setDomainForm({ ...domainForm, domain: e.target.value })} placeholder="Tên miền mới, VD: www.mercms.shop" style={{ maxWidth: 280 }} />
            <Button
              color="primary"
              outline
              disabled={!domainForm.domain}
              onClick={() =>
                void (async () => {
                  setData(await addSeoDomain(orgId, { domain: domainForm.domain }));
                  setNotice("Đã thêm tên miền — trạng thái pending cho tới khi xác minh token.");
                })()
              }
            >
              Thêm tên miền
            </Button>
            <Input value={domainForm.token} onChange={e => setDomainForm({ ...domainForm, token: e.target.value })} placeholder="Token đã công bố trên DNS/meta" style={{ maxWidth: 320 }} />
            <Button
              color="success"
              outline
              disabled={!domainForm.domain || !domainForm.token}
              onClick={() =>
                void (async () => {
                  setData(await verifySeoDomain(orgId, domainForm.domain, domainForm.token));
                  setNotice("Đã gửi xác minh tên miền.");
                })()
              }
            >
              Xác minh
            </Button>
          </div>
          <p className="text-muted fs-13 mt-3 mb-0">
            admin.mercms.shop và api.mercms.shop phải luôn ngoài chỉ mục Google (noindex/robots) — robots.txt dùng
            chung được dựng ở màn hình Sitemaps.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Metadata ────────────────────────────────────────────────────────────────
const MetadataView = () => {
  const orgId = useOrgId(platformSeoOrgId);
  const { data: templates, error, reload } = useLoad<MetadataTemplate[]>(() => listMetadataTemplates(orgId), [orgId]);
  const [form, setForm] = useState({ pageType: "product" as SeoPageType, titleTemplate: "", descriptionTemplate: "", ogType: "website", robots: "index,follow" });
  const [resolveForm, setResolveForm] = useState({ path: "/dien-thoai/xiaomi-14", entityId: "" });
  const [resolved, setResolved] = useState<ResolvedMetadata | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Mẫu metadata theo loại trang (PSEO-02)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Loại trang</th>
                <th>Mẫu tiêu đề</th>
                <th>Mẫu mô tả</th>
                <th>OG type</th>
                <th>Robots</th>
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
                <Label>Loại trang</Label>
                <Input type="select" value={form.pageType} onChange={e => setForm({ ...form, pageType: e.target.value as SeoPageType })}>
                  {SEO_PAGE_TYPES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Mẫu tiêu đề</Label>
                <Input value={form.titleTemplate} onChange={e => setForm({ ...form, titleTemplate: e.target.value })} placeholder="{name} | {site}" />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Mẫu mô tả</Label>
                <Input value={form.descriptionTemplate} onChange={e => setForm({ ...form, descriptionTemplate: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Robots</Label>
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
                setNotice("Đã lưu mẫu metadata.");
                await reload();
              })()
            }
          >
            Lưu mẫu
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Thử dựng metadata</h5>
          <div className="d-flex gap-2 flex-wrap mb-3">
            <Input value={resolveForm.path} onChange={e => setResolveForm({ ...resolveForm, path: e.target.value })} style={{ maxWidth: 320 }} />
            <Input value={resolveForm.entityId} onChange={e => setResolveForm({ ...resolveForm, entityId: e.target.value })} placeholder="entityId (tuỳ chọn)" style={{ maxWidth: 240 }} />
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
              Dựng thử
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
  const orgId = useOrgId(platformSeoOrgId);
  const { data: rules, error } = useLoad<RenderingRules>(() => getRenderingRules(orgId), [orgId]);
  const [form, setForm] = useState({ path: "/dien-thoai/xiaomi-14", userAgent: "" });
  const [evaluation, setEvaluation] = useState<RenderingEvaluation | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Quy tắc render / prerender (PSEO-03)</h5>
          <ul className="fs-13">
            {(rules?.rules ?? []).map(r => (
              <li key={r.key}>
                <code>{r.key}</code> — {r.description}
              </li>
            ))}
          </ul>
          <p className="text-muted fs-13">Loại trang áp dụng: {(rules?.pageTypes ?? []).join(", ")}</p>
          <div className="d-flex gap-2 flex-wrap">
            <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} style={{ maxWidth: 300 }} />
            <Input value={form.userAgent} onChange={e => setForm({ ...form, userAgent: e.target.value })} placeholder="User-Agent (để trống = trình duyệt)" style={{ maxWidth: 380 }} />
            <Button
              color="primary"
              onClick={() =>
                void (async () => {
                  setEvaluation(await evaluateRendering(orgId, { path: form.path, userAgent: form.userAgent || undefined }));
                })()
              }
            >
              Đánh giá
            </Button>
          </div>
          {evaluation && (
            <p className="fs-13 mt-3 mb-0">
              {evaluation.path} → HTTP {evaluation.statusCode} · hành động {evaluation.action}
              {evaluation.location ? ` → ${evaluation.location}` : ""} · prerender: {evaluation.prerender ? "có" : "không"}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Entities ────────────────────────────────────────────────────────────────
const EntitiesView = () => {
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
      setError(errText(e, "Không tải được thực thể SEO."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Thực thể SEO đã đăng ký (PSEO-04)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Đường dẫn</th>
                <th>Module / loại</th>
                <th>Tiêu đề</th>
                <th>Index</th>
                <th>Liên kết tới</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(e => (
                <tr key={e.id}>
                  <td><code>{e.path}</code></td>
                  <td className="fs-13">{e.module} / {e.entityType} ({e.pageType})</td>
                  <td className="fs-13">{e.title ?? "—"}</td>
                  <td><Badge color={e.indexable ? "success" : "secondary"}>{e.indexable ? "indexable" : "noindex"}</Badge></td>
                  <td className="fs-12">{e.linksTo.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <Row className="mt-3">
            <Col md={2}>
              <FormGroup>
                <Label>Module</Label>
                <Input value={form.module} onChange={e => setForm({ ...form, module: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Loại thực thể</Label>
                <Input value={form.entityType} onChange={e => setForm({ ...form, entityType: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Entity ID</Label>
                <Input value={form.entityId} onChange={e => setForm({ ...form, entityId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Đường dẫn</Label>
                <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} placeholder="/dien-thoai/xiaomi-14" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tiêu đề</Label>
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
                setNotice("Đã đăng ký thực thể.");
                await load();
              })()
            }
          >
            Đăng ký thực thể
          </Button>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Slugs ───────────────────────────────────────────────────────────────────
const SlugsView = () => {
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
      setError(errText(e, "Không tải được sổ slug."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Sổ đăng ký slug dùng chung (PSEO-05)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Đường dẫn</th>
                <th>Thực thể</th>
                <th>Module</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(s => (
                <tr key={s.id}>
                  <td><code>{s.path}</code></td>
                  <td className="fs-13">{s.entityType} · {s.entityId}</td>
                  <td>{s.module}</td>
                  <td><Badge color={s.status === "active" ? "success" : "danger"}>{s.status}</Badge></td>
                  <td>
                    {s.status === "active" && (
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        onClick={() =>
                          void (async () => {
                            await markSlugGone(orgId, s.path);
                            setNotice(`Đã đánh dấu ${s.path} là gone (HTTP 410).`);
                            await load();
                          })()
                        }
                      >
                        Đánh dấu gone (410)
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
            <Input value={form.entityId} onChange={e => setForm({ ...form, entityId: e.target.value })} placeholder="entityId" style={{ maxWidth: 200 }} />
            <Input value={form.module} onChange={e => setForm({ ...form, module: e.target.value })} style={{ maxWidth: 160 }} />
            <Button
              color="primary"
              disabled={!form.path || !form.entityId}
              onClick={() =>
                void (async () => {
                  await registerSlug(orgId, form);
                  setNotice("Đã đăng ký slug.");
                  await load();
                })()
              }
            >
              Đăng ký slug
            </Button>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Redirects ───────────────────────────────────────────────────────────────
const RedirectsView = () => {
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
      setError(errText(e, "Không tải được quy tắc chuyển hướng."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Quy tắc chuyển hướng (PSEO-05)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Từ</th>
                <th>Đến</th>
                <th>Mã</th>
                <th>Module</th>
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
                          setNotice("Đã xoá quy tắc.");
                          await load();
                        })()
                      }
                    >
                      Xoá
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
                  setNotice("Đã tạo quy tắc chuyển hướng.");
                  await load();
                })()
              }
            >
              Tạo quy tắc
            </Button>
          </div>
          <div className="d-flex gap-2 flex-wrap mt-3">
            <Input value={probe} onChange={e => setProbe(e.target.value)} placeholder="Thử phân giải: /duong-cu" style={{ maxWidth: 300 }} />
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
              Phân giải thử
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
  const orgId = useOrgId(platformSeoOrgId);
  const { data: providers, error, reload } = useLoad<SitemapProviderRegistration[]>(() => listSitemapProviders(orgId), [orgId]);
  const [index, setIndex] = useState<{ indexName: string; totalUrls: number; files: { name: string; urlCount: number }[] } | null>(null);
  const [robots, setRobots] = useState<string | null>(null);
  const [form, setForm] = useState({ module: "", type: "", urls: "" });
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Sitemap tổng hợp (PSEO-06)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Module</th>
                <th>Loại</th>
                <th>Số URL</th>
                <th>Đăng ký lúc</th>
              </tr>
            </thead>
            <tbody>
              {(providers ?? []).map(p => (
                <tr key={p.id}>
                  <td>{p.module}</td>
                  <td>{p.type}</td>
                  <td>{fmtNum(p.urls.length)}</td>
                  <td className="fs-13">{fmtTime(p.registeredAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="d-flex gap-2 flex-wrap mb-3">
            <Input value={form.module} onChange={e => setForm({ ...form, module: e.target.value })} placeholder="module" style={{ maxWidth: 180 }} />
            <Input value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} placeholder="type (products…)" style={{ maxWidth: 180 }} />
            <Input value={form.urls} onChange={e => setForm({ ...form, urls: e.target.value })} placeholder="URL cách nhau bởi dấu phẩy" style={{ maxWidth: 380 }} />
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
                  setNotice("Đã đăng ký nhà cung cấp sitemap.");
                  await reload();
                })()
              }
            >
              Đăng ký provider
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
              Dựng sitemap index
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
              {index.indexName}: tổng {fmtNum(index.totalUrls)} URL · {index.files.map(f => `${f.name} (${f.urlCount})`).join(" · ")}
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
  const orgId = useOrgId(platformSeoOrgId);
  const { data: registry, error, reload } = useLoad(() => listSchemaRegistry(orgId), [orgId]);
  const [form, setForm] = useState({ entityType: "", schemaType: "", requiredFields: "" });
  const [validateForm, setValidateForm] = useState({ entityType: "product", jsonLd: "{\n  \"name\": \"Điện thoại Xiaomi 14\"\n}" });
  const [renderForm, setRenderForm] = useState({ entityType: "product", entityId: "" });
  const [result, setResult] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Đăng ký JSON-LD (PSEO-07)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Loại thực thể</th>
                <th>Schema</th>
                <th>Trường bắt buộc</th>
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
            <Input value={form.schemaType} onChange={e => setForm({ ...form, schemaType: e.target.value })} placeholder="Schema type" style={{ maxWidth: 160 }} />
            <Input value={form.requiredFields} onChange={e => setForm({ ...form, requiredFields: e.target.value })} placeholder="Trường bắt buộc, cách nhau bởi dấu phẩy" style={{ maxWidth: 340 }} />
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
                  setNotice("Đã đăng ký mẫu JSON-LD.");
                  await reload();
                })()
              }
            >
              Đăng ký mẫu
            </Button>
          </div>
          <Row>
            <Col md={6}>
              <FormGroup>
                <Label>Kiểm tra JSON-LD (loại: {validateForm.entityType})</Label>
                <Input type="textarea" rows={6} value={validateForm.jsonLd} onChange={e => setValidateForm({ ...validateForm, jsonLd: e.target.value })} />
              </FormGroup>
              <Button
                color="primary"
                outline
                onClick={() =>
                  void (async () => {
                    try {
                      setResult(await validateJsonLd(orgId, { entityType: validateForm.entityType, jsonLd: JSON.parse(validateForm.jsonLd) }));
                    } catch {
                      setResult({ valid: false, errors: [{ field: "json", message: "JSON không hợp lệ" }] });
                    }
                  })()
                }
              >
                Kiểm tra
              </Button>
            </Col>
            <Col md={6}>
              <FormGroup>
                <Label>Dựng JSON-LD cho thực thể</Label>
                <div className="d-flex gap-2">
                  <Input value={renderForm.entityType} onChange={e => setRenderForm({ ...renderForm, entityType: e.target.value })} />
                  <Input value={renderForm.entityId} onChange={e => setRenderForm({ ...renderForm, entityId: e.target.value })} placeholder="entityId" />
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
                    Dựng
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
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Doanh nghiệp địa phương (PSEO-08)</h5>
          <Row>
            <Col md={4}>
              <FormGroup>
                <Label>Tên doanh nghiệp</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Điện thoại</Label>
                <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Đường</Label>
                <Input value={form.street} onChange={e => setForm({ ...form, street: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Tỉnh/thành</Label>
                <Input value={form.locality} onChange={e => setForm({ ...form, locality: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup>
                <Label>Quốc gia</Label>
                <Input value={form.country} onChange={e => setForm({ ...form, country: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup>
                <Label>Giờ mở cửa (mỗi dòng một khoảng, VD: Mo-Sa 08:00-21:00)</Label>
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
                setNotice("Đã lưu cấu hình doanh nghiệp địa phương.");
              })()
            }
          >
            Lưu cấu hình
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            Cấu hình này là nguồn cho schema LocalBusiness dùng chung; hồ sơ từng chi nhánh nằm ở màn hình Chi nhánh
            &amp; GBP.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── CWV ─────────────────────────────────────────────────────────────────────
const CwvView = () => {
  const orgId = useOrgId(platformSeoOrgId);
  const { data: budgets, error, reload } = useLoad<CwvBudget[]>(() => listCwvBudgets(orgId), [orgId]);
  const { data: breaches } = useLoad<CwvBreach[]>(() => listCwvBreaches(orgId), [orgId]);
  const [budgetForm, setBudgetForm] = useState({ pageType: "product" as SeoPageType, lcpMs: "2500", inpMs: "200", cls: "0.1" });
  const [measureForm, setMeasureForm] = useState({ pageType: "product", path: "", lcpMs: "", inpMs: "", cls: "" });
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Ngân sách Core Web Vitals (PSEO-09)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Loại trang</th>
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
                  setNotice("Đã lưu ngân sách CWV.");
                  await reload();
                })()
              }
            >
              Lưu ngân sách
            </Button>
          </div>
          <h6>Ghi nhận đo lường</h6>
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
                  setNotice("Đã ghi nhận đo lường CWV.");
                })()
              }
            >
              Ghi nhận
            </Button>
          </div>
          <h6>Vi phạm ngân sách gần đây</h6>
          {(breaches ?? []).length === 0 ? (
            <p className="text-muted fs-13 mb-0">Không có vi phạm nào.</p>
          ) : (
            <ul className="fs-13 mb-0">
              {(breaches ?? []).map((b, i) => (
                <li key={i}>
                  {b.measurement.path} ({b.measurement.pageType}): {b.breaches.join("; ")}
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
  const orgId = useOrgId(platformSeoOrgId);
  const { data: graph, error } = useLoad<LinkGraph>(() => getLinkGraph(orgId), [orgId]);
  const [target, setTarget] = useState("");
  const [suggestions, setSuggestions] = useState<{ fromPath: string; toPath: string; score: number; reasons: string[] }[] | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Đồ thị liên kết nội bộ (PSEO-10)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Đường dẫn</th>
                <th>Module</th>
                <th>Liên kết vào</th>
                <th>Liên kết ra</th>
              </tr>
            </thead>
            <tbody>
              {(graph?.nodes ?? []).map(n => (
                <tr key={n.path}>
                  <td><code>{n.path}</code></td>
                  <td>{n.module}</td>
                  <td>{n.inbound === 0 ? <Badge color="warning">mồ côi (0)</Badge> : fmtNum(n.inbound)}</td>
                  <td>{fmtNum(n.outbound)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted fs-13">{graph ? `${fmtNum(graph.edges.length)} cạnh liên kết trong đồ thị.` : ""}</p>
          <div className="d-flex gap-2 flex-wrap">
            <Input value={target} onChange={e => setTarget(e.target.value)} placeholder="Trang đích cần gợi ý liên kết tới" style={{ maxWidth: 340 }} />
            <Button
              color="primary"
              disabled={!target}
              onClick={() =>
                void (async () => {
                  setSuggestions(await getLinkSuggestions(orgId, target));
                })()
              }
            >
              Gợi ý liên kết
            </Button>
          </div>
          {suggestions && (
            <ul className="fs-13 mt-3 mb-0">
              {suggestions.map((s, i) => (
                <li key={i}>
                  {s.fromPath} → {s.toPath} · điểm {s.score} · {s.reasons.join("; ")}
                </li>
              ))}
              {suggestions.length === 0 && <li>Chưa có gợi ý.</li>}
            </ul>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Indexation ──────────────────────────────────────────────────────────────
const IndexationView = () => {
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
      setError(errText(e, "Không tải được trạng thái index."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">Theo dõi index (PSEO-11)</h5>
            <Button
              size="sm"
              color="primary"
              onClick={() =>
                void (async () => {
                  const r = await runIndexationCrawl(orgId);
                  setNotice(`Đã chạy crawl index: ${JSON.stringify(r)}`);
                  await load();
                })()
              }
            >
              Chạy crawl ngay
            </Button>
          </div>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Đường dẫn</th>
                <th>HTTP</th>
                <th>Index</th>
                <th>Bot hits</th>
                <th>Số từ</th>
                <th>Vấn đề</th>
                <th>Crawl cuối</th>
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
                  setNotice("Đã đăng ký URL theo dõi.");
                  await load();
                })()
              }
            >
              Đăng ký URL
            </Button>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Search Console + SERP ───────────────────────────────────────────────────
const SearchConsoleView = () => {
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
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <div className="alert alert-warning fs-13">
        Dữ liệu Search Console / SERP đi qua provider seam — provider kèm theo là mock xác định
        {trends ? ` (mockData: ${trends.mockData ? "có" : "không"}, provider ${trends.provider})` : ""}. Số liệu Google
        thật thuộc pilot PSEO-NC05; không dùng số mock để ra quyết định kinh doanh.
      </div>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Trạng thái Search Console (PSEO-12)</h5>
          <Table className="align-middle">
            <thead>
              <tr>
                <th>Tên miền</th>
                <th>Đã xác minh</th>
                <th>Property</th>
                <th>GA4</th>
              </tr>
            </thead>
            <tbody>
              {(status?.domains ?? []).map(d => (
                <tr key={d.domain}>
                  <td>{d.domain}</td>
                  <td><Badge color={d.verified ? "success" : "warning"}>{d.verified ? "verified" : "pending"}</Badge></td>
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
                  setNotice(`Đã đồng bộ Search Console: ${JSON.stringify(r)}`);
                })()
              }
            >
              Đồng bộ GSC
            </Button>
            <Button
              color="secondary"
              outline
              onClick={() =>
                void (async () => {
                  const r = await syncSerp(orgId, { domain });
                  setNotice(`Đã đồng bộ SERP: ${JSON.stringify(r)}`);
                })()
              }
            >
              Đồng bộ SERP
            </Button>
            <Button
              color="secondary"
              outline
              onClick={() =>
                void (async () => {
                  const r = await evaluateSerpAlerts(orgId, new Date().toISOString().slice(0, 10));
                  setNotice(`Đánh giá cảnh báo SERP: ${JSON.stringify(r)}`);
                })()
              }
            >
              Đánh giá cảnh báo mất tính năng SERP
            </Button>
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Chỉ số tìm kiếm theo ngày</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Tên miền</th>
                <th className="text-end">Clicks</th>
                <th className="text-end">Impressions</th>
                <th className="text-end">CTR</th>
                <th className="text-end">Vị trí TB</th>
                <th className="text-end">Sessions (GA4)</th>
              </tr>
            </thead>
            <tbody>
              {(metrics ?? []).map((m, i) => (
                <tr key={i}>
                  <td>{m.date}</td>
                  <td>{m.domain}</td>
                  <td className="text-end">{fmtNum(m.clicks)}</td>
                  <td className="text-end">{fmtNum(m.impressions)}</td>
                  <td className="text-end">{(m.ctr * 100).toFixed(2)}%</td>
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
          <h5 className="card-title mb-3">Tính năng SERP theo trang (PSEO-22)</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Trang</th>
                <th>Truy vấn</th>
                <th>Tính năng</th>
                <th>Hiện diện</th>
                <th className="text-end">Clicks</th>
              </tr>
            </thead>
            <tbody>
              {(serpPage?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td>{r.date}</td>
                  <td><code>{r.page}</code></td>
                  <td className="fs-13">{r.query}</td>
                  <td><Badge color="info">{r.feature}</Badge></td>
                  <td><Badge color={r.present ? "success" : "danger"}>{r.present ? "có" : "mất"}</Badge></td>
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
      setError(errText(e, "Không tải được lịch sử audit."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">Audit SEO toàn site (PSEO-13)</h5>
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
              {busy ? <Spinner size="sm" /> : "Chạy audit ngay"}
            </Button>
          </div>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Điểm sức khoẻ</th>
                <th>Nghiêm trọng</th>
                <th>Lớn</th>
                <th>Nhỏ</th>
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
                      Chi tiết
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          {selected && (
            <React.Fragment>
              <h6 className="mt-3">Phát hiện — audit {fmtTime(selected.ranAt)}</h6>
              <Table size="sm" className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Mức</th>
                    <th>Mã</th>
                    <th>Nội dung</th>
                    <th>Đường dẫn</th>
                    <th>Module</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.findings.map((f, i) => (
                    <tr key={i}>
                      <td><Badge color={f.severity === "critical" ? "danger" : f.severity === "major" ? "warning" : "secondary"}>{f.severity}</Badge></td>
                      <td><code>{f.code}</code></td>
                      <td className="fs-13">{f.message}</td>
                      <td className="fs-12">{f.path ?? "—"}</td>
                      <td>{f.module ?? "—"}</td>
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
  const orgId = useOrgId(platformSeoOrgId);
  const [releaseId, setReleaseId] = useState("");
  const [gate, setGate] = useState<SeoGateResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Cổng SEO cho phát hành (PSEO-14)</h5>
          <div className="d-flex gap-2 flex-wrap mb-3">
            <Input value={releaseId} onChange={e => setReleaseId(e.target.value)} placeholder="releaseId (tuỳ chọn)" style={{ maxWidth: 280 }} />
            <Button
              color="primary"
              onClick={() =>
                void (async () => {
                  try {
                    setGate(await getSeoGate(orgId, releaseId || undefined));
                  } catch (e) {
                    setError(errText(e, "Không đánh giá được cổng SEO."));
                  }
                })()
              }
            >
              Đánh giá cổng
            </Button>
          </div>
          {gate && (
            <React.Fragment>
              <p className="fs-14">
                Kết quả:{" "}
                <Badge color={gate.passed ? "success" : "danger"}>{gate.passed ? "ĐẠT — được phát hành" : "KHÔNG ĐẠT — chặn phát hành"}</Badge>{" "}
                · điểm sức khoẻ {gate.healthScore ?? "—"} / ngưỡng {gate.thresholds.minHealthScore} · tối đa{" "}
                {gate.thresholds.maxCriticalFindings} nghiêm trọng · tối đa {gate.thresholds.maxCwvBreaches} vi phạm CWV
                {gate.auditId ? ` · audit ${gate.auditId}` : ""}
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
            Cổng SEO được module Tiến độ phát hành tham chiếu trước khi cho qua cổng phát hành — một lần audit không
            đạt sẽ giữ bản phát hành lại cho tới khi khắc phục.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Sitelinks (Batch 14) ────────────────────────────────────────────────────
const SitelinksView = () => {
  const orgId = useOrgId(platformSeoOrgId);
  const { data: report, error } = useLoad<SitelinksReadinessReport>(() => getSitelinksReadiness(orgId), [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Mức sẵn sàng sitelinks (PSEO-16)</h5>
          <div className="alert alert-info fs-13">
            Google tự chọn sitelinks từ cấu trúc site — không ai “gán” được sitelinks. MER chỉ tối đa hoá mức sẵn
            sàng: trang ứng viên phải indexable, tiêu đề duy nhất, độ sâu hợp lý và không mồ côi.
          </div>
          {report && (
            <React.Fragment>
              <p className="fs-14">
                Điểm sẵn sàng: <strong>{report.score}/100</strong> · {report.summary.candidateCount} ứng viên ·{" "}
                {report.summary.orphanCount} trang mồ côi · {report.summary.beyondMaxDepth} trang quá sâu
                {report.summary.duplicateTitles.length > 0 && ` · tiêu đề trùng: ${report.summary.duplicateTitles.join(", ")}`}
              </p>
              <Table hover responsive className="align-middle">
                <thead>
                  <tr>
                    <th>Trang ứng viên</th>
                    <th>Loại</th>
                    <th>Độ sâu</th>
                    <th>Điểm</th>
                    <th>Kiểm tra</th>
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
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hộp tìm kiếm sitelinks (SearchAction — PSEO-17)</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Đường dẫn tìm kiếm</Label>
                <Input value={form.searchPath} onChange={e => setForm({ ...form, searchPath: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Tham số truy vấn</Label>
                <Input value={form.queryParam} onChange={e => setForm({ ...form, queryParam: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>Mẫu đích (phải chứa {"{search_term_string}"})</Label>
                <Input value={form.targetTemplate} onChange={e => setForm({ ...form, targetTemplate: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Trạng thái</Label>
                <Input type="select" value={form.enabled ? "on" : "off"} onChange={e => setForm({ ...form, enabled: e.target.value === "on" })}>
                  <option value="on">Bật</option>
                  <option value="off">Tắt</option>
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
                  setNotice("Đã lưu cấu hình SearchAction.");
                })()
              }
            >
              Lưu cấu hình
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
                  setNotice(`Kiểm tra SearchAction: ${JSON.stringify(r)}`);
                })()
              }
            >
              Kiểm tra hợp lệ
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
      setError(errText(e, "Không tải được chi nhánh."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hồ sơ chi nhánh (PSEO-18)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Chi nhánh</th>
                <th>Đường dẫn</th>
                <th>Khu vực</th>
                <th>Địa chỉ</th>
                <th>Trạng thái</th>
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
                  <td><Badge color={b.status === "active" ? "success" : "secondary"}>{b.status}</Badge></td>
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
                          setNotice(`Đã đồng bộ GBP cho ${b.name} qua ${r.provider} (mock) — trạng thái ${r.status}.`);
                        })()
                      }
                    >
                      Đồng bộ GBP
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
                <Label>Branch entity ID</Label>
                <Input value={form.branchEntityId} onChange={e => setForm({ ...form, branchEntityId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tên chi nhánh</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Đường dẫn</Label>
                <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} placeholder="/stores/…" />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Mã khu vực</Label>
                <Input value={form.regionCode} onChange={e => setForm({ ...form, regionCode: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Điện thoại</Label>
                <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Đường</Label>
                <Input value={form.street} onChange={e => setForm({ ...form, street: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tỉnh/thành</Label>
                <Input value={form.locality} onChange={e => setForm({ ...form, locality: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Danh mục</Label>
                <Input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Electronics store" />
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
                setNotice("Đã tạo hồ sơ chi nhánh.");
                await load();
              })()
            }
          >
            Tạo chi nhánh
          </Button>
          {schema !== null && (
            <div className="mt-3">
              <Json value={schema} />
            </div>
          )}
          {gbp && (
            <div className="mt-3">
              <p className="fs-13 mb-1">
                GBP · provider {gbp.provider} · remote {gbp.remoteLocationId} · trạng thái {gbp.status} · đồng bộ{" "}
                {fmtTime(gbp.lastSyncedAt)}
                {gbp.reviewResponseHandledAt ? ` · đã xử lý phản hồi review ${fmtTime(gbp.reviewResponseHandledAt)}` : ""}
              </p>
              <Button
                size="sm"
                color="secondary"
                outline
                onClick={() =>
                  void (async () => {
                    setGbp(await markGbpReviewHandled(orgId, gbp.branchId));
                    setNotice("Đã đánh dấu phản hồi review GBP là đã xử lý.");
                  })()
                }
              >
                Đánh dấu đã phản hồi review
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
  const orgId = useOrgId(platformSeoOrgId);
  const { data: consistency, error } = useLoad(() => getGbpConsistency(orgId), [orgId]);
  const [exported, setExported] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Google Business Profile — nhất quán NAP (PSEO-19)</h5>
          <div className="alert alert-warning fs-13">
            Đồng bộ GBP chạy qua GbpProvider seam — provider kèm theo là mock có dán nhãn; kết nối Google thật thuộc
            pilot PSEO-NC05. Màn hình Chi nhánh thực hiện đồng bộ từng hồ sơ.
          </div>
          {consistency !== null && consistency !== undefined && <Json value={consistency} />}
          <div className="mt-3">
            <Button
              color="primary"
              outline
              onClick={() =>
                void (async () => {
                  setExported(await exportGbp(orgId));
                  setNotice("Đã xuất dữ liệu GBP (định dạng provider).");
                })()
              }
            >
              Xuất dữ liệu GBP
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
  const orgId = useOrgId(platformSeoOrgId);
  const { data: regions, error, reload } = useLoad<RegionPage[]>(() => listRegions(orgId), [orgId]);
  const [form, setForm] = useState({ regionCode: "", name: "", path: "", title: "", description: "" });
  const [visitorForm, setVisitorForm] = useState({ visitorId: "", regionCode: "hcm" });
  const [selection, setSelection] = useState<string | null>(null);
  const [detail, setDetail] = useState<RegionPage | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Trang khu vực / địa phương (PSEO-20)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Khu vực</th>
                <th>Đường dẫn</th>
                <th>Tiêu đề</th>
                <th>Chi nhánh</th>
                <th>Trạng thái</th>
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
                  <td><Badge color={r.status === "active" ? "success" : "secondary"}>{r.status}</Badge></td>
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
                      Chi tiết
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {detail && (
            <p className="fs-13">
              {detail.description} · mục nội dung: {detail.sections.length} · trang nổi bật: {detail.featuredPaths.join(", ") || "—"} ·
              contentHash {detail.contentHash}
            </p>
          )}
          <div className="d-flex gap-2 flex-wrap mb-4">
            <Input value={form.regionCode} onChange={e => setForm({ ...form, regionCode: e.target.value })} placeholder="regionCode" style={{ maxWidth: 140 }} />
            <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Tên khu vực" style={{ maxWidth: 200 }} />
            <Input value={form.path} onChange={e => setForm({ ...form, path: e.target.value })} placeholder="/regions/…" style={{ maxWidth: 200 }} />
            <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Tiêu đề trang" style={{ maxWidth: 260 }} />
            <Button
              color="primary"
              disabled={!form.regionCode || !form.name || !form.path}
              onClick={() =>
                void (async () => {
                  await createRegion(orgId, { regionCode: form.regionCode, name: form.name, path: form.path, title: form.title || undefined, description: form.description || undefined });
                  setNotice("Đã tạo trang khu vực.");
                  await reload();
                })()
              }
            >
              Tạo trang khu vực
            </Button>
          </div>
          <h6>Chọn khu vực cho khách truy cập</h6>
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
                  setSelection(`Khách ${s.visitorId} → khu vực ${s.regionCode} (cập nhật ${fmtTime(s.updatedAt)})`);
                })()
              }
            >
              Ghi lựa chọn
            </Button>
            <Button
              color="secondary"
              outline
              disabled={!visitorForm.visitorId}
              onClick={() =>
                void (async () => {
                  const s = await getRegionSelection(orgId, visitorForm.visitorId);
                  setSelection(`Khách ${s.visitorId} đang ở khu vực ${s.regionCode}`);
                })()
              }
            >
              Đọc lựa chọn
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
  const orgId = useOrgId(platformSeoOrgId);
  const { data: clusters, error, reload } = useLoad<TopicCluster[]>(() => listClusters(orgId), [orgId]);
  const [form, setForm] = useState({ name: "", pillarPath: "", members: "" });
  const [conflicts, setConflicts] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Cụm chủ đề (topic clusters — PSEO-21)</h5>
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>Cụm</th>
                <th>Trang trụ cột</th>
                <th>Thành viên</th>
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
                      Kiểm tra xung đột
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {conflicts !== null && <Json value={conflicts} />}
          <div className="d-flex gap-2 flex-wrap mt-3">
            <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Tên cụm" style={{ maxWidth: 220 }} />
            <Input value={form.pillarPath} onChange={e => setForm({ ...form, pillarPath: e.target.value })} placeholder="Trang trụ cột" style={{ maxWidth: 220 }} />
            <Input value={form.members} onChange={e => setForm({ ...form, members: e.target.value })} placeholder="Thành viên: path|role|intent, cách nhau bởi dấu ;" style={{ maxWidth: 420 }} />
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
                  setNotice("Đã tạo cụm chủ đề.");
                  await reload();
                })()
              }
            >
              Tạo cụm
            </Button>
          </div>
          <p className="text-muted fs-13 mt-3 mb-0">
            Kiểm tra xung đột phát hiện: trùng ý định tìm kiếm, trùng tiêu đề, trang chưa đăng ký và thiếu trang trụ
            cột — các nguyên nhân khiến các trang trong cụm “ăn” lẫn nhau trên kết quả tìm kiếm.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PlatformSeoSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    settings: "Thiết lập SEO & tên miền",
    metadata: "Mẫu metadata",
    rendering: "Render & prerender",
    entities: "Thực thể SEO",
    slugs: "Sổ slug dùng chung",
    redirects: "Chuyển hướng",
    sitemaps: "Sitemaps & robots",
    schema: "JSON-LD / Schema",
    local: "Doanh nghiệp địa phương",
    cwv: "Core Web Vitals",
    links: "Liên kết nội bộ",
    indexation: "Theo dõi index",
    "search-console": "Search Console & SERP",
    audits: "Audit SEO toàn site",
    gate: "Cổng SEO",
    sitelinks: "Sẵn sàng sitelinks",
    searchbox: "Hộp tìm kiếm (SearchAction)",
    branches: "Chi nhánh",
    gbp: "Google Business Profile",
    regions: "Trang khu vực",
    clusters: "Cụm chủ đề",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? "SEO nền tảng"} pageTitle="Hệ thống · SEO nền tảng" />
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
