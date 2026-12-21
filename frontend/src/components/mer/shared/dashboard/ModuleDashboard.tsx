"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Per-module landing dashboard (all 60 modules).
//
// Rendered at the top of /modules/<slug> above the function map. Sources
// are curated per module in moduleDashboardConfig.ts and resolved
// against MODULE_MENUS (labels/routes/icons/endpoints), then fetched
// once from the real API for the signed-in organisation:
//   KPI cards (server totals) · status donut · 14-day trend ·
//   source progress list · action queue · recent items (newest first).
// Breakdowns cover the fetched page (100 rows); when the server total is
// larger the card subtitle says so. A source that fails (e.g. no
// permission) shows a localised notice for that source only — the rest
// of the dashboard still renders. No numbers are invented: modules or
// rows without status/date fields simply omit that widget.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Col, Row } from "reactstrap";
import { useTranslation } from "react-i18next";
import { errText, useOrgId } from "@/components/mer/shared";
import type { ModuleMenu } from "@/config/module-menus";
import { merApi } from "@/lib/mer/api";
import { getDefaultOrgId } from "@/lib/mer/auth";
import {
  ActionQueueCard,
  ActivityFeed,
  ChartCard,
  DashboardLoading,
  EmptyState,
  KpiStatCard,
  ModuleDashboardShell,
  ProgressList,
} from "./kit";
import { MODULE_DASHBOARDS } from "./moduleDashboardConfig";
import {
  actionQueue,
  dailyTrend,
  moneySum,
  recentItems,
  statusSlices,
  type DashboardRow,
  type DashboardSource,
  type SourceResult,
} from "./types";

const PAGE_SIZE = 100;
const TREND_DAYS = 14;
const KPI_COLORS = ["primary", "success", "warning", "info"] as const;

/** Resolve curated section refs against the generated menu registry. */
export function resolveSources(module: ModuleMenu): DashboardSource[] {
  const config = MODULE_DASHBOARDS[module.slug];
  if (!config) return [];
  const sources: DashboardSource[] = [];
  for (const ref of config.sources) {
    const [sectionId, endpointIndex] = typeof ref === "string" ? [ref, 0] : ref;
    const submenu = module.submenus.find(s => s.id === sectionId);
    if (!submenu) continue;
    const readable = submenu.endpoints.filter(
      ep =>
        ep.method === "GET" &&
        ep.path
          .split("/")
          .every(segment => !segment.startsWith(":") || segment === ":orgId")
    );
    const endpoint = readable[endpointIndex] ?? readable[0];
    if (!endpoint) continue;
    sources.push({
      sectionId,
      label: submenu.label,
      labelKey: submenu.labelKey,
      href: submenu.path,
      path: endpoint.path,
      icon: module.icon,
    });
  }
  return sources;
}

export default function ModuleDashboard({ module }: { module: ModuleMenu }) {
  const { t, i18n } = useTranslation();
  const en = i18n.language?.startsWith("en") ?? false;
  const orgId = useOrgId(getDefaultOrgId);
  const sources = useMemo(
    () =>
      resolveSources(module).map(source => ({
        ...source,
        label: source.labelKey
          ? t(source.labelKey, { defaultValue: source.label })
          : source.label,
      })),
    [module, t]
  );
  const [results, setResults] = useState<SourceResult[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!orgId || sources.length === 0) {
      setResults([]);
      return;
    }
    setLoading(true);
    // Fetch via merApi directly so the response shape can be checked:
    // a curated source that turns out to return an aggregate object
    // (not a list) must be excluded with a notice, never rendered as
    // a KPI of 0. Totals come from the envelope meta when present.
    const settled = await Promise.allSettled(
      sources.map(async source => {
        const response = await merApi.get(
          source.path.replace(":orgId", orgId),
          { params: { page: 1, pageSize: PAGE_SIZE } }
        );
        const data: unknown = response.data;
        const meta: any = (response as any).meta ?? {};
        const pagination = meta.pagination ?? meta;
        let items: unknown[] | null = null;
        let total: number | null = null;
        if (Array.isArray(data)) {
          items = data;
          total =
            typeof pagination.total === "number" ? pagination.total : null;
        } else if (
          data &&
          typeof data === "object" &&
          Array.isArray((data as any).items)
        ) {
          items = (data as any).items;
          total =
            typeof (data as any).total === "number"
              ? (data as any).total
              : typeof pagination.total === "number"
                ? pagination.total
                : null;
        }
        if (items === null) {
          throw new Error(t("mer.moduleDashboard.noListData"));
        }
        const rows = items.filter(
          (row): row is DashboardRow =>
            !!row && typeof row === "object" && !Array.isArray(row)
        );
        return { rows, total: total ?? rows.length };
      })
    );
    setResults(
      settled.map((outcome, i) =>
        outcome.status === "fulfilled"
          ? {
              source: sources[i],
              rows: outcome.value.rows,
              total: outcome.value.total,
              capped: outcome.value.total > outcome.value.rows.length,
              error: null,
            }
          : {
              source: sources[i],
              rows: [],
              total: 0,
              capped: false,
              error: errText(
                outcome.reason,
                t("mer.moduleDashboard.loadFailed")
              ),
            }
      )
    );
    setLoading(false);
  }, [orgId, sources, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (sources.length === 0) return null;

  const ok = (results ?? []).filter(r => !r.error);
  const failed = (results ?? []).filter(r => r.error);
  const primary = ok[0];
  const slices = primary ? statusSlices(primary.rows, t) : [];
  const trend = primary
    ? dailyTrend(primary.rows, TREND_DAYS, en ? "en-GB" : "vi-VN")
    : null;
  const money = primary ? moneySum(primary.rows) : null;
  const queue = actionQueue(
    ok,
    t,
    MODULE_DASHBOARDS[module.slug]?.attention ?? []
  );
  const recent = recentItems(ok, t);
  const cappedNote = (result?: SourceResult) =>
    result?.capped
      ? t("mer.moduleDashboard.cappedNote", { count: PAGE_SIZE })
      : undefined;

  return (
    <ModuleDashboardShell
      title={t("mer.common.overview")}
      subtitle={t("mer.moduleDashboard.subtitle")}
      actions={
        <Button
          color="light"
          size="sm"
          disabled={loading}
          onClick={() => void load()}
        >
          <i className="ri-refresh-line align-bottom me-1"></i>
          {t("mer.common.reload")}
        </Button>
      }
    >
      {results === null ? (
        <DashboardLoading />
      ) : (
        <React.Fragment>
          {failed.map(result => (
            <Alert
              key={result.source.sectionId}
              color="warning"
              className="py-2"
            >
              {result.source.label}: {result.error}
            </Alert>
          ))}
          {ok.length === 0 ? (
            <Row className="g-3 mb-3">
              <Col lg={12}>
                <EmptyState
                  text={t("mer.moduleDashboard.overviewLoadFailed")}
                />
              </Col>
            </Row>
          ) : (
            <React.Fragment>
              <Row className="g-3 mb-3">
                {ok.slice(0, 4).map((result, i) => (
                  <Col key={result.source.sectionId} xl={3} md={6} sm={6} className="d-flex">
                    <KpiStatCard
                      icon={result.source.icon}
                      color={KPI_COLORS[i % KPI_COLORS.length]}
                      label={result.source.label}
                      value={result.total.toLocaleString(
                        en ? "en-GB" : "vi-VN"
                      )}
                      hint={
                        i === 0 && money !== null
                          ? `${t("mer.moduleDashboard.totalValue")}: ${Math.round(
                              money
                            ).toLocaleString(en ? "en-GB" : "vi-VN")} ₫${
                              result.capped
                                ? ` (${t("mer.moduleDashboard.mostRecent", { count: PAGE_SIZE })})`
                                : ""
                            }`
                          : cappedNote(result)
                      }
                      sparkline={
                        i === 0 && trend
                          ? trend.map(point => point.count)
                          : undefined
                      }
                      href={result.source.href}
                    />
                  </Col>
                ))}
              </Row>
              <Row className="g-3 mb-3">
                <Col xl={4} lg={6} className="d-flex">
                  <ChartCard
                    title={t("mer.moduleDashboard.byStatus", {
                      label: primary.source.label,
                    })}
                    subtitle={cappedNote(primary)}
                    kind="donut"
                    categories={slices.map(s => s.label)}
                    series={[
                      {
                        name: primary.source.label,
                        data: slices.map(s => s.count),
                      },
                    ]}
                    emptyText={t("mer.moduleDashboard.noStatusData")}
                  />
                </Col>
                <Col xl={5} lg={6} className="d-flex">
                  <ChartCard
                    title={t("mer.moduleDashboard.lastDays", {
                      label: primary.source.label,
                      days: TREND_DAYS,
                    })}
                    subtitle={cappedNote(primary)}
                    kind="area"
                    categories={trend?.map(p => p.label) ?? []}
                    series={[
                      {
                        name: t("mer.moduleDashboard.newRecords"),
                        data: trend?.map(p => p.count) ?? [],
                      },
                    ]}
                    emptyText={t("mer.moduleDashboard.noTrendData")}
                  />
                </Col>
                <Col xl={3} lg={12} className="d-flex">
                  <ProgressList
                    title={t("mer.moduleDashboard.volumeBySection")}
                    items={ok.map(result => ({
                      label: result.source.label,
                      count: result.total,
                      href: result.source.href,
                    }))}
                    emptyText={t("mer.moduleDashboard.noDataYet")}
                  />
                </Col>
              </Row>
              <Row className="g-3 mb-3">
                <Col xl={5} lg={6} className="d-flex">
                  <ActionQueueCard
                    title={t("mer.moduleDashboard.needsAttention")}
                    items={queue}
                    emptyText={t("mer.moduleDashboard.nothingWaiting")}
                  />
                </Col>
                <Col xl={7} lg={6} className="d-flex">
                  <ActivityFeed
                    title={t("mer.moduleDashboard.recentActivity")}
                    items={recent}
                    en={en}
                    emptyText={t("mer.moduleDashboard.noActivity")}
                  />
                </Col>
              </Row>
            </React.Fragment>
          )}
        </React.Fragment>
      )}
    </ModuleDashboardShell>
  );
}
