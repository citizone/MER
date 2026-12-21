"use client";

import React, { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Nav,
  NavItem,
  NavLink,
  Spinner,
  TabContent,
  TabPane,
} from "reactstrap";
import { useTranslation } from "react-i18next";

// ─────────────────────────────────────────────────────────────────────────────
// Related-module data inside the entity detail page (no-popup standard
// 2026-12-21): Velzon card sections with count badge, view-all link to
// the owning module, honest empty state, loading and error+retry — the
// caller loads real API data, never a popup to peek at related records.
// ─────────────────────────────────────────────────────────────────────────────

export interface RelatedSectionProps {
  title: React.ReactNode;
  /** Record count shown as a badge next to the title. */
  count?: number;
  icon?: string;
  /** Link to the owning module list/detail (navigation, not a popup). */
  viewAllHref?: string;
  viewAllLabel?: string;
  /** Extra header controls (e.g. an add-related entity-page link). */
  actions?: React.ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** True when the related list loaded but is empty. */
  empty?: boolean;
  emptyText?: string;
  children?: React.ReactNode;
}

export function RelatedSection({
  title,
  count,
  icon,
  viewAllHref,
  viewAllLabel,
  actions,
  loading,
  error,
  onRetry,
  empty,
  emptyText,
  children,
}: RelatedSectionProps) {
  const { t } = useTranslation();
  return (
    <Card className="mb-3">
      <CardHeader className="d-flex align-items-center gap-2 flex-wrap">
        <h5 className="card-title mb-0 flex-grow-1">
          {icon && <i className={`${icon} align-bottom me-1 text-muted`} />}
          {title}
          {count !== undefined && (
            <Badge color="light" className="text-muted ms-2">
              {count}
            </Badge>
          )}
        </h5>
        {actions}
        {viewAllHref && (
          <a href={viewAllHref} className="btn btn-sm btn-light">
            {viewAllLabel ?? t("mer.common.viewAll")}
            <i className="ri-arrow-right-line align-bottom ms-1" />
          </a>
        )}
      </CardHeader>
      <CardBody>
        {loading ? (
          <div className="text-center py-3">
            <Spinner size="sm" className="me-2" />
            <span className="text-muted fs-13">
              {t("mer.common.loadingData")}
            </span>
          </div>
        ) : error ? (
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="text-danger fs-13 flex-grow-1">{error}</span>
            {onRetry && (
              <Button size="sm" color="light" onClick={onRetry}>
                <i className="ri-refresh-line align-bottom me-1" />
                {t("mer.common.retry")}
              </Button>
            )}
          </div>
        ) : empty ? (
          <p className="text-muted fs-13 mb-0">
            {emptyText ?? t("mer.adminOps.relatedEmpty")}
          </p>
        ) : (
          children
        )}
      </CardBody>
    </Card>
  );
}

// ── In-page tabs for detail pages (Velzon nav-tabs-custom) ─────────────────

export interface DetailTab {
  key: string;
  label: React.ReactNode;
  count?: number;
  content: React.ReactNode;
}

/** Tabs inside the detail page — sections swap in place, never a popup. */
export function DetailTabs({ tabs }: { tabs: DetailTab[] }) {
  const [active, setActive] = useState(tabs[0]?.key ?? "");
  const activeKey = tabs.some(tab => tab.key === active)
    ? active
    : (tabs[0]?.key ?? "");
  return (
    <React.Fragment>
      <Nav tabs className="nav-tabs-custom mb-3 flex-wrap">
        {tabs.map(tab => (
          <NavItem key={tab.key}>
            <NavLink
              href="#"
              className={activeKey === tab.key ? "active" : undefined}
              onClick={event => {
                event.preventDefault();
                setActive(tab.key);
              }}
            >
              {tab.label}
              {tab.count !== undefined && (
                <Badge color="light" className="text-muted ms-1">
                  {tab.count}
                </Badge>
              )}
            </NavLink>
          </NavItem>
        ))}
      </Nav>
      <TabContent activeTab={activeKey}>
        {tabs.map(tab => (
          <TabPane key={tab.key} tabId={tab.key}>
            {activeKey === tab.key ? tab.content : null}
          </TabPane>
        ))}
      </TabContent>
    </React.Fragment>
  );
}
