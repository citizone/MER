"use client";

import React from "react";
import Link from "next/link";
import { Badge, Card, CardBody, Col, Row, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import type { ModuleMenu, ModuleSubmenu } from "@/config/module-menus";
import i18n from "i18next";
import { useTranslation } from "react-i18next";

// ─────────────────────────────────────────────────────────────────────────────
// Honest placeholder for module submenus whose dedicated screens land in
// later frontend waves. It does NOT fake data: it shows the module, the
// submenu classification, and the exact ARCH-03 endpoints (from
// src/config/module-menus.ts, generated from ROUTE_INVENTORY) that the
// future screen will consume. The pattern to follow is the reference
// module catalog-inventory (src/components/mer/inventory/).
// ─────────────────────────────────────────────────────────────────────────────

const KIND_LABEL_KEYS: Record<ModuleSubmenu["kind"], string> = {
  functions: "mer.shared.kind.functions",
  settings: "mer.shared.kind.settings",
  configuration: "mer.shared.kind.configuration",
  logs: "mer.shared.kind.logs",
};

const METHOD_COLORS: Record<string, string> = {
  GET: "success",
  POST: "primary",
  PUT: "warning",
  PATCH: "warning",
  DELETE: "danger",
};

export function kindLabelKey(kind: ModuleSubmenu["kind"]): string {
  return KIND_LABEL_KEYS[kind];
}

export function kindLabel(kind: ModuleSubmenu["kind"]): string {
  return i18n.isInitialized ? i18n.t(KIND_LABEL_KEYS[kind]) : kind;
}

export default function ModulePlaceholder({
  module,
  submenu,
}: {
  module: ModuleMenu;
  submenu: ModuleSubmenu;
}) {
  const { t } = useTranslation();
  const moduleTitle = t(module.titleKey, { defaultValue: module.title });
  const submenuLabel = t(submenu.labelKey, { defaultValue: submenu.label });
  return (
    <React.Fragment>
      <BreadCrumb title={submenuLabel} pageTitle={moduleTitle} />
      <Row>
        <Col lg={12}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-3 mb-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/mer-badge.svg"
                  alt="MER"
                  width={48}
                  height={48}
                />
                <div>
                  <h4 className="mb-1">
                    {moduleTitle} — {submenuLabel}
                  </h4>
                  <div className="d-flex gap-2">
                    <Badge color="info">{t(kindLabelKey(submenu.kind))}</Badge>
                    <Badge color="secondary">
                      API base: /api/v1{module.apiBase}
                    </Badge>
                    <Badge color="secondary">
                      {t("mer.shared.endpointsCount", {
                        count: submenu.endpoints.length,
                      })}
                    </Badge>
                  </div>
                </div>
              </div>
              <p className="text-muted">
                {t("mer.shared.placeholderDetail")}{" "}
                <Link href="/modules/catalog-inventory/balances">
                  {t("mer.shared.placeholderReference")}
                </Link>
                .
              </p>
              <Table responsive className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th style={{ width: 90 }}>{t("mer.shared.method")}</th>
                    <th>{t("mer.shared.pathAfterApi")}</th>
                    <th>{t("mer.shared.requiredPermission")}</th>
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
