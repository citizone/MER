"use client";

import React from "react";
import Link from "next/link";
import { Badge, Card, CardBody, Col, Row } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import type { ModuleMenu, ModuleSubmenu } from "@/config/module-menus";
import i18n from "i18next";
import { useTranslation } from "react-i18next";

// ─────────────────────────────────────────────────────────────────────────────
// Honest placeholder for module submenus whose dedicated screens land in
// later frontend waves. It does NOT fake data: it shows the module, the
// submenu classification only — API details never render in admin.
// The pattern to follow is the reference
// module catalog-inventory (src/components/mer/inventory/).
// ─────────────────────────────────────────────────────────────────────────────

const KIND_LABEL_KEYS: Record<ModuleSubmenu["kind"], string> = {
  functions: "mer.shared.kind.functions",
  settings: "mer.shared.kind.settings",
  configuration: "mer.shared.kind.configuration",
  logs: "mer.shared.kind.logs",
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
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}
