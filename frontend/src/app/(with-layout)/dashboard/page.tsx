"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Collapse,
  Spinner,
} from "reactstrap";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { ceoOrgId } from "@/components/mer/ceo/api";
import { getStoredSession, userFacingErrorText } from "@/lib/mer/api";
import {
  isMoneyMetric,
  metricLabel,
  metricLabelKey,
} from "@/lib/mer/dashboardSeries";
import { loadOnboardingChecklist, onboardingOrgId } from "@/lib/mer/onboarding";
import { listAlertInstances, type AlertInstance } from "@/lib/mer/reporting";
import { enumLabel } from "@/lib/mer/systemLabels";
import { formatDecimalTrim, formatVndAmount } from "@/lib/mer/money";

// MER-017: the CEO dashboard (charts), work queue and onboarding
// checklist are lazy chunks — the dashboard shell paints first and
// each widget streams in, instead of one monolithic route bundle.
const WidgetLoading = () => (
  <div className="text-center py-4" role="status" aria-busy="true">
    <Spinner size="sm" className="me-2" />
  </div>
);
const CeoDashboard = dynamic(
  () => import("@/components/mer/ceo/CeoDashboard"),
  { loading: WidgetLoading }
);
const WorkQueueWidget = dynamic(
  () => import("@/components/mer/executive/WorkQueueWidget"),
  { loading: WidgetLoading }
);
const OnboardingChecklist = dynamic(
  () => import("@/components/mer/onboarding/OnboardingChecklist"),
  { loading: WidgetLoading }
);

// MER admin home — CEO dashboard first (KPI cards, revenue
// composition, revenue/orders time series, channel/store mix, cost
// structure, order summary, action queue, ratio strip; all real API
// data via components/mer/ceo), then the retained work queue and
// open-alerts widgets, and the onboarding checklist below them
// (collapsible, dismissible, auto-hidden once setup completes).
// No UUIDs, step codes or technical source strings are shown.

const numberLocale = () =>
  i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
const fmtVnd = (v: number) =>
  formatVndAmount(v, numberLocale());
const fmtNum = (v: number) => formatDecimalTrim(v, numberLocale());
const fmtMetric = (metric: string, value: number): string =>
  isMoneyMetric(metric) ? fmtVnd(value) : fmtNum(value);
const fmtTime = (ms: number): string =>
  new Date(ms).toLocaleString(numberLocale(), { hour12: false });

const SEVERITY: Record<string, { labelKey: string; color: string }> = {
  info: { labelKey: "mer.dashboard.severity.info", color: "info" },
  warning: { labelKey: "mer.dashboard.severity.warning", color: "warning" },
  critical: { labelKey: "mer.dashboard.severity.critical", color: "danger" },
};

/** Open reporting alerts, retained below the CEO dashboard. */
function OpenAlertsWidget() {
  const { t, i18n: i18nInstance } = useTranslation();
  const [alerts, setAlerts] = useState<AlertInstance[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAlertInstances(ceoOrgId(), { status: "open" }, 1, 8)
      .then(result => {
        if (cancelled) return;
        setAlerts(result.items);
        setTotal(result.total);
      })
      .catch(e => {
        if (!cancelled) {
          setError(userFacingErrorText(e, t("mer.dashboard.alertsLoadFailed")));
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18nInstance.language]);

  return (
    <Card className="mb-3">
      <CardHeader className="align-items-center d-flex">
        <h4 className="card-title mb-0 flex-grow-1">
          {t("mer.dashboard.openAlerts")}
        </h4>
        <div className="flex-shrink-0">
          <Link
            href="/modules/reporting-alerts/alerts"
            className="btn btn-soft-primary btn-sm"
          >
            {t("mer.common.viewAll")}
          </Link>
        </div>
      </CardHeader>
      <CardBody>
        {error ? (
          <Alert color="danger" className="py-2 mb-0">
            <i className="ri-error-warning-line me-1 align-middle"></i>
            {error}
          </Alert>
        ) : alerts === null ? (
          <div className="d-flex align-items-center gap-2 text-muted py-3">
            <Spinner size="sm" /> {t("mer.dashboard.loadingAlerts")}
          </div>
        ) : alerts.length === 0 ? (
          <div className="text-center text-muted py-3">
            <i className="ri-checkbox-circle-line fs-24 d-block mb-2 text-success"></i>
            <p className="mb-0">{t("mer.dashboard.noOpenAlerts")}</p>
          </div>
        ) : (
          <React.Fragment>
            {alerts.map(alert => {
              const sev = SEVERITY[alert.severity] ?? {
                labelKey: "",
                color: "secondary",
              };
              return (
                <div
                  key={alert.id}
                  className="d-flex align-items-start gap-2 py-2 border-bottom"
                >
                  <Badge
                    color={sev.color}
                    className={`bg-${sev.color}-subtle text-${sev.color}`}
                  >
                    {sev.labelKey ? t(sev.labelKey) : enumLabel(t, alert.severity)}
                  </Badge>
                  <div className="flex-grow-1 overflow-hidden">
                    <p className="mb-0 fs-13 fw-medium text-truncate">
                      {t(metricLabelKey(alert.metric), {
                        defaultValue: metricLabel(alert.metric),
                      })}
                      : {fmtMetric(alert.metric, alert.value)}
                      <span className="text-muted fw-normal">
                        {" "}
                        {t("mer.dashboard.threshold", {
                          value: fmtMetric(alert.metric, alert.limit),
                        })}
                      </span>
                    </p>
                    <p className="mb-0 fs-12 text-muted">
                      {fmtTime(alert.lastSeenAt)}
                      {alert.occurrenceCount > 1 &&
                        ` · ${t("mer.dashboard.timesCount", { value: fmtNum(alert.occurrenceCount) })}`}
                    </p>
                  </div>
                </div>
              );
            })}
            {total > alerts.length && (
              <p className="text-muted fs-12 mt-2 mb-0">
                {t("mer.dashboard.moreOpenAlerts", {
                  value: fmtNum(total - alerts.length),
                })}
              </p>
            )}
          </React.Fragment>
        )}
      </CardBody>
    </Card>
  );
}

const ONBOARDING_DISMISS_KEY = "mer-onboarding-dismissed-at";
const ONBOARDING_DISMISS_DAYS = 7;

/**
 * Onboarding checklist placement: below the business widgets,
 * collapsible and dismissible (reappears after a week while setup is
 * still incomplete), and auto-hidden once every flow is complete.
 * Completion is pre-checked read-only so no empty shell renders; the
 * checklist itself still owns progress sync.
 */
function OnboardingPlacement() {
  const { t } = useTranslation();
  const [complete, setComplete] = useState<boolean | null>(null);
  const [open, setOpen] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const at = Number(localStorage.getItem(ONBOARDING_DISMISS_KEY) ?? 0);
      if (at && Date.now() - at < ONBOARDING_DISMISS_DAYS * 86_400_000) {
        setDismissed(true);
      }
    } catch {
      // Storage unavailable: checklist simply stays visible.
    }
    let cancelled = false;
    const permissions = getStoredSession()?.permissions as string[] | undefined;
    loadOnboardingChecklist(onboardingOrgId(), permissions)
      .then(checklist => {
        if (!cancelled) {
          setComplete(checklist.flows.every(flow => flow.nextStep === null));
        }
      })
      .catch(() => {
        if (!cancelled) setComplete(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (complete !== false) return null;
  if (dismissed) {
    return (
      <div className="mb-3">
        <Button
          color="link"
          size="sm"
          className="p-0 text-muted"
          onClick={() => {
            try {
              localStorage.removeItem(ONBOARDING_DISMISS_KEY);
            } catch {
              // ignore
            }
            setDismissed(false);
          }}
        >
          <i className="ri-list-check-2 me-1 align-middle"></i>
          {t("mer.dashboard.showSetupGuide")}
        </Button>
      </div>
    );
  }
  return (
    <Card className="mb-3">
      <CardHeader className="align-items-center d-flex py-2">
        <h4 className="card-title mb-0 flex-grow-1 fs-15">
          <i className="ri-list-check-2 me-2 align-middle"></i>
          {t("mer.dashboard.setupGuide")}
        </h4>
        <div className="flex-shrink-0 d-flex gap-1">
          <Button
            color="light"
            size="sm"
            aria-expanded={open}
            onClick={() => setOpen(v => !v)}
          >
            <i
              className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} align-middle`}
            ></i>
            {open ? t("mer.dashboard.collapse") : t("mer.dashboard.expand")}
          </Button>
          <Button
            color="light"
            size="sm"
            onClick={() => {
              try {
                localStorage.setItem(
                  ONBOARDING_DISMISS_KEY,
                  String(Date.now())
                );
              } catch {
                // ignore
              }
              setDismissed(true);
            }}
          >
            <i className="ri-close-line align-middle"></i>{" "}
            {t("mer.dashboard.hide")}
          </Button>
        </div>
      </CardHeader>
      <Collapse isOpen={open}>
        <CardBody className="pb-0">
          <OnboardingChecklist />
        </CardBody>
      </Collapse>
    </Card>
  );
}

export default function DashboardPage() {
  return (
    <div className="page-content">
      <div className="container-fluid">
        {/* Page title (mer.dashboard.title) lives in the CEO header card. */}
        <CeoDashboard />
        <WorkQueueWidget />
        <OpenAlertsWidget />
        <OnboardingPlacement />
      </div>
    </div>
  );
}
