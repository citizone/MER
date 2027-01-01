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
  connectDevConsoleStream,
  exportDevConsoleRequests,
  getDevConsoleInsights,
  getDevConsoleStatus,
  listDevConsoleModules,
  listDevConsoleRequests,
  listDevConsoleRoutes,
  tryItRequest,
  type DevConsoleRequest,
  type DevConsoleRequestStats,
  type DevConsoleRoute,
  type DevConsoleInsights,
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
  const [insights, setInsights] = useState<DevConsoleInsights | null>(null);
  const [logMethod, setLogMethod] = useState("");
  const [logStatusClass, setLogStatusClass] = useState("");
  const [logSearch, setLogSearch] = useState("");
  const [streamConnected, setStreamConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = typeof window !== "undefined" ? getStoredSession() : null;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadRequests = useCallback(() => {
    getDevConsoleInsights().then(setInsights).catch(() => undefined);
    listDevConsoleRequests({
      limit: 100,
      method: logMethod || undefined,
      statusClass: logStatusClass || undefined,
      search: logSearch || undefined,
    })
      .then(data => {
        setRequests(data.items);
        setStats(data.stats);
      })
      .catch(() => undefined);
  }, [logMethod, logStatusClass, logSearch]);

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

  useEffect(() => {
    if (!liveTail) return;
    return connectDevConsoleStream({
      onRequest: entry =>
        setRequests(prev => [entry, ...prev].slice(0, 100)),
      onInsights: setInsights,
      onState: setStreamConnected,
    });
  }, [liveTail]);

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
                </Badge>{" "}
                <Badge color={streamConnected ? "success" : "warning"}>
                  {streamConnected
                    ? t("mer.devConsole.streamConnected")
                    : t("mer.devConsole.streamPolling")}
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


      {insights && insights.alerts.length > 0 && (
        <Row>
          <Col>
            {insights.alerts.map((alert, index) => (
              <div
                key={`${alert.kind}-${index}`}
                className={`alert alert-${alert.severity === "critical" ? "danger" : "warning"} py-2`}
                role="alert"
              >
                <strong>{t("mer.devConsole.alert")}:</strong> {alert.message}
              </div>
            ))}
          </Col>
        </Row>
      )}
      {insights && (
        <Row>
          <Col xl={4}>
            <Card>
              <CardHeader>
                <h5 className="mb-0">{t("mer.devConsole.health")}</h5>
              </CardHeader>
              <CardBody className="text-center">
                <div
                  className="fw-bold"
                  style={{
                    fontSize: 44,
                    color:
                      insights.healthScore >= 90
                        ? "#2ab57d"
                        : insights.healthScore >= 70
                          ? "#f1b44c"
                          : "#f46a6a",
                  }}
                >
                  {insights.healthScore}
                </div>
                <div className="text-muted small">
                  {t("mer.devConsole.requestsPerMinute")}: {insights.requestsPerMinute}
                </div>
                <div className="d-flex align-items-end justify-content-center gap-1 mt-3" style={{ height: 64 }}>
                  {insights.throughput.map(point => {
                    const max = Math.max(1, ...insights.throughput.map(p => p.count));
                    return (
                      <div
                        key={point.at}
                        title={`${new Date(point.at).toLocaleTimeString()} · ${point.count} · ${point.errors} err`}
                        style={{
                          width: 8,
                          height: `${Math.max(4, (point.count / max) * 64)}px`,
                          background: point.errors > 0 ? "#f46a6a" : "#556ee6",
                          borderRadius: 2,
                        }}
                      />
                    );
                  })}
                </div>
                <div className="text-muted small mt-1">
                  {t("mer.devConsole.throughput30m")}
                </div>
              </CardBody>
            </Card>
          </Col>
          <Col xl={4}>
            <Card>
              <CardHeader>
                <h5 className="mb-0">{t("mer.devConsole.topRoutes")}</h5>
              </CardHeader>
              <CardBody>
                <Table size="sm">
                  <tbody>
                    {insights.topRoutes.map(route => (
                      <tr key={`${route.method} ${route.path}`}>
                        <td>
                          <Badge color={METHOD_COLOR[route.method] ?? "secondary"}>
                            {route.method}
                          </Badge>
                        </td>
                        <td>
                          <code style={{ fontSize: 11 }}>{route.path}</code>
                          <div className="text-muted small">
                            {route.count} · {route.errors} err · p95 {route.p95DurationMs}ms
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </CardBody>
            </Card>
          </Col>
          <Col xl={4}>
            <Card>
              <CardHeader>
                <h5 className="mb-0">{t("mer.devConsole.moduleStats")}</h5>
              </CardHeader>
              <CardBody>
                <Table size="sm">
                  <tbody>
                    {insights.modules.slice(0, 10).map(row => (
                      <tr key={row.module}>
                        <td>{row.module}</td>
                        <td className="text-end">
                          {row.count}
                          <div className="text-muted small">
                            {row.errorRatePercent}% err · p95 {row.p95DurationMs}ms
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <h6 className="mt-3">{t("mer.devConsole.topSlow")}</h6>
                {insights.topSlow.slice(0, 5).map((row, index) => (
                  <div key={`${row.requestId}-${index}`} className="small py-1 border-bottom">
                    <Badge color={statusColor(row.status)}>{row.status}</Badge>{" "}
                    <code style={{ fontSize: 11 }}>{row.method} {row.path}</code>{" "}
                    <span className="text-muted">{row.durationMs}ms</span>
                  </div>
                ))}
              </CardBody>
            </Card>
          </Col>
        </Row>
      )}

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
              <Row className="g-2 mb-3">
                <Col md={3}>
                  <Input type="select" value={logMethod} onChange={e => setLogMethod(e.target.value)}>
                    {METHODS.map(m => (
                      <option key={m} value={m}>
                        {m || t("mer.devConsole.allMethods")}
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col md={3}>
                  <Input
                    type="select"
                    value={logStatusClass}
                    onChange={e => setLogStatusClass(e.target.value)}
                  >
                    <option value="">{t("mer.devConsole.allStatuses")}</option>
                    {["2xx", "3xx", "4xx", "5xx"].map(cls => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col md={6}>
                  <Input
                    placeholder={t("mer.devConsole.searchLogs")}
                    value={logSearch}
                    onChange={e => setLogSearch(e.target.value)}
                  />
                </Col>
              </Row>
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
