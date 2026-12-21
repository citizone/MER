"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  useOrgId,
} from "@/components/mer/shared";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import { BulkActionPage } from "@/components/mer/shared/BulkActionPage";
import { EntityHistory } from "@/components/mer/shared/EntityHistory";
import {
  ChartCard,
  DashboardLoading,
  EmptyState,
  KpiStatCard,
  ProgressList,
} from "@/components/mer/shared/dashboard";
import type { PageResult } from "@/lib/mer/api";
import { matchesSearch } from "@/lib/mer/text";
import { localizeRecordText } from "@/lib/mer/systemLabels";
import { listAccounts, type AccountView, type RoleName } from "@/lib/mer/users";
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_SEVERITIES,
  bulkUpdateNotifications,
  composeNotification,
  deleteNotification,
  getNotification,
  getNotificationPreferences,
  getNotificationSummary,
  listNotifications,
  markAllNotificationsRead,
  notificationTimeMs,
  notificationsOrgId,
  safeNotificationActionUrl,
  updateNotification,
  updateNotificationPreferences,
  type NotificationBulkAction,
  type NotificationCategory,
  type NotificationChannelPreference,
  type NotificationItem,
  type NotificationSeverity,
  type NotificationStatusFilter,
  type NotificationSummary,
  type NotificationTab,
  type NotificationTabFilter,
} from "@/lib/mer/notifications";
import {
  NotificationAvatar,
  SEVERITY_COLORS,
  relativeTimeLabel,
} from "./notificationPresentation";

// ─────────────────────────────────────────────────────────────────────────────
// notifications admin module (Velzon patterns, real API data only).
// Sections are derived by the menu generator from the backend route
// inventory under /orgs/:orgId/notifications:
//   notifications / root / bulk / changes / mark-all-read
//       → dashboard (KPI + charts from /summary) above the list table
//   summary     → dashboard only
//   compose     → send form (also reachable from the list toolbar)
//   preferences → per-category channel settings
// ─────────────────────────────────────────────────────────────────────────────

const LIST_ROUTE = "/modules/notifications/notifications";
const ROLES: readonly RoleName[] = ["owner", "admin", "staff", "customer"];
const STATUS_FILTERS: readonly NotificationStatusFilter[] = [
  "active",
  "unread",
  "read",
  "archived",
];

function useFormatters() {
  const { i18n } = useTranslation();
  const locale = i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
  return {
    locale,
    num: (value: number) => value.toLocaleString(locale),
    dateTime: (value: NotificationItem["createdAt"] | null | undefined) => {
      const at = notificationTimeMs(value);
      return at === null
        ? "—"
        : new Date(at).toLocaleString(locale, { hour12: false });
    },
  };
}

function categoryLabel(
  t: (key: string) => string,
  category: NotificationCategory
): string {
  return t(`mer.notifications.category.${category}`);
}

function severityLabel(
  t: (key: string) => string,
  severity: NotificationSeverity
): string {
  return t(`mer.notifications.severity.${severity}`);
}

// ── Dashboard ────────────────────────────────────────────────────────────────

function DashboardView({
  summary,
  loading,
  error,
  onRetry,
}: {
  summary: NotificationSummary | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const fmt = useFormatters();
  const orgId = useOrgId(notificationsOrgId);
  const [recent, setRecent] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    listNotifications(orgId, { status: "active", page: 1, pageSize: 5 })
      .then(page => {
        if (!cancelled) setRecent(page.items);
      })
      .catch(() => {
        if (!cancelled) setRecent([]);
      });
    return () => {
      cancelled = true;
    };
  }, [orgId, summary]);

  if (loading && !summary) return <DashboardLoading />;
  if (error && !summary) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <p className="text-muted mb-3">{error}</p>
          <Button color="soft-primary" onClick={onRetry}>
            {t("mer.common.retry")}
          </Button>
        </CardBody>
      </Card>
    );
  }
  if (!summary) return null;

  const categorySlices = NOTIFICATION_CATEGORIES.map(category => ({
    label: categoryLabel(t, category),
    count: summary.byCategory[category] ?? 0,
  })).filter(slice => slice.count > 0);
  const severitySlices = NOTIFICATION_SEVERITIES.map(severity => ({
    label: severityLabel(t, severity),
    count: summary.bySeverity[severity] ?? 0,
  }));

  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        <Col md={6} sm={6} xl={3} className="d-flex">
          <KpiStatCard
            icon="ri-mail-unread-line"
            color="danger"
            label={t("mer.notifications.unread")}
            value={fmt.num(summary.unread)}
            href={LIST_ROUTE}
          />
        </Col>
        <Col md={6} sm={6} xl={3} className="d-flex">
          <KpiStatCard
            icon="ri-notification-3-line"
            color="primary"
            label={t("mer.notifications.total")}
            value={fmt.num(summary.total)}
            href={LIST_ROUTE}
          />
        </Col>
        <Col md={6} sm={6} xl={3} className="d-flex">
          <KpiStatCard
            icon="ri-message-3-line"
            color="info"
            label={t("mer.notifications.messages")}
            value={fmt.num(summary.messages)}
            href={`${LIST_ROUTE}?tab=messages`}
          />
        </Col>
        <Col md={6} sm={6} xl={3} className="d-flex">
          <KpiStatCard
            icon="ri-alarm-warning-line"
            color="warning"
            label={t("mer.notifications.alerts")}
            value={fmt.num(summary.alerts)}
            href={`${LIST_ROUTE}?tab=alerts`}
          />
        </Col>
      </Row>
      <Row className="g-3 mb-3">
        <Col xl={4} className="d-flex">
          <ChartCard
            title={t("mer.notifications.byCategory")}
            kind="donut"
            categories={categorySlices.map(slice => slice.label)}
            series={[
              {
                name: t("mer.notifications.total"),
                data: categorySlices.map(slice => slice.count),
              },
            ]}
            emptyText={t("mer.common.noData")}
          />
        </Col>
        <Col xl={4} className="d-flex">
          <ChartCard
            title={t("mer.notifications.bySeverity")}
            kind="bar"
            categories={severitySlices.map(slice => slice.label)}
            series={[
              {
                name: t("mer.notifications.total"),
                data: severitySlices.map(slice => slice.count),
              },
            ]}
            emptyText={t("mer.common.noData")}
          />
        </Col>
        <Col xl={4} className="d-flex">
          <ProgressList
            title={t("mer.notifications.byCategory")}
            items={categorySlices}
            emptyText={t("mer.common.noData")}
          />
        </Col>
      </Row>
      <Card className="mb-3">
        <CardBody>
          <div className="d-flex align-items-center justify-content-between mb-3">
            <h5 className="card-title mb-0">{t("mer.notifications.recent")}</h5>
            <Link href={LIST_ROUTE} className="fs-13">
              {t("mer.common.viewAll")}
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState text={t("mer.notifications.empty")} />
          ) : (
            <ul className="list-unstyled mb-0">
              {recent.map(item => (
                <li
                  key={item.id}
                  className="d-flex align-items-start py-2 border-bottom border-light"
                >
                  <NotificationAvatar item={item} />
                  <div className="flex-grow-1 overflow-hidden">
                    <p
                      className={`mb-0 fs-13 text-truncate ${
                        item.readAt ? "" : "fw-semibold"
                      }`}
                    >
                      {localizeRecordText(t, item, "title")}
                    </p>
                    <span className="text-muted fs-12">
                      {categoryLabel(t, item.category)} ·{" "}
                      {relativeTimeLabel(t, item.createdAt)}
                    </span>
                  </div>
                  {!item.readAt && (
                    <Badge color="danger" className="flex-shrink-0">
                      {t("mer.notifications.status.unread")}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

/** Owns the summary fetch so list mutations can refresh the KPI cards. */
function useSummary(orgId: string) {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<NotificationSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      setSummary(await getNotificationSummary(orgId));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.notifications.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { summary, loading, error, reload };
}

// ── Compose ──────────────────────────────────────────────────────────────────

function ComposeView({
  orgId,
  onDone,
  onCancel,
}: {
  orgId: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const [users, setUsers] = useState<AccountView[]>([]);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [userQuery, setUserQuery] = useState("");
  const [recipientUserIds, setRecipientUserIds] = useState<string[]>([]);
  const [recipientRoles, setRecipientRoles] = useState<RoleName[]>([]);
  const [broadcast, setBroadcast] = useState(false);
  const [tab, setTab] = useState<NotificationTab>("messages");
  const [category, setCategory] = useState<NotificationCategory>("message");
  const [severity, setSeverity] = useState<NotificationSeverity>("info");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    listAccounts(orgId, { kind: "staff", status: "active" }, 1, 100)
      .then(page => {
        if (!cancelled) setUsers(page.items);
      })
      .catch(e => {
        if (!cancelled)
          setUsersError(errText(e, t("mer.notifications.usersLoadFailed")));
      });
    return () => {
      cancelled = true;
    };
  }, [orgId, t]);

  const visibleUsers = useMemo(
    () =>
      users.filter(user =>
        matchesSearch(userQuery, user.displayName, user.email)
      ),
    [users, userQuery]
  );

  const hasRecipient =
    broadcast || recipientUserIds.length > 0 || recipientRoles.length > 0;
  const titleError = title.trim() ? null : t("mer.notifications.titleRequired");
  const bodyError = body.trim() ? null : t("mer.notifications.bodyRequired");
  const recipientError = hasRecipient
    ? null
    : t("mer.notifications.recipientRequired");
  const actionUrlError =
    actionUrl.trim() && !safeNotificationActionUrl(actionUrl)
      ? t("mer.notifications.actionUrlInvalid")
      : null;
  const isValid =
    !titleError && !bodyError && !recipientError && !actionUrlError;

  const markTouched = (field: string) =>
    setTouched(prev => ({ ...prev, [field]: true }));

  const submit = async () => {
    setTouched({
      title: true,
      body: true,
      recipients: true,
      actionUrl: true,
    });
    if (!isValid || busy) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await composeNotification(orgId, {
        recipientUserIds: broadcast ? undefined : recipientUserIds,
        recipientRoles: broadcast ? undefined : recipientRoles,
        broadcast: broadcast || undefined,
        tab,
        category,
        severity,
        title: title.trim(),
        body: body.trim(),
        actionUrl: actionUrl.trim() || undefined,
      });
      setSuccess(t("mer.notifications.sent"));
      setTitle("");
      setBody("");
      setActionUrl("");
      setTouched({});
      onDone?.();
    } catch (e) {
      setError(errText(e, t("mer.notifications.sendFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardBody>
        <h5 className="card-title mb-1">{t("mer.notifications.compose")}</h5>
        <p className="text-muted fs-13 mb-3">
          {t("mer.notifications.composeSubtitle")}
        </p>
        <ErrorNotice error={error} />
        <SuccessNotice message={success} />
        <Row>
          <Col lg={6}>
            <FormGroup>
              <Label>{t("mer.notifications.recipients")}</Label>
              <div className="form-check form-switch form-switch-md mb-2">
                <Input
                  type="checkbox"
                  className="form-check-input"
                  id="notification-broadcast"
                  checked={broadcast}
                  onChange={event => {
                    setBroadcast(event.target.checked);
                    markTouched("recipients");
                  }}
                />
                <Label
                  className="form-check-label"
                  for="notification-broadcast"
                >
                  {t("mer.notifications.broadcast")}
                </Label>
              </div>
              <p className="text-muted fs-12">
                {t("mer.notifications.broadcastHint")}
              </p>
              <Label className="fs-12">
                {t("mer.notifications.recipientRoles")}
              </Label>
              <div className="d-flex flex-wrap gap-3 mb-3">
                {ROLES.map(role => (
                  <div className="form-check" key={role}>
                    <Input
                      type="checkbox"
                      className="form-check-input"
                      id={`notification-role-${role}`}
                      disabled={broadcast}
                      checked={recipientRoles.includes(role)}
                      onChange={event => {
                        markTouched("recipients");
                        setRecipientRoles(prev =>
                          event.target.checked
                            ? [...prev, role]
                            : prev.filter(entry => entry !== role)
                        );
                      }}
                    />
                    <Label
                      className="form-check-label"
                      for={`notification-role-${role}`}
                    >
                      {t(`mer.notifications.role.${role}`)}
                    </Label>
                  </div>
                ))}
              </div>
              <Label className="fs-12">
                {t("mer.notifications.recipientUsers")}
              </Label>
              <div className="search-box mb-2">
                <Input
                  placeholder={t("mer.notifications.searchUsers")}
                  value={userQuery}
                  disabled={broadcast}
                  onChange={event => setUserQuery(event.target.value)}
                />
                <i className="ri-search-line search-icon"></i>
              </div>
              {usersError ? (
                <p className="text-danger fs-13">{usersError}</p>
              ) : (
                <div
                  className="border rounded p-2 overflow-auto"
                  style={{ maxHeight: 180 }}
                >
                  {visibleUsers.length === 0 ? (
                    <p className="text-muted fs-13 mb-0">
                      {t("mer.common.noData")}
                    </p>
                  ) : (
                    visibleUsers.map(user => (
                      <div className="form-check" key={user.id}>
                        <Input
                          type="checkbox"
                          className="form-check-input"
                          id={`notification-user-${user.id}`}
                          disabled={broadcast}
                          checked={recipientUserIds.includes(user.id)}
                          onChange={event => {
                            markTouched("recipients");
                            setRecipientUserIds(prev =>
                              event.target.checked
                                ? [...prev, user.id]
                                : prev.filter(entry => entry !== user.id)
                            );
                          }}
                        />
                        <Label
                          className="form-check-label fs-13"
                          for={`notification-user-${user.id}`}
                        >
                          {user.displayName}{" "}
                          <span className="text-muted">({user.email})</span>
                        </Label>
                      </div>
                    ))
                  )}
                </div>
              )}
              {touched.recipients && recipientError && (
                <div className="invalid-feedback d-block">{recipientError}</div>
              )}
            </FormGroup>
          </Col>
          <Col lg={6}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>{t("mer.notifications.tabField")}</Label>
                  <Input
                    type="select"
                    value={tab}
                    onChange={event =>
                      setTab(event.target.value as NotificationTab)
                    }
                  >
                    <option value="messages">
                      {t("mer.notifications.messages")}
                    </option>
                    <option value="alerts">
                      {t("mer.notifications.alerts")}
                    </option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>{t("mer.notifications.categoryField")}</Label>
                  <Input
                    type="select"
                    value={category}
                    onChange={event =>
                      setCategory(event.target.value as NotificationCategory)
                    }
                  >
                    {NOTIFICATION_CATEGORIES.map(entry => (
                      <option key={entry} value={entry}>
                        {categoryLabel(t, entry)}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>{t("mer.notifications.severityField")}</Label>
                  <Input
                    type="select"
                    value={severity}
                    onChange={event =>
                      setSeverity(event.target.value as NotificationSeverity)
                    }
                  >
                    {NOTIFICATION_SEVERITIES.map(entry => (
                      <option key={entry} value={entry}>
                        {severityLabel(t, entry)}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
            </Row>
            <FormGroup>
              <Label>{t("mer.notifications.titleField")}</Label>
              <Input
                value={title}
                invalid={!!touched.title && !!titleError}
                onChange={event => {
                  setTitle(event.target.value);
                  markTouched("title");
                }}
                onBlur={() => markTouched("title")}
              />
              <FormFeedback>{titleError}</FormFeedback>
            </FormGroup>
            <FormGroup>
              <Label>{t("mer.notifications.bodyField")}</Label>
              <Input
                type="textarea"
                rows={4}
                value={body}
                invalid={!!touched.body && !!bodyError}
                onChange={event => {
                  setBody(event.target.value);
                  markTouched("body");
                }}
                onBlur={() => markTouched("body")}
              />
              <FormFeedback>{bodyError}</FormFeedback>
            </FormGroup>
            <FormGroup>
              <Label>{t("mer.notifications.actionUrl")}</Label>
              <Input
                value={actionUrl}
                placeholder="/modules/..."
                invalid={!!actionUrlError}
                onChange={event => {
                  setActionUrl(event.target.value);
                  markTouched("actionUrl");
                }}
              />
              <FormFeedback>{actionUrlError}</FormFeedback>
              <p className="text-muted fs-12 mt-1 mb-0">
                {t("mer.notifications.actionUrlHint")}
              </p>
            </FormGroup>
          </Col>
        </Row>
        <div className="d-flex gap-2 mt-2">
          <Button color="primary" disabled={busy} onClick={() => void submit()}>
            {busy && <Spinner size="sm" className="me-2" />}
            <i className="ri-send-plane-line align-bottom me-1"></i>
            {t("mer.notifications.send")}
          </Button>
          {onCancel && (
            <Button color="light" disabled={busy} onClick={onCancel}>
              {t("mer.common.cancel")}
            </Button>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

// ── Settings (preferences) ───────────────────────────────────────────────────

const DEFAULT_CHANNEL: NotificationChannelPreference = {
  inApp: true,
  email: false,
  push: false,
};

function SettingsView({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  const fmt = useFormatters();
  const [categories, setCategories] = useState<
    Record<NotificationCategory, NotificationChannelPreference>
  >(
    () =>
      Object.fromEntries(
        NOTIFICATION_CATEGORIES.map(category => [
          category,
          { ...DEFAULT_CHANNEL },
        ])
      ) as Record<NotificationCategory, NotificationChannelPreference>
  );
  const [updatedAt, setUpdatedAt] = useState<
    NotificationItem["updatedAt"] | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const preferences = await getNotificationPreferences(orgId);
      setCategories(prev => {
        const next = { ...prev };
        for (const category of NOTIFICATION_CATEGORIES) {
          next[category] = {
            ...DEFAULT_CHANNEL,
            ...(preferences.categories[category] ?? {}),
          };
        }
        return next;
      });
      setUpdatedAt(preferences.updatedAt ?? null);
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.notifications.preferencesLoadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleChannel = (
    category: NotificationCategory,
    channel: keyof NotificationChannelPreference,
    checked: boolean
  ) => {
    setCategories(prev => ({
      ...prev,
      [category]: { ...prev[category], [channel]: checked },
    }));
    setSuccess(null);
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await updateNotificationPreferences(orgId, categories);
      setUpdatedAt(saved.updatedAt ?? null);
      setSuccess(t("mer.notifications.preferencesSaved"));
    } catch (e) {
      setError(errText(e, t("mer.notifications.preferencesSaveFailed")));
    } finally {
      setBusy(false);
    }
  };

  const channels: {
    key: keyof NotificationChannelPreference;
    labelKey: string;
  }[] = [
    { key: "inApp", labelKey: "mer.notifications.channelInApp" },
    { key: "email", labelKey: "mer.notifications.channelEmail" },
    { key: "push", labelKey: "mer.notifications.channelPush" },
  ];

  return (
    <Card>
      <CardBody>
        <h5 className="card-title mb-1">{t("mer.notifications.settings")}</h5>
        <p className="text-muted fs-13 mb-3">
          {t("mer.notifications.settingsSubtitle")}
        </p>
        <ErrorNotice error={error} />
        <SuccessNotice message={success} />
        {loading ? (
          <div className="text-center py-4">
            <Spinner color="primary" size="sm" />
          </div>
        ) : (
          <Table hover responsive className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.notifications.categoryField")}</th>
                {channels.map(channel => (
                  <th key={channel.key} className="text-center">
                    {t(channel.labelKey)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {NOTIFICATION_CATEGORIES.map(category => (
                <tr key={category}>
                  <td className="fw-medium">{categoryLabel(t, category)}</td>
                  {channels.map(channel => {
                    const inputId = `notification-pref-${category}-${channel.key}`;
                    return (
                      <td key={channel.key} className="text-center">
                        <div className="form-check form-switch form-switch-md d-inline-block">
                          <Input
                            type="checkbox"
                            className="form-check-input"
                            id={inputId}
                            checked={categories[category][channel.key]}
                            aria-label={`${categoryLabel(t, category)} — ${t(channel.labelKey)}`}
                            onChange={event =>
                              toggleChannel(
                                category,
                                channel.key,
                                event.target.checked
                              )
                            }
                          />
                          <Label className="form-check-label" for={inputId} />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="d-flex align-items-center gap-3 mt-2">
          <Button
            color="primary"
            disabled={busy || loading}
            onClick={() => void save()}
          >
            {busy && <Spinner size="sm" className="me-2" />}
            {t("mer.common.save")}
          </Button>
          <Button
            color="light"
            disabled={busy || loading}
            onClick={() => void load()}
          >
            {t("mer.common.refresh")}
          </Button>
          {updatedAt && (
            <span className="text-muted fs-12">
              {t("mer.notifications.preferencesUpdatedAt", {
                time: fmt.dateTime(updatedAt),
              })}
            </span>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

// ── List + detail ────────────────────────────────────────────────────────────

function ListView({
  orgId,
  onChanged,
}: {
  orgId: string;
  onChanged?: () => void;
}) {
  const { t } = useTranslation();
  const fmt = useFormatters();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [tab, setTab] = useState<NotificationTabFilter>("all");
  const [status, setStatus] = useState<NotificationStatusFilter>("active");
  const [category, setCategory] = useState<NotificationCategory | "">("");
  const [page, setPage] = useState<PageResult<NotificationItem> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<NotificationItem | null>(null);
  const [composing, setComposing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    ids: string[];
    label: string;
  } | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const initialTabApplied = useRef(false);

  // Bulk handoff from the header bell: selected ids arrive via
  // sessionStorage and open on the separate bulk page, never inline
  // in the dropdown.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("mer-notification-bulk-ids");
      if (!raw) return;
      sessionStorage.removeItem("mer-notification-bulk-ids");
      const ids = JSON.parse(raw) as string[];
      if (Array.isArray(ids) && ids.length > 0) {
        setSelected(ids);
        setBulkOpen(true);
      }
    } catch {
      /* ignore malformed handoff */
    }
  }, []);

  // View All from the header bell may preselect a tab via ?tab=.
  useEffect(() => {
    if (initialTabApplied.current) return;
    initialTabApplied.current = true;
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (requested === "messages" || requested === "alerts") {
      setTab(requested);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPageNum(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const result = await listNotifications(orgId, {
        tab,
        status,
        category: category || undefined,
        q: debouncedQuery || undefined,
        page: pageNum,
        pageSize: 20,
      });
      setPage(result);
      setSelected(prev =>
        prev.filter(id => result.items.some(item => item.id === id))
      );
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.notifications.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, tab, status, category, debouncedQuery, pageNum, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshAll = useCallback(async () => {
    await load();
    onChanged?.();
  }, [load, onChanged]);

  const openDetail = async (item: NotificationItem) => {
    setDetail(item);
    try {
      setDetail(await getNotification(orgId, item.id));
    } catch (e) {
      setError(errText(e, t("mer.notifications.detailLoadFailed")));
    }
  };

  const patchDetail = async (patch: { read?: boolean; archived?: boolean }) => {
    if (!detail || busy) return;
    setBusy(true);
    setError(null);
    try {
      setDetail(await updateNotification(orgId, detail.id, patch));
      setSuccess(t("mer.notifications.actionDone"));
      await refreshAll();
    } catch (e) {
      setError(errText(e, t("mer.notifications.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  const markAllRead = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await markAllNotificationsRead(orgId, tab);
      setSelected([]);
      setSuccess(t("mer.notifications.actionDone"));
      await refreshAll();
    } catch (e) {
      setError(errText(e, t("mer.notifications.actionFailed")));
    } finally {
      setBusy(false);
    }
  };

  if (composing) {
    return (
      <ComposeView
        orgId={orgId}
        onCancel={() => setComposing(false)}
        onDone={() => {
          setComposing(false);
          setSuccess(t("mer.notifications.sent"));
          void refreshAll();
        }}
      />
    );
  }

  const items = page?.items ?? [];
  const allSelected =
    items.length > 0 && items.every(item => selected.includes(item.id));
  const detailActionUrl = detail
    ? safeNotificationActionUrl(detail.actionUrl)
    : null;

  const bulkButtons: {
    action: NotificationBulkAction;
    labelKey: string;
    color: string;
    icon: string;
  }[] = [
    {
      action: "read",
      labelKey: "mer.notifications.markRead",
      color: "soft-primary",
      icon: "ri-check-double-line",
    },
    {
      action: "unread",
      labelKey: "mer.notifications.markUnread",
      color: "soft-secondary",
      icon: "ri-mail-unread-line",
    },
    {
      action: "archive",
      labelKey: "mer.notifications.archive",
      color: "soft-warning",
      icon: "ri-archive-line",
    },
    {
      action: "unarchive",
      labelKey: "mer.notifications.unarchive",
      color: "soft-info",
      icon: "ri-inbox-unarchive-line",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Row>
        <Col xl={12}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
                <div>
                  <h5 className="card-title mb-0">
                    {t("mer.notifications.list")}
                  </h5>
                  <p className="text-muted fs-13 mb-0">
                    {t("mer.notifications.listSubtitle")}
                  </p>
                </div>
                <div className="d-flex gap-2">
                  <Button
                    color="soft-secondary"
                    disabled={busy}
                    onClick={() => void markAllRead()}
                  >
                    <i className="ri-check-double-line align-bottom me-1"></i>
                    {t("mer.notifications.markAllRead")}
                  </Button>
                  <Button color="primary" onClick={() => setComposing(true)}>
                    <i className="ri-send-plane-line align-bottom me-1"></i>
                    {t("mer.notifications.compose")}
                  </Button>
                </div>
              </div>

              <Row className="g-2 mb-3">
                <Col md={5}>
                  <div className="search-box">
                    <Input
                      placeholder={t("mer.notifications.searchPlaceholder")}
                      value={query}
                      onChange={event => setQuery(event.target.value)}
                    />
                    <i className="ri-search-line search-icon"></i>
                  </div>
                </Col>
                <Col md={2}>
                  <Input
                    type="select"
                    aria-label={t("mer.notifications.tabField")}
                    value={tab}
                    onChange={event => {
                      setTab(event.target.value as NotificationTabFilter);
                      setPageNum(1);
                    }}
                  >
                    <option value="all">{t("mer.notifications.all")}</option>
                    <option value="messages">
                      {t("mer.notifications.messages")}
                    </option>
                    <option value="alerts">
                      {t("mer.notifications.alerts")}
                    </option>
                  </Input>
                </Col>
                <Col md={2}>
                  <Input
                    type="select"
                    aria-label={t("mer.notifications.statusField")}
                    value={status}
                    onChange={event => {
                      setStatus(event.target.value as NotificationStatusFilter);
                      setPageNum(1);
                    }}
                  >
                    {STATUS_FILTERS.map(entry => (
                      <option key={entry} value={entry}>
                        {t(`mer.notifications.status.${entry}`)}
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col md={3}>
                  <Input
                    type="select"
                    aria-label={t("mer.notifications.categoryField")}
                    value={category}
                    onChange={event => {
                      setCategory(
                        event.target.value as NotificationCategory | ""
                      );
                      setPageNum(1);
                    }}
                  >
                    <option value="">
                      {t("mer.notifications.allCategories")}
                    </option>
                    {NOTIFICATION_CATEGORIES.map(entry => (
                      <option key={entry} value={entry}>
                        {categoryLabel(t, entry)}
                      </option>
                    ))}
                  </Input>
                </Col>
              </Row>

              {selected.length > 0 && (
                <div className="d-flex align-items-center flex-wrap gap-2 px-3 py-2 mb-3 rounded bg-light-subtle border">
                  <span className="fs-13 fw-medium flex-grow-1">
                    {t("mer.notifications.selectedCount", {
                      count: selected.length,
                    })}
                  </span>
                  <Button
                    size="sm"
                    color="soft-primary"
                    disabled={busy}
                    onClick={() => setBulkOpen(true)}
                  >
                    <i className="ri-stack-line align-bottom me-1"></i>
                    {t("mer.adminOps.bulkOpen")}
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    onClick={() => setSelected([])}
                  >
                    {t("mer.adminOps.clearSelection")}
                  </Button>
                </div>
              )}

              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <div className="form-check">
                        <Input
                          type="checkbox"
                          className="form-check-input"
                          aria-label={t("mer.notifications.selectAll")}
                          checked={allSelected}
                          onChange={event =>
                            setSelected(
                              event.target.checked
                                ? items.map(item => item.id)
                                : []
                            )
                          }
                        />
                      </div>
                    </th>
                    <th>{t("mer.notifications.notification")}</th>
                    <th>{t("mer.notifications.categoryField")}</th>
                    <th>{t("mer.notifications.severityField")}</th>
                    <th>{t("mer.notifications.actor")}</th>
                    <th>{t("mer.notifications.receivedAt")}</th>
                    <th>{t("mer.notifications.statusField")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr
                      key={item.id}
                      className={item.readAt ? "" : "fw-medium"}
                    >
                      <td>
                        <div className="form-check">
                          <Input
                            type="checkbox"
                            className="form-check-input"
                            aria-label={t("mer.notifications.selectItem")}
                            checked={selected.includes(item.id)}
                            onChange={event =>
                              setSelected(prev =>
                                event.target.checked
                                  ? [...prev, item.id]
                                  : prev.filter(id => id !== item.id)
                              )
                            }
                          />
                        </div>
                      </td>
                      <td>
                        <div className="d-flex align-items-start">
                          <NotificationAvatar item={item} />
                          <div className="overflow-hidden">
                            <p className="mb-0 fs-13 text-truncate">
                              {localizeRecordText(t, item, "title")}
                            </p>
                            <p className="mb-0 fs-12 text-muted text-truncate">
                              {localizeRecordText(t, item, "body")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge color="light" className="text-muted">
                          {categoryLabel(t, item.category)}
                        </Badge>
                      </td>
                      <td>
                        <Badge color={SEVERITY_COLORS[item.severity]}>
                          {severityLabel(t, item.severity)}
                        </Badge>
                      </td>
                      <td className="fs-13">
                        {item.actorName ?? t("mer.notifications.systemActor")}
                      </td>
                      <td
                        className="fs-13"
                        title={fmt.dateTime(item.createdAt)}
                      >
                        {relativeTimeLabel(t, item.createdAt)}
                      </td>
                      <td>
                        {item.archivedAt ? (
                          <Badge color="secondary">
                            {t("mer.notifications.status.archived")}
                          </Badge>
                        ) : item.readAt ? (
                          <Badge color="light" className="text-muted">
                            {t("mer.notifications.status.read")}
                          </Badge>
                        ) : (
                          <Badge color="danger">
                            {t("mer.notifications.status.unread")}
                          </Badge>
                        )}
                      </td>
                      <td className="text-end">
                        <Button
                          size="sm"
                          color="light"
                          onClick={() => void openDetail(item)}
                        >
                          {t("mer.notifications.details")}
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={8}>
                        {loading ? (
                          <div className="text-center py-4">
                            <Spinner color="primary" size="sm" />
                          </div>
                        ) : (
                          <EmptyState text={t("mer.notifications.empty")} />
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={page} onChange={setPageNum} />
            </CardBody>
          </Card>
        </Col>

      </Row>

      <EntityPage
        isOpen={detail !== null}
        title={t("mer.notifications.details")}
        mode="view"
        entityId={detail?.id}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <React.Fragment>
                <div className="d-flex align-items-start mb-3">
                  <NotificationAvatar item={detail} />
                  <div className="overflow-hidden">
                    <h6 className="mb-1">{localizeRecordText(t, detail, "title")}</h6>
                    <span className="text-muted fs-12">
                      {detail.actorName ?? t("mer.notifications.systemActor")} ·{" "}
                      {fmt.dateTime(detail.createdAt)}
                    </span>
                  </div>
                </div>
                <p className="fs-13">{localizeRecordText(t, detail, "body")}</p>
                <Table responsive size="sm" className="align-middle">
                  <tbody>
                    <tr>
                      <td className="text-muted">
                        {t("mer.notifications.categoryField")}
                      </td>
                      <td>{categoryLabel(t, detail.category)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.notifications.severityField")}
                      </td>
                      <td>
                        <Badge color={SEVERITY_COLORS[detail.severity]}>
                          {severityLabel(t, detail.severity)}
                        </Badge>
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.notifications.tabField")}
                      </td>
                      <td>
                        {t(
                          detail.tab === "messages"
                            ? "mer.notifications.messages"
                            : "mer.notifications.alerts"
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.notifications.readAt")}
                      </td>
                      <td>
                        {detail.readAt
                          ? fmt.dateTime(detail.readAt)
                          : t("mer.notifications.notReadYet")}
                      </td>
                    </tr>
                    {detail.archivedAt && (
                      <tr>
                        <td className="text-muted">
                          {t("mer.notifications.archivedAt")}
                        </td>
                        <td>{fmt.dateTime(detail.archivedAt)}</td>
                      </tr>
                    )}
                  </tbody>
                </Table>
                <div className="d-flex flex-wrap gap-2 mt-3">
                  {detailActionUrl && (
                    <Link
                      href={detailActionUrl}
                      className="btn btn-soft-primary btn-sm"
                    >
                      <i className="ri-external-link-line align-bottom me-1"></i>
                      {t("mer.notifications.openLink")}
                    </Link>
                  )}
                  <Button
                    size="sm"
                    color="soft-primary"
                    disabled={busy}
                    onClick={() => void patchDetail({ read: !detail.readAt })}
                  >
                    {t(
                      detail.readAt
                        ? "mer.notifications.markUnread"
                        : "mer.notifications.markRead"
                    )}
                  </Button>
                  <Button
                    size="sm"
                    color="soft-warning"
                    disabled={busy}
                    onClick={() =>
                      void patchDetail({ archived: !detail.archivedAt })
                    }
                  >
                    {t(
                      detail.archivedAt
                        ? "mer.notifications.unarchive"
                        : "mer.notifications.archive"
                    )}
                  </Button>
                  <Button
                    size="sm"
                    color="soft-danger"
                    disabled={busy}
                    onClick={() =>
                      setPendingDelete({
                        ids: [detail.id],
                        label: localizeRecordText(t, detail, "title"),
                      })
                    }
                  >
                    <i className="ri-delete-bin-line align-bottom me-1"></i>
                    {t("mer.notifications.delete")}
                  </Button>
                </div>
                <div className="mt-3">
                  <EntityHistory orgId={orgId} objectId={detail.id} />
                </div>
          </React.Fragment>
        )}
      </EntityPage>

      <BulkActionPage
        isOpen={bulkOpen}
        title={`${t("mer.adminOps.bulkTitle")} — ${t("mer.notifications.title")}`}
        items={(page?.items ?? [])
          .filter(item => selected.includes(item.id))
          .concat(
            selected
              .filter(
                id => !(page?.items ?? []).some(item => item.id === id)
              )
              .map(id => ({ id }) as NotificationItem)
          )
          .map(item => ({
            id: item.id,
            label: item.title
              ? localizeRecordText(t, item, "title")
              : t("mer.notifications.notification"),
            hint: item.actorName ?? undefined,
          }))}
        actions={[
          ...bulkButtons.map(button => ({
            key: button.action,
            label: t(button.labelKey),
            icon: button.icon,
            run: async (item: { id: string }) => {
              await bulkUpdateNotifications(orgId, [item.id], button.action);
            },
          })),
          {
            key: "delete",
            label: t("mer.notifications.delete"),
            icon: "ri-delete-bin-line",
            color: "danger" as const,
            danger: true,
            run: async (item: { id: string }) => {
              await bulkUpdateNotifications(orgId, [item.id], "delete");
            },
          },
        ]}
        onClose={() => setBulkOpen(false)}
        onDone={() => {
          setSelected([]);
          setSuccess(t("mer.notifications.actionDone"));
          void refreshAll();
        }}
      />

      <DeleteConfirmModal
        isOpen={pendingDelete !== null}
        message={pendingDelete?.label ?? ""}
        onClose={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          if (pendingDelete.ids.length === 1) {
            await deleteNotification(orgId, pendingDelete.ids[0]!);
          } else {
            await bulkUpdateNotifications(orgId, pendingDelete.ids, "delete");
          }
          if (detail && pendingDelete.ids.includes(detail.id)) {
            setDetail(null);
          }
          setSelected([]);
          setSuccess(t("mer.notifications.actionDone"));
          await refreshAll();
        }}
      />
    </React.Fragment>
  );
}

// ── Section dispatch ─────────────────────────────────────────────────────────

function HomeView({ orgId }: { orgId: string }) {
  const { summary, loading, error, reload } = useSummary(orgId);
  return (
    <React.Fragment>
      <DashboardView
        summary={summary}
        loading={loading}
        error={error}
        onRetry={() => void reload()}
      />
      <ListView orgId={orgId} onChanged={() => void reload()} />
    </React.Fragment>
  );
}

function SummaryView({ orgId }: { orgId: string }) {
  const { summary, loading, error, reload } = useSummary(orgId);
  return (
    <DashboardView
      summary={summary}
      loading={loading}
      error={error}
      onRetry={() => void reload()}
    />
  );
}

const NotificationsSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const orgId = useOrgId(notificationsOrgId);
  const titles: Record<string, string> = {
    notifications: t("mer.notifications.title"),
    root: t("mer.notifications.title"),
    summary: t("mer.notifications.dashboard"),
    compose: t("mer.notifications.compose"),
    preferences: t("mer.notifications.settings"),
    bulk: t("mer.notifications.title"),
    changes: t("mer.notifications.title"),
    "mark-all-read": t("mer.notifications.title"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.notifications.title")}
          pageTitle={t("mer.notifications.title")}
        />
        {section === "summary" && <SummaryView orgId={orgId} />}
        {section === "compose" && <ComposeView orgId={orgId} />}
        {section === "preferences" && <SettingsView orgId={orgId} />}
        {section === "notifications" && <HomeView orgId={orgId} />}
        {section === "root" && <HomeView orgId={orgId} />}
        {section === "bulk" && <HomeView orgId={orgId} />}
        {section === "changes" && <HomeView orgId={orgId} />}
        {section === "mark-all-read" && <HomeView orgId={orgId} />}
      </div>
    </div>
  );
};

export default NotificationsSection;
