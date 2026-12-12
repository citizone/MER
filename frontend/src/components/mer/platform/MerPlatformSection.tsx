"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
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
import { useTranslation } from "react-i18next";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, fmtTime, useOrgId } from "@/components/mer/shared";
import { getDefaultOrgId } from "@/lib/mer/auth";
import { merGet, merPost, merPut } from "@/lib/mer/api";
import PlatformCrudView from "./PlatformCrudView";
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
  recentHistory: { id: string; summary: string; action: string; createdAt: number }[];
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

export default function MerPlatformSection({ section }: { section: string }) {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [draft, setDraft] = useState<Doc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      const [dash, settings] = await Promise.all([
        merGet<Dashboard>(`/orgs/${orgId}/mer-platform/dashboard`),
        merGet<{ draft: Doc }>(`/orgs/${orgId}/mer-platform/settings`),
      ]);
      setDashboard(dash);
      setDraft(settings.draft);
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.merPlatform.loadFailed")));
    }
  }, [orgId, t]);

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

  const totalItems = dashboard
    ? Object.values(dashboard.itemCounts).reduce((sum, n) => sum + n, 0)
    : 0;
  const kpis: [string, string | number][] = dashboard
    ? [
        [t("mer.merPlatform.totalItems"), totalItems],
        [t("mer.merPlatform.publishedItems"), dashboard.statusCounts.published ?? 0],
        [t("mer.merPlatform.draftItems"), dashboard.statusCounts.draft ?? 0],
        [t("mer.merPlatform.archivedItems"), dashboard.statusCounts.archived ?? 0],
        [
          t("mer.merPlatform.publishedVersion"),
          dashboard.settingsPublished ? `v${dashboard.publishedVersion}` : t("mer.merPlatform.notPublished"),
        ],
      ]
    : [];

  return (
    <React.Fragment>
      <BreadCrumb title={t("mer.merPlatform.title")} pageTitle={t("mer.merPlatform.dashboard")} />
      <ErrorNotice error={error} />
      {notice && <Alert color="success" className="py-2">{notice}</Alert>}
      {dashboard?.hasUnpublishedChanges && (
        <Alert color="warning" className="py-2">{t("mer.merPlatform.unpublishedChanges")}</Alert>
      )}

      <Row>
        {kpis.map(([label, value]) => (
          <Col xl={2} md={4} sm={6} key={label}>
            <Card className="card-animate">
              <CardBody>
                <p className="text-uppercase fw-medium text-muted text-truncate fs-13 mb-2">{label}</p>
                <h4 className="fs-22 fw-semibold mb-0">{value}</h4>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>

      {dashboard && section === "dashboard" && (
        <Card>
          <CardHeader>
            <h5 className="card-title mb-0">
              {dashboard.siteKey} · {dashboard.domain}
              {dashboard.publishedAt ? ` · ${fmtTime(dashboard.publishedAt)}` : ""}
            </h5>
          </CardHeader>
          <CardBody>
            {dashboard.recentHistory.length === 0 ? (
              <p className="text-muted mb-0">{t("mer.merPlatform.emptyHistory")}</p>
            ) : (
              <Table className="align-middle mb-0" responsive>
                <thead>
                  <tr>
                    <th>{t("mer.merPlatform.historySummary")}</th>
                    <th>{t("mer.merPlatform.historyTime")}</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.recentHistory.map(row => (
                    <tr key={row.id}>
                      <td>{row.summary}</td>
                      <td>{fmtTime(row.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardBody>
        </Card>
      )}

      {draft && section === "settings" && (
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

      <div className="d-flex flex-wrap gap-2 mb-4">
        <Button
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
        </Button>
        <Button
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
        </Button>
        <Button
          color="light"
          disabled={busy}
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
        </Button>
        <Button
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
        </Button>
      </div>
    </React.Fragment>
  );
}
