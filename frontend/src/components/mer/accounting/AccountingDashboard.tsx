"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  getTrialBalance,
  listAccounts,
  listEntries,
  type LedgerAccount,
  type TrialBalance,
} from "@/lib/mer/accounting";
import { ErrorNotice, errText, fmtNum, fmtVnd } from "@/components/mer/shared";
import { StatusBadge } from "@/components/mer/shared/CrudDataTable";

// Module dashboard (Velzon DashboardEcommerce pattern: card-animate KPI
// widgets + ApexCharts card) wired to real accounting APIs only:
// trial balance for debit/credit totals, chart of accounts for the
// account count, journal entries for the posting count. No invented
// figures — empty/error states are shown as-is.

const TYPE_ORDER = ["asset", "liability", "equity", "revenue", "expense"];
const TYPE_LABEL: Record<string, [string, string]> = {
  asset: ["Tài sản", "Assets"],
  liability: ["Nợ phải trả", "Liabilities"],
  equity: ["Vốn chủ sở hữu", "Equity"],
  revenue: ["Doanh thu", "Revenue"],
  expense: ["Chi phí", "Expenses"],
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

export default function AccountingDashboard({ orgId }: { orgId: string }) {
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const L = (vi: string, enText: string) => (en ? enText : vi);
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
            r => TYPE_LABEL[r.type]?.[en ? 1 : 0] ?? r.type
          ),
        },
        yaxis: {
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? `${(v / 1_000_000).toLocaleString(en ? "en-US" : "vi-VN")} ${en ? "M" : "tr"}`
                : v.toLocaleString(en ? "en-US" : "vi-VN"),
          },
        },
        colors: ["#405189", "#0ab39c"],
        legend: {
          position: "bottom" as const,
          horizontalAlign: "center" as const,
        },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        { name: L("Phát sinh Nợ", "Debit"), data: byType.map(r => r.debit) },
        { name: L("Phát sinh Có", "Credit"), data: byType.map(r => r.credit) },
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
          label={L("Tổng phát sinh Nợ", "Total debit")}
          value={fmtVnd(trial?.totalDebit)}
          icon="ri-arrow-down-circle-line"
          loading={loading}
        />
        <Kpi
          label={L("Tổng phát sinh Có", "Total credit")}
          value={fmtVnd(trial?.totalCredit)}
          icon="ri-arrow-up-circle-line"
          loading={loading}
          hint={
            trial ? (
              balanced ? (
                <StatusBadge color="success">
                  {L("Sổ cân bằng", "Books balanced")}
                </StatusBadge>
              ) : (
                <StatusBadge color="danger">
                  {L("Lệch", "Out of balance")}{" "}
                  {fmtVnd(Math.abs(trial.totalDebit - trial.totalCredit))}
                </StatusBadge>
              )
            ) : undefined
          }
        />
        <Kpi
          label={L("Bút toán đã ghi sổ", "Posted entries")}
          value={entryTotal === null ? "—" : fmtNum(entryTotal)}
          icon="ri-book-2-line"
          loading={loading}
        />
        <Kpi
          label={L("Tài khoản đang dùng", "Active accounts")}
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
            {L(
              "Phát sinh Nợ / Có theo loại tài khoản",
              "Debit / credit by account type"
            )}
          </h5>
          {loading ? (
            <div className="text-center py-4">
              <Spinner size="sm" />
            </div>
          ) : byType.length === 0 ? (
            <div className="text-center py-4 text-muted">
              <i className="ri-bar-chart-line display-6 d-block mb-2"></i>
              {L(
                "Chưa có phát sinh kế toán nào để vẽ biểu đồ.",
                "No accounting activity yet to chart."
              )}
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
