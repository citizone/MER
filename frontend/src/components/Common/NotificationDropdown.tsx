"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Col,
  Dropdown,
  DropdownMenu,
  DropdownToggle,
  Nav,
  NavItem,
  NavLink,
  Row,
  Spinner,
} from "reactstrap";
import Image from "next/image";
import { useRouter } from "next/navigation";
import SimpleBar from "simplebar-react";
import { useTranslation } from "react-i18next";
import { localizeRecordText } from "@/lib/mer/systemLabels";
import {
  bulkUpdateNotifications,
  getNotificationChanges,
  getNotificationSummary,
  listNotifications,
  markAllNotificationsRead,
  notificationsOrgId,
  safeNotificationActionUrl,
  updateNotification,
  type NotificationBulkAction,
  type NotificationItem,
  type NotificationSummary,
  type NotificationTabFilter,
} from "@/lib/mer/notifications";
import {
  NotificationAvatar,
  relativeTimeLabel,
} from "@/components/mer/notifications/notificationPresentation";

const bell = "/images/svg/bell.svg";

/** Admin module list route (View All target). */
const NOTIFICATIONS_ROUTE = "/modules/notifications/notifications";
const POLL_INTERVAL_MS = 60_000;
const PAGE_SIZE = 10;

const TABS: readonly NotificationTabFilter[] = ["all", "messages", "alerts"];

// Header notification bell — real data from the notifications API
// (summary counts, per-tab list, bulk actions), Velzon dropdown look.
// Refreshes on open, polls /changes every 60s while the tab is visible,
// and re-checks immediately when the document becomes visible again.
const NotificationDropdown = () => {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [orgId] = useState<string>(() => notificationsOrgId());
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NotificationTabFilter>("all");
  const [summary, setSummary] = useState<NotificationSummary | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tabRef = useRef(activeTab);
  tabRef.current = activeTab;
  const summaryRef = useRef<NotificationSummary | null>(null);
  summaryRef.current = summary;
  const sinceRef = useRef<string>(new Date().toISOString());
  const requestSeqRef = useRef(0);
  const pollInFlightRef = useRef(false);

  const load = useCallback(
    async (tab: NotificationTabFilter) => {
      if (!orgId) {
        setError(t("mer.notifications.loadFailed"));
        return;
      }
      const seq = ++requestSeqRef.current;
      setLoading(true);
      try {
        const [nextSummary, page] = await Promise.all([
          getNotificationSummary(orgId),
          listNotifications(orgId, {
            tab,
            status: "active",
            page: 1,
            pageSize: PAGE_SIZE,
          }),
        ]);
        if (seq !== requestSeqRef.current) return;
        setSummary(nextSummary);
        // Server already sorts newest first; keep that order verbatim.
        setItems(page.items);
        setError(null);
      } catch {
        if (seq !== requestSeqRef.current) return;
        setError(t("mer.notifications.loadFailed"));
      } finally {
        if (seq === requestSeqRef.current) setLoading(false);
      }
    },
    [orgId, t]
  );

  // Poll /changes (cheap) and only refetch summary+list when something
  // actually changed or the unread count moved.
  const pollChanges = useCallback(async () => {
    if (!orgId || pollInFlightRef.current) return;
    if (typeof document !== "undefined" && document.hidden) return;
    pollInFlightRef.current = true;
    try {
      const changes = await getNotificationChanges(orgId, sinceRef.current);
      sinceRef.current = changes.serverTime;
      if (
        changes.changed ||
        changes.unread !== (summaryRef.current?.unread ?? 0)
      ) {
        await load(tabRef.current);
      }
    } catch {
      // A failed poll stays silent; the next tick or dropdown open retries.
    } finally {
      pollInFlightRef.current = false;
    }
  }, [orgId, load]);

  useEffect(() => {
    sinceRef.current = new Date().toISOString();
    void load("all");
    const interval = window.setInterval(() => {
      void pollChanges();
    }, POLL_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (!document.hidden) void pollChanges();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
    // Initial load + polling lifecycle only; load/pollChanges are stable
    // per orgId/language and re-running would reset the poll baseline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const toggleDropdown = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) void load(activeTab);
  };

  const toggleTab = (tab: NotificationTabFilter) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setSelected([]);
    void load(tab);
  };

  const toggleSelected = (id: string, checked: boolean) => {
    setSelected(prev =>
      checked ? [...prev, id] : prev.filter(selectedId => selectedId !== id)
    );
  };

  const openItem = (item: NotificationItem) => {
    if (!item.readAt) {
      // Optimistic read state; a failed PATCH reloads the real state.
      setItems(prev =>
        prev.map(entry =>
          entry.id === item.id
            ? { ...entry, readAt: new Date().toISOString() }
            : entry
        )
      );
      setSummary(prev =>
        prev ? { ...prev, unread: Math.max(0, prev.unread - 1) } : prev
      );
      if (orgId) {
        updateNotification(orgId, item.id, { read: true }).catch(() => {
          void load(tabRef.current);
        });
      }
    }
    const actionUrl = safeNotificationActionUrl(item.actionUrl);
    if (actionUrl) {
      setIsOpen(false);
      router.push(actionUrl);
    }
  };

  const runBulk = async (action: NotificationBulkAction) => {
    if (!orgId || selected.length === 0 || busy) return;
    setBusy(true);
    try {
      await bulkUpdateNotifications(orgId, selected, action);
      setSelected([]);
      await load(activeTab);
    } catch {
      setError(t("mer.notifications.actionFailed"));
    } finally {
      setBusy(false);
    }
  };

  const markAllRead = async () => {
    if (!orgId || busy) return;
    setBusy(true);
    try {
      await markAllNotificationsRead(orgId, activeTab);
      setSelected([]);
      await load(activeTab);
    } catch {
      setError(t("mer.notifications.actionFailed"));
    } finally {
      setBusy(false);
    }
  };

  const unread = summary?.unread ?? 0;
  const tabCount = (tab: NotificationTabFilter): number =>
    tab === "all"
      ? (summary?.total ?? 0)
      : tab === "messages"
        ? (summary?.messages ?? 0)
        : (summary?.alerts ?? 0);
  const tabLabel = (tab: NotificationTabFilter): string =>
    t(
      tab === "all"
        ? "mer.notifications.all"
        : tab === "messages"
          ? "mer.notifications.messages"
          : "mer.notifications.alerts"
    );
  const numberLocale = i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
  const formatCount = (value: number): string =>
    value.toLocaleString(numberLocale);

  return (
    <Dropdown
      isOpen={isOpen}
      toggle={toggleDropdown}
      nav
      inNavbar
      className="topbar-head-dropdown ms-1 header-item"
    >
      <DropdownToggle
        type="button"
        tag="button"
        className="btn btn-icon btn-topbar btn-ghost-secondary rounded-circle"
        aria-label={t("mer.notifications.title")}
      >
        <i className="bx bx-bell fs-22"></i>
        {unread > 0 && (
          <span className="position-absolute topbar-badge fs-10 translate-middle badge rounded-pill bg-danger">
            {unread > 99 ? "99+" : formatCount(unread)}
            <span className="visually-hidden">
              {t("mer.notifications.unreadMessages")}
            </span>
          </span>
        )}
      </DropdownToggle>
      <DropdownMenu className="dropdown-menu-lg dropdown-menu-end p-0">
        <div className="dropdown-head bg-primary bg-pattern rounded-top">
          <div className="p-3">
            <Row className="align-items-center">
              <Col>
                <h6 className="m-0 fs-16 fw-semibold text-white">
                  {t("mer.notifications.title")}
                </h6>
              </Col>
              {unread > 0 && (
                <div className="col-auto dropdown-tabs">
                  <span className="badge bg-light-subtle fs-13 text-body">
                    {t("mer.notifications.newCount", {
                      count: unread,
                    })}
                  </span>
                </div>
              )}
            </Row>
          </div>

          <div className="px-2 pt-2">
            <Nav className="nav-tabs dropdown-tabs nav-tabs-custom">
              {TABS.map(tab => (
                <NavItem key={tab}>
                  <NavLink
                    href="#"
                    className={activeTab === tab ? "active" : undefined}
                    onClick={event => {
                      event.preventDefault();
                      toggleTab(tab);
                    }}
                  >
                    {tabLabel(tab)} ({formatCount(tabCount(tab))})
                  </NavLink>
                </NavItem>
              ))}
            </Nav>
          </div>
        </div>

        {selected.length > 0 && (
          <div className="d-flex align-items-center gap-2 px-3 py-2 border-bottom bg-light-subtle">
            <span className="fs-12 fw-medium flex-grow-1">
              {t("mer.notifications.selectedCount", {
                count: selected.length,
              })}
            </span>
            <Button
              size="sm"
              color="soft-primary"
              disabled={busy}
              onClick={() => void runBulk("read")}
            >
              <i className="ri-check-double-line align-bottom me-1"></i>
              {t("mer.notifications.markRead")}
            </Button>
            <Button
              size="sm"
              color="soft-secondary"
              disabled={busy}
              onClick={() => void runBulk("archive")}
            >
              <i className="ri-archive-line align-bottom me-1"></i>
              {t("mer.notifications.archive")}
            </Button>
            <Button
              size="sm"
              color="soft-danger"
              disabled={busy}
              onClick={() => void runBulk("delete")}
            >
              <i className="ri-delete-bin-line align-bottom me-1"></i>
              {t("mer.notifications.delete")}
            </Button>
          </div>
        )}

        <div className="py-2 ps-2">
          <SimpleBar style={{ maxHeight: "300px" }} className="pe-2">
            {error && items.length > 0 && (
              <div className="alert alert-danger py-2 mx-2 fs-13" role="alert">
                {error}
              </div>
            )}
            {loading && items.length === 0 ? (
              <div className="text-center py-5">
                <Spinner color="primary" size="sm" />
                <p className="text-muted fs-13 mt-2 mb-0">
                  {t("mer.common.loadingData")}
                </p>
              </div>
            ) : error && items.length === 0 ? (
              <div className="text-center py-5 px-3">
                <p className="text-muted fs-13 mb-3">{error}</p>
                <Button
                  size="sm"
                  color="soft-primary"
                  onClick={() => void load(activeTab)}
                >
                  {t("mer.common.retry")}
                </Button>
              </div>
            ) : items.length === 0 ? (
              <div className="empty-notification-elem">
                <div className="w-25 w-sm-50 pt-3 mx-auto">
                  <Image
                    src={bell}
                    className="img-fluid"
                    alt=""
                    width={68}
                    height={68}
                  />
                </div>
                <div className="text-center pb-5 mt-2">
                  <h6 className="fs-18 fw-semibold lh-base">
                    {t(
                      activeTab === "messages"
                        ? "mer.notifications.emptyMessages"
                        : activeTab === "alerts"
                          ? "mer.notifications.emptyAlerts"
                          : "mer.notifications.empty"
                    )}
                  </h6>
                </div>
              </div>
            ) : (
              items.map(item => {
                const isUnread = !item.readAt;
                const checkboxId = `notification-check-${item.id}`;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    className={`text-reset notification-item d-block dropdown-item position-relative${
                      isUnread ? " active" : ""
                    }`}
                    onClick={() => openItem(item)}
                    onKeyDown={event => {
                      if (event.key === "Enter") openItem(item);
                    }}
                  >
                    <div className="d-flex">
                      <NotificationAvatar item={item} />
                      <div className="flex-grow-1 overflow-hidden">
                        {item.actorName && (
                          <h6 className="mt-0 mb-1 fs-13 fw-semibold text-truncate">
                            {item.actorName}
                          </h6>
                        )}
                        <h6
                          className={`mt-0 mb-1 fs-13 lh-base${
                            isUnread ? " fw-semibold" : ""
                          }`}
                        >
                          {localizeRecordText(t, item, "title")}
                        </h6>
                        {item.body && (
                          <div className="fs-13 text-muted">
                            <p className="mb-1 text-truncate">{localizeRecordText(t, item, "body")}</p>
                          </div>
                        )}
                        <p className="mb-0 fs-11 fw-medium text-uppercase text-muted">
                          <span>
                            <i className="mdi mdi-clock-outline"></i>{" "}
                            {relativeTimeLabel(t, item.createdAt)}
                          </span>
                        </p>
                      </div>
                      <div
                        className="px-2 fs-15"
                        onClick={event => event.stopPropagation()}
                        onKeyDown={event => event.stopPropagation()}
                      >
                        <div className="form-check notification-check">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id={checkboxId}
                            checked={selected.includes(item.id)}
                            aria-label={t("mer.notifications.selectItem")}
                            onChange={event =>
                              toggleSelected(item.id, event.target.checked)
                            }
                          />
                          <label
                            className="form-check-label"
                            htmlFor={checkboxId}
                          ></label>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </SimpleBar>
        </div>

        <div className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 border-top">
          {unread > 0 ? (
            <Button
              color="link"
              size="sm"
              className="text-decoration-none px-0"
              disabled={busy}
              onClick={() => void markAllRead()}
            >
              {t("mer.notifications.markAllRead")}
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="button"
            size="sm"
            className="btn btn-soft-success waves-effect waves-light"
            onClick={() => {
              setIsOpen(false);
              router.push(
                activeTab === "all"
                  ? NOTIFICATIONS_ROUTE
                  : `${NOTIFICATIONS_ROUTE}?tab=${activeTab}`
              );
            }}
          >
            {t("mer.notifications.viewAll")}{" "}
            <i className="ri-arrow-right-line align-middle"></i>
          </Button>
        </div>
      </DropdownMenu>
    </Dropdown>
  );
};

export default NotificationDropdown;
