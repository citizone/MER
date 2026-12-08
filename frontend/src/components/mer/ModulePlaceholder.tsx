"use client";

import React from "react";
import Link from "next/link";
import { Badge, Card, CardBody, Col, Row, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import type { ModuleMenu, ModuleSubmenu } from "@/config/module-menus";

// ─────────────────────────────────────────────────────────────────────────────
// Honest placeholder for module submenus whose dedicated screens land in
// later frontend waves. It does NOT fake data: it shows the module, the
// submenu classification, and the exact ARCH-03 endpoints (from
// src/config/module-menus.ts, generated from ROUTE_INVENTORY) that the
// future screen will consume. The pattern to follow is the reference
// module catalog-inventory (src/components/mer/inventory/).
// ─────────────────────────────────────────────────────────────────────────────

const KIND_LABELS: Record<ModuleSubmenu["kind"], string> = {
  functions: "Chức năng chính",
  settings: "Cài đặt",
  configuration: "Cấu hình",
  logs: "Logs & Tracking",
};

const METHOD_COLORS: Record<string, string> = {
  GET: "success",
  POST: "primary",
  PUT: "warning",
  PATCH: "warning",
  DELETE: "danger",
};

export function kindLabel(kind: ModuleSubmenu["kind"]): string {
  return KIND_LABELS[kind];
}

export default function ModulePlaceholder({
  module,
  submenu,
}: {
  module: ModuleMenu;
  submenu: ModuleSubmenu;
}) {
  return (
    <React.Fragment>
      <BreadCrumb title={submenu.label} pageTitle={module.title} />
      <Row>
        <Col lg={12}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-3 mb-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/mer-badge.svg" alt="MER" width={48} height={48} />
                <div>
                  <h4 className="mb-1">
                    {module.title} — {submenu.label}
                  </h4>
                  <div className="d-flex gap-2">
                    <Badge color="info">{KIND_LABELS[submenu.kind]}</Badge>
                    <Badge color="secondary">
                      API base: /api/v1{module.apiBase}
                    </Badge>
                    <Badge color="secondary">
                      {submenu.endpoints.length} endpoints
                    </Badge>
                  </div>
                </div>
              </div>
              <p className="text-muted">
                Màn hình chi tiết cho mục này thuộc đợt frontend tiếp theo.
                API backend đã sẵn sàng — bảng dưới là toàn bộ endpoint mà
                màn hình sẽ tiêu thụ (trích từ ROUTE_INVENTORY qua{" "}
                <code>src/config/module-menus.ts</code>). Module mẫu đã triển
                khai đầy đủ:{" "}
                <Link href="/modules/catalog-inventory/balances">
                  Tồn kho (catalog-inventory)
                </Link>
                .
              </p>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th style={{ width: 90 }}>Method</th>
                    <th>Đường dẫn (sau /api/v1)</th>
                    <th>Quyền yêu cầu</th>
                  </tr>
                </thead>
                <tbody>
                  {submenu.endpoints.map((ep, i) => (
                    <tr key={`${ep.method}-${ep.path}-${i}`}>
                      <td>
                        <Badge color={METHOD_COLORS[ep.method] || "secondary"}>
                          {ep.method}
                        </Badge>
                      </td>
                      <td>
                        <code>{ep.path}</code>
                      </td>
                      <td>
                        <code>{ep.permission}</code>
                      </td>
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
}
