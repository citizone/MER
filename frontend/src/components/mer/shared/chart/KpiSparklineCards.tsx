"use client";

import React, { useEffect, useRef, useState } from "react";
import { Badge, Card, CardBody, Col, Row, Spinner } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { ErrorNotice, errText } from "@/components/mer/shared";
import {
  kpiDeltaDirection,
  kpiSparkline,
  type ApiKpis,
} from "@/lib/mer/chartSeries";

// Velzon KPI sparkline cards (template_admin DashboardEcommerce
// mini-chart pattern) fed by the reporting /charts/kpis API: real
// value, delta vs previous period and sparkline per metric. No
// comparison from the API means no badge — never an invented delta.

const COLORS = ["#5a3418", "#2e7d4f", "#d6a94f", "#2563eb"];

export default function KpiSparklineCards({
  load,
  labelKeys = {},
  reloadKey = "",
}: {
  load: () => Promise<ApiKpis>;
  /** Metric key -> i18n key; falls back to the API nameKey, then key. */
  labelKeys?: Record<string, string>;
  reloadKey?: string;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
  const [data, setData] = useState<ApiKpis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadRef
      .current()
      .then(payload => {
        if (cancelled) return;
        setData(payload);
        setError(null);
      })
      .catch(e => {
        if (!cancelled) setError(errText(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (loading && !data) return <Spinner size="sm" className="mb-3" />;
  if (!data || data.items.length === 0) {
    return (
      <React.Fragment>
        <ErrorNotice error={error} />
        {!error && (
          <p className="text-muted">{t("mer.chart.noData")}</p>
        )}
      </React.Fragment>
    );
  }

  const fmt = (unit: string, v: number) =>
    unit === "VND"
      ? `${Math.round(v).toLocaleString(locale)} ₫`
      : Math.round(v).toLocaleString(locale);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        {data.items.map((item, index) => {
          const direction = kpiDeltaDirection(item);
          const color = COLORS[index % COLORS.length];
          return (
            <Col key={item.key} md={4} className="mb-3">
              <Card className="card-animate h-100 mb-0">
                <CardBody>
                  <div className="d-flex align-items-center justify-content-between">
                    <p className="text-uppercase fw-medium text-muted mb-0">
                      {labelKeys[item.key] ? t(labelKeys[item.key]) : t(item.nameKey, { defaultValue: item.key })}
                    </p>
                    {direction && (
                      <Badge
                        color={
                          direction === "up"
                            ? "success"
                            : direction === "down"
                              ? "danger"
                              : "secondary"
                        }
                        className="fs-12"
                      >
                        {direction === "up"
                          ? "▲"
                          : direction === "down"
                            ? "▼"
                            : "="}{" "}
                        {Math.abs(item.deltaPercent ?? 0).toLocaleString(
                          locale,
                          { maximumFractionDigits: 1 }
                        )}
                        %
                      </Badge>
                    )}
                  </div>
                  <h4 className="my-2">{fmt(item.unit, item.value)}</h4>
                  {direction && (
                    <p className="text-muted fs-12 mb-2">
                      {t("mer.chart.vsPreviousPeriod")}
                    </p>
                  )}
                  {item.sparkline.length > 1 && (
                    <div dir="ltr">
                      <ReactApexChart
                        type="area"
                        height={60}
                        className="apex-charts"
                        series={kpiSparkline(item)}
                        options={{
                          chart: {
                            type: "area" as const,
                            sparkline: { enabled: true },
                          },
                          stroke: { curve: "smooth" as const, width: 2 },
                          fill: { opacity: 0.15 },
                          colors: [color],
                          tooltip: {
                            fixed: { enabled: false },
                            y: {
                              formatter: (v: number) => fmt(item.unit, v),
                            },
                          },
                        }}
                      />
                    </div>
                  )}
                </CardBody>
              </Card>
            </Col>
          );
        })}
      </Row>
    </React.Fragment>
  );
}
