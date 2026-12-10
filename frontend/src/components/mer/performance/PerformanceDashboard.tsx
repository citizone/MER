"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Alert, Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import {
  listCommissionAccruals,
  listCycles,
  listReviews,
  perfOrgId,
} from "@/lib/mer/performance";
import { fmtVnd } from "@/components/mer/shared";

// Module dashboard (Velzon KPI cards + ApexCharts): every number is
// aggregated live from the performance API — open review cycles,
// review completion, average final score and pending commission.
// No menu entry exists for a dashboard yet, so PerformanceSection
// renders this header above every submenu.

interface DashData {
  openCycles: number;
  totalReviews: number;
  completedReviews: number;
  avgFinalScore: number | null;
  pendingCommission: number;
  reviewsByStatus: { label: string; value: number }[];
  reviewsByRating: { label: string; value: number }[];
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
    <Col xl={3} md={6}>
      <Card className="h-100">
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1">
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12">
                {label}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2">{value}</h4>
            </div>
            <div className="avatar-sm flex-shrink-0">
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

export default function PerformanceDashboard() {
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  const t = (vi: string, eng: string) => (en ? eng : vi);
  const [data, setData] = useState<DashData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const orgId = perfOrgId();
    Promise.allSettled([
      listCycles(orgId),
      listReviews(orgId, {}, 1, 200),
      listCommissionAccruals(orgId, { status: "accrued" }, 1, 200),
    ]).then(results => {
      if (cancelled) return;
      const ok = <T,>(i: number): T | null =>
        results[i].status === "fulfilled"
          ? (results[i] as PromiseFulfilledResult<T>).value
          : null;
      if (results.every(r => r.status === "rejected")) setFailed(true);
      const cycles = ok<Awaited<ReturnType<typeof listCycles>>>(0) ?? [];
      const reviewPage = ok<Awaited<ReturnType<typeof listReviews>>>(1);
      const reviews = reviewPage?.items ?? [];
      const accruals =
        ok<Awaited<ReturnType<typeof listCommissionAccruals>>>(2)?.items ?? [];
      const scored = reviews.filter(r => r.finalScore !== undefined);
      const statusOrder: [string, string, string][] = [
        ["draft", "Nháp", "Draft"],
        ["self-submitted", "Đã tự đánh giá", "Self-submitted"],
        ["manager-submitted", "Quản lý đã đánh giá", "Manager-submitted"],
        ["completed", "Hoàn tất", "Completed"],
      ];
      const ratingOrder: [string, string, string][] = [
        ["outstanding", "Xuất sắc", "Outstanding"],
        ["good", "Tốt", "Good"],
        ["meets", "Đạt yêu cầu", "Meets expectations"],
        ["needs-improvement", "Cần cải thiện", "Needs improvement"],
      ];
      setData({
        openCycles: cycles.filter(c => c.status === "open").length,
        totalReviews: reviewPage?.total ?? reviews.length,
        completedReviews: reviews.filter(r => r.status === "completed").length,
        avgFinalScore:
          scored.length === 0
            ? null
            : scored.reduce((sum, r) => sum + (r.finalScore ?? 0), 0) /
              scored.length,
        pendingCommission: accruals.reduce((sum, a) => sum + a.amount, 0),
        reviewsByStatus: statusOrder.map(([key, vi, eng]) => ({
          label: t(vi, eng),
          value: reviews.filter(r => r.status === key).length,
        })),
        reviewsByRating: ratingOrder.map(([key, vi, eng]) => ({
          label: t(vi, eng),
          value: reviews.filter(r => r.rating === key).length,
        })),
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusChart = useMemo(
    () => ({
      options: {
        chart: { type: "donut" as const },
        labels: (data?.reviewsByStatus ?? []).map(d => d.label),
        colors: ["#f7b84b", "#299cdb", "#405189", "#0ab39c"],
        legend: { position: "bottom" as const },
        dataLabels: { enabled: false },
      },
      series: (data?.reviewsByStatus ?? []).map(d => d.value),
    }),
    [data]
  );

  const ratingChart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        xaxis: {
          categories: (data?.reviewsByRating ?? []).map(d => d.label),
          labels: { rotate: -20, trim: true },
        },
        yaxis: {
          labels: { formatter: (v: number) => String(Math.round(v)) },
        },
        colors: ["#6559cc"],
        grid: { strokeDashArray: 3 },
      },
      series: [
        {
          name: t("Phiếu đánh giá", "Reviews"),
          data: (data?.reviewsByRating ?? []).map(d => d.value),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, en]
  );

  if (failed) {
    return (
      <Alert color="warning" className="py-2">
        {t(
          "Chưa tải được số liệu tổng quan hiệu suất.",
          "Could not load the performance overview figures."
        )}
      </Alert>
    );
  }
  if (!data) {
    return (
      <Card>
        <CardBody className="text-center py-4">
          <Spinner size="sm" className="me-2" />
          <span className="text-muted">
            {t("Đang tải số liệu tổng quan…", "Loading overview…")}
          </span>
        </CardBody>
      </Card>
    );
  }

  const hasStatus = data.reviewsByStatus.some(d => d.value > 0);
  const hasRating = data.reviewsByRating.some(d => d.value > 0);

  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        <Kpi
          icon="ri-refresh-line"
          color="primary"
          label={t("Chu kỳ đang mở", "Open cycles")}
          value={data.openCycles.toLocaleString("vi-VN")}
        />
        <Kpi
          icon="ri-file-list-3-line"
          color="info"
          label={t("Phiếu đánh giá", "Reviews")}
          value={`${data.completedReviews.toLocaleString("vi-VN")} / ${data.totalReviews.toLocaleString("vi-VN")} ${t("hoàn tất", "completed")}`}
        />
        <Kpi
          icon="ri-star-line"
          color="warning"
          label={t("Điểm cuối trung bình", "Average final score")}
          value={
            data.avgFinalScore === null
              ? "—"
              : data.avgFinalScore.toLocaleString("vi-VN", {
                  maximumFractionDigits: 1,
                })
          }
        />
        <Kpi
          icon="ri-hand-coin-line"
          color="success"
          label={t("Hoa hồng chờ vào lương", "Commission pending payroll")}
          value={fmtVnd(data.pendingCommission)}
        />
      </Row>
      <Row className="g-3 mb-3">
        <Col xl={6}>
          <Card className="h-100">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("Phiếu đánh giá theo trạng thái", "Reviews by status")}
              </h5>
              {!hasStatus ? (
                <p className="text-muted mb-0">
                  {t("Chưa có phiếu đánh giá nào.", "No reviews yet.")}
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
        <Col xl={6}>
          <Card className="h-100">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("Xếp loại hiệu suất", "Performance ratings")}
              </h5>
              {!hasRating ? (
                <p className="text-muted mb-0">
                  {t(
                    "Chưa có phiếu nào hoàn tất để xếp loại.",
                    "No completed reviews to rate yet."
                  )}
                </p>
              ) : (
                <div dir="ltr">
                  <ReactApexChart
                    options={ratingChart.options}
                    series={ratingChart.series}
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
