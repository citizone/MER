"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Card, CardBody, Col, Row, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  errText,
  fmtNum,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  getMetricsSnapshot,
  listModuleRegistry,
  listTraces,
  operationsOrgId,
  type MetricPoint,
  type ModuleClassification,
  type TraceView,
} from "@/lib/mer/operations";

// ─────────────────────────────────────────────────────────────────────────────
// architecture-operations admin screens (ARCH-18), built from the
// template_admin (Velzon) components every other module screen uses:
// BreadCrumb + Card/Table. Submenus: traces / operations (metrics +
// module registry). Read-only platform views.
// ─────────────────────────────────────────────────────────────────────────────

const TracesView = () => {
  const orgId = useOrgId(operationsOrgId);
  const [page, setPage] = useState<PageResult<TraceView> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listTraces(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được traces."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Truy vết giao dịch (traces)</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Correlation ID</th>
                <th>Số bước</th>
                <th>Tổng thời gian</th>
                <th>Lỗi cuối</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(trace => (
                <tr key={trace.correlationId}>
                  <td className="fs-13">
                    <code>{trace.correlationId}</code>
                  </td>
                  <td>{trace.steps.length}</td>
                  <td>{fmtNum(trace.totalDurationMs)} ms</td>
                  <td className="fs-13">
                    {trace.lastError ? (
                      <Badge color="danger">
                        {trace.lastError.category}: {trace.lastError.message}
                      </Badge>
                    ) : (
                      <Badge color="success">Không lỗi</Badge>
                    )}
                  </td>
                </tr>
              ))}
              {(page?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="text-muted">
                    Chưa có trace nào cho tổ chức này.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const OperationsView = () => {
  const orgId = useOrgId(operationsOrgId);
  const [metrics, setMetrics] = useState<MetricPoint[]>([]);
  const [modules, setModules] = useState<ModuleClassification[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    (async () => {
      try {
        const [metricRows, moduleRows] = await Promise.all([
          getMetricsSnapshot(orgId),
          listModuleRegistry(orgId),
        ]);
        setMetrics(metricRows);
        setModules(moduleRows);
      } catch (e) {
        setError(errText(e, "Không tải được số liệu vận hành."));
      }
    })();
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Chỉ số vận hành (metrics)</h5>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Chỉ số</th>
                    <th className="text-end">Giá trị</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map((point, index) => (
                    <tr key={`${point.name}-${index}`}>
                      <td className="fs-13">
                        <code>{point.name}</code>
                      </td>
                      <td className="text-end">{fmtNum(point.value)}</td>
                    </tr>
                  ))}
                  {metrics.length === 0 && (
                    <tr>
                      <td colSpan={2} className="text-muted">
                        Chưa có chỉ số nào cho tổ chức này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                Danh mục module ({modules.length})
              </h5>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Nhóm</th>
                    <th>Tầng</th>
                    <th>Thư mục code</th>
                  </tr>
                </thead>
                <tbody>
                  {modules.map(module => (
                    <tr key={module.slug}>
                      <td className="fs-13">
                        {module.name} <code>{module.slug}</code>
                      </td>
                      <td>
                        <Badge color="primary">{module.group}</Badge>
                      </td>
                      <td>{module.tier}</td>
                      <td className="fs-13">{module.folder}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const OperationsSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    traces: "Truy vết (traces)",
    operations: "Tổng quan vận hành",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Vận hành kiến trúc"}
          pageTitle="Hệ thống · Vận hành kiến trúc"
        />
        {section === "traces" && <TracesView />}
        {section !== "traces" && <OperationsView />}
      </div>
    </div>
  );
};

export default OperationsSection;
