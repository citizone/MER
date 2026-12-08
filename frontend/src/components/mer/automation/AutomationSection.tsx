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
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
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
  revokeApiKey,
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

// ─────────────────────────────────────────────────────────────────────────────
// automation-api admin screens (frontend Phase 6 — FE-15, hệ thống).
// Submenus: api-keys / webhooks / rules / webhook-deliveries /
// events / executions. Boundaries stated in the UI: only the key
// hash is stored (the plain key shows once), and webhook delivery
// is a simulated ledger — the module never performs real outbound
// HTTP; the ledger is the contract a real dispatcher would fill.
// ─────────────────────────────────────────────────────────────────────────────

const ApiKeysView = () => {
  const orgId = useOrgId(automationOrgId);
  const [page, setPage] = useState<PageResult<ApiKey> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ name: "", scopes: "", rateLimitPerMinute: "60" });
  const [plainKey, setPlainKey] = useState<string | null>(null);
  const [verifyValue, setVerifyValue] = useState("");
  const [verifyResult, setVerifyResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listApiKeys(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được danh sách API key."));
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
      setSuccess("Đã tạo API key. Khoá thuần chỉ hiển thị một lần — hãy lưu ngay.");
      await load();
    } catch (e) {
      setError(errText(e, "Không tạo được API key."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      {plainKey && (
        <Card className="border border-warning">
          <CardBody>
            <h6 className="mb-2">Khoá thuần (chỉ hiển thị một lần)</h6>
            <code className="text-break">{plainKey}</code>
          </CardBody>
        </Card>
      )}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo API key</h5>
          <Row>
            <Col md={4}>
              <FormGroup>
                <Label>Tên key</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup>
                <Label>Scopes (cách nhau dấu phẩy)</Label>
                <Input value={form.scopes} onChange={e => setForm({ ...form, scopes: e.target.value })} placeholder="pos-sales.read, catalog-inventory.read" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Giới hạn (lượt/phút)</Label>
                <Input type="number" value={form.rateLimitPerMinute} onChange={e => setForm({ ...form, rateLimitPerMinute: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.name} onClick={() => void create()}>
            {busy ? <Spinner size="sm" /> : "Tạo key"}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">API keys</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Prefix</th>
                <th>Scopes</th>
                <th>Giới hạn</th>
                <th>Trạng thái</th>
                <th>Dùng lần cuối</th>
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
                  <td>{k.rateLimitPerMinute}/phút</td>
                  <td>
                    <Badge color={k.status === "active" ? "success" : "dark"}>
                      {k.status === "active" ? "Đang dùng" : "Đã thu hồi"}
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
                              setSuccess("Đã thu hồi API key.");
                              await load();
                            } catch (e) {
                              setError(errText(e, "Không thu hồi được key."));
                            }
                          })()
                        }
                      >
                        Thu hồi
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <hr />
          <h6>Kiểm tra một khoá</h6>
          <div className="d-flex gap-2">
            <Input value={verifyValue} onChange={e => setVerifyValue(e.target.value)} placeholder="mer_live_…" />
            <Button
              color="light"
              disabled={!verifyValue}
              onClick={() =>
                void (async () => {
                  try {
                    const r = await verifyApiKey(orgId, verifyValue);
                    setVerifyResult(JSON.stringify(r));
                  } catch (e) {
                    setError(errText(e, "Không kiểm tra được khoá."));
                  }
                })()
              }
            >
              Kiểm tra
            </Button>
          </div>
          {verifyResult && <p className="fs-13 mt-2 mb-0">{verifyResult}</p>}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const WebhooksView = () => {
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
      setError(errText(e, "Không tải được danh sách webhook."));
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
      setSuccess("Đã tạo webhook. Bí mật ký chỉ lưu dạng băm SHA-256.");
      setForm({ url: "", eventTypes: "", secret: "" });
      await load();
    } catch (e) {
      setError(errText(e, "Không tạo được webhook."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Đăng ký webhook</h5>
          <Row>
            <Col md={5}>
              <FormGroup>
                <Label>URL nhận</Label>
                <Input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://…" />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Loại sự kiện (dấu phẩy; * = tất cả)</Label>
                <Input value={form.eventTypes} onChange={e => setForm({ ...form, eventTypes: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Bí mật ký</Label>
                <Input type="password" value={form.secret} onChange={e => setForm({ ...form, secret: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.url || !form.eventTypes || !form.secret} onClick={() => void create()}>
            {busy ? <Spinner size="sm" /> : "Tạo webhook"}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Webhooks</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>URL</th>
                <th>Sự kiện</th>
                <th>Trạng thái</th>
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
                      {w.status === "active" ? "Đang bật" : "Tạm dừng"}
                    </Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void getWebhook(orgId, w.id).then(setSelected).catch(e =>
                          setError(errText(e, "Không tải được webhook."))
                        )
                      }
                    >
                      Chi tiết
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
                            setError(errText(e, "Không đổi được trạng thái."));
                          }
                        })()
                      }
                    >
                      {w.status === "active" ? "Tạm dừng" : "Bật lại"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          {selected && (
            <p className="fs-13 mt-3 mb-0">
              Đang chọn: <strong>{selected.url}</strong> · băm bí mật {selected.secretHash} · tạo {fmtTime(selected.createdAt)}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const RulesView = () => {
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
      setError(errText(e, "Không tải được danh sách luật."));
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
      setSuccess("Đã tạo luật tự động hoá.");
      await load();
    } catch (e) {
      setError(errText(e, "Không tạo được luật."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo luật tự động hoá</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Tên luật</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Sự kiện kích hoạt</Label>
                <Input value={form.triggerEventType} onChange={e => setForm({ ...form, triggerEventType: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Trường điều kiện</Label>
                <Input value={form.field} onChange={e => setForm({ ...form, field: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Toán tử</Label>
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
                <Label>Giá trị</Label>
                <Input value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Hành động</Label>
                <Input type="select" value={form.actionType} onChange={e => setForm({ ...form, actionType: e.target.value as RuleActionType })}>
                  <option value="notification">Tạo thông báo</option>
                  <option value="create-task">Tạo việc (dự án)</option>
                  <option value="action-log">Ghi nhật ký hành động</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={9}>
              <FormGroup>
                <Label>Mẫu thông điệp / tiêu đề việc</Label>
                <Input value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.name} onClick={() => void create()}>
            {busy ? <Spinner size="sm" /> : "Tạo luật"}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Luật tự động hoá</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Kích hoạt</th>
                <th>Điều kiện</th>
                <th>Hành động</th>
                <th>Trạng thái</th>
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
                      ? `${r.condition.field} ${r.condition.operator} ${JSON.stringify(r.condition.value)}`
                      : "—"}
                  </td>
                  <td>{r.action.type}</td>
                  <td>
                    <Badge color={r.status === "active" ? "success" : "warning"}>
                      {r.status === "active" ? "Đang bật" : "Tạm dừng"}
                    </Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void getRule(orgId, r.id).then(setSelected).catch(e =>
                          setError(errText(e, "Không tải được luật."))
                        )
                      }
                    >
                      Chi tiết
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
                            setError(errText(e, "Không đổi được trạng thái."));
                          }
                        })()
                      }
                    >
                      {r.status === "active" ? "Tạm dừng" : "Bật lại"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          {selected && (
            <p className="fs-13 mt-3 mb-0">
              Đang chọn: <strong>{selected.name}</strong> — một luật không bao giờ chạy hai lần cho cùng một sự kiện.
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const DeliveriesView = () => {
  const orgId = useOrgId(automationOrgId);
  const [page, setPage] = useState<PageResult<WebhookDelivery> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listWebhookDeliveries(orgId, pageNum, 20)
      .then(setPage)
      .catch(e => setError(errText(e, "Không tải được lượt gửi webhook.")));
  }, [orgId, pageNum]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lượt gửi webhook</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Sự kiện</th>
                <th>Kết quả</th>
                <th>Số lần thử</th>
                <th>Mã HTTP (mô phỏng)</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(d => (
                <tr key={d.id}>
                  <td className="fs-13">{fmtTime(d.createdAt)}</td>
                  <td className="fs-12">{d.eventType}</td>
                  <td>
                    <Badge color={d.status === "succeeded" ? "success" : "danger"}>
                      {d.status === "succeeded" ? "Thành công" : "Thất bại"}
                    </Badge>
                    {d.error && <div className="fs-12 text-danger">{d.error}</div>}
                  </td>
                  <td>{d.attempts}</td>
                  <td>{d.simulatedStatusCode ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <p className="text-muted fs-13 mt-3 mb-0">
            Việc gửi webhook hiện là bản ghi mô phỏng (module không thực hiện HTTP ra ngoài thật) — sổ lượt gửi này là
            hợp đồng mà một dispatcher thật sẽ điền vào.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const EventsView = () => {
  const orgId = useOrgId(automationOrgId);
  const [type, setType] = useState("pos.order.completed");
  const [payload, setPayload] = useState('{\n  "total": 52000000\n}');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const parsed = JSON.parse(payload);
      const r = await handleEvent(orgId, { type, payload: parsed });
      setResult(`Đã xử lý sự kiện: ${JSON.stringify(r)}`);
    } catch (e) {
      setError(errText(e, "Không xử lý được sự kiện (kiểm tra JSON payload)."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={result} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Đưa sự kiện vào bộ máy tự động hoá</h5>
          <FormGroup>
            <Label>Loại sự kiện</Label>
            <Input value={type} onChange={e => setType(e.target.value)} />
          </FormGroup>
          <FormGroup>
            <Label>Payload (JSON)</Label>
            <Input type="textarea" rows={6} value={payload} onChange={e => setPayload(e.target.value)} />
          </FormGroup>
          <Button color="primary" disabled={busy || !type} onClick={() => void submit()}>
            {busy ? <Spinner size="sm" /> : "Xử lý sự kiện"}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            Sự kiện khớp sẽ chạy các luật đang bật và phát sinh lượt gửi webhook (mô phỏng) — xem kết quả ở mục Lượt thực thi.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ExecutionsView = () => {
  const orgId = useOrgId(automationOrgId);
  const [page, setPage] = useState<PageResult<RuleExecution> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listExecutions(orgId, pageNum, 20)
      .then(setPage)
      .catch(e => setError(errText(e, "Không tải được lượt thực thi.")));
  }, [orgId, pageNum]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lượt thực thi luật</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Sự kiện</th>
                <th>Hành động</th>
                <th>Kết quả</th>
                <th>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(x => (
                <tr key={x.id}>
                  <td className="fs-13">{fmtTime(x.createdAt)}</td>
                  <td className="fs-12">{x.triggerEventType}</td>
                  <td>{x.actionType}</td>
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
                      {x.status}
                    </Badge>
                  </td>
                  <td className="fs-13">{x.detail}</td>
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
  const titles: Record<string, string> = {
    "api-keys": "API keys",
    webhooks: "Webhooks",
    rules: "Luật tự động hoá",
    "webhook-deliveries": "Lượt gửi webhook",
    events: "Sự kiện",
    executions: "Lượt thực thi",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Tự động hoá & API"}
          pageTitle="Hệ thống · Tự động hoá"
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
