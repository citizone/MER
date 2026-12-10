"use client";

import React from "react";
import Link from "next/link";
import { Badge, Card, CardBody, Col, Row } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { kindLabel } from "@/components/mer/ModulePlaceholder";
import { ModuleDashboard } from "@/components/mer/shared/dashboard";
import {
  menuSubmenus,
  type MenuKind,
  type ModuleMenu,
} from "@/config/module-menus";

// Module landing page: the per-module dashboard (KPI cards, status
// donut, trend, action queue, recent activity — real API data via
// components/mer/shared/dashboard) above the module's curated business
// functions grouped by kind (functions / settings / configuration /
// logs), straight from src/config/module-menus.ts. Non-menu sections
// (docs/onboarding/auth-flow/technical) stay reachable by direct URL
// only.
const KIND_ORDER: MenuKind[] = ["functions", "settings", "configuration", "logs"];

export default function ModuleOverview({ module }: { module: ModuleMenu }) {
  return (
    <React.Fragment>
      <BreadCrumb title={module.title} pageTitle="Module" />
      <Row>
        <Col lg={12}>
          <Card>
            <CardBody>
              <h4 className="mb-1">{module.title}</h4>
              <p className="text-muted mb-0">
                {menuSubmenus(module).length} mục chức năng.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
      <ModuleDashboard module={module} />
      {KIND_ORDER.map(kind => {
        const subs = menuSubmenus(module).filter(s => s.kind === kind);
        if (subs.length === 0) return null;
        return (
          <React.Fragment key={kind}>
            <h5 className="mb-3 mt-2">{kindLabel(kind)}</h5>
            <Row>
              {subs.map(sub => (
                <Col key={sub.id} md={6} xl={4} className="mb-3">
                  <Card className="h-100 mb-0">
                    <CardBody>
                      <h6 className="mb-1">
                        <Link href={sub.path}>{sub.label}</Link>
                      </h6>
                      <Badge color="light" className="text-muted mt-2">
                        {kindLabel(sub.kind)}
                      </Badge>
                    </CardBody>
                  </Card>
                </Col>
              ))}
            </Row>
          </React.Fragment>
        );
      })}
    </React.Fragment>
  );
}
