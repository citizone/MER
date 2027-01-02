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
  FormFeedback,
  Input,
  Label,
  Row,
  Table,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import { useTranslation } from "react-i18next";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, OrgSiteHeader, RelatedActions, SuccessNotice, WriteButton, errText, fmtTime, useOrgId } from "@/components/mer/shared";
import { DEMO_ORG_ID, getDefaultOrgId } from "@/lib/mer/auth";
import { MER_API_URL, merGet, merPost, merPut } from "@/lib/mer/api";
import {
  merPlatformSubmissionsCsv,
  platformCreate,
  platformDelete,
  platformList,
  platformUpdate,
  type PlatformRow,
} from "@/lib/mer/platform";
import { matchesSearch } from "@/lib/mer/text";
import { listProducts } from "@/lib/mer/catalog";
import {
  containsTechnicalText,
  groupConsecutiveHistory,
  historyStatusLabel,
  localizeHistorySummary,
  normalizeLegacySystemText,
} from "@/lib/mer/systemLabels";
import PlatformCrudView from "./PlatformCrudView";
import SiteCopySection from "./SiteCopySection";
import { merPlatformSections } from "./configs";

// ─────────────────────────────────────────────────────────────────────────────
// MER Platform site administration: dashboard (KPI cards + recent
// history) and settings (theme, contact, home copy, footer, operations
// switches, default SEO) on the Velzon template components, wired to
// the real mer-platform API. Items/history reuse PlatformCrudView.
// Settings are edited as a draft; only Publish reaches the public
// frontend. Validation runs on input, mirroring the backend rules.
// ─────────────────────────────────────────────────────────────────────────────

type Doc = Record<string, any>;

interface Dashboard {
  siteKey: string;
  domain: string;
  publishedVersion: number;
  publishedAt?: number;
  settingsPublished: boolean;
  hasUnpublishedChanges: boolean;
  itemCounts: Record<string, number>;
  statusCounts: Record<string, number>;
  submissionCounts?: {
    total: number;
    byStatus: Record<string, number>;
    byKind: Record<string, number>;
  };
  mediaCount?: number;
  foodOrderCounts?: { total: number; byStatus: Record<string, number> };
  deliveryZoneCount?: number;
  activeDeliveryZoneCount?: number;
  recentHistory: {
    id: string;
    summary: string;
    summaryKey?: string;
    summaryParams?: Record<string, string | number>;
    action: string;
    createdAt: number;
  }[];
}

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const PHONE_RE = /^(0[35789]\d{8}|\+84[35789]\d{8})$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isSafeUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

interface DashboardCounts {
  techPublished: number | null;
  techDraft: number | null;
  foodPublished: number | null;
  classifiedPending: number | null;
  articlesPublished: number | null;
}

const EMPTY_COUNTS: DashboardCounts = {
  techPublished: null,
  techDraft: null,
  foodPublished: null,
  classifiedPending: null,
  articlesPublished: null,
};

function DashboardSettingsSection({ section }: { section: string }) {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [draft, setDraft] = useState<Doc | null>(null);
  const [counts, setCounts] = useState<DashboardCounts>(EMPTY_COUNTS);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const isDashboard = section === "dashboard";
  const isSettings = section === "settings";

  // Data contract (all org-scoped, real records only):
  //  - GET /orgs/:orgId/mer-platform/dashboard — aggregate: site/domain,
  //    published version/time, itemCounts by kind, statusCounts,
  //    submissionCounts, foodOrderCounts by status, media/zone counts,
  //    recentHistory (action + summary, summaryKey/Params when present).
  //  - GET /orgs/:orgId/mer-platform/items?kind=&status=&page=1&pageSize=1
  //    — paginated total for per-kind status counts the aggregate does
  //    not split (published articles/food, draft classified listings
  //    awaiting approval).
  //  - GET /orgs/:orgId/products?publishStatus=published|draft&page=1&
  //    pageSize=1 — catalog total; MER Tech products live in the catalog.
  // Each source settles independently: a failed source shows "—" plus
  // an honest warning instead of blanking the whole dashboard or
  // inventing a number.
  const load = useCallback(async () => {
    if (!orgId || (!isDashboard && !isSettings)) return;
    const itemTotal = async (kind: string, status: string) => {
      const data = await merGet<{ total?: number }>(
        `/orgs/${encodeURIComponent(orgId)}/mer-platform/items`,
        { params: { kind, status, page: 1, pageSize: 1 } }
      );
      return typeof data.total === "number" ? data.total : null;
    };
    const jobs: [string, Promise<unknown>][] = [
      [
        t("mer.merPlatform.websiteStatus"),
        merGet<Dashboard>(`/orgs/${orgId}/mer-platform/dashboard`),
      ],
    ];
    if (isSettings) {
      jobs.push([
        t("mer.merPlatform.settings"),
        merGet<{ draft: Doc }>(`/orgs/${orgId}/mer-platform/settings`),
      ]);
    }
    if (isDashboard) {
      jobs.push(
        [
          t("mer.merPlatform.techPublished"),
          listProducts(orgId, { publishStatus: "published" }, 1, 1).then(
            page => page.total
          ),
        ],
        [
          t("mer.merPlatform.techDraft"),
          listProducts(orgId, { publishStatus: "draft" }, 1, 1).then(
            page => page.total
          ),
        ],
        [
          t("mer.merPlatform.foodItemsPublished"),
          itemTotal("food-item", "published"),
        ],
        [
          t("mer.merPlatform.classifiedPending"),
          itemTotal("classified-listing", "draft"),
        ],
        [
          t("mer.merPlatform.articlesPublished"),
          itemTotal("article", "published"),
        ]
      );
    }
    const settled = await Promise.allSettled(jobs.map(([, job]) => job));
    const failed: string[] = [];
    settled.forEach((result, index) => {
      const label = jobs[index]![0];
      if (result.status === "rejected") {
        failed.push(label);
        return;
      }
      if (index === 0) setDashboard(result.value as Dashboard);
      else if (isSettings && index === 1) {
        setDraft((result.value as { draft: Doc }).draft);
      }
    });
    if (isDashboard) {
      const valueAt = (index: number): number | null => {
        const result = settled[index];
        return result?.status === "fulfilled" &&
          typeof result.value === "number"
          ? result.value
          : null;
      };
      setCounts({
        techPublished: valueAt(1),
        techDraft: valueAt(2),
        foodPublished: valueAt(3),
        classifiedPending: valueAt(4),
        articlesPublished: valueAt(5),
      });
    }
    setFailedSources(failed);
    setError(
      settled[0]?.status === "rejected"
        ? errText(
            (settled[0] as PromiseRejectedResult).reason,
            t("mer.merPlatform.loadFailed")
          )
        : null
    );
  }, [orgId, t, isDashboard, isSettings]);

  useEffect(() => {
    void load();
  }, [load]);

  if (section === "items" || section === "history") {
    return <PlatformCrudView config={merPlatformSections()[section]} />;
  }

  const validate = (path: string, value: string): string | null => {
    if (path.endsWith("Color") && value && !COLOR_RE.test(value)) {
      return t("mer.merPlatform.invalidColor");
    }
    if (path === "contact.zaloPhone" && value && !PHONE_RE.test(value.replace(/[\s.-]/g, ""))) {
      return t("mer.merPlatform.invalidPhone");
    }
    if (path === "contact.email" && value && !EMAIL_RE.test(value)) {
      return t("mer.merPlatform.invalidEmail");
    }
    if ((path.endsWith("Url") || path.endsWith("Href")) && !isSafeUrl(value)) {
      return t("mer.merPlatform.invalidUrl");
    }
    if ((path === "siteKey" || path === "domain" || path === "siteName") && !value.trim()) {
      return t("mer.merPlatform.required");
    }
    return null;
  };

  const setValue = (path: string, value: string | boolean) => {
    setDraft(prev => {
      if (!prev) return prev;
      const next: Doc = JSON.parse(JSON.stringify(prev));
      const parts = path.split(".");
      let node: Doc = next;
      for (const part of parts.slice(0, -1)) node = node[part];
      node[parts[parts.length - 1]!] = value;
      return next;
    });
    if (typeof value === "string") {
      const message = validate(path, value);
      setFieldErrors(prev => ({ ...prev, [path]: message ?? "" }));
    }
  };

  const getValue = (path: string): string => {
    let node: any = draft;
    for (const part of path.split(".")) node = node?.[part];
    return typeof node === "string" ? node : "";
  };
  const getBool = (path: string): boolean => {
    let node: any = draft;
    for (const part of path.split(".")) node = node?.[part];
    return node === true;
  };

  const run = async (fn: () => Promise<void>, success: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice(success);
      setError(null);
      await load();
    } catch (e) {
      setError(errText(e, t("mer.merPlatform.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  const hasErrors = Object.values(fieldErrors).some(Boolean);

  const field = (
    path: string,
    labelKey: string,
    options: { type?: string; col?: number; helpKey?: string } = {}
  ) => (
    <Col md={options.col ?? 6} key={path}>
      <div className="mb-3">
        <Label htmlFor={`mp-${path}`}>{t(labelKey)}</Label>
        <Input
          id={`mp-${path}`}
          type={options.type === "textarea" ? "textarea" : options.type === "color" ? "color" : "text"}
          rows={options.type === "textarea" ? 3 : undefined}
          value={options.type === "color" ? getValue(path) || "#000000" : getValue(path)}
          invalid={!!fieldErrors[path]}
          onChange={e => setValue(path, e.target.value)}
        />
        {options.type === "color" && (
          <div className="text-muted fs-12 mt-1">{getValue(path)}</div>
        )}
        {options.helpKey && <div className="text-muted fs-12 mt-1">{t(options.helpKey)}</div>}
        {fieldErrors[path] && <FormFeedback className="d-block">{fieldErrors[path]}</FormFeedback>}
      </div>
    </Col>
  );

  const toggle = (path: string, labelKey: string) => (
    <Col md={6} key={path}>
      <div className="form-check form-switch mb-3">
        <Input
          id={`mp-${path}`}
          type="switch"
          checked={getBool(path)}
          onChange={e => setValue(path, e.target.checked)}
        />
        <Label htmlFor={`mp-${path}`} className="form-check-label">
          {t(labelKey)}
        </Label>
      </div>
    </Col>
  );

  const card = (titleKey: string, children: React.ReactNode) => (
    <Card>
      <CardHeader>
        <h5 className="card-title mb-0">{t(titleKey)}</h5>
      </CardHeader>
      <CardBody>
        <Row>{children}</Row>
      </CardBody>
    </Card>
  );

  // ── Dashboard KPI cards: equal height, wrapped labels, each card
  // opens the exact section that operates the number. ──────────────
  interface KpiCard {
    label: string;
    value: number | string | null;
    href: string;
    icon: string;
  }
  const foodByStatus = dashboard?.foodOrderCounts?.byStatus ?? {};
  const kitchenOrders =
    (foodByStatus.confirmed ?? 0) +
    (foodByStatus.preparing ?? 0) +
    (foodByStatus.delivering ?? 0);
  const operationCards: KpiCard[] = [
    {
      label: t("mer.merPlatform.newSubmissions"),
      value: dashboard?.submissionCounts?.byStatus.new ?? null,
      href: "/modules/mer-platform/inbox",
      icon: "ri-inbox-line",
    },
    {
      label: t("mer.merPlatform.pendingFoodOrders"),
      value: dashboard ? (foodByStatus.pending ?? 0) : null,
      href: "/modules/mer-platform/food-orders",
      icon: "ri-shopping-basket-line",
    },
    {
      label: t("mer.merPlatform.kitchenOrders"),
      value: dashboard ? kitchenOrders : null,
      href: "/modules/mer-platform/food-orders",
      icon: "ri-restaurant-line",
    },
    {
      label: t("mer.merPlatform.classifiedPending"),
      value: counts.classifiedPending,
      href: "/modules/mer-platform/classified-listings",
      icon: "ri-megaphone-line",
    },
  ];
  const contentCards: KpiCard[] = [
    {
      label: t("mer.merPlatform.articlesPublished"),
      value: counts.articlesPublished,
      href: "/modules/mer-platform/articles",
      icon: "ri-article-line",
    },
    {
      label: t("mer.merPlatform.techPublished"),
      value: counts.techPublished,
      href: "/modules/catalog/products",
      icon: "ri-cpu-line",
    },
    {
      label: t("mer.merPlatform.techDraft"),
      value: counts.techDraft,
      href: "/modules/catalog/products",
      icon: "ri-draft-line",
    },
    {
      label: t("mer.merPlatform.foodItemsPublished"),
      value: counts.foodPublished,
      href: "/modules/mer-platform/food-items",
      icon: "ri-restaurant-2-line",
    },
    {
      label: t("mer.merPlatform.websiteContent"),
      value: dashboard?.statusCounts.published ?? null,
      href: "/modules/mer-platform/items",
      icon: "ri-layout-grid-line",
    },
    {
      label: t("mer.merPlatform.websiteContentDraft"),
      value: dashboard?.statusCounts.draft ?? null,
      href: "/modules/mer-platform/items",
      icon: "ri-file-edit-line",
    },
    {
      label: t("mer.merPlatform.mediaCount"),
      value: dashboard?.mediaCount ?? null,
      href: "/modules/mer-platform/media",
      icon: "ri-image-line",
    },
    {
      label: t("mer.merPlatform.activeDeliveryZones"),
      value: dashboard?.activeDeliveryZoneCount ?? null,
      href: "/modules/mer-platform/delivery-zones",
      icon: "ri-truck-line",
    },
  ];

  const kpiRow = (cards: KpiCard[]) => (
    <Row className="g-3 mb-3">
      {cards.map(kpi => (
        <Col xl={3} md={4} xs={6} key={kpi.label} className="d-flex">
          <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
            <CardBody>
              <a
                href={kpi.href}
                className="text-decoration-none text-reset d-block h-100"
              >
                <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label">
                  <i className={`${kpi.icon} align-bottom me-1`}></i>
                  {kpi.label}
                </p>
                <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                  {kpi.value === null ? "—" : kpi.value}
                </h4>
                <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                  {kpi.value === null
                    ? t("mer.merPlatform.countUnavailable")
                    : "\u00a0"}
                </p>
              </a>
            </CardBody>
          </Card>
        </Col>
      ))}
    </Row>
  );

  const recentActivity = dashboard
    ? groupConsecutiveHistory(dashboard.recentHistory, row =>
        localizeHistorySummary(t, row)
      )
    : [];

  // ── Publish panel: settings section only. The dashboard shows the
  // publish state and a shortcut here, never the actions themselves. ─
  const publishPanel = (
    <Card className="mb-3">
      <CardHeader className="d-flex flex-wrap align-items-center gap-2">
        <h5 className="card-title mb-0 flex-grow-1">
          {t("mer.merPlatform.publishPanel")}
        </h5>
        {dashboard && (
          <Badge color={dashboard.settingsPublished ? "success" : "warning"}>
            {dashboard.settingsPublished
              ? `${t("mer.merPlatform.publishedVersion")}: v${dashboard.publishedVersion}`
              : t("mer.merPlatform.notPublished")}
          </Badge>
        )}
        {dashboard?.hasUnpublishedChanges && (
          <Badge color="warning">
            {t("mer.merPlatform.unpublishedChanges")}
          </Badge>
        )}
      </CardHeader>
      <CardBody>
        <p className="text-muted fs-13">{t("mer.merPlatform.publishPanelHint")}</p>
        <div className="d-flex flex-wrap gap-2">
          <WriteButton permission="mer-platform.manage"
            color="primary"
            disabled={busy || !draft || hasErrors}
            onClick={() =>
              void run(
                async () => {
                  await merPut(`/orgs/${orgId}/mer-platform/settings`, draft as Record<string, unknown>);
                },
                t("mer.merPlatform.savedDraft")
              )
            }
          >
            <i className="ri-save-line align-bottom me-1"></i>
            {t("mer.merPlatform.saveDraft")}
          </WriteButton>
          <WriteButton permission="mer-platform.manage"
            color="success"
            disabled={busy || !draft || hasErrors}
            onClick={() =>
              void run(
                async () => {
                  await merPut(`/orgs/${orgId}/mer-platform/settings`, draft as Record<string, unknown>);
                  await merPost(`/orgs/${orgId}/mer-platform/settings/publish`, {});
                },
                t("mer.merPlatform.publishedOk")
              )
            }
          >
            <i className="ri-send-plane-line align-bottom me-1"></i>
            {t("mer.merPlatform.publish")}
          </WriteButton>
          <WriteButton permission="mer-platform.manage"
            color="light"
            disabled={busy || !dashboard?.settingsPublished}
            onClick={() =>
              void run(
                async () => {
                  await merPost(`/orgs/${orgId}/mer-platform/settings/unpublish`, {});
                },
                t("mer.merPlatform.unpublishedOk")
              )
            }
          >
            {t("mer.merPlatform.unpublish")}
          </WriteButton>
          <WriteButton permission="mer-platform.manage"
            color="light"
            disabled={busy}
            onClick={() =>
              void run(
                async () => {
                  await merPost(`/orgs/${orgId}/mer-platform/seed-defaults`, {});
                },
                t("mer.merPlatform.seededOk")
              )
            }
          >
            <i className="ri-download-cloud-line align-bottom me-1"></i>
            {t("mer.merPlatform.seedDefaults")}
          </WriteButton>
        </div>
      </CardBody>
    </Card>
  );

  return (
    <React.Fragment>
      <BreadCrumb
        title={t("mer.merPlatform.title")}
        pageTitle={t(
          isSettings
            ? "mer.merPlatform.settings"
            : "mer.merPlatform.dashboard"
        )}
      />
      <ErrorNotice error={error} />
      {notice && <Alert color="success" className="py-2">{notice}</Alert>}
      {failedSources.length > 0 && dashboard && (
        <Alert color="warning" className="py-2">
          {t("mer.merPlatform.partialDataWarning", {
            v0: failedSources.join(", "),
          })}
        </Alert>
      )}
      {dashboard?.hasUnpublishedChanges && (
        <Alert color="warning" className="py-2">
          {t("mer.merPlatform.unpublishedChanges")}{" "}
          <a href="/modules/mer-platform/settings" className="alert-link">
            {t("mer.merPlatform.openSettings")}
          </a>
        </Alert>
      )}

      {isDashboard && (
        <React.Fragment>
          <p className="text-muted fs-13">{t("mer.merPlatform.dashboardHint")}</p>
          <h5 className="mb-2">{t("mer.merPlatform.operationsToday")}</h5>
          {kpiRow(operationCards)}
          <h5 className="mb-2">{t("mer.merPlatform.contentOverview")}</h5>
          {kpiRow(contentCards)}

          <Row className="g-3">
            <Col xl={4} className="d-flex">
              <Card className="h-100 w-100 mb-0">
                <CardHeader>
                  <h5 className="card-title mb-0">
                    {t("mer.merPlatform.websiteStatus")}
                  </h5>
                </CardHeader>
                <CardBody>
                  {dashboard ? (
                    <React.Fragment>
                      <p className="mb-2">
                        <span className="fw-semibold text-break">
                          {dashboard.domain || dashboard.siteKey}
                        </span>
                      </p>
                      <p className="mb-2">
                        <Badge
                          color={
                            dashboard.settingsPublished
                              ? "success"
                              : "warning"
                          }
                        >
                          {dashboard.settingsPublished
                            ? t("mer.merPlatform.publishStateLive")
                            : t("mer.merPlatform.publishStateDraft")}
                        </Badge>
                      </p>
                      <p className="text-muted fs-13 mb-1">
                        {t("mer.merPlatform.publishedVersion")}:{" "}
                        {dashboard.settingsPublished
                          ? `v${dashboard.publishedVersion}`
                          : t("mer.merPlatform.notPublished")}
                      </p>
                      {dashboard.publishedAt ? (
                        <p className="text-muted fs-13 mb-3">
                          {t("mer.merPlatform.publishedAtLabel")}:{" "}
                          {fmtTime(dashboard.publishedAt)}
                        </p>
                      ) : null}
                    </React.Fragment>
                  ) : (
                    <p className="text-muted fs-13">
                      {t("mer.merPlatform.countUnavailable")}
                    </p>
                  )}
                  <div className="d-flex flex-wrap gap-2">
                    <Button
                      color="primary"
                      tag="a"
                      href="/modules/mer-platform/settings"
                    >
                      <i className="ri-settings-3-line align-bottom me-1"></i>
                      {t("mer.merPlatform.openSettings")}
                    </Button>
                    <Button
                      color="light"
                      tag="a"
                      href="/modules/mer-platform/history"
                    >
                      <i className="ri-history-line align-bottom me-1"></i>
                      {t("mer.merPlatform.history")}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            </Col>
            <Col xl={8} className="d-flex">
              <Card className="h-100 w-100 mb-0">
                <CardHeader className="d-flex flex-wrap align-items-center gap-2">
                  <h5 className="card-title mb-0 flex-grow-1">
                    {t("mer.merPlatform.recentActivity")}
                  </h5>
                  <a
                    href="/modules/mer-platform/history"
                    className="fs-13"
                  >
                    {t("mer.merPlatform.viewAllHistory")}
                  </a>
                </CardHeader>
                <CardBody>
                  {!dashboard ? (
                    <p className="text-muted mb-0">
                      {t("mer.merPlatform.countUnavailable")}
                    </p>
                  ) : recentActivity.length === 0 ? (
                    <p className="text-muted mb-0">
                      {t("mer.merPlatform.emptyHistory")}
                    </p>
                  ) : (
                    <Table className="align-middle mb-0 mer-history-table" responsive>
                      <thead>
                        <tr>
                          <th>{t("mer.merPlatform.historySummary")}</th>
                          <th>{t("mer.merPlatform.historyTime")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentActivity.map(group => (
                          <tr key={group.row.id}>
                            <td className="text-break">
                              {group.text}
                              {group.count > 1 && (
                                <Badge color="light" className="text-muted ms-2">
                                  {t("mer.merPlatform.repeatedTimes", {
                                    count: group.count,
                                  })}
                                </Badge>
                              )}
                            </td>
                            <td className="mer-history-time">
                              {group.count > 1 &&
                              group.firstAt &&
                              group.lastAt &&
                              group.firstAt !== group.lastAt
                                ? `${fmtTime(group.firstAt)} – ${fmtTime(group.lastAt)}`
                                : fmtTime(group.lastAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </CardBody>
              </Card>
            </Col>
          </Row>
        </React.Fragment>
      )}

      {isSettings && (
        <React.Fragment>
          {publishPanel}
          {draft && (
            <React.Fragment>
              {card("mer.merPlatform.settings", [
                field("siteKey", "mer.merPlatform.siteKey", { helpKey: "mer.merPlatform.siteKeyHelp" }),
                field("domain", "mer.merPlatform.domain"),
                field("siteName", "mer.merPlatform.siteName"),
              ])}
              {card("mer.merPlatform.theme", [
                field("theme.primaryColor", "mer.merPlatform.primaryColor", { type: "color", col: 4 }),
                field("theme.accentColor", "mer.merPlatform.accentColor", { type: "color", col: 4 }),
                field("theme.backgroundColor", "mer.merPlatform.backgroundColor", { type: "color", col: 4 }),
                field("theme.logoUrl", "mer.merPlatform.logoUrl"),
                field("theme.bannerUrl", "mer.merPlatform.bannerUrl"),
                field("theme.heroImageUrl", "mer.merPlatform.heroImageUrl"),
              ])}
              {card("mer.merPlatform.contact", [
                field("contact.zaloPhone", "mer.merPlatform.zaloPhone"),
                field("contact.hotline", "mer.merPlatform.hotline"),
                field("contact.zaloUrl", "mer.merPlatform.zaloUrl"),
                field("contact.messengerUrl", "mer.merPlatform.messengerUrl"),
                field("contact.facebookUrl", "mer.merPlatform.facebookUrl"),
                field("contact.email", "mer.merPlatform.email"),
                field("contact.addressVi", "mer.merPlatform.addressVi"),
                field("contact.addressEn", "mer.merPlatform.addressEn"),
              ])}
              {card("mer.merPlatform.home", [
                field("home.heroKickerVi", "mer.merPlatform.heroKickerVi"),
                field("home.heroKickerEn", "mer.merPlatform.heroKickerEn"),
                field("home.heroTitleVi", "mer.merPlatform.heroTitleVi"),
                field("home.heroTitleEn", "mer.merPlatform.heroTitleEn"),
                field("home.heroLeadVi", "mer.merPlatform.heroLeadVi", { type: "textarea", col: 12 }),
                field("home.heroLeadEn", "mer.merPlatform.heroLeadEn", { type: "textarea", col: 12 }),
                field("home.ctaLabelVi", "mer.merPlatform.ctaLabelVi"),
                field("home.ctaLabelEn", "mer.merPlatform.ctaLabelEn"),
                field("home.ctaHref", "mer.merPlatform.ctaHref"),
              ])}
              {card("mer.merPlatform.footer", [
                field("footer.textVi", "mer.merPlatform.footerTextVi"),
                field("footer.textEn", "mer.merPlatform.footerTextEn"),
                field("footer.copyrightVi", "mer.merPlatform.copyrightVi"),
                field("footer.copyrightEn", "mer.merPlatform.copyrightEn"),
              ])}
              {card("mer.merPlatform.operations", [
                toggle("operations.demoEnabled", "mer.merPlatform.demoEnabled"),
                toggle("operations.announcementEnabled", "mer.merPlatform.announcementEnabled"),
                field("operations.announcementVi", "mer.merPlatform.announcementVi"),
                field("operations.announcementEn", "mer.merPlatform.announcementEn"),
                field("operations.announcementHref", "mer.merPlatform.announcementHref"),
                toggle("operations.maintenanceEnabled", "mer.merPlatform.maintenanceEnabled"),
                field("operations.maintenanceVi", "mer.merPlatform.maintenanceVi", { type: "textarea" }),
                field("operations.maintenanceEn", "mer.merPlatform.maintenanceEn", { type: "textarea" }),
              ])}
              {card("mer.merPlatform.seo", [
                field("seo.titleVi", "mer.merPlatform.seoTitleVi"),
                field("seo.titleEn", "mer.merPlatform.seoTitleEn"),
                field("seo.descriptionVi", "mer.merPlatform.seoDescriptionVi", { type: "textarea", col: 12 }),
                field("seo.descriptionEn", "mer.merPlatform.seoDescriptionEn", { type: "textarea", col: 12 }),
                field("seo.ogImageUrl", "mer.merPlatform.ogImageUrl"),
              ])}
            </React.Fragment>
          )}
          {publishPanel}
        </React.Fragment>
      )}
    </React.Fragment>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Customer inbox: website submissions (contact / consultation /
// booking / quote…) from the real API. Filter by kind/status,
// accent-insensitive search, detail modal with every submitted
// field, status + internal-note editing, CSV export and direct
// tel/Zalo contact links. Mutations surface the API error as-is
// (the read-only demo organisation is enforced by the backend).
// Field access tolerates the naming variants the public forms send.
// ─────────────────────────────────────────────────────────────────────────────

const SUBMISSION_STATUSES = ["new", "contacted", "closed", "cancelled"] as const;

const SUBMISSION_STATUS_KEYS: Record<string, string> = {
  new: "mer.merPlatform.statusNew",
  contacted: "mer.merPlatform.statusContacted",
  closed: "mer.merPlatform.statusClosed",
  cancelled: "mer.merPlatform.statusCancelled",
};

const SUBMISSION_STATUS_COLORS: Record<string, string> = {
  new: "primary",
  contacted: "info",
  closed: "success",
  cancelled: "danger",
};

// Mirrors the backend inbox state machine; offering only reachable
// statuses keeps the owner from hitting INVALID_TRANSITION.
const SUBMISSION_TRANSITIONS: Record<string, string[]> = {
  new: ["new", "contacted", "closed", "cancelled"],
  contacted: ["contacted", "new", "closed", "cancelled"],
  closed: ["closed", "contacted"],
  cancelled: ["cancelled", "new"],
};

const SUBMISSION_KIND_KEYS: Record<string, string> = {
  contact: "mer.merPlatform.submissionKindContact",
  consultation: "mer.merPlatform.submissionKindConsultation",
  booking: "mer.merPlatform.submissionKindBooking",
  quote: "mer.merPlatform.submissionKindQuote",
  demo: "mer.merPlatform.submissionKindDemo",
  estimate: "mer.merPlatform.submissionKindEstimate",
  order: "mer.merPlatform.submissionKindOrder",
  listing: "mer.merPlatform.submissionKindListing",
  newsletter: "mer.merPlatform.submissionKindNewsletter",
  pricing: "mer.merPlatform.submissionKindPricing",
  support: "mer.merPlatform.submissionKindSupport",
  other: "mer.merPlatform.submissionKindOther",
};

function rowStr(row: PlatformRow, ...keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return "";
}

const submissionName = (row: PlatformRow) =>
  rowStr(row, "name", "fullName", "customerName", "contactName");
const submissionPhone = (row: PlatformRow) =>
  rowStr(row, "phone", "phoneNumber", "mobile", "zaloPhone");
const submissionMessage = (row: PlatformRow) =>
  rowStr(row, "message", "content", "description", "request");
const submissionNote = (row: PlatformRow) =>
  rowStr(row, "note", "adminNote", "internalNote");

function zaloHref(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  const international = digits.startsWith("0") ? `84${digits.slice(1)}` : digits;
  return `https://zalo.me/${international}`;
}

function InboxSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [rows, setRows] = useState<PlatformRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pillarFilter, setPillarFilter] = useState("");
  const [detail, setDetail] = useState<PlatformRow | null>(null);
  const [detailStatus, setDetailStatus] = useState("new");
  const [detailNote, setDetailNote] = useState("");
  const [detailError, setDetailError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [sitePublished, setSitePublished] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      // Which site does THIS organisation's inbox receive? Website
      // forms post to the published "mercms" key; an inbox whose org
      // owns a different key (demo org, another tenant) will always
      // look empty, so surface that instead of a silent zero.
      void merGet<Dashboard>(`/orgs/${orgId}/mer-platform/dashboard`)
        .then(dash => {
          setSiteKey(dash.siteKey);
          setSitePublished(dash.settingsPublished);
        })
        .catch(() => undefined);
      const data = await platformList(
        orgId,
        "mer-platform",
        "/submissions?pageSize=200"
      );
      const stamp = (row: PlatformRow) =>
        Number(row.createdAt ?? row.updatedAt ?? 0);
      setRows([...data].sort((a, b) => stamp(b) - stamp(a)));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.merPlatform.loadInboxFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const kinds = useMemo(
    () =>
      [...new Set(rows.map(row => rowStr(row, "kind", "type")).filter(Boolean))].sort(),
    [rows]
  );

  const filtered = useMemo(
    () =>
      rows.filter(row => {
        if (kindFilter && rowStr(row, "kind", "type") !== kindFilter) return false;
        if (statusFilter && rowStr(row, "status") !== statusFilter) return false;
        if (pillarFilter && rowStr(row, "pillar") !== pillarFilter) return false;
        return matchesSearch(
          search,
          submissionName(row),
          submissionPhone(row),
          rowStr(row, "email"),
          rowStr(row, "company", "companyName", "organization"),
          submissionMessage(row),
          rowStr(row, "subject", "sourcePath", "channel", "preferredDate"),
          rowStr(row, "kind", "type", "status", "source", "pillar", "classifiedListingSlug"),
          JSON.stringify(row.payload ?? row.data ?? "")
        );
      }),
    [rows, search, kindFilter, statusFilter, pillarFilter]
  );

  const kindLabel = (kind: string) =>
    SUBMISSION_KIND_KEYS[kind] ? t(SUBMISSION_KIND_KEYS[kind]) : kind || "—";
  const statusLabel = (status: string) =>
    SUBMISSION_STATUS_KEYS[status] ? t(SUBMISSION_STATUS_KEYS[status]) : status || "—";
  const pillarLabel = (pillar: string) =>
    pillar === "tech"
      ? t("mer.merPlatform.pillarTech")
      : pillar === "market"
        ? t("mer.merPlatform.pillarMarket")
        : pillar === "platform"
          ? t("mer.merPlatform.pillarPlatform")
          : pillar || "—";

  const openDetail = (row: PlatformRow) => {
    setDetail(row);
    setDetailStatus(rowStr(row, "status") || "new");
    setDetailNote(submissionNote(row));
    setDetailError(null);
  };

  const saveDetail = async () => {
    if (!detail) return;
    setBusy(true);
    setDetailError(null);
    try {
      await platformUpdate(orgId, "mer-platform", `/submissions/${detail.id}`, {
        status: detailStatus,
        note: detailNote,
      });
      setDetail(null);
      setNotice(t("mer.merPlatform.submissionUpdated"));
      await load();
    } catch (e) {
      setDetailError(errText(e, t("mer.merPlatform.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const csv = await merPlatformSubmissionsCsv(orgId);
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" })
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "mer-platform-submissions.csv";
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice(t("mer.merPlatform.exportedCsv"));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.merPlatform.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  const detailFieldLabel = (key: string): string => {
    const keys: Record<string, string> = {
      kind: "mer.merPlatform.submissionKind",
      type: "mer.merPlatform.submissionKind",
      status: "mer.platform.status",
      name: "mer.merPlatform.customer",
      fullName: "mer.merPlatform.customer",
      customerName: "mer.merPlatform.customer",
      phone: "mer.merPlatform.phone",
      phoneNumber: "mer.merPlatform.phone",
      email: "mer.merPlatform.email",
      company: "mer.merPlatform.company",
      companyName: "mer.merPlatform.company",
      message: "mer.merPlatform.message",
      content: "mer.merPlatform.message",
      source: "mer.merPlatform.source",
      subject: "mer.merPlatform.subject",
      preferredDate: "mer.merPlatform.preferredDate",
      preferredTime: "mer.merPlatform.preferredTime",
      channel: "mer.merPlatform.channel",
      sourcePath: "mer.merPlatform.sourcePath",
      history: "mer.merPlatform.history",
      locale: "mer.platform.language",
      createdAt: "mer.merPlatform.receivedAt",
      updatedAt: "mer.platform.updated",
      note: "mer.merPlatform.adminNote",
      adminNote: "mer.merPlatform.adminNote",
      internalNote: "mer.merPlatform.adminNote",
      pillar: "mer.merPlatform.submissionPillar",
      crmLeadId: "mer.merPlatform.crmLead",
      crmCustomerId: "mer.merPlatform.crmCustomer",
      classifiedListingId: "mer.merPlatform.classifiedListing",
      classifiedListingSlug: "mer.merPlatform.classifiedListing",
    };
    return keys[key] ? t(keys[key]) : key;
  };

  const detailValue = (key: string, value: unknown): string => {
    if (value === null || value === undefined || value === "") return "—";
    if ((key === "createdAt" || key === "updatedAt") && typeof value === "number") {
      return fmtTime(value);
    }
    if (key === "kind" || key === "type") return kindLabel(String(value));
    if (key === "status") return statusLabel(String(value));
    if (key === "pillar") return pillarLabel(String(value));
    if (typeof value === "boolean") {
      return value ? t("mer.platform.yes") : t("mer.platform.no");
    }
    if (key === "history" && Array.isArray(value)) {
      return value
        .map(entry => {
          const e = entry as PlatformRow;
          const move =
            e.from || e.to
              ? ` ${e.from ? historyStatusLabel(t, String(e.from)) : ""} → ${e.to ? historyStatusLabel(t, String(e.to)) : ""}`
              : "";
          const note = e.note
            ? ` — ${normalizeLegacySystemText(t, String(e.note))}`
            : "";
          const action = localizeHistorySummary(t, {
            summary: typeof e.summary === "string" ? e.summary : "",
            action: typeof e.action === "string" ? e.action : "",
          });
          return `${fmtTime(Number(e.at) || null)} · ${action}${move}${note}`;
        })
        .join("\n");
    }
    if (typeof value === "object") {
      // Nested payload (order items, listing fields...) as readable
      // "Label: value" lines instead of raw JSON.
      const lines: string[] = [];
      const walk = (node: unknown, prefix: string) => {
        if (node === null || node === undefined || node === "") return;
        if (Array.isArray(node)) {
          node.forEach((entry, index) =>
            walk(entry, prefix ? `${prefix} ${index + 1}` : `${index + 1}`)
          );
          return;
        }
        if (typeof node === "object") {
          for (const [childKey, child] of Object.entries(
            node as Record<string, unknown>
          )) {
            if (
              ["id", "tenantId", "orgId", "actorId"].includes(childKey) ||
              (typeof child === "string" && containsTechnicalText(child))
            ) {
              continue;
            }
            walk(child, prefix ? `${prefix} · ${detailFieldLabel(childKey)}` : detailFieldLabel(childKey));
          }
          return;
        }
        lines.push(
          `${prefix}: ${typeof node === "boolean" ? (node ? t("mer.platform.yes") : t("mer.platform.no")) : String(node)}`
        );
      };
      walk(value, "");
      return lines.join("\n") || "—";
    }
    const text = String(value);
    return containsTechnicalText(text)
      ? normalizeLegacySystemText(t, text)
      : text;
  };

  return (
    <React.Fragment>
      <BreadCrumb title={t("mer.merPlatform.inbox")} pageTitle={t("mer.merPlatform.title")} />
      <ErrorNotice error={error} />
      {notice && <Alert color="success" className="py-2">{notice}</Alert>}
      {orgId === DEMO_ORG_ID ? (
        <Alert color="warning" className="py-2">
          {t("mer.merPlatform.inboxDemoOrg")}
        </Alert>
      ) : siteKey !== null && (siteKey !== "mercms" || sitePublished === false) ? (
        <Alert color="warning" className="py-2">
          {t("mer.merPlatform.inboxWrongOrg", { siteKey })}
        </Alert>
      ) : null}

      <Row className="g-3 mb-3">
        {(
          [
            [t("mer.merPlatform.newSubmissions"), rows.filter(r => r.status === "new").length],
            [t("mer.merPlatform.statusContacted"), rows.filter(r => r.status === "contacted").length],
            [t("mer.merPlatform.totalSubmissions"), rows.length],
          ] as [string, number][]
        ).map(([label, value]) => (
          <Col xl={4} md={6} sm={6} key={label} className="d-flex">
            <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
              <CardBody>
                <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={label}>{label}</p>
                <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">{value}</h4>
                <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>

      <Card>
        <CardHeader>
          <Row className="g-2 align-items-end">
            <Col md={4}>
              <Label htmlFor="mp-inbox-search">{t("mer.merPlatform.searchSubmissions")}</Label>
              <Input
                id="mp-inbox-search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t("mer.merPlatform.searchSubmissions")}
              />
            </Col>
            <Col md={2}>
              <Label htmlFor="mp-inbox-kind">{t("mer.merPlatform.submissionKind")}</Label>
              <Input
                id="mp-inbox-kind"
                type="select"
                value={kindFilter}
                onChange={e => setKindFilter(e.target.value)}
              >
                <option value="">{t("mer.merPlatform.allKinds")}</option>
                {kinds.map(kind => (
                  <option key={kind} value={kind}>{kindLabel(kind)}</option>
                ))}
              </Input>
            </Col>
            <Col md={2}>
              <Label htmlFor="mp-inbox-status">{t("mer.platform.status")}</Label>
              <Input
                id="mp-inbox-status"
                type="select"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
              >
                <option value="">{t("mer.merPlatform.allStatuses")}</option>
                {SUBMISSION_STATUSES.map(status => (
                  <option key={status} value={status}>{statusLabel(status)}</option>
                ))}
              </Input>
            </Col>
            <Col md={2}>
              <Label htmlFor="mp-inbox-pillar">{t("mer.merPlatform.submissionPillar")}</Label>
              <Input
                id="mp-inbox-pillar"
                type="select"
                value={pillarFilter}
                onChange={e => setPillarFilter(e.target.value)}
              >
                <option value="">{t("mer.merPlatform.allPillars")}</option>
                <option value="platform">{t("mer.merPlatform.pillarPlatform")}</option>
                <option value="tech">{t("mer.merPlatform.pillarTech")}</option>
                <option value="market">{t("mer.merPlatform.pillarMarket")}</option>
              </Input>
            </Col>
            <Col md={2} className="d-flex flex-wrap gap-2 justify-content-md-end">
              <Button color="light" disabled={loading} onClick={() => void load()}>
                <i className="ri-refresh-line align-bottom me-1"></i>
                {t("mer.platform.reload")}
              </Button>
              <Button color="primary" disabled={busy} onClick={() => void exportCsv()}>
                <i className="ri-download-2-line align-bottom me-1"></i>
                {t("mer.merPlatform.exportCsv")}
              </Button>
            </Col>
          </Row>
        </CardHeader>
        <CardBody>
          <Table className="align-middle mb-0" responsive hover>
            <thead>
              <tr>
                <th>{t("mer.merPlatform.receivedAt")}</th>
                <th>{t("mer.merPlatform.customer")}</th>
                <th>{t("mer.merPlatform.phone")} / {t("mer.merPlatform.email")}</th>
                <th>{t("mer.merPlatform.submissionKind")}</th>
                <th>{t("mer.merPlatform.submissionPillar")}</th>
                <th>{t("mer.merPlatform.message")}</th>
                <th>{t("mer.platform.status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-muted">
                    {loading ? t("mer.merPlatform.loading") : t("mer.merPlatform.emptyInbox")}
                  </td>
                </tr>
              ) : (
                filtered.map(row => {
                  const phone = submissionPhone(row);
                  const email = rowStr(row, "email");
                  const status = rowStr(row, "status");
                  return (
                    <tr key={String(row.id ?? JSON.stringify(row))}>
                      <td>{fmtTime(Number(row.createdAt) || null)}</td>
                      <td>
                        <span className="fw-medium">{submissionName(row) || "—"}</span>
                        {rowStr(row, "company", "companyName", "organization") && (
                          <div className="text-muted fs-12">
                            {rowStr(row, "company", "companyName", "organization")}
                          </div>
                        )}
                      </td>
                      <td>
                        {phone && <div>{phone}</div>}
                        {email && <div className="text-muted fs-12">{email}</div>}
                        {phone && (
                          <div className="d-flex gap-2 mt-1">
                            <a href={`tel:${phone.replace(/[\s.-]/g, "")}`}>
                              <i className="ri-phone-line align-bottom me-1"></i>
                              {t("mer.merPlatform.callCustomer")}
                            </a>
                            <a href={zaloHref(phone)} target="_blank" rel="noreferrer">
                              <i className="ri-chat-3-line align-bottom me-1"></i>
                              {t("mer.merPlatform.chatZalo")}
                            </a>
                          </div>
                        )}
                      </td>
                      <td>{kindLabel(rowStr(row, "kind", "type"))}</td>
                      <td>{pillarLabel(rowStr(row, "pillar"))}</td>
                      <td>
                        <span className="d-inline-block text-truncate" style={{ maxWidth: 320 }}>
                          {rowStr(row, "subject") || submissionMessage(row) || "—"}
                        </span>
                      </td>
                      <td>
                        <Badge color={SUBMISSION_STATUS_COLORS[status] ?? "secondary"}>
                          {statusLabel(status)}
                        </Badge>
                      </td>
                      <td className="text-end">
                        <Button color="light" size="sm" onClick={() => openDetail(row)}>
                          <i className="ri-eye-line align-bottom me-1"></i>
                          {t("mer.platform.viewDetails")}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>
        </CardBody>
      </Card>

      <EntityPage isOpen={!!detail} title={<>{t("mer.merPlatform.submissionDetail")}
          {detail && submissionName(detail) ? ` — ${submissionName(detail)}` : ""}</>} mode="view" entityId={detail?.id ? String(detail.id) : undefined} onClose={() => setDetail(null)} footer={<>
          <Button color="light" disabled={busy} onClick={() => setDetail(null)}>
            {t("mer.merPlatform.close")}
          </Button>
          <WriteButton permission="mer-platform.manage" color="primary" disabled={busy} onClick={() => void saveDetail()}>
            <i className="ri-save-line align-bottom me-1"></i>
            {t("mer.merPlatform.saveSubmission")}
          </WriteButton>

      </>}>
          <ErrorNotice error={detailError} />
          {detail && (
            <React.Fragment>
              <Table className="align-middle" responsive>
                <tbody>
                  {Object.entries(detail)
                    .filter(
                      ([key, value]) =>
                        ![
                          "id",
                          "tenantId",
                          "orgId",
                          "actorId",
                          "crmLeadId",
                          "crmCustomerId",
                          "classifiedListingId",
                        ].includes(key) &&
                        !(
                          typeof value === "string" &&
                          containsTechnicalText(value) &&
                          normalizeLegacySystemText(t, value) === value
                        )
                    )
                    .map(([key, value]) => (
                      <tr key={key}>
                        <th style={{ width: 220 }}>{detailFieldLabel(key)}</th>
                        <td style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                          {detailValue(key, value)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </Table>
              <RelatedActions
                actions={[
                  ...(rowStr(detail, "crmLeadId")
                    ? [
                        {
                          label: t("mer.shared.crmLeads"),
                          href: `/modules/customer-crm/leads?q=${encodeURIComponent(submissionPhone(detail) || rowStr(detail, "crmLeadId"))}`,
                          icon: "ri-user-search-line",
                        },
                      ]
                    : []),
                  ...(rowStr(detail, "classifiedListingSlug")
                    ? [
                        {
                          label: t("mer.shared.classifieds"),
                          href: `/modules/classifieds/listings?q=${encodeURIComponent(rowStr(detail, "classifiedListingSlug"))}`,
                          icon: "ri-megaphone-line",
                        },
                        {
                          label: "MER Market",
                          href: `https://mercms.shop/mer-market/rao-vat/${rowStr(detail, "classifiedListingSlug")}`,
                          icon: "ri-external-link-line",
                          external: true,
                        },
                      ]
                    : []),
                  {
                    label: t("mer.shared.orders"),
                    href: `/modules/commerce-orders/orders?q=${encodeURIComponent(submissionPhone(detail))}`,
                    icon: "ri-shopping-bag-line",
                  },
                  {
                    label: t("mer.platform.openCatalog"),
                    href: "/modules/catalog/products",
                    icon: "ri-archive-line",
                  },
                ]}
              />
              {submissionPhone(detail) && (
                <div className="d-flex flex-wrap gap-2 mb-3">
                  <Button
                    color="success"
                    tag="a"
                    href={`tel:${submissionPhone(detail).replace(/[\s.-]/g, "")}`}
                  >
                    <i className="ri-phone-line align-bottom me-1"></i>
                    {t("mer.merPlatform.callCustomer")} {submissionPhone(detail)}
                  </Button>
                  <Button
                    color="primary"
                    tag="a"
                    href={zaloHref(submissionPhone(detail))}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <i className="ri-chat-3-line align-bottom me-1"></i>
                    {t("mer.merPlatform.chatZalo")}
                  </Button>
                  {rowStr(detail, "email") && (
                    <Button color="light" tag="a" href={`mailto:${rowStr(detail, "email")}`}>
                      <i className="ri-mail-line align-bottom me-1"></i>
                      {t("mer.merPlatform.sendEmail")}
                    </Button>
                  )}
                </div>
              )}
              <Row>
                <Col md={4}>
                  <div className="mb-3">
                    <Label htmlFor="mp-submission-status">{t("mer.platform.status")}</Label>
                    <Input
                      id="mp-submission-status"
                      type="select"
                      value={detailStatus}
                      onChange={e => setDetailStatus(e.target.value)}
                    >
                      {(SUBMISSION_TRANSITIONS[rowStr(detail, "status")] ??
                        [...SUBMISSION_STATUSES]
                      ).map(status => (
                        <option key={status} value={status}>{statusLabel(status)}</option>
                      ))}
                    </Input>
                  </div>
                </Col>
                <Col md={8}>
                  <div className="mb-3">
                    <Label htmlFor="mp-submission-note">{t("mer.merPlatform.adminNote")}</Label>
                    <Input
                      id="mp-submission-note"
                      type="textarea"
                      rows={3}
                      value={detailNote}
                      onChange={e => setDetailNote(e.target.value)}
                      placeholder={t("mer.merPlatform.adminNotePlaceholder")}
                    />
                  </div>
                </Col>
              </Row>
            </React.Fragment>
          )}

      </EntityPage>
    </React.Fragment>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Image library: upload an image file (sent as a data URL), preview
// grid with vi/en alt text, copy the public URL for article covers
// and settings, delete. Mutations surface the API error as-is
// (read-only demo is enforced by the backend).
// ─────────────────────────────────────────────────────────────────────────────

const MEDIA_MAX_BYTES = 2 * 1024 * 1024;
const MEDIA_MIMES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

// List rows carry publicPath relative to the API version root
// (bytes are served by the public media route); resolve it against
// the API base so previews and copied cover URLs actually load.
const mediaUrl = (row: PlatformRow) => {
  const publicPath = rowStr(row, "publicPath");
  if (publicPath) return `${MER_API_URL.replace(/\/$/, "")}${publicPath}`;
  return rowStr(row, "publicUrl", "url", "dataUrl");
};
const mediaName = (row: PlatformRow) =>
  rowStr(row, "filename", "fileName", "name", "altVi", "altEn");

function MediaSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [rows, setRows] = useState<PlatformRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [file, setFile] = useState<{ fileName: string; mimeType: string; dataUrl: string } | null>(null);
  const [altVi, setAltVi] = useState("");
  const [altEn, setAltEn] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleteRow, setDeleteRow] = useState<PlatformRow | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const data = await platformList(orgId, "mer-platform", "/media");
      const stamp = (row: PlatformRow) =>
        Number(row.createdAt ?? row.updatedAt ?? 0);
      setRows([...data].sort((a, b) => stamp(b) - stamp(a)));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.merPlatform.loadMediaFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      rows.filter(row =>
        matchesSearch(
          search,
          mediaName(row),
          rowStr(row, "altVi"),
          rowStr(row, "altEn"),
          mediaUrl(row)
        )
      ),
    [rows, search]
  );

  const onFile = (selected: File | undefined) => {
    setNotice(null);
    if (!selected) {
      setFile(null);
      return;
    }
    if (!MEDIA_MIMES.includes(selected.type)) {
      setError(t("mer.merPlatform.invalidImage"));
      setFile(null);
      return;
    }
    if (selected.size > MEDIA_MAX_BYTES) {
      setError(t("mer.merPlatform.imageTooLarge"));
      setFile(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFile({
        fileName: selected.name,
        mimeType: selected.type,
        dataUrl: String(reader.result ?? ""),
      });
      setError(null);
    };
    reader.onerror = () => setError(t("mer.merPlatform.invalidImage"));
    reader.readAsDataURL(selected);
  };

  const upload = async () => {
    if (!file) return;
    setBusy(true);
    setNotice(null);
    try {
      await platformCreate(orgId, "mer-platform", "/media", {
        filename: file.fileName,
        dataUrl: file.dataUrl,
        altVi,
        altEn,
      });
      setFile(null);
      setAltVi("");
      setAltEn("");
      setNotice(t("mer.merPlatform.mediaUploaded"));
      setError(null);
      await load();
    } catch (e) {
      setError(errText(e, t("mer.merPlatform.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  const copyUrl = async (row: PlatformRow) => {
    const raw = mediaUrl(row);
    if (!raw) return;
    const absolute = raw.startsWith("data:")
      ? raw
      : new URL(raw, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(absolute);
      setNotice(t("mer.merPlatform.urlCopied"));
      setError(null);
    } catch {
      setError(t("mer.merPlatform.copyFailed"));
    }
  };

  const remove = async (row: PlatformRow) => {
    setBusy(true);
    setNotice(null);
    try {
      await platformDelete(orgId, "mer-platform", `/media/${row.id}`);
      setNotice(t("mer.merPlatform.mediaDeleted"));
      setError(null);
      await load();
    } catch (e) {
      setError(errText(e, t("mer.merPlatform.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <EntityPage
        isOpen={deleteRow !== null}
        title={
          deleteRow
            ? t("mer.merPlatform.deleteMediaConfirm", {
                v0: mediaName(deleteRow),
              })
            : ""
        }
        mode="delete"
        entityId={deleteRow?.id ? String(deleteRow.id) : undefined}
        onClose={() => setDeleteRow(null)}
        footer={
          <>
            <Button
              color="light"
              disabled={busy}
              onClick={() => setDeleteRow(null)}
            >
              {t("mer.common.cancel")}
            </Button>
            <Button
              color="danger"
              disabled={busy}
              onClick={() => {
                const row = deleteRow;
                if (!row) return;
                setDeleteRow(null);
                void remove(row);
              }}
            >
              {t("mer.common.delete")}
            </Button>
          </>
        }
      >
        {deleteRow && (
          <p className="mb-0">
            <span className="fw-medium">{mediaName(deleteRow) || "—"}</span>
            {mediaUrl(deleteRow) && (
              <span className="text-muted d-block text-break">
                {mediaUrl(deleteRow)}
              </span>
            )}
          </p>
        )}
      </EntityPage>
      <BreadCrumb title={t("mer.merPlatform.media")} pageTitle={t("mer.merPlatform.title")} />
      <ErrorNotice error={error} />
      {notice && <Alert color="success" className="py-2">{notice}</Alert>}

      <Card>
        <CardHeader>
          <h5 className="card-title mb-0">{t("mer.merPlatform.uploadImage")}</h5>
        </CardHeader>
        <CardBody>
          <p className="text-muted">{t("mer.merPlatform.useAsCoverHelp")}</p>
          <Row className="g-2 align-items-end">
            <Col md={4}>
              <Label htmlFor="mp-media-file">{t("mer.merPlatform.chooseImage")}</Label>
              <Input
                id="mp-media-file"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={e => onFile(e.target.files?.[0])}
              />
              {file && (
                <div className="text-muted fs-12 mt-1 text-truncate">{file.fileName}</div>
              )}
            </Col>
            <Col md={3}>
              <Label htmlFor="mp-media-alt-vi">{t("mer.merPlatform.altVi")}</Label>
              <Input
                id="mp-media-alt-vi"
                value={altVi}
                onChange={e => setAltVi(e.target.value)}
              />
            </Col>
            <Col md={3}>
              <Label htmlFor="mp-media-alt-en">{t("mer.merPlatform.altEn")}</Label>
              <Input
                id="mp-media-alt-en"
                value={altEn}
                onChange={e => setAltEn(e.target.value)}
              />
            </Col>
            <Col md={2}>
              <WriteButton permission="mer-platform.manage" color="primary" disabled={busy || !file} onClick={() => void upload()}>
                <i className="ri-upload-cloud-2-line align-bottom me-1"></i>
                {t("mer.merPlatform.upload")}
              </WriteButton>
            </Col>
          </Row>
          {file && (
            <div className="mt-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={file.dataUrl}
                alt={altVi || file.fileName}
                style={{ maxHeight: 180, maxWidth: "100%", objectFit: "contain" }}
                className="rounded border"
              />
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <Row className="g-2 align-items-end">
            <Col md={6}>
              <Label htmlFor="mp-media-search">{t("mer.merPlatform.searchMedia")}</Label>
              <Input
                id="mp-media-search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t("mer.merPlatform.searchMedia")}
              />
            </Col>
            <Col md={6} className="d-flex justify-content-md-end">
              <Button color="light" disabled={loading} onClick={() => void load()}>
                <i className="ri-refresh-line align-bottom me-1"></i>
                {t("mer.platform.reload")}
              </Button>
            </Col>
          </Row>
        </CardHeader>
        <CardBody>
          {filtered.length === 0 ? (
            <p className="text-muted mb-0">
              {loading ? t("mer.merPlatform.loading") : t("mer.merPlatform.emptyMedia")}
            </p>
          ) : (
            <Row>
              {filtered.map(row => (
                <Col xl={3} md={4} sm={6} key={String(row.id ?? mediaUrl(row))}>
                  <Card className="card-animate">
                    {mediaUrl(row) && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={mediaUrl(row)}
                        alt={rowStr(row, "altVi", "altEn") || mediaName(row)}
                        style={{ height: 180, width: "100%", objectFit: "cover" }}
                        className="card-img-top"
                      />
                    )}
                    <CardBody>
                      <p className="fw-medium text-truncate mb-1" title={mediaName(row)}>
                        {mediaName(row) || "—"}
                      </p>
                      {rowStr(row, "altVi") && (
                        <p className="text-muted fs-12 text-truncate mb-1">{rowStr(row, "altVi")}</p>
                      )}
                      {rowStr(row, "altEn") && (
                        <p className="text-muted fs-12 text-truncate mb-2">{rowStr(row, "altEn")}</p>
                      )}
                      <p className="text-muted fs-12 text-truncate mb-2" title={mediaUrl(row)}>
                        {mediaUrl(row)}
                      </p>
                      <div className="d-flex flex-wrap gap-2">
                        <Button color="primary" size="sm" onClick={() => void copyUrl(row)}>
                          <i className="ri-file-copy-line align-bottom me-1"></i>
                          {t("mer.merPlatform.copyUrl")}
                        </Button>
                        <WriteButton permission="mer-platform.manage"
                          color="danger"
                          size="sm"
                          disabled={busy}
                          onClick={() => setDeleteRow(row)}
                        >
                          <i className="ri-delete-bin-line align-bottom me-1"></i>
                          {t("mer.platform.delete")}
                        </WriteButton>
                      </div>
                    </CardBody>
                  </Card>
                </Col>
              ))}
            </Row>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

export default function MerPlatformSection({ section }: { section: string }) {
  // Subscribe to language changes so the config factories below
  // rebuild their labels when the admin language switches.
  useTranslation();
  if (section === "inbox") {
    return <InboxSection />;
  }
  if (section === "media") {
    return <MediaSection />;
  }
  if (section === "articles") {
    return <PlatformCrudView config={merPlatformSections().articles} />;
  }
  if (section === "site-copy") {
    return <SiteCopySection />;
  }
  if (section === "tech-products") {
    return <TechProductsMovedSection />;
  }
  if (
    section === "food-items" ||
    section === "classified-listings" ||
    section === "food-orders" ||
    section === "delivery-zones"
  ) {
    return <PlatformCrudView config={merPlatformSections()[section]} />;
  }
  return <DashboardSettingsSection section={section} />;
}

/**
 * CATALOG-FIX-2012: MER Tech products live in the catalog (variants,
 * inventory, price, SEO). This screen no longer writes CMS
 * tech-product rows; it links to the catalog and can re-run the
 * idempotent legacy migration with its conflict report.
 */
function TechProductsMovedSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const migrate = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const report = await merPost<{
        created?: string[];
        updated?: string[];
        conflicts?: unknown[];
      }>(`/orgs/${orgId}/mer-platform/tech-products/migrate`, {});
      setNotice(
        t("mer.platform.migrateDone", {
          created: report.created?.length ?? 0,
          updated: report.updated?.length ?? 0,
          conflicts: report.conflicts?.length ?? 0,
        })
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={t("mer.platform.techProductsMoved")}
          pageTitle="MER Platform"
          trail={[
            { label: "MER Platform", href: "/modules/mer-platform/dashboard" },
            {
              label: t("mer.catalog.warehouseProducts"),
              href: "/modules/catalog/products",
            },
          ]}
        />
        <OrgSiteHeader orgId={orgId} />
        <RelatedActions
          actions={[
            {
              label: t("mer.platform.openCatalog"),
              href: "/modules/catalog/products",
              icon: "ri-archive-line",
            },
            {
              label: t("mer.catalog.categories"),
              href: "/modules/catalog/categories",
              icon: "ri-folder-line",
            },
            {
              label: t("mer.catalog.inventory"),
              href: "/modules/catalog-inventory/balances",
              icon: "ri-inbox-archive-line",
            },
          ]}
        />
        <ErrorNotice error={error} />
        <SuccessNotice message={notice} />
        <Card>
          <CardBody>
            <Alert color="info" className="mb-3">
              {t("mer.platform.techProductsMovedHint")}
            </Alert>
            <div className="d-flex gap-2 flex-wrap">
              <a href="/modules/catalog/products" className="btn btn-primary">
                <i className="ri-archive-line me-1" aria-hidden="true" />
                {t("mer.platform.openCatalog")}
              </a>
              <WriteButton
                permission="mer-platform.manage"
                color="light"
                disabled={busy}
                onClick={() => void migrate()}
              >
                <i className="ri-exchange-line me-1" aria-hidden="true" />
                {t("mer.platform.migrateTechProducts")}
              </WriteButton>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
