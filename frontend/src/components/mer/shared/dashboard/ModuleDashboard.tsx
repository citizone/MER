"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Per-module landing dashboard (all 55 modules).
//
// Rendered at the top of /modules/<slug> above the function map. Sources
// are curated per module in moduleDashboardConfig.ts and resolved
// against MODULE_MENUS (labels/routes/icons/endpoints), then fetched
// once from the real API for the signed-in organisation:
//   KPI cards (server totals) · status donut · 14-day trend ·
//   source progress list · action queue · recent items (newest first).
// Breakdowns cover the fetched page (100 rows); when the server total is
// larger the card subtitle says so. A source that fails (e.g. no
// permission) shows a Vietnamese notice for that source only — the rest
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
      href: submenu.path,
      path: endpoint.path,
      icon: module.icon,
    });
  }
  return sources;
}

export default function ModuleDashboard({ module }: { module: ModuleMenu }) {
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en") ?? false;
  const t = useCallback((vi: string, eng: string) => (en ? eng : vi), [en]);
  const orgId = useOrgId(getDefaultOrgId);
  const sources = useMemo(() => resolveSources(module), [module]);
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
          throw new Error(
            t(
              "Mục này chưa có dữ liệu danh sách để thống kê.",
              "This section has no list data to summarise yet."
            )
          );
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
                t(
                  "Không tải được dữ liệu của mục này.",
                  "Could not load data for this section."
                )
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
  const slices = primary ? statusSlices(primary.rows, en) : [];
  const trend = primary ? dailyTrend(primary.rows, TREND_DAYS, en) : null;
  const money = primary ? moneySum(primary.rows) : null;
  const queue = actionQueue(
    ok,
    en,
    MODULE_DASHBOARDS[module.slug]?.attention ?? []
  );
  const recent = recentItems(ok, en);
  const cappedNote = (result?: SourceResult) =>
    result?.capped
      ? t(
          `Trên ${PAGE_SIZE} bản ghi mới nhất`,
          `Across the ${PAGE_SIZE} most recent records`
        )
      : undefined;

  return (
    <ModuleDashboardShell
      title={t("Tổng quan", "Overview")}
      subtitle={t(
        "Số liệu thật của tổ chức đang đăng nhập.",
        "Live figures for the signed-in organisation."
      )}
      actions={
        <Button
          color="light"
          size="sm"
          disabled={loading}
          onClick={() => void load()}
        >
          <i className="ri-refresh-line align-bottom me-1"></i>
          {t("Tải lại", "Refresh")}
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
                  text={t(
                    "Chưa tải được dữ liệu tổng quan của module này.",
                    "Overview data for this module could not be loaded yet."
                  )}
                />
              </Col>
            </Row>
          ) : (
            <React.Fragment>
              <Row className="g-3 mb-3">
                {ok.slice(0, 4).map((result, i) => (
                  <Col key={result.source.sectionId} xl={3} md={6}>
                    <KpiStatCard
                      icon={result.source.icon}
                      color={KPI_COLORS[i % KPI_COLORS.length]}
                      label={result.source.label}
                      value={result.total.toLocaleString(
                        en ? "en-GB" : "vi-VN"
                      )}
                      hint={
                        i === 0 && money !== null
                          ? `${t("Tổng giá trị", "Total value")}: ${Math.round(
                              money
                            ).toLocaleString(en ? "en-GB" : "vi-VN")} ₫${
                              result.capped
                                ? ` (${t(
                                    `${PAGE_SIZE} bản ghi mới nhất`,
                                    `${PAGE_SIZE} most recent`
                                  )})`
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
                <Col xl={4} lg={6}>
                  <ChartCard
                    title={`${primary.source.label} — ${t(
                      "theo trạng thái",
                      "by status"
                    )}`}
                    subtitle={cappedNote(primary)}
                    kind="donut"
                    categories={slices.map(s => s.label)}
                    series={[
                      {
                        name: primary.source.label,
                        data: slices.map(s => s.count),
                      },
                    ]}
                    emptyText={t(
                      "Chưa có dữ liệu trạng thái để thống kê.",
                      "No status data to summarise yet."
                    )}
                  />
                </Col>
                <Col xl={5} lg={6}>
                  <ChartCard
                    title={`${primary.source.label} — ${t(
                      `${TREND_DAYS} ngày gần nhất`,
                      `last ${TREND_DAYS} days`
                    )}`}
                    subtitle={cappedNote(primary)}
                    kind="area"
                    categories={trend?.map(p => p.label) ?? []}
                    series={[
                      {
                        name: t("Bản ghi mới", "New records"),
                        data: trend?.map(p => p.count) ?? [],
                      },
                    ]}
                    emptyText={t(
                      "Chưa đủ dữ liệu theo ngày để vẽ xu hướng.",
                      "Not enough dated records to chart a trend yet."
                    )}
                  />
                </Col>
                <Col xl={3} lg={12}>
                  <ProgressList
                    title={t("Quy mô theo mục", "Volume by section")}
                    items={ok.map(result => ({
                      label: result.source.label,
                      count: result.total,
                      href: result.source.href,
                    }))}
                    emptyText={t("Chưa có dữ liệu.", "No data yet.")}
                  />
                </Col>
              </Row>
              <Row className="g-3 mb-3">
                <Col xl={5} lg={6}>
                  <ActionQueueCard
                    title={t("Cần xử lý", "Needs attention")}
                    items={queue}
                    emptyText={t(
                      "Không có mục nào đang chờ xử lý.",
                      "Nothing is waiting for attention."
                    )}
                  />
                </Col>
                <Col xl={7} lg={6}>
                  <ActivityFeed
                    title={t("Hoạt động gần đây", "Recent activity")}
                    items={recent}
                    en={en}
                    emptyText={t(
                      "Chưa có hoạt động nào được ghi nhận.",
                      "No activity recorded yet."
                    )}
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
