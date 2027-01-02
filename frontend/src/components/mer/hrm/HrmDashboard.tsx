"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Alert, Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  hrmOrgId,
  listDepartments,
  listEmployees,
  listLeaveRequests,
  listPayrollRuns,
} from "@/lib/mer/hrm";
import { fmtVnd } from "@/components/mer/shared";
import { formatDecimalTrim } from "@/lib/mer/money";

// Module dashboard (Velzon KPI cards + ApexCharts, same pattern as the
// main dashboard): every number is aggregated live from the HRM API —
// headcount, departments, pending leave and the latest payroll run.
// No menu entry exists for a dashboard yet, so HrmSection renders this
// header above every submenu; move it to its own submenu once the menu
// generator gains one.

interface DashData {
  activeEmployees: number;
  departments: number;
  pendingLeave: number;
  latestPayrollNet: number | null;
  latestPayrollPeriod: string | null;
  headcountByDept: { label: string; value: number }[];
  payrollByPeriod: { label: string; value: number }[];
}

function Kpi({
  icon,
  color,
  label,
  value,
}: {
  icon: string;
  color: string;
  label: string;
  value: string;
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
                {value}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                {"\u00a0"}
              </p>
            </div>
            <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
              <span className={`avatar-title rounded fs-3 bg-${color}-subtle`}>
                <i className={`text-${color} ${icon}`}></i>
              </span>
            </div>
          </div>
        </CardBody>
      </Card>
    </Col>
  );
}

export default function HrmDashboard() {
  const { t, i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const locale = en ? "en-US" : "vi-VN";
  const [data, setData] = useState<DashData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const orgId = hrmOrgId();
    Promise.allSettled([
      listEmployees(orgId, { status: "active" }, 1, 1),
      listDepartments(orgId),
      listLeaveRequests(orgId, { status: "draft" }, 1, 1),
      listPayrollRuns(orgId),
      listEmployees(orgId, { status: "active" }, 1, 200),
    ]).then(results => {
      if (cancelled) return;
      const ok = <T,>(i: number): T | null =>
        results[i].status === "fulfilled"
          ? (results[i] as PromiseFulfilledResult<T>).value
          : null;
      if (results.every(r => r.status === "rejected")) setFailed(true);
      const departments =
        ok<Awaited<ReturnType<typeof listDepartments>>>(1) ?? [];
      const runs = ok<Awaited<ReturnType<typeof listPayrollRuns>>>(3) ?? [];
      const employees =
        ok<Awaited<ReturnType<typeof listEmployees>>>(4)?.items ?? [];
      const perDept = new Map<string, number>();
      for (const emp of employees) {
        const dept = departments.find(d => d.id === emp.departmentId);
        const label = dept
          ? dept.name
          : t("mer.hrm.noDepartment");
        perDept.set(label, (perDept.get(label) ?? 0) + 1);
      }
      setData({
        activeEmployees: ok<{ total: number }>(0)?.total ?? 0,
        departments: departments.length,
        pendingLeave: ok<{ total: number }>(2)?.total ?? 0,
        latestPayrollNet: runs[0]?.totals.netTotal ?? null,
        latestPayrollPeriod: runs[0]?.period ?? null,
        headcountByDept: [...perDept.entries()]
          .map(([label, value]) => ({ label, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8),
        payrollByPeriod: [...runs]
          .slice(0, 6)
          .reverse()
          .map(r => ({ label: r.period, value: r.totals.netTotal })),
      });
    });
    return () => {
      cancelled = true;
    };
    // t() only labels the unassigned bucket; refetching on language
    // change is not worth another round of API calls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const headcountChart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        xaxis: {
          categories: (data?.headcountByDept ?? []).map(d => d.label),
          labels: { rotate: -30, trim: true },
        },
        yaxis: {
          labels: { formatter: (v: number) => String(Math.round(v)) },
        },
        colors: ["#5a3418"],
        grid: { strokeDashArray: 3 },
      },
      series: [
        {
          name: t("mer.hrm.employees"),
          data: (data?.headcountByDept ?? []).map(d => d.value),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, en]
  );

  const payrollChart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        xaxis: {
          categories: (data?.payrollByPeriod ?? []).map(d => d.label),
        },
        yaxis: {
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? `${formatDecimalTrim((v / 1_000_000), locale)} ${t("mer.hrm.millionSuffix")}`
                : formatDecimalTrim(v, locale),
          },
        },
        colors: ["#2e7d4f"],
        grid: { strokeDashArray: 3 },
        tooltip: {
          y: { formatter: (v: number) => fmtVnd(v) },
        },
      },
      series: [
        {
          name: t("mer.hrm.netPay"),
          data: (data?.payrollByPeriod ?? []).map(d => d.value),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, en]
  );

  if (failed) {
    return (
      <Alert color="warning" className="py-2">
        {t("mer.hrm.couldNotLoadTheHROverviewFigures")}
      </Alert>
    );
  }
  if (!data) {
    return (
      <Card>
        <CardBody className="text-center py-4">
          <Spinner size="sm" className="me-2" />
          <span className="text-muted">
            {t("mer.hrm.loadingOverview")}
          </span>
        </CardBody>
      </Card>
    );
  }

  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        <Kpi
          icon="ri-team-line"
          color="primary"
          label={t("mer.hrm.activeEmployees")}
          value={data.activeEmployees.toLocaleString(locale)}
        />
        <Kpi
          icon="ri-building-line"
          color="info"
          label={t("mer.hrm.departments")}
          value={data.departments.toLocaleString(locale)}
        />
        <Kpi
          icon="ri-calendar-check-line"
          color="warning"
          label={t("mer.hrm.leaveAwaitingApproval")}
          value={data.pendingLeave.toLocaleString(locale)}
        />
        <Kpi
          icon="ri-money-dollar-circle-line"
          color="success"
          label={
            data.latestPayrollPeriod
              ? t("mer.hrm.netPay2", { v0: data.latestPayrollPeriod })
              : t("mer.hrm.latestNetPay")
          }
          value={
            data.latestPayrollNet === null ? "—" : fmtVnd(data.latestPayrollNet)
          }
        />
      </Row>
      <Row className="g-3 mb-3">
        <Col xl={6} className="d-flex">
          <Card className="h-100 w-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.hrm.headcountByDepartment")}
              </h5>
              {data.headcountByDept.length === 0 ? (
                <p className="text-muted mb-0">
                  {t("mer.hrm.noEmployeesYet")}
                </p>
              ) : (
                <div dir="ltr">
                  <ReactApexChart
                    options={headcountChart.options}
                    series={headcountChart.series}
                    type="bar"
                    height={260}
                    className="apex-charts"
                  />
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={6} className="d-flex">
          <Card className="h-100 w-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.hrm.netPayrollByPeriod")}
              </h5>
              {data.payrollByPeriod.length === 0 ? (
                <p className="text-muted mb-0">
                  {t("mer.hrm.noPayrollRunsYet")}
                </p>
              ) : (
                <div dir="ltr">
                  <ReactApexChart
                    options={payrollChart.options}
                    series={payrollChart.series}
                    type="bar"
                    height={260}
                    className="apex-charts"
                  />
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}
