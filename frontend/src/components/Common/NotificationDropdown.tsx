"use client";
import React, { useEffect, useState } from "react";
import {
  Col,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Row,
  UncontrolledDropdown,
} from "reactstrap";
import Link from "next/link";
import SimpleBar from "simplebar-react";
import { useTranslation } from "react-i18next";
import { getDefaultOrgId } from "@/lib/mer/auth";
import {
  listAlertInstances,
  type AlertInstance,
} from "@/lib/mer/reporting";

// Header notifications backed by real open reporting alerts for the
// signed-in organisation — no template demo entries. When the API is
// unreachable or there are no open alerts the dropdown says so.
const NotificationDropdown = () => {
  const { t, i18n } = useTranslation();
  const [alerts, setAlerts] = useState<AlertInstance[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const orgId = getDefaultOrgId();
    if (!orgId) return;
    listAlertInstances(orgId, { status: "open" }, 1, 10)
      .then(page => {
        if (cancelled) return;
        setAlerts(page.items);
        setTotal(page.total);
      })
      .catch(() => {
        if (!cancelled) {
          setAlerts([]);
          setTotal(0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const locale = i18n.language === "en" ? "en-US" : "vi-VN";

  return (
    <UncontrolledDropdown
      nav
      inNavbar
      className="topbar-head-dropdown ms-1 header-item"
    >
      <DropdownToggle
        type="button"
        tag="button"
        className="btn btn-icon btn-topbar btn-ghost-secondary rounded-circle"
      >
        <i className="bx bx-bell fs-22"></i>
        {total > 0 ? (
          <span className="position-absolute topbar-badge fs-10 translate-middle badge rounded-pill bg-danger">
            {total}
            <span className="visually-hidden">
              {t("mer.common.unreadMessages")}
            </span>
          </span>
        ) : null}
      </DropdownToggle>
      <DropdownMenu className="dropdown-menu-lg dropdown-menu-end p-0">
        <div className="dropdown-head bg-primary bg-pattern rounded-top">
          <div className="p-3">
            <Row className="align-items-center">
              <Col>
                <h6 className="m-0 fs-16 fw-semibold text-white">
                  {t("mer.common.notifications")}
                </h6>
              </Col>
              <div className="col-auto dropdown-tabs">
                <span className="badge bg-light-subtle fs-13 text-body">
                  {t("mer.common.newCount", { count: total })}
                </span>
              </div>
            </Row>
          </div>
        </div>
        <SimpleBar style={{ maxHeight: "300px" }} className="pe-2">
          {alerts.length === 0 ? (
            <div className="text-center text-muted py-4">
              {t("mer.common.noNotifications")}
            </div>
          ) : (
            alerts.map(alert => (
              <DropdownItem
                key={alert.id}
                tag={Link}
                href="/modules/reporting-alerts/alerts"
                className="text-reset notification-item d-block position-relative"
              >
                <div className="d-flex">
                  <div className="avatar-xs me-3 flex-shrink-0">
                    <span className="avatar-title bg-warning-subtle text-warning rounded-circle fs-16">
                      <i className="bx bx-error"></i>
                    </span>
                  </div>
                  <div className="flex-grow-1">
                    <h6 className="mt-0 mb-1 fs-13 fw-semibold">
                      {alert.metric}
                    </h6>
                    <p className="mb-0 fs-12 text-muted">
                      {t("mer.common.alertValueLimit", {
                        value: alert.value,
                        limit: alert.limit,
                      })}
                    </p>
                    <p className="mb-0 fs-11 text-muted">
                      {new Date(alert.lastSeenAt).toLocaleString(locale)}
                    </p>
                  </div>
                </div>
              </DropdownItem>
            ))
          )}
        </SimpleBar>
        <div className="p-2 border-top">
          <Link
            href="/modules/reporting-alerts/alerts"
            className="btn btn-sm btn-soft-primary w-100"
          >
            {t("mer.common.viewAllNotifications")}
          </Link>
        </div>
      </DropdownMenu>
    </UncontrolledDropdown>
  );
};

export default NotificationDropdown;
