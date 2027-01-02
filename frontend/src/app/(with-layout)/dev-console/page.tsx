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
import { getStoredSession, MER_API_URL, userFacingErrorText } from "@/lib/mer/api";
import { getDefaultOrgId } from "@/lib/mer/auth";
import { getSessionPermissions } from "@/lib/mer/permissions";
import {
  clearDevConsoleRequests,
  createDevConsoleCollection,
  deleteDevConsoleCollection,
  listDevConsoleAudit,
  listDevConsoleCollections,
  replaceDevConsoleCollection,
  connectDevConsoleStream,
  exportDevConsoleRequests,
  getDevConsoleInsights,
  getDevConsoleStatus,
  listDevConsoleModules,
  listDevConsoleRequests,
  listDevConsoleRoutes,
  restartDevConsoleService,
  getDevConsoleAlertSettings,
  replaceDevConsoleAlertSettings,
  resetDevConsoleAlertSettings,
  cleanupDevConsoleTraces,
  tryItRequest,
  type DevConsoleRequest,
  type DevConsoleRequestStats,
  type DevConsoleRoute,
  type DevConsoleInsights,
  type DevConsoleStatus,
  type DevConsoleAuditItem,
  type DevConsoleCollection,
  type DevConsoleSavedRequest,
  type DevConsoleAlertSettings,
  type DevConsoleCleanupResult,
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

// Try-it history (browser-local, max 20): request shape + outcome
// only — never tokens/secrets. Replay reloads the form.
interface TryItHistoryEntry {
  at: number;
  route: DevConsoleRoute;
  pathValues: Record<string, string>;
  queryText: string;
  bodyText: string;
  expectedStatus: string;
  status: number;
  durationMs: number;
  pass: boolean | null;
}
const TRY_IT_HISTORY_KEY = "dev-console-try-it-history-v1";
const TRY_IT_HISTORY_MAX = 20;

function loadTryItHistory(): TryItHistoryEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(TRY_IT_HISTORY_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.slice(0, TRY_IT_HISTORY_MAX) : [];
  } catch {
    return [];
  }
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
  const [windowHours, setWindowHours] = useState(24);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [orgVar, setOrgVar] = useState("");
  const [expectedStatus, setExpectedStatus] = useState("");
  const [assertError, setAssertError] = useState<string | null>(null);
  const [tryItHistory, setTryItHistory] = useState<TryItHistoryEntry[]>([]);
  const [collections, setCollections] = useState<DevConsoleCollection[]>([]);
  const [collectionsError, setCollectionsError] = useState<string | null>(null);
  const [collectionName, setCollectionName] = useState("");
  const [targetCollectionId, setTargetCollectionId] = useState("");
  const [collectionMsg, setCollectionMsg] = useState<string | null>(null);
  const [auditItems, setAuditItems] = useState<DevConsoleAuditItem[]>([]);
  const [auditModule, setAuditModule] = useState("");
  const [auditAction, setAuditAction] = useState("");
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditLoaded, setAuditLoaded] = useState(false);
  const [restartStep, setRestartStep] = useState<0 | 1>(0);
  const [restartState, setRestartState] = useState<
    "idle" | "waiting" | "back" | "timeout" | "error"
  >("idle");
  const [restartMsg, setRestartMsg] = useState<string | null>(null);
  const [restartElapsed, setRestartElapsed] = useState(0);
  const restartPoll = useRef<ReturnType<typeof setInterval> | null>(null);
  const [alertForm, setAlertForm] = useState<Record<string, string>>({});
  const [alertEnabled, setAlertEnabled] = useState<
    DevConsoleAlertSettings["enabled"] | null
  >(null);
  const [alertSource, setAlertSource] = useState<"database" | "default" | null>(
    null
  );
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [resetStep, setResetStep] = useState<0 | 1>(0);
  const [cleanupStep, setCleanupStep] = useState<0 | 1>(0);
  const [cleanupResult, setCleanupResult] =
    useState<DevConsoleCleanupResult | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const session = typeof window !== "undefined" ? getStoredSession() : null;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadRequests = useCallback(() => {
    getDevConsoleInsights(windowHours).then(setInsights).catch(() => undefined);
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
  }, [logMethod, logStatusClass, logSearch, windowHours]);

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
    listDevConsoleCollections()
      .then(data => setCollections(data.items))
      .catch(e => setCollectionsError(userFacingErrorText(e)));
    getDevConsoleAlertSettings()
      .then(data => applyAlertSettings(data.settings, data.source))
      .catch(e => setSettingsError(userFacingErrorText(e)));
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    const handle = setTimeout(loadRoutes, 300);
    return () => clearTimeout(handle);
  }, [loadRoutes]);

  useEffect(() => {
    setTryItHistory(loadTryItHistory());
    setOrgVar(getDefaultOrgId());
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
      // Stream ticks carry only live rollups; keep the smart panels.
      onInsights: next =>
        setInsights(prev =>
          prev
            ? {
                ...next,
                windowHours: prev.windowHours,
                granularity: prev.granularity,
                source: prev.source,
                generatedAt: prev.generatedAt,
                sampleSize: prev.sampleSize,
                history: prev.history,
                routeHealth: prev.routeHealth,
                diagnostics: prev.diagnostics,
              }
            : next
        ),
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

  // {{orgId}} variable substitution (path params, query, body, cURL).
  const applyOrgVar = (text: string) =>
    orgVar ? text.split("{{orgId}}").join(orgVar) : text;

  const resolvedPath = () => {
    if (!selected) return "";
    let path = selected.path.replace(/^\/api\/v1/, "");
    for (const [key, value] of Object.entries(pathValues)) {
      path = path.replace(`:${key}`, encodeURIComponent(applyOrgVar(value)));
    }
    return applyOrgVar(path);
  };

  const send = async () => {
    if (!selected) return;
    const expected = expectedStatus.trim()
      ? Number(expectedStatus.trim())
      : null;
    if (
      expected !== null &&
      (!Number.isInteger(expected) || expected < 100 || expected > 599)
    ) {
      setAssertError("expected status: 100..599");
      return;
    }
    setAssertError(null);
    const path = resolvedPath();
    const query: Record<string, string> = {};
    for (const pair of applyOrgVar(queryText).split("&")) {
      const [k, v] = pair.split("=");
      if (k?.trim()) query[k.trim()] = (v ?? "").trim();
    }
    let body: unknown;
    if (bodyText.trim()) {
      try {
        body = JSON.parse(applyOrgVar(bodyText));
      } catch {
        setResult({ status: 0, durationMs: 0, body: { error: t("mer.devConsole.invalidJson") } });
        return;
      }
    }
    setSending(true);
    try {
      const outcome = await tryItRequest({ method: selected.method, path, query, body });
      setResult(outcome);
      const entry: TryItHistoryEntry = {
        at: Date.now(),
        route: selected,
        pathValues,
        queryText,
        bodyText,
        expectedStatus,
        status: outcome.status,
        durationMs: outcome.durationMs,
        pass: expected === null ? null : outcome.status === expected,
      };
      setTryItHistory(prev => {
        const next = [entry, ...prev].slice(0, TRY_IT_HISTORY_MAX);
        try {
          localStorage.setItem(TRY_IT_HISTORY_KEY, JSON.stringify(next));
        } catch {
          // Storage full/blocked: history stays in memory only.
        }
        return next;
      });
      loadRequests();
    } finally {
      setSending(false);
    }
  };

  const replayHistory = (entry: TryItHistoryEntry) => {
    setSelected(entry.route);
    setPathValues(entry.pathValues);
    setQueryText(entry.queryText);
    setBodyText(entry.bodyText);
    setExpectedStatus(entry.expectedStatus);
    setResult(null);
    setAssertError(null);
  };

  const clearTryItHistory = () => {
    setTryItHistory([]);
    try {
      localStorage.removeItem(TRY_IT_HISTORY_KEY);
    } catch {
      // Ignore storage errors; in-memory history is already cleared.
    }
  };

  // Click a route in Route health / Diagnostics → filter the log.
  const filterLogByRoute = (methodValue: string, path: string) => {
    setLogMethod(methodValue);
    setLogSearch(path);
  };

  // Copy the current Try-it as cURL. Token stays a placeholder —
  // the real session token never leaves the browser via clipboard.
  const copyCurl = async () => {
    if (!selected) return;
    const path = resolvedPath();
    const query = queryText.trim() ? `?${applyOrgVar(queryText.trim())}` : "";
    const lines = [
      `curl -X ${selected.method} '${MER_API_URL}${path}${query}'`,
      `  -H 'Authorization: Bearer $MER_TOKEN'`,
    ];
    if (selected.hasBody && bodyText.trim()) {
      lines.push(`  -H 'Content-Type: application/json'`);
      lines.push(`  -d '${applyOrgVar(bodyText.trim()).replace(/'/g, "'\\''")}'`);
    }
    await navigator.clipboard?.writeText(lines.join(" \\\n"));
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };


  const currentSavedRequest = (): DevConsoleSavedRequest | null => {
    if (!selected) return null;
    let body: unknown = null;
    if (bodyText.trim()) {
      try {
        body = JSON.parse(bodyText);
      } catch {
        setCollectionMsg(t("mer.devConsole.invalidJson"));
        return null;
      }
    }
    const expected = expectedStatus.trim()
      ? Number(expectedStatus.trim())
      : null;
    return {
      name: `${selected.method} ${selected.path}`,
      method: selected.method,
      path: selected.path,
      query: queryText,
      body,
      expectedStatus:
        expected !== null && Number.isInteger(expected) ? expected : null,
      pathValues,
    };
  };

  const saveToCollection = async () => {
    const request = currentSavedRequest();
    if (!request) return;
    setCollectionMsg(null);
    try {
      if (targetCollectionId) {
        const existing = collections.find(c => c.id === targetCollectionId);
        if (!existing) return;
        const updated = await replaceDevConsoleCollection(existing.id, {
          name: existing.name,
          requests: [...existing.requests, request],
        });
        setCollections(prev =>
          prev.map(c => (c.id === updated.id ? updated : c))
        );
      } else {
        const name = collectionName.trim();
        if (!name) {
          setCollectionMsg(t("mer.devConsole.collectionName"));
          return;
        }
        const created = await createDevConsoleCollection({
          name,
          requests: [request],
        });
        setCollections(prev => [...prev, created]);
        setCollectionName("");
      }
      setCollectionsError(null);
      setCollectionMsg(t("mer.devConsole.saved"));
    } catch (e) {
      setCollectionMsg(userFacingErrorText(e));
    }
  };

  const loadSavedRequest = (request: DevConsoleSavedRequest) => {
    const pathParams = request.path
      .split("/")
      .filter(segment => segment.startsWith(":"))
      .map(segment => segment.slice(1));
    setSelected({
      module: "",
      method: request.method,
      path: request.path,
      permission: null,
      publicRoute: false,
      pathParams,
      queryParams: [],
      hasBody: request.body !== null,
      file: "",
    });
    setPathValues(request.pathValues ?? {});
    setQueryText(request.query ?? "");
    setBodyText(
      request.body === null ? "" : JSON.stringify(request.body, null, 2)
    );
    setExpectedStatus(
      request.expectedStatus ? String(request.expectedStatus) : ""
    );
    setResult(null);
    setAssertError(null);
  };

  const removeCollection = async (id: string) => {
    try {
      await deleteDevConsoleCollection(id);
      setCollections(prev => prev.filter(c => c.id !== id));
    } catch (e) {
      setCollectionMsg(userFacingErrorText(e));
    }
  };

  const removeSavedRequest = async (
    collection: DevConsoleCollection,
    index: number
  ) => {
    try {
      const updated = await replaceDevConsoleCollection(collection.id, {
        name: collection.name,
        requests: collection.requests.filter((_, i) => i !== index),
      });
      setCollections(prev =>
        prev.map(c => (c.id === updated.id ? updated : c))
      );
    } catch (e) {
      setCollectionMsg(userFacingErrorText(e));
    }
  };

  const loadAudit = async () => {
    setAuditError(null);
    if (!orgVar.trim()) {
      setAuditError(t("mer.devConsole.auditOrgRequired"));
      return;
    }
    try {
      const data = await listDevConsoleAudit({
        orgId: orgVar.trim(),
        module: auditModule.trim() || undefined,
        action: auditAction.trim() || undefined,
        limit: 50,
      });
      setAuditItems(data.items);
      setAuditLoaded(true);
    } catch (e) {
      setAuditError(userFacingErrorText(e));
    }
  };

  const ALERT_FIELDS: { key: string; label: string; step: string }[] = [
    { key: "errorRateWarnPercent", label: t("mer.devConsole.errorRateWarn"), step: "0.1" },
    { key: "errorRateCriticalPercent", label: t("mer.devConsole.errorRateCritical"), step: "0.1" },
    { key: "p95WarnMs", label: t("mer.devConsole.p95Warn"), step: "1" },
    { key: "p95CriticalMs", label: t("mer.devConsole.p95Critical"), step: "1" },
    { key: "routeFailRatePercent", label: t("mer.devConsole.routeFailRate"), step: "0.1" },
    { key: "trafficSpikeMultiplier", label: t("mer.devConsole.trafficSpike"), step: "0.1" },
    { key: "minRequests", label: t("mer.devConsole.minRequests"), step: "1" },
    { key: "retentionDays", label: t("mer.devConsole.retentionDays"), step: "1" },
  ];
  const ALERT_ENABLED_FIELDS: {
    key: keyof DevConsoleAlertSettings["enabled"];
    label: string;
  }[] = [
    { key: "errorRate", label: t("mer.devConsole.alertEnabledErrorRate") },
    { key: "latency", label: t("mer.devConsole.alertEnabledLatency") },
    { key: "failingRoute", label: t("mer.devConsole.alertEnabledFailingRoute") },
    { key: "trafficSpike", label: t("mer.devConsole.alertEnabledTrafficSpike") },
  ];

  const applyAlertSettings = (
    settings: DevConsoleAlertSettings,
    source: "database" | "default"
  ) => {
    const form: Record<string, string> = {};
    for (const field of ALERT_FIELDS) {
      form[field.key] = String(
        settings[field.key as keyof DevConsoleAlertSettings]
      );
    }
    setAlertForm(form);
    setAlertEnabled(settings.enabled);
    setAlertSource(source);
  };

  const canManage =
    getSessionPermissions()?.includes("platform.tenants.manage") ?? false;
  const ownDbOk = status?.database?.ok ?? false;
  const settingsDisabled = !canManage || !ownDbOk || settingsBusy;

  const saveAlertSettings = async () => {
    if (!alertEnabled) return;
    setSettingsBusy(true);
    setSettingsError(null);
    setSettingsMsg(null);
    try {
      const settings = { enabled: alertEnabled } as DevConsoleAlertSettings;
      for (const field of ALERT_FIELDS) {
        (settings as unknown as Record<string, number>)[field.key] = Number(
          alertForm[field.key]
        );
      }
      const data = await replaceDevConsoleAlertSettings(settings);
      applyAlertSettings(data.settings, data.source);
      setSettingsMsg(t("mer.devConsole.settingsSaved"));
      loadRequests();
    } catch (e) {
      setSettingsError(userFacingErrorText(e));
    } finally {
      setSettingsBusy(false);
    }
  };

  const resetAlertSettings = async () => {
    setResetStep(0);
    setSettingsBusy(true);
    setSettingsError(null);
    setSettingsMsg(null);
    try {
      const data = await resetDevConsoleAlertSettings();
      applyAlertSettings(data.settings, data.source);
      setSettingsMsg(t("mer.devConsole.settingsReset"));
      loadRequests();
    } catch (e) {
      setSettingsError(userFacingErrorText(e));
    } finally {
      setSettingsBusy(false);
    }
  };

  const runCleanup = async (dryRun: boolean) => {
    setCleanupStep(0);
    setSettingsBusy(true);
    setSettingsError(null);
    try {
      const retentionDays = Number(alertForm.retentionDays);
      const data = await cleanupDevConsoleTraces({
        dryRun,
        retentionDays: Number.isFinite(retentionDays)
          ? retentionDays
          : undefined,
      });
      setCleanupResult(data);
      if (!dryRun) {
        getDevConsoleStatus().then(setStatus).catch(() => undefined);
      }
    } catch (e) {
      setSettingsError(userFacingErrorText(e));
    } finally {
      setSettingsBusy(false);
    }
  };

  const canRestart = canManage;
  const restartCapability = status?.restart;
  const [nowTick, setNowTick] = useState(() => Date.now());
  const restartCooldownSeconds = restartCapability?.lastRequestedAt
    ? Math.max(
        0,
        Math.ceil(
          (restartCapability.lastRequestedAt +
            restartCapability.cooldownMs -
            nowTick) /
            1000
        )
      )
    : Math.ceil((restartCapability?.cooldownRemainingMs ?? 0) / 1000);
  useEffect(() => {
    if (restartCooldownSeconds <= 0) return;
    const handle = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(handle);
  }, [restartCooldownSeconds > 0]);

  const confirmRestart = async () => {
    const startedAtBefore = status?.startedAt ?? 0;
    setRestartStep(0);
    setRestartState("waiting");
    setRestartMsg(null);
    setRestartElapsed(0);
    try {
      await restartDevConsoleService();
    } catch (e) {
      setRestartState("error");
      setRestartMsg(userFacingErrorText(e));
      getDevConsoleStatus().then(setStatus).catch(() => undefined);
      return;
    }
    // Poll status until a new process answers (startedAt moved) or
    // the wait budget runs out; the old process may answer briefly
    // before SIGTERM lands, so only a newer startedAt counts.
    const waitStarted = Date.now();
    if (restartPoll.current) clearInterval(restartPoll.current);
    restartPoll.current = setInterval(() => {
      const elapsed = Math.round((Date.now() - waitStarted) / 1000);
      setRestartElapsed(elapsed);
      getDevConsoleStatus()
        .then(next => {
          if (next.startedAt > startedAtBefore) {
            if (restartPoll.current) clearInterval(restartPoll.current);
            setStatus(next);
            setRestartState("back");
          }
        })
        .catch(() => undefined);
      if (elapsed >= 90) {
        if (restartPoll.current) clearInterval(restartPoll.current);
        setRestartState("timeout");
      }
    }, 2000);
  };

  useEffect(
    () => () => {
      if (restartPoll.current) clearInterval(restartPoll.current);
    },
    []
  );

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
              {getSessionPermissions() !== null &&
              !getSessionPermissions()?.includes("platform.tenants.read") ? (
                <Alert color="warning">
                  {t("mer.devConsole.platformRequired")}{" "}
                  <a href="/login?org=platform" className="alert-link">
                    {t("mer.devConsole.platformLoginLink")}
                  </a>
                </Alert>
              ) : null}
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
                    [
                      "RSS",
                      `${status.memory?.rssMb ?? status.memoryMb.rss} MB`,
                    ],
                    [
                      t("mer.devConsole.ownDatabase"),
                      status.database
                        ? status.database.ok
                          ? `ok · ${status.database.latencyMs ?? "?"}ms`
                          : status.database.configured
                            ? "error"
                            : "off"
                        : "—",
                    ],
                    [
                      t("mer.devConsole.traceBuffer"),
                      status.traceBuffer
                        ? `${status.traceBuffer.size}/${status.traceBuffer.capacity}`
                        : "—",
                    ],
                    [
                      t("mer.devConsole.eventLoop"),
                      status.eventLoopLagMs !== undefined
                        ? `${status.eventLoopLagMs}ms`
                        : "—",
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
        <Col xl={12}>
          <Card>
            <CardHeader>
              <h5 className="mb-0">{t("mer.devConsole.restart")}</h5>
            </CardHeader>
            <CardBody>
              <p className="text-muted small mb-2">
                {t("mer.devConsole.restartHint")}
              </p>
              {restartState === "waiting" && (
                <Alert color="warning" className="py-2">
                  <Spinner size="sm" className="me-2" />
                  {t("mer.devConsole.restarting")}{" "}
                  {t("mer.devConsole.restartElapsed", {
                    seconds: restartElapsed,
                  })}
                </Alert>
              )}
              {restartState === "back" && (
                <Alert color="success" className="py-2">
                  {t("mer.devConsole.restartBack")}
                </Alert>
              )}
              {restartState === "timeout" && (
                <Alert color="danger" className="py-2">
                  {t("mer.devConsole.restartTimeout")}
                </Alert>
              )}
              {restartState === "error" && restartMsg && (
                <Alert color="danger" className="py-2">
                  {restartMsg}
                </Alert>
              )}
              {!canRestart && (
                <p className="text-muted small mb-2">
                  {t("mer.devConsole.restartNoPermission")}
                </p>
              )}
              {restartCapability && !restartCapability.allowed && (
                <p className="text-muted small mb-2">
                  {t("mer.devConsole.restartDisabled")}
                </p>
              )}
              {restartCooldownSeconds > 0 && restartState !== "waiting" && (
                <p className="text-muted small mb-2">
                  {t("mer.devConsole.restartCooldown", {
                    seconds: restartCooldownSeconds,
                  })}
                </p>
              )}
              {restartStep === 0 ? (
                <Button
                  color="danger"
                  outline
                  disabled={
                    !canRestart ||
                    !restartCapability?.allowed ||
                    restartCooldownSeconds > 0 ||
                    restartState === "waiting"
                  }
                  onClick={() => setRestartStep(1)}
                >
                  <i className="ri-restart-line me-1" />
                  {t("mer.devConsole.restart")}
                </Button>
              ) : (
                <span className="d-inline-flex align-items-center gap-2">
                  <strong>{t("mer.devConsole.restartConfirm")}</strong>
                  <Button color="danger" onClick={confirmRestart}>
                    {t("mer.devConsole.restartConfirmButton")}
                  </Button>
                  <Button
                    color="secondary"
                    outline
                    onClick={() => setRestartStep(0)}
                  >
                    {t("mer.devConsole.restartCancel")}
                  </Button>
                </span>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader>
              <h5 className="mb-0">{t("mer.devConsole.alertSettings")}</h5>
            </CardHeader>
            <CardBody>
              <p className="text-muted small mb-2">
                {t("mer.devConsole.alertSettingsHint")}{" "}
                {alertSource &&
                  t(
                    alertSource === "database"
                      ? "mer.devConsole.alertSourceDatabase"
                      : "mer.devConsole.alertSourceDefault"
                  )}
              </p>
              {!canManage && (
                <p className="text-muted small mb-2">
                  {t("mer.devConsole.settingsNoPermission")}
                </p>
              )}
              {status && !ownDbOk && (
                <p className="text-muted small mb-2">
                  {t("mer.devConsole.settingsDbUnavailable")}
                </p>
              )}
              {settingsError && (
                <Alert color="danger" className="py-2">
                  {settingsError}
                </Alert>
              )}
              {settingsMsg && (
                <Alert color="success" className="py-2">
                  {settingsMsg}
                </Alert>
              )}
              <Row>
                {ALERT_FIELDS.map(field => (
                  <Col key={field.key} md={3} sm={6} className="mb-2">
                    <label className="form-label small" htmlFor={`alert-${field.key}`}>
                      {field.label}
                    </label>
                    <Input
                      id={`alert-${field.key}`}
                      type="number"
                      step={field.step}
                      value={alertForm[field.key] ?? ""}
                      disabled={settingsDisabled}
                      onChange={e =>
                        setAlertForm(prev => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                    />
                  </Col>
                ))}
              </Row>
              <Row className="mb-2">
                {ALERT_ENABLED_FIELDS.map(field => (
                  <Col key={field.key} md={3} sm={6}>
                    <label className="form-check-label small">
                      <Input
                        type="checkbox"
                        className="form-check-input me-1"
                        checked={alertEnabled?.[field.key] ?? false}
                        disabled={settingsDisabled || !alertEnabled}
                        onChange={e =>
                          setAlertEnabled(prev =>
                            prev
                              ? { ...prev, [field.key]: e.target.checked }
                              : prev
                          )
                        }
                      />
                      {field.label}
                    </label>
                  </Col>
                ))}
              </Row>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                <Button
                  color="primary"
                  disabled={settingsDisabled || !alertEnabled}
                  onClick={saveAlertSettings}
                >
                  {t("mer.devConsole.saveSettings")}
                </Button>
                {resetStep === 0 ? (
                  <Button
                    color="secondary"
                    outline
                    disabled={settingsDisabled}
                    onClick={() => setResetStep(1)}
                  >
                    {t("mer.devConsole.resetSettings")}
                  </Button>
                ) : (
                  <span className="d-inline-flex align-items-center gap-2">
                    <strong>{t("mer.devConsole.resetSettingsConfirm")}</strong>
                    <Button color="danger" onClick={resetAlertSettings}>
                      {t("mer.devConsole.resetSettings")}
                    </Button>
                    <Button
                      color="secondary"
                      outline
                      onClick={() => setResetStep(0)}
                    >
                      {t("mer.devConsole.restartCancel")}
                    </Button>
                  </span>
                )}
              </div>
              <p className="text-muted small mb-2">
                {status?.retention?.lastCleanupAt
                  ? t("mer.devConsole.lastCleanup", {
                      at: new Date(
                        status.retention.lastCleanupAt
                      ).toLocaleString(),
                      deleted: status.retention.lastDeleted ?? 0,
                    })
                  : t("mer.devConsole.neverCleaned")}
              </p>
              {cleanupResult && (
                <Alert color="info" className="py-2">
                  {cleanupResult.dryRun
                    ? t("mer.devConsole.cleanupPreview", {
                        count: cleanupResult.wouldDelete,
                        cutoff: new Date(
                          cleanupResult.cutoffAt
                        ).toLocaleString(),
                        batch: cleanupResult.batchLimit,
                      })
                    : t("mer.devConsole.cleanupDone", {
                        deleted: cleanupResult.deleted,
                        remaining: cleanupResult.remaining,
                      })}
                </Alert>
              )}
              <div className="d-flex flex-wrap align-items-center gap-2">
                <Button
                  color="info"
                  outline
                  disabled={settingsDisabled}
                  onClick={() => runCleanup(true)}
                >
                  {t("mer.devConsole.cleanupDryRun")}
                </Button>
                {cleanupStep === 0 ? (
                  <Button
                    color="danger"
                    outline
                    disabled={settingsDisabled}
                    onClick={() => setCleanupStep(1)}
                  >
                    {t("mer.devConsole.cleanupRun")}
                  </Button>
                ) : (
                  <span className="d-inline-flex align-items-center gap-2">
                    <strong>{t("mer.devConsole.cleanupConfirm")}</strong>
                    <Button color="danger" onClick={() => runCleanup(false)}>
                      {t("mer.devConsole.cleanupRun")}
                    </Button>
                    <Button
                      color="secondary"
                      outline
                      onClick={() => setCleanupStep(0)}
                    >
                      {t("mer.devConsole.restartCancel")}
                    </Button>
                  </span>
                )}
              </div>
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

      {insights?.history && (
        <Row>
          <Col xl={12}>
            <Card>
              <CardHeader className="d-flex justify-content-between align-items-center">
                <h5 className="mb-0">
                  {t("mer.devConsole.history")} · {insights.windowHours}h · {insights.granularity} ·{" "}
                  {insights.sampleSize} req
                </h5>
                <span className="d-flex align-items-center gap-2">
                  <Badge color={insights.source === "database" ? "success" : "warning"}>
                    {insights.source}
                  </Badge>
                  <Input
                    type="select"
                    bsSize="sm"
                    style={{ width: 90 }}
                    value={windowHours}
                    onChange={e => setWindowHours(Number(e.target.value))}
                  >
                    {[1, 6, 24, 72, 168].map(hours => (
                      <option key={hours} value={hours}>
                        {hours}h
                      </option>
                    ))}
                  </Input>
                </span>
              </CardHeader>
              <CardBody>
                <div className="d-flex align-items-end gap-1" style={{ height: 90 }}>
                  {insights.history.map(bucket => {
                    const max = Math.max(
                      1,
                      ...insights.history!.map(b => b.total)
                    );
                    const okHeight = ((bucket.total - bucket.errors) / max) * 90;
                    const errHeight = (bucket.errors / max) * 90;
                    return (
                      <div
                        key={bucket.bucketStart}
                        className="d-flex flex-column justify-content-end flex-grow-1"
                        style={{ height: 90, minWidth: 3 }}
                        title={`${new Date(bucket.bucketStart).toLocaleString()} · ${bucket.total} req · ${bucket.errors} err · avg ${bucket.avgMs}ms · p95 ${bucket.p95Ms}ms`}
                      >
                        <div style={{ height: Math.max(bucket.errors ? 3 : 0, errHeight), background: "#f46a6a" }} />
                        <div style={{ height: Math.max(bucket.total ? 3 : 1, okHeight), background: "#556ee6", borderRadius: 2 }} />
                      </div>
                    );
                  })}
                </div>
                <div className="text-muted small mt-1">
                  max p95 {Math.max(0, ...insights.history.map(b => b.p95Ms))}ms
                </div>
              </CardBody>
            </Card>
          </Col>
        </Row>
      )}

      {insights?.routeHealth && insights.diagnostics && (
        <Row>
          <Col xl={7}>
            <Card>
              <CardHeader>
                <h5 className="mb-0">{t("mer.devConsole.routeHealth")} · p50 / p95 / p99</h5>
              </CardHeader>
              <CardBody>
                <div style={{ maxHeight: 420, overflowY: "auto" }}>
                  <Table size="sm" hover>
                    <thead>
                      <tr>
                        <th>{t("mer.devConsole.route")}</th>
                        <th className="text-end">{t("mer.devConsole.requestsShort")}</th>
                        <th className="text-end">{t("mer.devConsole.errorPercent")}</th>
                        <th className="text-end">p50</th>
                        <th className="text-end">p95</th>
                        <th className="text-end">p99</th>
                        <th className="text-end">{t("mer.devConsole.lastSeen")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {insights.routeHealth.map(row => (
                        <tr
                          key={`${row.method} ${row.path}`}
                          onClick={() => filterLogByRoute(row.method, row.path)}
                          style={{ cursor: "pointer" }}
                          title={t("mer.devConsole.filterLog")}
                        >
                          <td>
                            <Badge color={METHOD_COLOR[row.method] ?? "secondary"} className="me-1">
                              {row.method}
                            </Badge>
                            <code style={{ fontSize: 11 }}>{row.path}</code>
                            {row.module && (
                              <div className="text-muted small">{row.module}</div>
                            )}
                          </td>
                          <td className="text-end">{row.count}</td>
                          <td className="text-end">
                            <Badge color={row.errorRatePercent >= 20 ? "danger" : row.errorRatePercent > 0 ? "warning" : "success"}>
                              {row.errorRatePercent}%
                            </Badge>
                          </td>
                          <td className="text-end">{row.p50Ms}ms</td>
                          <td className="text-end">{row.p95Ms}ms</td>
                          <td className="text-end">{row.p99Ms}ms</td>
                          <td className="text-end">
                            <Badge color={statusColor(row.lastStatus)}>{row.lastStatus}</Badge>
                          </td>
                        </tr>
                      ))}
                      {insights.routeHealth.length === 0 && (
                        <tr>
                          <td colSpan={7} className="text-muted">
                            {t("mer.devConsole.noRequests")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              </CardBody>
            </Card>
          </Col>
          <Col xl={5}>
            <Card>
              <CardHeader>
                <h5 className="mb-0">{t("mer.devConsole.diagnostics")}</h5>
              </CardHeader>
              <CardBody>
                <h6>{t("mer.devConsole.errorClusters")} · status</h6>
                {insights.diagnostics.errorClusters.length === 0 && (
                  <p className="text-muted small">—</p>
                )}
                {insights.diagnostics.errorClusters.map(cluster => (
                  <div
                    key={`${cluster.method} ${cluster.path} ${cluster.status}`}
                    className="small py-1 border-bottom"
                    onClick={() => filterLogByRoute(cluster.method, cluster.path)}
                    style={{ cursor: "pointer" }}
                    title={t("mer.devConsole.filterLog")}
                  >
                    <Badge color={statusColor(cluster.status)} className="me-1">{cluster.status}</Badge>
                    <code style={{ fontSize: 11 }}>{cluster.method} {cluster.path}</code>{" "}
                    <span className="text-muted">×{cluster.count}</span>
                  </div>
                ))}
                <h6 className="mt-3">{t("mer.devConsole.slowRegressions")} · p95</h6>
                {insights.diagnostics.slowRegressions.length === 0 && (
                  <p className="text-muted small">—</p>
                )}
                {insights.diagnostics.slowRegressions.map(row => (
                  <div key={`${row.method} ${row.path}`} className="small py-1 border-bottom">
                    <Badge color="warning" className="me-1">+{row.deltaPercent}%</Badge>
                    <code style={{ fontSize: 11 }}>{row.method} {row.path}</code>
                    <div className="text-muted">
                      {row.previousP95Ms}ms → {row.recentP95Ms}ms · {row.previousCount}/{row.recentCount} req
                    </div>
                  </div>
                ))}
                <h6 className="mt-3">
                  {t("mer.devConsole.unusedRoutes")} · {insights.diagnostics.unusedRoutes.count} /{" "}
                  {t("mer.devConsole.publicRoute")} · {insights.diagnostics.publicRoutes.count}
                </h6>
                {insights.diagnostics.publicRoutes.sample.slice(0, 5).map(route => (
                  <div key={`pub-${route.method} ${route.path}`} className="small py-1 border-bottom">
                    <Badge color="info" className="me-1">{route.method}</Badge>
                    <code style={{ fontSize: 11 }}>{route.path}</code>{" "}
                    <span className="text-muted">{route.module}</span>
                  </div>
                ))}
                {insights.diagnostics.routesByMethod && (
                  <>
                    <h6 className="mt-3">
                      {t("mer.devConsole.routesByMethod")} · {t("mer.devConsole.statusFacets")}
                    </h6>
                    <div className="small">
                      {Object.entries(insights.diagnostics.routesByMethod).map(
                        ([m, count]) => (
                          <Badge key={m} color={METHOD_COLOR[m] ?? "secondary"} className="me-1">
                            {m} {count}
                          </Badge>
                        )
                      )}
                    </div>
                    {insights.diagnostics.statusFacets && (
                      <div className="small mt-1">
                        {Object.entries(insights.diagnostics.statusFacets.classes).map(
                          ([cls, count]) => (
                            <Badge key={cls} color="secondary" className="me-1">
                              {cls} {count}
                            </Badge>
                          )
                        )}
                        {insights.diagnostics.statusFacets.topStatuses
                          .slice(0, 5)
                          .map(row => (
                            <Badge key={row.status} color={statusColor(row.status)} className="me-1">
                              {row.status} ×{row.count}
                            </Badge>
                          ))}
                      </div>
                    )}
                  </>
                )}
                {insights.diagnostics.duplicateRoutes && (
                  <>
                    <h6 className="mt-3">
                      {t("mer.devConsole.duplicateRoutes")} · {insights.diagnostics.duplicateRoutes.count}
                      {" / "}{t("mer.devConsole.permissionlessRoutes")} ·{" "}
                      {insights.diagnostics.permissionlessRoutes?.count ?? 0}
                    </h6>
                    {insights.diagnostics.duplicateRoutes.sample.slice(0, 5).map(route => (
                      <div
                        key={`dup-${route.method} ${route.path}`}
                        className="small py-1 border-bottom"
                        onClick={() => filterLogByRoute(route.method, route.path)}
                        style={{ cursor: "pointer" }}
                        title={t("mer.devConsole.filterLog")}
                      >
                        <Badge color="danger" className="me-1">×{route.count}</Badge>
                        <code style={{ fontSize: 11 }}>{route.method} {route.path}</code>{" "}
                        <span className="text-muted">{route.modules.join(", ")}</span>
                      </div>
                    ))}
                    {insights.diagnostics.permissionlessRoutes?.sample.slice(0, 5).map(route => (
                      <div
                        key={`noperm-${route.method} ${route.path}`}
                        className="small py-1 border-bottom"
                        onClick={() => filterLogByRoute(route.method, route.path)}
                        style={{ cursor: "pointer" }}
                        title={t("mer.devConsole.filterLog")}
                      >
                        <Badge color="warning" className="me-1">{route.method}</Badge>
                        <code style={{ fontSize: 11 }}>{route.path}</code>{" "}
                        <span className="text-muted">{route.module}</span>
                      </div>
                    ))}
                  </>
                )}
                <h6 className="mt-3">{t("mer.devConsole.crudCoverage")}</h6>
                <div style={{ maxHeight: 220, overflowY: "auto" }}>
                  <Table size="sm">
                    <tbody>
                      {insights.diagnostics.crudCoverage
                        .filter(row => row.missing.length > 0)
                        .slice(0, 15)
                        .map(row => (
                          <tr key={row.module}>
                            <td>{row.module}</td>
                            <td className="text-end">
                              {row.missing.map(m => (
                                <Badge key={m} color="secondary" className="ms-1">{m}</Badge>
                              ))}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </Table>
                </div>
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
                    innerRef={searchInputRef}
                    placeholder={`${t("mer.devConsole.searchRoutes")} (Ctrl+K)`}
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
                  <Row className="g-2 mb-2">
                    <Col md={7}>
                      <label className="form-label small">{"{{orgId}}"}</label>
                      <Input
                        value={orgVar}
                        onChange={e => setOrgVar(e.target.value)}
                      />
                    </Col>
                    <Col md={5}>
                      <label className="form-label small">{t("mer.devConsole.expectedStatus")}</label>
                      <Input
                        type="number"
                        min={100}
                        max={599}
                        value={expectedStatus}
                        onChange={e => setExpectedStatus(e.target.value)}
                        placeholder="200"
                        invalid={Boolean(assertError)}
                      />
                      {assertError && (
                        <div className="text-danger small">{assertError}</div>
                      )}
                    </Col>
                  </Row>
                  <Button color="primary" onClick={send} disabled={sending}>
                    {sending ? <Spinner size="sm" /> : t("mer.devConsole.send")}
                  </Button>{" "}
                  <Button color="secondary" outline onClick={copyCurl}>
                    {copiedCurl ? "cURL ✓" : t("mer.devConsole.copyCurl")}
                  </Button>
                  {result && (
                    <div className="mt-3">
                      <Badge color={statusColor(result.status)} className="me-2">
                        {result.status || "ERR"}
                      </Badge>
                      <span className="text-muted small">{result.durationMs} ms</span>{" "}
                      {expectedStatus.trim() &&
                        Number.isInteger(Number(expectedStatus)) && (
                          <Badge
                            color={
                              result.status === Number(expectedStatus)
                                ? "success"
                                : "danger"
                            }
                          >
                            {result.status === Number(expectedStatus)
                              ? "PASS"
                              : `FAIL ≠ ${expectedStatus.trim()}`}
                          </Badge>
                        )}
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
              {tryItHistory.length > 0 && (
                <div className="mt-3">
                  <div className="d-flex justify-content-between align-items-center">
                    <h6 className="mb-0">
                      {t("mer.devConsole.tryItHistory")} · {tryItHistory.length}/{TRY_IT_HISTORY_MAX}
                    </h6>
                    <Button size="sm" color="danger" outline onClick={clearTryItHistory}>
                      {t("mer.devConsole.clearLogs")}
                    </Button>
                  </div>
                  <div style={{ maxHeight: 260, overflowY: "auto" }}>
                    {tryItHistory.map((entry, index) => (
                      <div
                        key={`${entry.at}-${index}`}
                        className="small py-1 border-bottom"
                        onClick={() => replayHistory(entry)}
                        style={{ cursor: "pointer" }}
                        title={t("mer.devConsole.replay")}
                      >
                        <span className="text-muted">
                          {new Date(entry.at).toLocaleTimeString()}
                        </span>{" "}
                        <Badge color={METHOD_COLOR[entry.route.method] ?? "secondary"} className="me-1">
                          {entry.route.method}
                        </Badge>
                        <Badge color={statusColor(entry.status)} className="me-1">
                          {entry.status || "ERR"}
                        </Badge>
                        {entry.pass !== null && (
                          <Badge color={entry.pass ? "success" : "danger"} className="me-1">
                            {entry.pass ? t("mer.devConsole.pass") : t("mer.devConsole.fail")}
                          </Badge>
                        )}
                        <code style={{ fontSize: 11 }}>{entry.route.path}</code>{" "}
                        <span className="text-muted">{entry.durationMs}ms</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col xl={6}>
          <Card>
            <CardHeader>
              <h5 className="mb-0">{t("mer.devConsole.collections")}</h5>
            </CardHeader>
            <CardBody>
              {collectionsError && (
                <Alert color="warning" className="py-2">{collectionsError}</Alert>
              )}
              <Row className="g-2 mb-2">
                <Col md={5}>
                  <Input
                    type="select"
                    value={targetCollectionId}
                    onChange={e => setTargetCollectionId(e.target.value)}
                  >
                    <option value="">{t("mer.devConsole.newCollection")}</option>
                    {collections.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.requests.length})
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col md={4}>
                  <Input
                    placeholder={t("mer.devConsole.collectionName")}
                    value={collectionName}
                    disabled={Boolean(targetCollectionId)}
                    onChange={e => setCollectionName(e.target.value)}
                  />
                </Col>
                <Col md={3}>
                  <Button
                    color="primary"
                    outline
                    disabled={!selected}
                    onClick={saveToCollection}
                  >
                    {t("mer.devConsole.saveToCollection")}
                  </Button>
                </Col>
              </Row>
              {collectionMsg && <p className="small text-muted">{collectionMsg}</p>}
              {collections.length === 0 && !collectionsError && (
                <p className="text-muted small">{t("mer.devConsole.noCollections")}</p>
              )}
              <div style={{ maxHeight: 360, overflowY: "auto" }}>
                {collections.map(collection => (
                  <div key={collection.id} className="border-bottom py-2">
                    <div className="d-flex justify-content-between align-items-center">
                      <strong className="small">{collection.name}</strong>
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        onClick={() => removeCollection(collection.id)}
                      >
                        {t("mer.devConsole.deleteCollection")}
                      </Button>
                    </div>
                    {collection.requests.map((request, index) => (
                      <div
                        key={`${collection.id}-${index}`}
                        className="small py-1 d-flex justify-content-between align-items-center"
                      >
                        <span
                          onClick={() => loadSavedRequest(request)}
                          style={{ cursor: "pointer" }}
                          title={t("mer.devConsole.loadRequest")}
                        >
                          <Badge color={METHOD_COLOR[request.method] ?? "secondary"} className="me-1">
                            {request.method}
                          </Badge>
                          <code style={{ fontSize: 11 }}>{request.path}</code>
                          {request.expectedStatus && (
                            <span className="text-muted"> · {request.expectedStatus}</span>
                          )}
                        </span>
                        <Button
                          size="sm"
                          color="secondary"
                          outline
                          onClick={() => removeSavedRequest(collection, index)}
                        >
                          {t("mer.devConsole.deleteRequest")}
                        </Button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col xl={6}>
          <Card>
            <CardHeader>
              <h5 className="mb-0">{t("mer.devConsole.audit")}</h5>
            </CardHeader>
            <CardBody>
              <Row className="g-2 mb-2">
                <Col md={4}>
                  <Input
                    placeholder={t("mer.devConsole.auditModule")}
                    value={auditModule}
                    onChange={e => setAuditModule(e.target.value)}
                  />
                </Col>
                <Col md={4}>
                  <Input
                    placeholder={t("mer.devConsole.auditAction")}
                    value={auditAction}
                    onChange={e => setAuditAction(e.target.value)}
                  />
                </Col>
                <Col md={4}>
                  <Button color="primary" outline onClick={loadAudit}>
                    {t("mer.devConsole.loadAudit")}
                  </Button>
                </Col>
              </Row>
              {auditError && (
                <Alert color="warning" className="py-2">{auditError}</Alert>
              )}
              {auditLoaded && auditItems.length === 0 && (
                <p className="text-muted small">{t("mer.devConsole.noAudit")}</p>
              )}
              <div style={{ maxHeight: 360, overflowY: "auto" }}>
                <Table size="sm" hover>
                  <thead>
                    <tr>
                      <th>{t("mer.devConsole.auditTime")}</th>
                      <th>{t("mer.devConsole.auditActor")}</th>
                      <th>{t("mer.devConsole.auditAction")}</th>
                      <th>{t("mer.devConsole.auditObject")}</th>
                      <th>{t("mer.devConsole.auditResult")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditItems.map(item => (
                      <tr
                        key={item.id}
                        onClick={() =>
                          item.requestId && setLogSearch(item.requestId)
                        }
                        style={{ cursor: item.requestId ? "pointer" : undefined }}
                        title={item.requestId ?? undefined}
                      >
                        <td className="small">
                          {new Date(item.timestamp).toLocaleString()}
                        </td>
                        <td className="small">{item.actorName ?? item.actorId}</td>
                        <td className="small">
                          <code style={{ fontSize: 11 }}>{item.action}</code>
                          {item.module && (
                            <div className="text-muted">{item.module}</div>
                          )}
                          {item.changedFields.length > 0 && (
                            <div className="text-muted">
                              {t("mer.devConsole.changedFields")}:{" "}
                              {item.changedFields.join(", ")}
                            </div>
                          )}
                        </td>
                        <td className="small">
                          {item.objectType}/{item.objectName ?? item.objectId}
                        </td>
                        <td>
                          {item.result && (
                            <Badge
                              color={item.result === "success" ? "success" : "warning"}
                            >
                              {item.result}
                            </Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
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
