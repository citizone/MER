"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  ListGroup,
  ListGroupItem,
  Row,
  Spinner,
} from "reactstrap";
import { getStoredSession } from "@/lib/mer/api";
import {
  loadOnboardingChecklist,
  onboardingOrgId,
  syncOnboardingProgress,
  type OnboardingChecklist as Checklist,
  type OnboardingStep,
} from "@/lib/mer/onboarding";
import { useTranslation } from "react-i18next";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// Onboarding checklist card (UX-07 / UX-07-T1 / UX-07-T2 / UX-NC02).
//
// Completion is derived from the owning modules on every load; the
// resume point is persisted per user so leaving mid-flow and coming
// back lands on the same unfinished step. Steps the caller cannot
// perform show "needs an administrator" instead of a dead link. The card
// hides itself once every flow is complete (unless `alwaysShow`).
const STATUS_BADGE: Record<
  OnboardingStep["status"],
  { color: string; label: string }
> = {
  done: { color: "success", label: "mer.onboarding.done" },
  pending: { color: "warning", label: "mer.onboarding.notDoneYet" },
  "needs-admin": { color: "secondary", label: "mer.onboarding.needsAnAdministrator" },
  unknown: { color: "danger", label: "mer.onboarding.notCheckedYet" },
};

export default function OnboardingChecklist({
  alwaysShow = false,
}: {
  alwaysShow?: boolean;
}) {
  const { t } = useTranslation();
  // lib/mer/onboarding carries user-facing text as locale keys,
  // optionally "key|{json values}"; resolve them here. Plain values
  // (account codes, batch numbers) pass through unchanged.
  const tx = (value: string): string => {
    if (!value.startsWith("mer.")) return value;
    const sep = value.indexOf("|");
    const key = sep === -1 ? value : value.slice(0, sep);
    const raw = sep === -1 ? "" : value.slice(sep + 1);
    if (!raw) return t(key);
    try {
      const params = JSON.parse(raw) as Record<string, unknown>;
      for (const name of Object.keys(params)) {
        const param = params[name];
        if (typeof param === "string" && param.startsWith("mer.")) {
          params[name] = tx(param);
        }
      }
      return t(key, params);
    } catch {
      return t(key);
    }
  };
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncErrors, setSyncErrors] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const orgId = onboardingOrgId();
      const permissions = getStoredSession()?.permissions as
        string[] | undefined;
      const result = await loadOnboardingChecklist(orgId, permissions);
      setChecklist(result);
      // Persist the resume point (next unfinished step per flow).
      setSyncErrors(await syncOnboardingProgress(orgId, result));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !checklist) {
    return (
      <Card className="mb-3">
        <CardBody className="d-flex align-items-center gap-2 text-muted">
          <Spinner size="sm" />  {t("mer.onboarding.checkingSetupProgress")}
        </CardBody>
      </Card>
    );
  }
  if (!checklist) return null;

  const allDone = checklist.flows.every(flow => flow.nextStep === null);
  if (allDone && !alwaysShow) return null;

  const errors = [...checklist.errors, ...syncErrors];

  return (
    <Card className="mb-3">
      <CardBody>
        <div className="d-flex align-items-center justify-content-between mb-2">
          <h5 className="card-title mb-0">{t("mer.onboarding.setupGuide")}</h5>
          <Button color="light" size="sm" onClick={() => void load()}>
            
            {t("mer.onboarding.checkAgain")}
          </Button>
        </div>
        <p className="text-muted fs-13">
          
          {t("mer.onboarding.eachStepSStatusIsReadFrom")}
        </p>
        {allDone && (
          <Alert color="success" className="py-2">
            
            {t("mer.onboarding.allThreeSetupCatalogImportAndFirst")}
          </Alert>
        )}
        {errors.length > 0 && (
          <Alert color="warning" className="py-2">
            
            {t("mer.onboarding.someStepsCouldNotBeCheckedOr")}{" "}
            {errors.map(tx).join(" · ")}
          </Alert>
        )}
        <Row>
          {checklist.flows.map(flow => (
            <Col key={flow.flowId} lg={4} className="mb-3">
              <h6 className="mb-2">{tx(flow.title)}</h6>
              <ListGroup flush>
                {flow.steps.map(step => {
                  const badge = STATUS_BADGE[step.status];
                  const isNext = flow.nextStep?.code === step.code;
                  const blocked =
                    step.status === "needs-admin" || step.canAct === false;
                  return (
                    <ListGroupItem
                      key={step.code}
                      className={isNext ? "bg-light" : undefined}
                    >
                      <div className="d-flex align-items-start justify-content-between gap-2">
                        <div>
                          <div className="fw-medium fs-13">{tx(step.title)}</div>
                          <div className="text-muted fs-12">
                            {tx(step.description)}
                            {step.detail ? ` · ${tx(step.detail)}` : ""}
                          </div>
                          {isNext && (
                            <div className="fs-12 mt-1">{tx(step.guidance)}</div>
                          )}
                          {isNext && blocked && (
                            <div className="text-muted fs-12 mt-1">
                              
                              {t("mer.onboarding.thisStepNeedsAnAdministrator")}
                            </div>
                          )}
                          {isNext && !blocked && step.status !== "done" && (
                            <Link
                              href={step.href}
                              className="btn btn-sm btn-primary mt-2"
                            >
                              
                              {t("mer.onboarding.doThisStep")}
                            </Link>
                          )}
                        </div>
                        <Badge color={badge.color}>{t(badge.label)}</Badge>
                      </div>
                    </ListGroupItem>
                  );
                })}
              </ListGroup>
              {flow.savedProgress && flow.nextStep && (
                <p className="text-muted fs-12 mt-2 mb-0">
                  
                  {t("mer.onboarding.resumingFromStep")} {tx(flow.nextStep.title)}.
                </p>
              )}
            </Col>
          ))}
        </Row>
      </CardBody>
    </Card>
  );
}
