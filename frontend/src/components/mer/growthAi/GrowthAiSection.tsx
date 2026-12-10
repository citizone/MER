"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  MockNotice,
  SuccessNotice,
  errText,
  useOrgId,
} from "@/components/mer/shared";
import { findSubmenu } from "@/config/module-menus";
import {
  GROWTH_AI_READ_PATHS,
  approveGrowthAction,
  growthAiOrgId,
  readGrowthAiSection,
  rejectGrowthAction,
} from "@/lib/mer/growthAi";

// ─────────────────────────────────────────────────────────────────────────────
// growth-ai admin screens (GRW-01..14), built from the template_admin
// (Velzon) components every other module screen uses: BreadCrumb +
// Card/Table. Each submenu reads its real GET endpoint; the action
// queue exposes approve/reject (human-in-the-loop, GRW-NC02). Write
// flows that need a payload are driven through the API and their
// records appear here.
// ─────────────────────────────────────────────────────────────────────────────

function rowsOf(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  const items = (data as any)?.items;
  if (Array.isArray(items)) return items;
  if (data && typeof data === "object") return [data as Record<string, unknown>];
  return [];
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

const GrowthAiSection = ({ section }: { section: string }) => {
  const orgId = useOrgId(growthAiOrgId);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submenu = findSubmenu("growth-ai", section)?.submenu;
  const readable = section in GROWTH_AI_READ_PATHS;

  const load = useCallback(async () => {
    if (!orgId || !readable) return;
    setError(null);
    try {
      setRows(rowsOf(await readGrowthAiSection(orgId, section)));
    } catch (e) {
      setError(errText(e, "Không tải được dữ liệu Growth AI."));
    }
  }, [orgId, section, readable]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(message);
      await load();
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    } finally {
      setBusy(false);
    }
  };

  const columns = Array.from(
    new Set(rows.flatMap(row => Object.keys(row)))
  ).slice(0, 6);

  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={submenu?.label ?? "Growth AI"}
          pageTitle="Hệ thống · Growth AI"
        />
        <MockNotice />
        <ErrorNotice error={error} />
        <SuccessNotice message={notice} />
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">{submenu?.label ?? section}</h5>
            {!readable ? (
              <p className="text-muted mb-0">
                Màn hình này được điều khiển qua API (cần dữ liệu đầu vào);
                kết quả xuất hiện ở các mục danh sách liên quan. Endpoint:{" "}
                {(submenu?.endpoints ?? []).map(endpoint => (
                  <span key={`${endpoint.method} ${endpoint.path}`}>
                    <Badge color="primary" className="me-1">
                      {endpoint.method} {endpoint.path}
                    </Badge>
                  </span>
                ))}
              </p>
            ) : (
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    {columns.map(column => (
                      <th key={column}>{column}</th>
                    ))}
                    {section === "actions" && <th>Phê duyệt</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={String(row.id ?? index)}>
                      {columns.map(column => (
                        <td key={column} className="fs-13">
                          {cellText(row[column])}
                        </td>
                      ))}
                      {section === "actions" && (
                        <td>
                          <div className="d-flex gap-2">
                            <Button
                              size="sm"
                              color="success"
                              disabled={busy || !row.id}
                              onClick={() =>
                                void act(
                                  () =>
                                    approveGrowthAction(orgId, String(row.id)),
                                  "Đã phê duyệt hành động AI."
                                )
                              }
                            >
                              Duyệt
                            </Button>
                            <Button
                              size="sm"
                              color="danger"
                              outline
                              disabled={busy || !row.id}
                              onClick={() =>
                                void act(
                                  () =>
                                    rejectGrowthAction(orgId, String(row.id)),
                                  "Đã từ chối hành động AI."
                                )
                              }
                            >
                              Từ chối
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={Math.max(columns.length, 1)} className="text-muted">
                        Chưa có bản ghi nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
};

export default GrowthAiSection;
