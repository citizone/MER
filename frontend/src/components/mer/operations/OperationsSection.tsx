"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Card, CardBody, Col, Row, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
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
import { useTranslation } from "react-i18next";
import { enumLabel, normalizeLegacySystemText } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// architecture-operations admin screens (ARCH-18), built from the
// template_admin (Velzon) components every other module screen uses:
// BreadCrumb + Card/Table. Submenus: traces / operations (metrics +
// module registry). Read-only platform views.
// ─────────────────────────────────────────────────────────────────────────────

const TracesView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.operations.couldNotLoadTraceData")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.operations.transactionTraces")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.operations.transaction")}</th>
                <th>{t("mer.operations.steps")}</th>
                <th>{t("mer.operations.totalTime")}</th>
                <th>{t("mer.operations.lastError")}</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(trace => (
                <tr key={trace.correlationId}>
                  <td className="fs-13">
                    {trace.steps[0]?.name ?? t("mer.operations.systemTransaction")}
                  </td>
                  <td>{trace.steps.length}</td>
                  <td>{fmtNum(trace.totalDurationMs)} ms</td>
                  <td className="fs-13">
                    {trace.lastError ? (
                      <Badge color="danger">
                        {enumLabel(t, trace.lastError.category)}: {normalizeLegacySystemText(t, trace.lastError.message)}
                      </Badge>
                    ) : (
                      <Badge color="success">{t("mer.operations.noErrors")}</Badge>
                    )}
                  </td>
                </tr>
              ))}
              {(page?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="text-muted">
                    
                    {t("mer.operations.noTransactionsHaveBeenTracedForThis")}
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
  const { t } = useTranslation();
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
        setError(errText(e, t("mer.operations.couldNotLoadOperationsFigures")));
      }
    })();
  }, [orgId]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.operations.operationsMetrics")}</h5>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.operations.metric")}</th>
                    <th className="text-end">{t("mer.operations.value")}</th>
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
                        
                        {t("mer.operations.noMetricsForThisOrganisationYet")}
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
                
                {t("mer.operations.moduleCatalogue")}{modules.length})
              </h5>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.shared.module")}</th>
                    <th>{t("mer.operations.group")}</th>
                    <th>{t("mer.operations.layer")}</th>
                    <th>{t("mer.operations.codeDirectory")}</th>
                  </tr>
                </thead>
                <tbody>
                  {modules.map(module => (
                    <tr key={module.slug}>
                      <td className="fs-13">
                        {module.name}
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
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    traces: t("mer.operations.traces"),
    operations: t("mer.operations.operationsOverview"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.operations.architectureOperations")}
          pageTitle={t("mer.operations.systemArchitectureOperations")}
        />
        {section === "traces" && <TracesView />}
        {section !== "traces" && <OperationsView />}
      </div>
    </div>
  );
};

export default OperationsSection;
