"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, Col, Row, Spinner, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, useOrgId } from "@/components/mer/shared";
import { kindLabel } from "@/components/mer/ModulePlaceholder";
import type { ModuleMenu, ModuleSubmenu } from "@/config/module-menus";
import { merGet } from "@/lib/mer/api";
import { getDefaultOrgId } from "@/lib/mer/auth";

// ─────────────────────────────────────────────────────────────────────────────
// Generic real-data screen for declared submenus whose dedicated view has
// not landed yet (see src/config/section-coverage.ts). Before this, those
// routes rendered only the breadcrumb — a blank page body. This view never
// fakes data: when the submenu declares a parameter-free GET endpoint it
// calls it with the signed-in org and renders the real rows. API details
// are never shown in the admin UI (Swagger is the dev surface).
// ─────────────────────────────────────────────────────────────────────────────

const METHOD_COLORS: Record<string, string> = {
  GET: "success",
  POST: "primary",
  PUT: "warning",
  PATCH: "warning",
  DELETE: "danger",
};

/** First GET endpoint callable with only the org id substituted. */
function readableEndpoint(submenu: ModuleSubmenu) {
  return submenu.endpoints.find(
    ep =>
      ep.method === "GET" &&
      ep.path
        .split("/")
        .every(segment => !segment.startsWith(":") || segment === ":orgId")
  );
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (typeof value === "number") return value.toLocaleString("vi-VN");
  if (typeof value === "string") return value;
  const json = JSON.stringify(value);
  return json.length > 120 ? `${json.slice(0, 117)}…` : json;
}

function rowsOf(data: unknown): Record<string, unknown>[] | null {
  if (Array.isArray(data)) {
    return data.map(row =>
      row && typeof row === "object"
        ? (row as Record<string, unknown>)
        : { "Giá trị": row }
    );
  }
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.items)) return rowsOf(record.items);
    return [record];
  }
  return null;
}

export default function GenericSectionView({
  module,
  submenu,
}: {
  module: ModuleMenu;
  submenu: ModuleSubmenu;
}) {
  const orgId = useOrgId(getDefaultOrgId);
  const endpoint = readableEndpoint(submenu);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!orgId || !endpoint) return;
    setLoading(true);
    setError(null);
    try {
      const path = endpoint.path.replace(":orgId", orgId);
      setRows(rowsOf(await merGet<unknown>(path)));
    } catch (e) {
      setError(errText(e, "Không tải được dữ liệu của mục này."));
    } finally {
      setLoading(false);
    }
  }, [orgId, endpoint]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns = rows
    ? Array.from(new Set(rows.flatMap(row => Object.keys(row)))).slice(0, 6)
    : [];

  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={submenu.label} pageTitle={module.title} />
        <ErrorNotice error={error} />
        <Row>
          <Col lg={12}>
            <Card>
              <CardBody>
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <h5 className="card-title mb-0">
                    {module.title} — {submenu.label}
                  </h5>
                  <Badge color="info">{kindLabel(submenu.kind)}</Badge>
                </div>
                {endpoint ? (
                  <React.Fragment>
                    <p className="text-muted fs-13">
                      Dữ liệu của tổ chức đang đăng nhập.
                    </p>
                    {loading ? (
                      <div className="text-center py-4">
                        <Spinner color="primary" />
                      </div>
                    ) : rows && rows.length > 0 ? (
                      <Table hover responsive className="align-middle mb-0">
                        <thead>
                          <tr>
                            {columns.map(column => (
                              <th key={column}>{column}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, i) => (
                            <tr key={i}>
                              {columns.map(column => (
                                <td key={column} className="fs-13">
                                  {cellText(row[column])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    ) : (
                      <p className="text-muted mb-0">
                        Chưa có dữ liệu nào trong mục này.
                      </p>
                    )}
                  </React.Fragment>
                ) : (
                  <p className="text-muted mb-0">
                    Mục này cần dữ liệu đầu vào từ các mục liên quan;
                    kết quả xuất hiện ở các mục danh sách tương ứng.
                  </p>
                )}
                <div className="d-flex justify-content-end mt-3">
                  <Button
                    color="light"
                    size="sm"
                    disabled={loading || !endpoint}
                    onClick={() => void load()}
                  >
                    <i className="ri-refresh-line align-bottom me-1"></i>
                    Tải lại
                  </Button>
                </div>
              </CardBody>
            </Card>
          </Col>
        </Row>
      </div>
    </div>
  );
}
