"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Input,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import { getStoredSession, userFacingErrorText } from "@/lib/mer/api";
import { getDefaultOrgId } from "@/lib/mer/auth";
import {
  clearDevConsoleRequests,
  getDevConsoleStatus,
  listDevConsoleModules,
  listDevConsoleRequests,
  listDevConsoleRoutes,
  tryItRequest,
  type DevConsoleRequest,
  type DevConsoleRequestStats,
  type DevConsoleRoute,
  type DevConsoleStatus,
  type TryItResult,
} from "@/lib/mer/devConsole";

// Dev Console — one server screen for the backend developer: server
// status, the full REST route inventory with a try-it sender (real
// authenticated requests), and the live request tail showing traffic
// passing through the API. Platform-operator surface; a tenant
// session without platform permission sees the API refusal honestly.

const METHODS = ["", "GET", "POST", "PUT", "PATCH", "DELETE"];
const METHOD_COLOR: Record<string, string> = {
  GET: "success",
  POST: "primary",
  PUT: "warning",
  PATCH: "info",
  DELETE: "danger",
};

function statusColor(status: number): string {
  if (status >= 500) return "danger";
  if (status >= 400) return "warning";
  if (status >= 300) return "info";
  return "success";
}

function fmtUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${d}d ${h}h ${m}m ${s}s`;
}

export default function DevConsolePage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<DevConsoleStatus | null>(null);
  const [modules, setModules] = useState<{ module: string; routeCount: number }[]>([]);
  const [routes, setRoutes] = useState<DevConsoleRoute[]>([]);
  const [routeTotal, setRouteTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [selected, setSelected] = useState<DevConsoleRoute | null>(null);
  const [pathValues, setPathValues] = useState<Record<string, string>>({});
  const [queryText, setQueryText] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [result, setResult] = useState<TryItResult | null>(null);
  const [sending, setSending] = useState(false);
  const [requests, setRequests] = useState<DevConsoleRequest[]>([]);
  const [stats, setStats] = useState<DevConsoleRequestStats | null>(null);
  const [liveTail, setLiveTail] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const session = typeof window !== "undefined" ? getStoredSession() : null;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadRequests = useCallback(() => {
    listDevConsoleRequests({ limit: 100 })
      .then(data => {
        setRequests(data.items);
        setStats(data.stats);
      })
      .catch(() => undefined);
  }, []);

  const loadRoutes = useCallback(() => {
    listDevConsoleRoutes({
      search: search || undefined,
      method: method || undefined,
      module: moduleFilter || undefined,
      page: 1,
      pageSize: 100,
    })
      .then(data => {
        setRoutes(data.items);
        setRouteTotal(data.total);
      })
      .catch(e => setError(userFacingErrorText(e)));
  }, [search, method, moduleFilter]);

  useEffect(() => {
    getDevConsoleStatus()
      .then(setStatus)
      .catch(e => setError(userFacingErrorText(e)));
    listDevConsoleModules().then(setModules).catch(() => undefined);
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    const handle = setTimeout(loadRoutes, 300);
    return () => clearTimeout(handle);
  }, [loadRoutes]);

  useEffect(() => {
    if (liveTail) {
      timer.current = setInterval(loadRequests, 3000);
    }
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [liveTail, loadRequests]);

  const pickRoute = (route: DevConsoleRoute) => {
    setSelected(route);
    setResult(null);
    const values: Record<string, string> = {};
    for (const param of route.pathParams) {
      values[param] = param === "orgId" ? getDefaultOrgId() : "";
    }
    setPathValues(values);
    setBodyText(route.hasBody ? "{\n  \n}" : "");
  };

  const send = async () => {
    if (!selected) return;
    let path = selected.path.replace(/^\/api\/v1/, "");
    for (const [key, value] of Object.entries(pathValues)) {
      path = path.replace(`:${key}`, encodeURIComponent(value));
    }
    const query: Record<string, string> = {};
    for (const pair of queryText.split("&")) {
      const [k, v] = pair.split("=");
      if (k?.trim()) query[k.trim()] = (v ?? "").trim();
    }
    let body: unknown;
    if (bodyText.trim()) {
      try {
        body = JSON.parse(bodyText);
      } catch {
        setResult({ status: 0, durationMs: 0, body: { error: t("mer.devConsole.invalidJson") } });
        return;
      }
    }
    setSending(true);
    try {
      setResult(await tryItRequest({ method: selected.method, path, query, body }));
      loadRequests();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page-content">
      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center">
              <h5 className="mb-0">{t("mer.devConsole.title")}</h5>
              <span>
                <Badge color={session ? "success" : "danger"} className="me-2">
                  {session
                    ? `${t("mer.devConsole.loggedIn")}: ${session.email ?? session.account_id ?? ""}`
                    : t("mer.devConsole.notLoggedIn")}
                </Badge>
                <Badge color={liveTail ? "success" : "secondary"}>
                  {liveTail ? t("mer.devConsole.liveOn") : t("mer.devConsole.liveOff")}
                </Badge>
              </span>
            </CardHeader>
            <CardBody>
              {error && <Alert color="danger">{error}</Alert>}
              {status ? (
                <Row className="text-center">
                  {[
                    [t("mer.devConsole.environment"), status.environment],
                    [t("mer.devConsole.uptime"), fmtUptime(status.uptimeSeconds)],
                    [t("mer.devConsole.routes"), String(status.routeCount)],
                    [t("mer.devConsole.modules"), String(status.moduleCount)],
                    [t("mer.devConsole.requestsSeen"), String(status.requestsSeen)],
                    [
                      t("mer.devConsole.memory"),
                      `${status.memoryMb.heapUsed}/${status.memoryMb.heapTotal} MB`,
                    ],
                    [t("mer.devConsole.node"), status.nodeVersion],
                  ].map(([label, value]) => (
                    <Col key={label}>
                      <div className="text-muted small">{label}</div>
                      <div className="fw-bold">{value}</div>
                    </Col>
                  ))}
                </Row>
              ) : (
                !error && <Spinner size="sm" />
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col xl={7}>
          <Card>
            <CardHeader>
              <h5 className="mb-0">
                {t("mer.devConsole.apiExplorer")} ({routeTotal})
              </h5>
            </CardHeader>
            <CardBody>
              <Row className="g-2 mb-3">
                <Col md={5}>
                  <Input
                    placeholder={t("mer.devConsole.searchRoutes")}
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </Col>
                <Col md={3}>
                  <Input type="select" value={method} onChange={e => setMethod(e.target.value)}>
                    {METHODS.map(m => (
                      <option key={m} value={m}>
                        {m || t("mer.devConsole.allMethods")}
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col md={4}>
                  <Input
                    type="select"
                    value={moduleFilter}
                    onChange={e => setModuleFilter(e.target.value)}
                  >
                    <option value="">{t("mer.devConsole.allModules")}</option>
                    {modules.map(m => (
                      <option key={m.module} value={m.module}>
                        {m.module} ({m.routeCount})
                      </option>
                    ))}
                  </Input>
                </Col>
              </Row>
              <div style={{ maxHeight: 520, overflowY: "auto" }}>
                <Table size="sm" hover>
                  <tbody>
                    {routes.map(route => (
                      <tr
                        key={`${route.method} ${route.path}`}
                        onClick={() => pickRoute(route)}
                        style={{ cursor: "pointer" }}
                        className={
                          selected?.path === route.path && selected?.method === route.method
                            ? "table-active"
                            : undefined
                        }
                      >
                        <td style={{ width: 80 }}>
                          <Badge color={METHOD_COLOR[route.method] ?? "secondary"}>
                            {route.method}
                          </Badge>
                        </td>
                        <td>
                          <code>{route.path}</code>
                          <div className="text-muted small">
                            {route.module}
                            {route.permission ? ` · ${route.permission}` : ""}
                            {route.publicRoute ? ` · ${t("mer.devConsole.publicRoute")}` : ""}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xl={5}>
          <Card>
            <CardHeader>
              <h5 className="mb-0">{t("mer.devConsole.tryIt")}</h5>
            </CardHeader>
            <CardBody>
              {selected ? (
                <>
                  <p>
                    <Badge color={METHOD_COLOR[selected.method] ?? "secondary"} className="me-2">
                      {selected.method}
                    </Badge>
                    <code>{selected.path}</code>
                  </p>
                  {selected.pathParams.map(param => (
                    <div key={param} className="mb-2">
                      <label className="form-label small">{param}</label>
                      <Input
                        value={pathValues[param] ?? ""}
                        onChange={e =>
                          setPathValues(prev => ({ ...prev, [param]: e.target.value }))
                        }
                      />
                    </div>
                  ))}
                  <div className="mb-2">
                    <label className="form-label small">
                      {t("mer.devConsole.queryString")}
                      {selected.queryParams.length
                        ? ` (${selected.queryParams.join(", ")})`
                        : ""}
                    </label>
                    <Input
                      placeholder="page=1&pageSize=20"
                      value={queryText}
                      onChange={e => setQueryText(e.target.value)}
                    />
                  </div>
                  {selected.hasBody && (
                    <div className="mb-2">
                      <label className="form-label small">{t("mer.devConsole.bodyJson")}</label>
                      <Input
                        type="textarea"
                        rows={6}
                        value={bodyText}
                        onChange={e => setBodyText(e.target.value)}
                        style={{ fontFamily: "monospace" }}
                      />
                    </div>
                  )}
                  <Button color="primary" onClick={send} disabled={sending}>
                    {sending ? <Spinner size="sm" /> : t("mer.devConsole.send")}
                  </Button>
                  {result && (
                    <div className="mt-3">
                      <Badge color={statusColor(result.status)} className="me-2">
                        {result.status || "ERR"}
                      </Badge>
                      <span className="text-muted small">{result.durationMs} ms</span>
                      <pre
                        className="mt-2 p-2 bg-light"
                        style={{ maxHeight: 360, overflow: "auto", fontSize: 12 }}
                      >
                        {JSON.stringify(result.body, null, 2)}
                      </pre>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-muted mb-0">{t("mer.devConsole.pickRoute")}</p>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center">
              <h5 className="mb-0">
                {t("mer.devConsole.requestLog")}
                {stats &&
                  ` · ${stats.total} · ${t("mer.devConsole.errorRate")} ${stats.errorRatePercent}% · avg ${stats.avgDurationMs}ms · p95 ${stats.p95DurationMs}ms`}
              </h5>
              <span>
                <Button
                  size="sm"
                  color={liveTail ? "success" : "secondary"}
                  className="me-2"
                  onClick={() => setLiveTail(prev => !prev)}
                >
                  {liveTail ? t("mer.devConsole.turnOff") : t("mer.devConsole.turnOn")}
                </Button>
                <Button
                  size="sm"
                  color="danger"
                  outline
                  onClick={() =>
                    clearDevConsoleRequests()
                      .then(loadRequests)
                      .catch(e => setError(userFacingErrorText(e)))
                  }
                >
                  {t("mer.devConsole.clearLogs")}
                </Button>
              </span>
            </CardHeader>
            <CardBody>
              <div style={{ maxHeight: 420, overflowY: "auto", fontFamily: "monospace", fontSize: 12 }}>
                {requests.length === 0 && (
                  <p className="text-muted">{t("mer.devConsole.noRequests")}</p>
                )}
                {requests.map((request, index) => (
                  <div key={`${request.requestId}-${index}`} className="py-1 border-bottom">
                    <span className="text-muted">
                      {new Date(request.at).toLocaleTimeString()}
                    </span>{" "}
                    <Badge color={METHOD_COLOR[request.method] ?? "secondary"}>
                      {request.method}
                    </Badge>{" "}
                    <Badge color={statusColor(request.status)}>{request.status}</Badge>{" "}
                    {request.path}{" "}
                    <span className="text-muted">
                      {request.durationMs}ms
                      {request.module ? ` · ${request.module}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
