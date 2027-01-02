"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import {
  getTrialBalance,
  listAccounts,
  listEntries,
  type LedgerAccount,
  type TrialBalance,
} from "@/lib/mer/accounting";
import { ErrorNotice, errText, fmtNum, fmtVnd } from "@/components/mer/shared";
import { StatusBadge } from "@/components/mer/shared/CrudDataTable";
import { formatDecimalTrim } from "@/lib/mer/money";

// Module dashboard (Velzon DashboardEcommerce pattern: card-animate KPI
// widgets + ApexCharts card) wired to real accounting APIs only:
// trial balance for debit/credit totals, chart of accounts for the
// account count, journal entries for the posting count. No invented
// figures — empty/error states are shown as-is.

const TYPE_ORDER = ["asset", "liability", "equity", "revenue", "expense"];
const TYPE_LABEL: Record<string, string> = {
  asset: "mer.accounting.assets",
  liability: "mer.accounting.liabilities",
  equity: "mer.accounting.equity",
  revenue: "mer.accounting.revenue",
  expense: "mer.accounting.expenses",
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

export default function AccountingDashboard({ orgId }: { orgId: string }) {
  const { t, i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const locale = en ? "en-US" : "vi-VN";
  const [trial, setTrial] = useState<TrialBalance | null>(null);
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [entryTotal, setEntryTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [tb, acc, entries] = await Promise.all([
          getTrialBalance(orgId),
          listAccounts(orgId, 1, 200),
          listEntries(orgId, {}, 1, 1),
        ]);
        if (cancelled) return;
        setTrial(tb);
        setAccounts(acc.items);
        setEntryTotal(entries.total);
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

  const byType = useMemo(() => {
    const typeOf = new Map(accounts.map(a => [a.code, a.type]));
    const agg = new Map<string, { debit: number; credit: number }>();
    for (const row of trial?.rows ?? []) {
      const type = typeOf.get(row.accountCode) ?? "asset";
      const cur = agg.get(type) ?? { debit: 0, credit: 0 };
      cur.debit += row.totalDebit;
      cur.credit += row.totalCredit;
      agg.set(type, cur);
    }
    return TYPE_ORDER.filter(t => agg.has(t)).map(t => ({
      type: t,
      ...agg.get(t)!,
    }));
  }, [trial, accounts]);

  const balanced =
    trial !== null && Math.abs(trial.totalDebit - trial.totalCredit) < 0.5;
  const activeAccounts = accounts.filter(a => a.active).length;

  const chart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        stroke: { show: true, width: 2, colors: ["transparent"] },
        xaxis: {
          categories: byType.map(
            r => TYPE_LABEL[r.type] ? t(TYPE_LABEL[r.type]) : enumLabel(t, r.type)
          ),
        },
        yaxis: {
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? `${formatDecimalTrim((v / 1_000_000), locale)} ${t("mer.accounting.millionSuffix")}`
                : formatDecimalTrim(v, locale),
          },
        },
        colors: ["#5a3418", "#2e7d4f"],
        legend: {
          position: "bottom" as const,
          horizontalAlign: "center" as const,
        },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        { name: t("mer.accounting.debit"), data: byType.map(r => r.debit) },
        { name: t("mer.accounting.credit"), data: byType.map(r => r.credit) },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byType, en]
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <Kpi
          label={t("mer.accounting.totalDebit")}
          value={fmtVnd(trial?.totalDebit)}
          icon="ri-arrow-down-circle-line"
          loading={loading}
        />
        <Kpi
          label={t("mer.accounting.totalCredit")}
          value={fmtVnd(trial?.totalCredit)}
          icon="ri-arrow-up-circle-line"
          loading={loading}
          hint={
            trial ? (
              balanced ? (
                <StatusBadge color="success">
                  {t("mer.accounting.booksBalanced")}
                </StatusBadge>
              ) : (
                <StatusBadge color="danger">
                  {t("mer.accounting.outOfBalance")}{" "}
                  {fmtVnd(Math.abs(trial.totalDebit - trial.totalCredit))}
                </StatusBadge>
              )
            ) : undefined
          }
        />
        <Kpi
          label={t("mer.accounting.postedEntries")}
          value={entryTotal === null ? "—" : fmtNum(entryTotal)}
          icon="ri-book-2-line"
          loading={loading}
        />
        <Kpi
          label={t("mer.accounting.activeAccounts")}
          value={
            loading
              ? "—"
              : `${fmtNum(activeAccounts)} / ${fmtNum(accounts.length)}`
          }
          icon="ri-list-check-2"
          loading={loading}
        />
      </Row>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.accounting.debitCreditByAccountType")}
          </h5>
          {loading ? (
            <div className="text-center py-4">
              <Spinner size="sm" />
            </div>
          ) : byType.length === 0 ? (
            <div className="text-center py-4 text-muted">
              <i className="ri-bar-chart-line display-6 d-block mb-2"></i>
              {t("mer.accounting.noAccountingActivityYetToChart")}
            </div>
          ) : (
            <div dir="ltr">
              <ReactApexChart
                options={chart.options}
                series={chart.series}
                type="bar"
                height={300}
                className="apex-charts"
              />
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}
