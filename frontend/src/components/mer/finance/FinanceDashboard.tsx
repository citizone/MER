"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  AGING_BUCKETS,
  getAging,
  getCashflowForecast,
  type AgingReport,
  type CashflowForecast,
} from "@/lib/mer/finance";
import { ErrorNotice, errText, fmtVnd } from "@/components/mer/shared";
import { StatusBadge } from "@/components/mer/shared/CrudDataTable";

// Module dashboard (Velzon card-animate KPI widgets + ApexCharts)
// from real finance APIs: aging report for outstanding/overdue
// receivables & payables, weekly cashflow forecast for inflow/outflow.

const BUCKET_LABEL: Record<string, [string, string]> = {
  current: ["Chưa đến hạn", "Current"],
  "1-30": ["Quá hạn 1–30 ngày", "1–30 days overdue"],
  "31-60": ["Quá hạn 31–60 ngày", "31–60 days overdue"],
  "61-90": ["Quá hạn 61–90 ngày", "61–90 days overdue"],
  "90+": ["Quá hạn trên 90 ngày", "Over 90 days overdue"],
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
    <Col xl={3} md={6}>
      <Card className="card-animate h-100 mb-0">
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1 overflow-hidden">
              <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                {label}
              </p>
            </div>
            <div className="flex-shrink-0">
              <span className="avatar-title bg-primary-subtle text-primary rounded fs-4">
                <i className={icon}></i>
              </span>
            </div>
          </div>
          <div className="mt-3">
            {loading ? (
              <Spinner size="sm" />
            ) : (
              <h4 className="fs-22 fw-semibold ff-secondary mb-1 text-truncate">
                {value}
              </h4>
            )}
            {hint && <div className="text-muted fs-13">{hint}</div>}
          </div>
        </CardBody>
      </Card>
    </Col>
  );
}

export default function FinanceDashboard({ orgId }: { orgId: string }) {
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const L = (vi: string, enText: string) => (en ? enText : vi);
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
          ? `${(v / 1_000_000).toLocaleString(locale)} ${en ? "M" : "tr"}`
          : v.toLocaleString(locale),
    },
  };

  const agingChart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        colors: ["#0ab39c", "#f06548"],
        xaxis: {
          categories: AGING_BUCKETS.map(b => BUCKET_LABEL[b][en ? 1 : 0]),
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
          name: L("Phải thu", "Receivables"),
          data: AGING_BUCKETS.map(b => aging?.receivables[b] ?? 0),
        },
        {
          name: L("Phải trả", "Payables"),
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
        colors: ["#405189", "#f7b84b"],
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
          name: L("Thu dự kiến", "Expected inflow"),
          data: (forecast?.weeks ?? []).map(w => w.inflow),
        },
        {
          name: L("Chi dự kiến", "Expected outflow"),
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
          label={L("Phải thu còn nợ", "Receivables outstanding")}
          value={fmtVnd(aging?.receivables.total)}
          icon="ri-hand-coin-line"
          loading={loading}
          hint={
            arOverdue > 0 ? (
              <StatusBadge color="danger">
                {L("Quá hạn", "Overdue")} {fmtVnd(arOverdue)}
              </StatusBadge>
            ) : (
              L("Không có khoản quá hạn", "Nothing overdue")
            )
          }
        />
        <Kpi
          label={L("Phải trả còn nợ", "Payables outstanding")}
          value={fmtVnd(aging?.payables.total)}
          icon="ri-wallet-3-line"
          loading={loading}
          hint={
            apOverdue > 0 ? (
              <StatusBadge color="danger">
                {L("Quá hạn", "Overdue")} {fmtVnd(apOverdue)}
              </StatusBadge>
            ) : (
              L("Không có khoản quá hạn", "Nothing overdue")
            )
          }
        />
        <Kpi
          label={L("Vị thế công nợ ròng", "Net position")}
          value={fmtVnd(net)}
          icon="ri-scales-3-line"
          loading={loading}
          hint={
            net >= 0
              ? L("Phải thu lớn hơn phải trả", "Receivables exceed payables")
              : L("Phải trả lớn hơn phải thu", "Payables exceed receivables")
          }
        />
        <Kpi
          label={L("Dòng tiền ròng 8 tuần tới", "Net cashflow, next 8 weeks")}
          value={fmtVnd(forecast?.totals.net)}
          icon="ri-line-chart-line"
          loading={loading}
          hint={
            forecast?.firstNegativeWeek !== null &&
            forecast?.firstNegativeWeek !== undefined ? (
              <StatusBadge color="warning">
                {L("Tuần âm dòng tiền đầu tiên", "First negative week")}:{" "}
                {forecast.firstNegativeWeek + 1}
              </StatusBadge>
            ) : (
              L("Không có tuần âm dòng tiền", "No negative week")
            )
          }
        />
      </Row>
      <Row className="g-3">
        <Col xl={6}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {L(
                  "Tuổi nợ phải thu / phải trả",
                  "Aging: receivables vs payables"
                )}
              </h5>
              {loading ? (
                <div className="text-center py-4">
                  <Spinner size="sm" />
                </div>
              ) : !aging ||
                (aging.receivables.total === 0 &&
                  aging.payables.total === 0) ? (
                emptyChart(
                  L(
                    "Chưa có công nợ mở nào để vẽ biểu đồ.",
                    "No open balances to chart."
                  )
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
                {L("Dự báo dòng tiền theo tuần", "Weekly cashflow forecast")}
              </h5>
              {loading ? (
                <div className="text-center py-4">
                  <Spinner size="sm" />
                </div>
              ) : !forecast ||
                forecast.weeks.every(w => w.inflow === 0 && w.outflow === 0) ? (
                emptyChart(
                  L(
                    "Chưa có chứng từ đến hạn trong 8 tuần tới.",
                    "Nothing due in the next 8 weeks."
                  )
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
    </React.Fragment>
  );
}
