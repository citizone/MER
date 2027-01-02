"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  AGING_BUCKETS,
  getAging,
  getCashflowForecast,
  getCashflowBreakdown,
  getCashflowTimeSeries,
  type AgingReport,
  type CashflowForecast,
} from "@/lib/mer/finance";
import { ErrorNotice, errText, fmtVnd } from "@/components/mer/shared";
import { StatusBadge } from "@/components/mer/shared/CrudDataTable";
import TimeSeriesChartCard from "@/components/mer/shared/chart/TimeSeriesChartCard";
import BreakdownChartCard from "@/components/mer/shared/chart/BreakdownChartCard";
import { formatDecimalTrim } from "@/lib/mer/money";

// Module dashboard (Velzon card-animate KPI widgets + ApexCharts)
// from real finance APIs: aging report for outstanding/overdue
// receivables & payables, weekly cashflow forecast for inflow/outflow.

const BUCKET_LABEL: Record<string, string> = {
  current: "mer.finance.current",
  "1-30": "mer.finance.130DaysOverdue",
  "31-60": "mer.finance.3160DaysOverdue",
  "61-90": "mer.finance.6190DaysOverdue",
  "90+": "mer.finance.over90DaysOverdue",
};

function Kpi({
  label,
  value,
  icon,
  loading,
  hint,
}: {
  label: string;
  value: string;
  icon: string;
  loading: boolean;
  hint?: React.ReactNode;
}) {
  return (
    <Col xl={3} md={6} sm={6} className="d-flex">
      <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1 overflow-hidden">
              <p
                className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                title={label}
              >
                {label}
              </p>
              <h4
                className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value"
                title={value}
              >
                {loading ? <Spinner size="sm" /> : value}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                {hint || "\u00a0"}
              </p>
            </div>
            <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
              <span className="avatar-title bg-primary-subtle text-primary rounded fs-3">
                <i className={icon}></i>
              </span>
            </div>
          </div>
        </CardBody>
      </Card>
    </Col>
  );
}

export default function FinanceDashboard({ orgId }: { orgId: string }) {
  const { t, i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const locale = en ? "en-US" : "vi-VN";
  const [aging, setAging] = useState<AgingReport | null>(null);
  const [forecast, setForecast] = useState<CashflowForecast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [a, f] = await Promise.all([
          getAging(orgId),
          getCashflowForecast(orgId, 8).catch(() => null),
        ]);
        if (cancelled) return;
        setAging(a);
        setForecast(f);
      } catch (e) {
        if (!cancelled) setError(errText(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orgId]);

  const overdue = (side?: Record<string, number>) =>
    side
      ? AGING_BUCKETS.filter(b => b !== "current").reduce(
          (s, b) => s + (side[b] ?? 0),
          0
        )
      : 0;
  const arOverdue = overdue(aging?.receivables);
  const apOverdue = overdue(aging?.payables);
  const net = (aging?.receivables.total ?? 0) - (aging?.payables.total ?? 0);

  const moneyAxis = {
    labels: {
      formatter: (v: number) =>
        Math.abs(v) >= 1_000_000
          ? `${formatDecimalTrim((v / 1_000_000), locale)} ${t("mer.finance.millionSuffix")}`
          : formatDecimalTrim(v, locale),
    },
  };

  const agingChart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        colors: ["#2e7d4f", "#c2410c"],
        xaxis: {
          categories: AGING_BUCKETS.map(b => t(BUCKET_LABEL[b])),
        },
        yaxis: moneyAxis,
        legend: {
          position: "bottom" as const,
          horizontalAlign: "center" as const,
        },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        {
          name: t("mer.finance.receivables"),
          data: AGING_BUCKETS.map(b => aging?.receivables[b] ?? 0),
        },
        {
          name: t("mer.finance.payables"),
          data: AGING_BUCKETS.map(b => aging?.payables[b] ?? 0),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [aging, en]
  );

  const cashflowChart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        colors: ["#5a3418", "#d6a94f"],
        xaxis: {
          categories: (forecast?.weeks ?? []).map(
            w =>
              `${new Date(w.periodStart).toLocaleDateString(locale, {
                day: "2-digit",
                month: "2-digit",
              })}`
          ),
        },
        yaxis: moneyAxis,
        legend: {
          position: "bottom" as const,
          horizontalAlign: "center" as const,
        },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        {
          name: t("mer.finance.expectedInflow"),
          data: (forecast?.weeks ?? []).map(w => w.inflow),
        },
        {
          name: t("mer.finance.expectedOutflow"),
          data: (forecast?.weeks ?? []).map(w => w.outflow),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [forecast, en]
  );

  const emptyChart = (text: string) => (
    <div className="text-center py-4 text-muted">
      <i className="ri-bar-chart-line display-6 d-block mb-2"></i>
      {text}
    </div>
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <Kpi
          label={t("mer.finance.receivablesOutstanding")}
          value={fmtVnd(aging?.receivables.total)}
          icon="ri-hand-coin-line"
          loading={loading}
          hint={
            arOverdue > 0 ? (
              <StatusBadge color="danger">
                {t("mer.finance.overdue")} {fmtVnd(arOverdue)}
              </StatusBadge>
            ) : (
              t("mer.finance.nothingOverdue")
            )
          }
        />
        <Kpi
          label={t("mer.finance.payablesOutstanding")}
          value={fmtVnd(aging?.payables.total)}
          icon="ri-wallet-3-line"
          loading={loading}
          hint={
            apOverdue > 0 ? (
              <StatusBadge color="danger">
                {t("mer.finance.overdue")} {fmtVnd(apOverdue)}
              </StatusBadge>
            ) : (
              t("mer.finance.nothingOverdue")
            )
          }
        />
        <Kpi
          label={t("mer.finance.netPosition")}
          value={fmtVnd(net)}
          icon="ri-scales-3-line"
          loading={loading}
          hint={
            net >= 0
              ? t("mer.finance.receivablesExceedPayables")
              : t("mer.finance.payablesExceedReceivables")
          }
        />
        <Kpi
          label={t("mer.finance.netCashflowNext8Weeks")}
          value={fmtVnd(forecast?.totals.net)}
          icon="ri-line-chart-line"
          loading={loading}
          hint={
            forecast?.firstNegativeWeek !== null &&
            forecast?.firstNegativeWeek !== undefined ? (
              <StatusBadge color="warning">
                {t("mer.finance.firstNegativeWeek")}:{" "}
                {forecast.firstNegativeWeek + 1}
              </StatusBadge>
            ) : (
              t("mer.finance.noNegativeWeek")
            )
          }
        />
      </Row>
      <Row className="g-3">
        <Col xl={6}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.finance.agingReceivablesVsPayables")}
              </h5>
              {loading ? (
                <div className="text-center py-4">
                  <Spinner size="sm" />
                </div>
              ) : !aging ||
                (aging.receivables.total === 0 &&
                  aging.payables.total === 0) ? (
                emptyChart(
                  t("mer.finance.noOpenBalancesToChart")
                )
              ) : (
                <div dir="ltr">
                  <ReactApexChart
                    options={agingChart.options}
                    series={agingChart.series}
                    type="bar"
                    height={300}
                    className="apex-charts"
                  />
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={6}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.finance.weeklyCashflowForecast")}
              </h5>
              {loading ? (
                <div className="text-center py-4">
                  <Spinner size="sm" />
                </div>
              ) : !forecast ||
                forecast.weeks.every(w => w.inflow === 0 && w.outflow === 0) ? (
                emptyChart(
                  t("mer.finance.nothingDueInTheNext8Weeks")
                )
              ) : (
                <div dir="ltr">
                  <ReactApexChart
                    options={cashflowChart.options}
                    series={cashflowChart.series}
                    type="bar"
                    height={300}
                    className="apex-charts"
                  />
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
      <div className="mb-3"></div>
      <TimeSeriesChartCard
        title={t("mer.chart.netCash")}
        load={granularity => getCashflowTimeSeries(orgId, { granularity })}
        labelKeys={{
          cashIn: "mer.chart.cashIn",
          cashOut: "mer.chart.cashOut",
          netCash: "mer.chart.netCash",
          receivableIssued: "mer.chart.receivableIssued",
          payableIssued: "mer.chart.payableIssued",
        }}
      />
      <BreakdownChartCard
        title={t("mer.chart.cashflowBreakdown")}
        unit="VND"
        load={groupBy =>
          getCashflowBreakdown(orgId, {
            groupBy: groupBy as "paymentMethod" | "documentStatus" | "direction",
          })
        }
        groupOptions={[
          { value: "paymentMethod", labelKey: "mer.chart.groupBy.paymentMethod" },
          { value: "documentStatus", labelKey: "mer.chart.groupBy.documentStatus" },
          { value: "direction", labelKey: "mer.chart.groupBy.direction" },
        ]}
      />
    </React.Fragment>
  );
}
