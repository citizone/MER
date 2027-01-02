"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Alert, Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  listDecisions,
  listKeyResults,
  listObjectives,
  okrOrgId,
  type KeyResult,
} from "@/lib/mer/okr";
import { roundTo } from "@/lib/mer/core";

// Module dashboard (Velzon KPI cards + ApexCharts): every number is
// aggregated live from the OKR API — objectives, key results and
// their progress, open decisions. Progress uses the same
// baseline→target function the backend scorecard applies.
// No menu entry exists for a dashboard yet, so OkrSection renders
// this header above every submenu.

interface DashData {
  totalObjectives: number;
  activeObjectives: number;
  keyResults: number;
  avgProgress: number | null;
  openDecisions: number;
  objectivesByStatus: { label: string; value: number }[];
  progressByObjective: { label: string; value: number }[];
}

const krProgress = (kr: KeyResult): number => {
  const span =
    kr.direction === "increase"
      ? kr.target - kr.baseline
      : kr.baseline - kr.target;
  if (span <= 0) return kr.currentValue >= kr.target ? 1 : 0;
  const raw =
    kr.direction === "increase"
      ? (kr.currentValue - kr.baseline) / span
      : (kr.baseline - kr.currentValue) / span;
  return Math.max(0, Math.min(1, raw));
};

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

export default function OkrDashboard() {
  const { t, i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const locale = en ? "en-US" : "vi-VN";
  const [data, setData] = useState<DashData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const orgId = okrOrgId();
    (async () => {
      const [objectivesRes, decisionsRes] = await Promise.allSettled([
        listObjectives(orgId, {}, 1, 200),
        listDecisions(orgId, 1, 200),
      ]);
      if (cancelled) return;
      if (
        objectivesRes.status === "rejected" &&
        decisionsRes.status === "rejected"
      ) {
        setFailed(true);
        return;
      }
      const objectivePage =
        objectivesRes.status === "fulfilled" ? objectivesRes.value : null;
      const objectives = objectivePage?.items ?? [];
      const decisions =
        decisionsRes.status === "fulfilled" ? decisionsRes.value.items : [];
      // Key results live under each objective; sample the newest 20
      // objectives so the dashboard stays one bounded round of calls.
      const sampled = objectives.slice(0, 20);
      const krResults = await Promise.allSettled(
        sampled.map(o => listKeyResults(orgId, o.id))
      );
      if (cancelled) return;
      let krCount = 0;
      let progressSum = 0;
      const progressByObjective: { label: string; value: number }[] = [];
      sampled.forEach((objective, i) => {
        const result = krResults[i];
        const krs = result.status === "fulfilled" ? result.value : [];
        krCount += krs.length;
        if (krs.length > 0) {
          const avg =
            krs.reduce((sum, kr) => sum + krProgress(kr), 0) / krs.length;
          progressSum += avg;
          progressByObjective.push({
            label: objective.title,
            value: roundTo(avg * 100, 1),
          });
        }
      });
      const statusOrder: [string, string][] = [
        ["draft", "mer.okr.draft"],
        ["active", "mer.okr.active"],
        ["closed", "mer.okr.closed"],
      ];
      setData({
        totalObjectives: objectivePage?.total ?? objectives.length,
        activeObjectives: objectives.filter(o => o.status === "active").length,
        keyResults: krCount,
        avgProgress:
          progressByObjective.length === 0
            ? null
            : progressSum / progressByObjective.length,
        openDecisions: decisions.filter(d => d.status === "open").length,
        objectivesByStatus: statusOrder.map(([key, labelKey]) => ({
          label: labelKey,
          value: objectives.filter(o => o.status === key).length,
        })),
        progressByObjective: progressByObjective.slice(0, 8),
      });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusChart = useMemo(
    () => ({
      options: {
        chart: { type: "donut" as const },
        labels: (data?.objectivesByStatus ?? []).map(d => t(d.label)),
        colors: ["#6b5a48", "#2e7d4f", "#5a3418"],
        legend: { position: "bottom" as const },
        dataLabels: { enabled: false },
      },
      series: (data?.objectivesByStatus ?? []).map(d => d.value),
    }),
    [data, en]
  );

  const progressChart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: {
          bar: { horizontal: true, columnWidth: "45%", borderRadius: 4 },
        },
        dataLabels: { enabled: false },
        xaxis: {
          categories: (data?.progressByObjective ?? []).map(d => d.label),
          max: 100,
          labels: { formatter: (v: string) => `${v}%` },
        },
        colors: ["#5a3418"],
        grid: { strokeDashArray: 3 },
        tooltip: {
          y: { formatter: (v: number) => `${v}%` },
        },
      },
      series: [
        {
          name: t("mer.okr.progress"),
          data: (data?.progressByObjective ?? []).map(d => d.value),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, en]
  );

  if (failed) {
    return (
      <Alert color="warning" className="py-2">
        {t("mer.okr.couldNotLoadTheOKROverviewFigures")}
      </Alert>
    );
  }
  if (!data) {
    return (
      <Card>
        <CardBody className="text-center py-4">
          <Spinner size="sm" className="me-2" />
          <span className="text-muted">
            {t("mer.okr.loadingOverview")}
          </span>
        </CardBody>
      </Card>
    );
  }

  const hasStatus = data.objectivesByStatus.some(d => d.value > 0);

  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        <Kpi
          icon="ri-focus-3-line"
          color="primary"
          label={t("mer.okr.activeObjectives")}
          value={`${data.activeObjectives.toLocaleString(locale)} / ${data.totalObjectives.toLocaleString(locale)}`}
        />
        <Kpi
          icon="ri-key-2-line"
          color="info"
          label={t("mer.okr.keyResults")}
          value={data.keyResults.toLocaleString(locale)}
        />
        <Kpi
          icon="ri-progress-3-line"
          color="success"
          label={t("mer.okr.averageProgress")}
          value={
            data.avgProgress === null
              ? "—"
              : `${roundTo(data.avgProgress * 100, 1)}%`
          }
        />
        <Kpi
          icon="ri-scales-3-line"
          color="warning"
          label={t("mer.okr.openDecisions")}
          value={data.openDecisions.toLocaleString(locale)}
        />
      </Row>
      <Row className="g-3 mb-3">
        <Col xl={6} className="d-flex">
          <Card className="h-100 w-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.okr.objectivesByStatus")}
              </h5>
              {!hasStatus ? (
                <p className="text-muted mb-0">
                  {t("mer.okr.noObjectivesYet")}
                </p>
              ) : (
                <div dir="ltr">
                  <ReactApexChart
                    options={statusChart.options}
                    series={statusChart.series}
                    type="donut"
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
                {t("mer.okr.progressByObjective")}
              </h5>
              {data.progressByObjective.length === 0 ? (
                <p className="text-muted mb-0">
                  {t("mer.okr.noKeyResultsToMeasureProgressYet")}
                </p>
              ) : (
                <div dir="ltr">
                  <ReactApexChart
                    options={progressChart.options}
                    series={progressChart.series}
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
