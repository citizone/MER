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
  PanelErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";
import {
  addGate,
  createRelease,
  getProgress,
  getReleaseNotes,
  listGateTemplates,
  listGates,
  listReleases,
  releaseOrgId,
  signOffGate,
  updateRelease,
  type GateTemplate,
  type Release,
  type ReleaseGate,
  type ReleaseNotes,
  type ReleaseProgress,
} from "@/lib/mer/release";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// release-progress admin screens (frontend Phase 6 — FE-15).
// Submenus (from the generated menu map): releases / gate-templates.
// A release carries quality gates instantiated from the gate
// templates; it is ready to release only when every REQUIRED gate is
// passed or waived — the progress surface computes that, and the SEO
// gate (platform-seo) is one of the templates.
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  planning: "secondary",
  "in-gates": "info",
  released: "success",
  postponed: "warning",
  pending: "secondary",
  passed: "success",
  failed: "danger",
  waived: "warning",
};

const ReleasesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(releaseOrgId);
  const [page, setPage] = useState<PageResult<Release> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [templates, setTemplates] = useState<GateTemplate[]>([]);
  const [selected, setSelected] = useState<Release | null>(null);
  const [gates, setGates] = useState<ReleaseGate[]>([]);
  const [progress, setProgress] = useState<ReleaseProgress | null>(null);
  const [notes, setNotes] = useState<ReleaseNotes | null>(null);
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ version: "", title: "", targetDate: "" });
  const [gateForm, setGateForm] = useState({ templateKey: "", evidenceRef: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listReleases(orgId, pageNum, 20));
      setTemplates(await listGateTemplates(orgId));
    } catch (e) {
      setError(errText(e, t("mer.release.couldNotLoadTheReleaseList")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (release: Release) => {
    setError(null);
    setSelected(release);
    setGates([]);
    setProgress(null);
    setNotes(null);
    setPanelErrors({});
    // Gates/progress/notes are related panels of the selected
    // release: settle independently so one failure neither blocks
    // the others nor becomes a page-wide banner.
    const { errors } = await settlePanelLoads([
      {
        key: "gates",
        load: () => listGates(orgId, release.id),
        apply: setGates,
      },
      {
        key: "progress",
        load: () => getProgress(orgId, release.id),
        apply: setProgress,
      },
      {
        key: "notes",
        load: () => getReleaseNotes(orgId, release.id),
        apply: setNotes,
      },
    ]);
    setPanelErrors(
      panelErrorTexts(errors, e =>
        errText(e, t("mer.release.couldNotOpenReleaseDetails"))
      )
    );
  };

  const signOff = async (gate: ReleaseGate, status: "passed" | "failed" | "waived") => {
    if (!selected) return;
    setError(null);
    try {
      await signOffGate(orgId, selected.id, gate.id, {
        status,
        evidenceRef: gateForm.evidenceRef || undefined,
      });
      setSuccess(t("mer.release.gateSignedValueValue", { v0: gate.gateKey, v1: status }));
      await open(selected);
    } catch (e) {
      setError(errText(e, t("mer.release.couldNotSignTheGate")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.release.createRelease")}</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.release.version")}</Label>
                <Input value={form.version} onChange={e => setForm({ ...form, version: e.target.value })} placeholder="v1.4.0" />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup>
                <Label>{t("mer.release.title")}</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.release.targetDate")}</Label>
                <Input type="date" value={form.targetDate} onChange={e => setForm({ ...form, targetDate: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end pb-3">
              <Button
                color="primary"
                disabled={busy || !form.version || !form.title}
                onClick={() =>
                  void (async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await createRelease(orgId, {
                        version: form.version,
                        title: form.title,
                        targetDate: form.targetDate ? new Date(form.targetDate).getTime() : undefined,
                      });
                      setSuccess(t("mer.release.releaseCreatedPlanningStatus"));
                      await load();
                    } catch (e) {
                      setError(errText(e, t("mer.release.couldNotCreateTheRelease")));
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
              >
                {busy ? <Spinner size="sm" /> : t("mer.release.createRelease")}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.release.releases")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.release.version")}</th>
                <th>{t("mer.release.title")}</th>
                <th>{t("mer.release.status")}</th>
                <th>{t("mer.release.targetDate")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td>
                    <code>{r.version}</code>
                  </td>
                  <td className="fw-medium">{r.title}</td>
                  <td>
                    <Badge color={STATUS_BADGE[r.status]}>{enumLabel(t, r.status)}</Badge>
                  </td>
                  <td className="fs-13">{r.targetDate ? fmtTime(r.targetDate) : "—"}</td>
                  <td className="text-nowrap">
                    <Button size="sm" color="primary" outline onClick={() => void open(r)}>
                      
                      {t("mer.release.qualityGates")}
                    </Button>{" "}
                    {r.status === "planning" && (
                      <Button
                        size="sm"
                        color="light"
                        onClick={() =>
                          void (async () => {
                            try {
                              await updateRelease(orgId, r.id, { status: "in-gates" });
                              await load();
                            } catch (e) {
                              setError(errText(e, t("mer.release.couldNotTransitionTheStatus")));
                            }
                          })()
                        }
                      >
                        
                        {t("mer.release.enterGateChecking")}
                      </Button>
                    )}{" "}
                    {r.status === "in-gates" && (
                      <Button
                        size="sm"
                        color="warning"
                        outline
                        onClick={() =>
                          void (async () => {
                            try {
                              await updateRelease(orgId, r.id, { status: "postponed" });
                              await load();
                            } catch (e) {
                              setError(errText(e, t("mer.release.couldNotPostponeTheRelease")));
                            }
                          })()
                        }
                      >
                        
                        {t("mer.release.postpone")}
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
      {selected && (
        <Card>
          <CardBody>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h5 className="card-title mb-0">
                {selected.version}  {t("mer.release.qualityGatesb21e")}
              </h5>
              <Button size="sm" color="light" onClick={() => setSelected(null)}>
                
                {t("mer.release.close")}
              </Button>
            </div>
            {Object.entries(panelErrors).map(([key, message]) => (
              <PanelErrorNotice
                key={key}
                error={message}
                onRetry={() => void open(selected)}
              />
            ))}
            {progress && (
              <div className="d-flex align-items-center gap-3 mb-3 flex-wrap">
                <div className="progress flex-grow-1" style={{ height: 8, minWidth: 200 }}>
                  <div className="progress-bar bg-success" style={{ width: `${progress.progressPct}%` }} />
                </div>
                <span className="fs-13">
                  {progress.progressPct}{t("mer.release.passed")} {progress.passed}  {t("mer.release.waived")} {progress.waived}  {t("mer.release.failed")}{" "}
                  {progress.failed}  {t("mer.release.pending")} {progress.pending}
                </span>
                <Badge color={progress.readyToRelease ? "success" : "secondary"}>
                  {progress.readyToRelease
                    ? t("mer.release.readyToReleaseValueValueRequiredGates", { v0: progress.requiredPassed, v1: progress.requiredTotal })
                    : t("mer.release.notReadyValueValueRequiredGates", { v0: progress.requiredPassed, v1: progress.requiredTotal })}
                </Badge>
                {progress.readyToRelease && selected.status !== "released" && (
                  <Button
                    size="sm"
                    color="dark"
                    onClick={() =>
                      void (async () => {
                        try {
                          await updateRelease(orgId, selected.id, { status: "released" });
                          setSuccess(t("mer.release.markedAsReleased"));
                          await load();
                          setSelected(null);
                        } catch (e) {
                          setError(errText(e, t("mer.release.couldNotMarkAsReleased")));
                        }
                      })()
                    }
                  >
                    
                    {t("mer.release.markAsReleased")}
                  </Button>
                )}
              </div>
            )}
            <div className="d-flex gap-2 mb-3 flex-wrap">
              <Input
                type="select"
                style={{ maxWidth: 320 }}
                value={gateForm.templateKey}
                onChange={e => setGateForm({ ...gateForm, templateKey: e.target.value })}
              >
                <option value="">{t("mer.release.addAGateFromATemplate")}</option>
                {templates.map(entry => (
                  <option key={entry.gateKey} value={entry.gateKey}>
                    {entry.gateKey} — {entry.title} ({entry.card}){entry.required ? t("mer.release.required") : ""}
                  </option>
                ))}
              </Input>
              <Button
                color="primary"
                disabled={!gateForm.templateKey}
                onClick={() =>
                  void (async () => {
                    const tpl = templates.find(t => t.gateKey === gateForm.templateKey);
                    if (!tpl) return;
                    try {
                      await addGate(orgId, selected.id, {
                        gateKey: tpl.gateKey,
                        title: tpl.title,
                        required: tpl.required,
                      });
                      setSuccess(t("mer.release.gateAddedFromTemplate"));
                      await open(selected);
                    } catch (e) {
                      setError(errText(e, t("mer.release.couldNotAddTheGate")));
                    }
                  })()
                }
              >
                
                {t("mer.release.addGate")}
              </Button>
              <Input
                style={{ maxWidth: 320 }}
                placeholder={t("mer.release.evidenceWhenSigningPrLinkNote")}
                value={gateForm.evidenceRef}
                onChange={e => setGateForm({ ...gateForm, evidenceRef: e.target.value })}
              />
            </div>
            <Table hover responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.release.gate")}</th>
                  <th>{t("mer.release.required370d")}</th>
                  <th>{t("mer.release.status")}</th>
                  <th>{t("mer.release.variance")}</th>
                  <th>{t("mer.release.signedByAt")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {gates.map(g => (
                  <tr key={g.id}>
                    <td className="fw-medium">
                      {g.title}
                      <div className="text-muted fs-12">
                        <code>{g.gateKey}</code>
                        {g.evidenceRef ? t("mer.release.evidenceValue", { v0: g.evidenceRef }) : ""}
                      </div>
                    </td>
                    <td>{g.required ? t("mer.release.yes") : t("mer.release.no")}</td>
                    <td>
                      <Badge color={STATUS_BADGE[g.status]}>{enumLabel(t, g.status)}</Badge>
                    </td>
                    <td className="fs-12">
                      {g.deviations.length === 0
                        ? "—"
                        : g.deviations.map((d, i) => (
                            <div key={i}>
                              {d.field}{t("mer.release.expected")} {d.expected}  {t("mer.release.actual")} {d.actual}
                            </div>
                          ))}
                      {g.deviationNote && <div className="text-muted">{g.deviationNote}</div>}
                    </td>
                    <td className="fs-13">
                      {g.signedOffBy ?? "—"}
                      {g.signedOffAt && <div className="text-muted fs-12">{fmtTime(g.signedOffAt)}</div>}
                    </td>
                    <td className="text-nowrap">
                      {g.status === "pending" || g.status === "failed" ? (
                        <React.Fragment>
                          <Button size="sm" color="success" outline onClick={() => void signOff(g, "passed")}>
                            
                            {t("mer.release.passedfa12")}
                          </Button>{" "}
                          <Button size="sm" color="danger" outline onClick={() => void signOff(g, "failed")}>
                            
                            {t("mer.release.failedddb9")}
                          </Button>{" "}
                          <Button size="sm" color="warning" outline onClick={() => void signOff(g, "waived")}>
                            
                            {t("mer.release.waived3281")}
                          </Button>
                        </React.Fragment>
                      ) : (
                        <span className="text-muted fs-12">{t("mer.release.signed")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {notes && (
              <React.Fragment>
                <h6 className="mt-3">{t("mer.release.releaseNotes")}</h6>
                <ul className="fs-13 mb-0">
                  {(notes.lines ?? []).map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                  {(notes.gates ?? []).map(g => (
                    <li key={g.gateKey}>
                      
                      {t("mer.release.gate")} {g.title}: {enumLabel(t, g.status)}
                    </li>
                  ))}
                </ul>
              </React.Fragment>
            )}
            <p className="text-muted fs-13 mt-3 mb-0">
              
              {t("mer.release.postReleasePilotMeasurementWasRecordedOn")}
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
};

const GateTemplatesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(releaseOrgId);
  const [templates, setTemplates] = useState<GateTemplate[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listGateTemplates(orgId)
      .then(setTemplates)
      .catch(e => setError(errText(e, t("mer.release.couldNotLoadGateTemplates"))));
  }, [orgId]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.release.releaseGateTemplates")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.release.gateKey")}</th>
                <th>{t("mer.release.gateName")}</th>
                <th>{t("mer.release.sourceCard")}</th>
                <th>{t("mer.release.required370d")}</th>
              </tr>
            </thead>
            <tbody>
              {templates.map(entry => (
                <tr key={entry.gateKey}>
                  <td>
                    <code>{entry.gateKey}</code>
                  </td>
                  <td className="fw-medium">{entry.title}</td>
                  <td>{entry.card}</td>
                  <td>
                    <Badge color={entry.required ? "danger" : "secondary"}>{entry.required ? t("mer.release.required370d") : t("mer.release.optional")}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.release.gateTemplatesAreTheModuleSFixed")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ReleaseSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    releases: t("mer.release.releasesQualityGates"),
    "gate-templates": t("mer.release.releaseGateTemplates"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? t("mer.release.releaseProgress")} pageTitle={t("mer.release.operationsRelease")} />
        {section === "releases" && <ReleasesView />}
        {section === "gate-templates" && <GateTemplatesView />}
      </div>
    </div>
  );
};

export default ReleaseSection;
