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
  KeyValueFieldsEditor,
  ReadableValue,
  keyValueRowsToObject,
  resultSummaryText,
  type KeyValueRow,
} from "@/components/mer/shared/KeyValue";
import {
  automationOrgId,
  createApiKey,
  createRule,
  createWebhook,
  getRule,
  getWebhook,
  handleEvent,
  listApiKeys,
  listExecutions,
  listRules,
  listWebhookDeliveries,
  listWebhooks,
  redeliverWebhookDelivery,
  revokeApiKey,
  sendTestWebhook,
  setRulePaused,
  setWebhookPaused,
  verifyApiKey,
  type ApiKey,
  type AutomationRule,
  type RuleActionType,
  type RuleConditionOperator,
  type RuleExecution,
  type WebhookDelivery,
  type WebhookSubscription,
} from "@/lib/mer/automation";
import { useTranslation } from "react-i18next";
import { auditActionLabel, enumLabel, normalizeLegacySystemText } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// automation-api admin screens (frontend Phase 6 — FE-15, system).
// Submenus: api-keys / webhooks / rules / webhook-deliveries /
// events / executions. Boundaries stated in the UI: only the key
// hash is stored (the plain key shows once), and webhooks are real
// signed HTTP deliveries (HMAC-SHA256, SSRF-guarded, retried).
// ─────────────────────────────────────────────────────────────────────────────

const ApiKeysView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(automationOrgId);
  const [page, setPage] = useState<PageResult<ApiKey> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ name: "", scopes: "", rateLimitPerMinute: "60" });
  const [plainKey, setPlainKey] = useState<string | null>(null);
  const [verifyValue, setVerifyValue] = useState("");
  const [verifyResult, setVerifyResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listApiKeys(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.automation.couldNotLoadTheApiKeyList")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await createApiKey(orgId, {
        name: form.name,
        scopes: form.scopes.split(",").map(s => s.trim()).filter(Boolean),
        rateLimitPerMinute: Number(form.rateLimitPerMinute) || 60,
      });
      setPlainKey(created.plainKey ?? created.apiKey ?? null);
      setSuccess(t("mer.automation.apiKeyCreatedThePlainKeyIs"));
      await load();
    } catch (e) {
      setError(errText(e, t("mer.automation.couldNotCreateTheApiKey")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      {plainKey && (
        <Card className="border border-warning">
          <CardBody>
            <h6 className="mb-2">{t("mer.automation.plainKeyShownOnlyOnce")}</h6>
            <code className="text-break">{plainKey}</code>
          </CardBody>
        </Card>
      )}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.automation.createApiKey")}</h5>
          <Row>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.automation.keyName")}</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>{t("mer.automation.scopesCommaSeparated")}</Label>
                <Input value={form.scopes} onChange={e => setForm({ ...form, scopes: e.target.value })} placeholder="pos-sales.read, catalog-inventory.read" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.automation.limitCallsMinute")}</Label>
                <Input type="number" value={form.rateLimitPerMinute} onChange={e => setForm({ ...form, rateLimitPerMinute: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.name} onClick={() => void create()}>
            {busy ? <Spinner size="sm" /> : t("mer.automation.createKey")}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.automation.apiKeys")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.automation.name")}</th>
                <th>{t("mer.automation.prefix")}</th>
                <th>{t("mer.automation.scopes")}</th>
                <th>{t("mer.automation.limit")}</th>
                <th>{t("mer.automation.status")}</th>
                <th>{t("mer.automation.lastUsed")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(k => (
                <tr key={k.id}>
                  <td className="fw-medium">{k.name}</td>
                  <td>
                    <code>{k.prefix}</code>
                  </td>
                  <td className="fs-12">{k.scopes.join(" · ")}</td>
                  <td>{k.rateLimitPerMinute}{t("mer.automation.minute")}</td>
                  <td>
                    <Badge color={k.status === "active" ? "success" : "dark"}>
                      {k.status === "active" ? t("mer.automation.inUse") : t("mer.automation.revoked")}
                    </Badge>
                  </td>
                  <td className="fs-13">{fmtTime(k.lastUsedAt)}</td>
                  <td>
                    {k.status === "active" && (
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        onClick={() =>
                          void (async () => {
                            try {
                              await revokeApiKey(orgId, k.id);
                              setSuccess(t("mer.automation.apiKeyRevoked"));
                              await load();
                            } catch (e) {
                              setError(errText(e, t("mer.automation.couldNotRevokeTheKey")));
                            }
                          })()
                        }
                      >
                        
                        {t("mer.automation.revoke")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <hr />
          <h6>{t("mer.automation.checkAKey")}</h6>
          <div className="d-flex gap-2">
            <Input value={verifyValue} onChange={e => setVerifyValue(e.target.value)} placeholder="mer_live_…" />
            <Button
              color="light"
              disabled={!verifyValue}
              onClick={() =>
                void (async () => {
                  try {
                    const r = await verifyApiKey(orgId, verifyValue);
                    setVerifyResult(r);
                  } catch (e) {
                    setError(errText(e, t("mer.automation.couldNotCheckTheKey")));
                  }
                })()
              }
            >
              
              {t("mer.automation.validate")}
            </Button>
          </div>
          {verifyResult && (<div className="mt-3"><ReadableValue value={verifyResult} /></div>)}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const WebhooksView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(automationOrgId);
  const [page, setPage] = useState<PageResult<WebhookSubscription> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ url: "", eventTypes: "", secret: "" });
  const [selected, setSelected] = useState<WebhookSubscription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listWebhooks(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.automation.couldNotLoadTheWebhookList")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await createWebhook(orgId, {
        url: form.url,
        eventTypes: form.eventTypes.split(",").map(s => s.trim()).filter(Boolean),
        secret: form.secret,
      });
      setSuccess(t("mer.automation.webhookCreatedTheSigningSecretIsStored"));
      setForm({ url: "", eventTypes: "", secret: "" });
      await load();
    } catch (e) {
      setError(errText(e, t("mer.automation.couldNotCreateTheWebhook")));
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
          <h5 className="card-title mb-3">{t("mer.automation.registerWebhook")}</h5>
          <Row>
            <Col md={5}>
              <FormGroup>
                <Label>{t("mer.automation.receivingUrl")}</Label>
                <Input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://…" />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.automation.eventTypesCommaSeparatedAll")}</Label>
                <Input value={form.eventTypes} onChange={e => setForm({ ...form, eventTypes: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.automation.signingSecret")}</Label>
                <Input type="password" value={form.secret} onChange={e => setForm({ ...form, secret: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.url || !form.eventTypes || !form.secret} onClick={() => void create()}>
            {busy ? <Spinner size="sm" /> : t("mer.automation.createWebhook")}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.automation.webhooks")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>URL</th>
                <th>{t("mer.automation.events")}</th>
                <th>{t("mer.automation.status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(w => (
                <tr key={w.id}>
                  <td className="fs-13">{w.url}</td>
                  <td className="fs-12">{w.eventTypes.join(" · ")}</td>
                  <td>
                    <Badge color={w.status === "active" ? "success" : "warning"}>
                      {w.status === "active" ? t("mer.automation.enabled") : t("mer.automation.paused")}
                    </Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void getWebhook(orgId, w.id).then(setSelected).catch(e =>
                          setError(errText(e, t("mer.automation.couldNotLoadTheWebhook")))
                        )
                      }
                    >
                      
                      {t("mer.automation.details")}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await setWebhookPaused(orgId, w.id, w.status === "active");
                            await load();
                          } catch (e) {
                            setError(errText(e, t("mer.automation.couldNotChangeTheStatus")));
                          }
                        })()
                      }
                    >
                      {w.status === "active" ? t("mer.automation.paused") : t("mer.automation.reEnable")}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            const delivery = await sendTestWebhook(orgId, w.id);
                            setSuccess(
                              delivery.status === "succeeded"
                                ? t("mer.automation.testDeliverySucceeded")
                                : t("mer.automation.testDeliveryFailed")
                            );
                          } catch (e) {
                            setError(errText(e, t("mer.automation.couldNotSendTestDelivery")));
                          }
                        })()
                      }
                    >
                      {t("mer.automation.sendTest")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          {selected && (
            <p className="fs-13 mt-3 mb-0">
              
              {t("mer.automation.selected")} <strong>{selected.url}</strong>  {selected.secretConfigured ? t("mer.automation.secretConfigured") : t("mer.automation.secretMissing")}  {t("mer.automation.created")} {fmtTime(selected.createdAt)}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const RulesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(automationOrgId);
  const [page, setPage] = useState<PageResult<AutomationRule> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({
    name: "",
    triggerEventType: "pos.order.completed",
    field: "total",
    operator: "gte" as RuleConditionOperator,
    value: "1000000",
    actionType: "notification" as RuleActionType,
    message: "",
  });
  const [selected, setSelected] = useState<AutomationRule | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listRules(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.automation.couldNotLoadTheRuleList")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await createRule(orgId, {
        name: form.name,
        triggerEventType: form.triggerEventType,
        condition: {
          field: form.field,
          operator: form.operator,
          value: Number.isNaN(Number(form.value)) ? form.value : Number(form.value),
        },
        action: { type: form.actionType, message: form.message || undefined },
      });
      setSuccess(t("mer.automation.automationRuleCreated"));
      await load();
    } catch (e) {
      setError(errText(e, t("mer.automation.couldNotCreateTheRule")));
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
          <h5 className="card-title mb-3">{t("mer.automation.createAutomationRule")}</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.automation.ruleName")}</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.automation.triggerEvent")}</Label>
                <Input value={form.triggerEventType} onChange={e => setForm({ ...form, triggerEventType: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.automation.conditionField")}</Label>
                <Input value={form.field} onChange={e => setForm({ ...form, field: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.automation.operator")}</Label>
                <Input type="select" value={form.operator} onChange={e => setForm({ ...form, operator: e.target.value as RuleConditionOperator })}>
                  {["eq", "neq", "gt", "gte", "lt", "lte", "contains"].map(op => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.automation.value")}</Label>
                <Input value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.automation.action")}</Label>
                <Input type="select" value={form.actionType} onChange={e => setForm({ ...form, actionType: e.target.value as RuleActionType })}>
                  <option value="notification">{t("mer.automation.createNotification")}</option>
                  <option value="create-task">{t("mer.automation.createTaskProject")}</option>
                  <option value="action-log">{t("mer.automation.logAction")}</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={9}>
              <FormGroup>
                <Label>{t("mer.automation.messageTemplateTaskTitle")}</Label>
                <Input value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.name} onClick={() => void create()}>
            {busy ? <Spinner size="sm" /> : t("mer.automation.createRule")}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.automation.automationRules")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.automation.name")}</th>
                <th>{t("mer.automation.activate")}</th>
                <th>{t("mer.automation.condition")}</th>
                <th>{t("mer.automation.action")}</th>
                <th>{t("mer.automation.status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td className="fw-medium">{r.name}</td>
                  <td className="fs-12">{r.triggerEventType}</td>
                  <td className="fs-12">
                    {r.condition
                      ? `${r.condition.field} ${r.condition.operator} ${Array.isArray(r.condition.value) ? r.condition.value.join(", ") : String(r.condition.value ?? "—")}`
                      : "—"}
                  </td>
                  <td>{r.action.type}</td>
                  <td>
                    <Badge color={r.status === "active" ? "success" : "warning"}>
                      {r.status === "active" ? t("mer.automation.enabled") : t("mer.automation.paused")}
                    </Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void getRule(orgId, r.id).then(setSelected).catch(e =>
                          setError(errText(e, t("mer.automation.couldNotLoadTheRule")))
                        )
                      }
                    >
                      
                      {t("mer.automation.details")}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await setRulePaused(orgId, r.id, r.status === "active");
                            await load();
                          } catch (e) {
                            setError(errText(e, t("mer.automation.couldNotChangeTheStatus")));
                          }
                        })()
                      }
                    >
                      {r.status === "active" ? t("mer.automation.paused") : t("mer.automation.reEnable")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          {selected && (
            <p className="fs-13 mt-3 mb-0">
              
              {t("mer.automation.selected")} <strong>{selected.name}</strong>  {t("mer.automation.aRuleNeverRunsTwiceForThe")}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const DeliveriesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(automationOrgId);
  const [page, setPage] = useState<PageResult<WebhookDelivery> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listWebhookDeliveries(orgId, pageNum, 20)
      .then(setPage)
      .catch(e => setError(errText(e, t("mer.automation.couldNotLoadWebhookDeliveries"))));
  }, [orgId, pageNum]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.automation.webhookDeliveries")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.automation.time")}</th>
                <th>{t("mer.automation.events")}</th>
                <th>{t("mer.automation.result")}</th>
                <th>{t("mer.automation.attempts")}</th>
                <th>{t("mer.automation.httpCode")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(d => (
                <tr key={d.id}>
                  <td className="fs-13">{fmtTime(d.createdAt)}</td>
                  <td className="fs-12">{d.eventType}</td>
                  <td>
                    <Badge color={d.status === "succeeded" ? "success" : d.status === "pending" ? "warning" : "danger"}>
                      {d.status === "succeeded" ? t("mer.automation.succeeded") : d.status === "pending" ? t("mer.automation.pending") : t("mer.automation.failed")}
                    </Badge>
                    {d.error && <div className="fs-12 text-danger">{d.error}</div>}
                  </td>
                  <td>{d.attempts}</td>
                  <td>{d.statusCode ?? "—"}</td>
                  <td className="text-nowrap">
                    {d.status === "failed" && (
                      <Button
                        size="sm"
                        color="light"
                        onClick={() =>
                          void (async () => {
                            try {
                              await redeliverWebhookDelivery(orgId, d.id);
                              setPage(await listWebhookDeliveries(orgId, pageNum, 20));
                            } catch (e) {
                              setError(errText(e, t("mer.automation.couldNotRedeliver")));
                            }
                          })()
                        }
                      >
                        {t("mer.automation.redeliver")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.automation.webhookDeliverySignedNote")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const EventsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(automationOrgId);
  const [type, setType] = useState("pos.order.completed");
  const [payloadRows, setPayloadRows] = useState<KeyValueRow[]>([
    { name: "total", type: "number", value: "52000000" },
  ]);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await handleEvent(orgId, {
        type,
        payload: keyValueRowsToObject(payloadRows),
      });
      setResult(
        t("mer.automation.eventProcessedValue", { v0: resultSummaryText(r, t) })
      );
    } catch (e) {
      setError(errText(e, t("mer.automation.couldNotProcessTheEventCheckThe")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={result} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.automation.feedAnEventIntoTheAutomationEngine")}</h5>
          <FormGroup>
            <Label>{t("mer.automation.eventType")}</Label>
            <Input value={type} onChange={e => setType(e.target.value)} />
          </FormGroup>
          <FormGroup>
            <Label>{t("mer.automation.eventData")}</Label>
            <KeyValueFieldsEditor
              rows={payloadRows}
              onChange={setPayloadRows}
              namePlaceholder="total"
            />
          </FormGroup>
          <Button color="primary" disabled={busy || !type} onClick={() => void submit()}>
            {busy ? <Spinner size="sm" /> : t("mer.automation.processEvent")}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.automation.matchingEventsRunTheEnabledRulesAnd")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ExecutionsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(automationOrgId);
  const [page, setPage] = useState<PageResult<RuleExecution> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listExecutions(orgId, pageNum, 20)
      .then(setPage)
      .catch(e => setError(errText(e, t("mer.automation.couldNotLoadExecutions"))));
  }, [orgId, pageNum]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.automation.ruleExecutions")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.automation.time")}</th>
                <th>{t("mer.automation.events")}</th>
                <th>{t("mer.automation.action")}</th>
                <th>{t("mer.automation.result")}</th>
                <th>{t("mer.automation.details")}</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(x => (
                <tr key={x.id}>
                  <td className="fs-13">{fmtTime(x.createdAt)}</td>
                  <td className="fs-12">{auditActionLabel(t, x.triggerEventType)}</td>
                  <td>{enumLabel(t, x.actionType)}</td>
                  <td>
                    <Badge
                      color={
                        x.status === "succeeded"
                          ? "success"
                          : x.status === "skipped"
                            ? "secondary"
                            : "danger"
                      }
                    >
                      {enumLabel(t, x.status)}
                    </Badge>
                  </td>
                  <td className="fs-13 text-break">{normalizeLegacySystemText(t, x.detail ?? "")}</td>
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

const AutomationSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    "api-keys": "API keys",
    webhooks: "Webhooks",
    rules: t("mer.automation.automationRules"),
    "webhook-deliveries": t("mer.automation.webhookDeliveries"),
    events: t("mer.automation.events"),
    executions: t("mer.automation.executions"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.automation.automationApi")}
          pageTitle={t("mer.automation.systemAutomation")}
        />
        {section === "api-keys" && <ApiKeysView />}
        {section === "webhooks" && <WebhooksView />}
        {section === "rules" && <RulesView />}
        {section === "webhook-deliveries" && <DeliveriesView />}
        {section === "events" && <EventsView />}
        {section === "executions" && <ExecutionsView />}
      </div>
    </div>
  );
};

export default AutomationSection;
