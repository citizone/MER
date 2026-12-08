"use client";

import React from "react";
import Link from "next/link";
import { Badge, Card, CardBody, Col, Row } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { kindLabel } from "@/components/mer/ModulePlaceholder";
import type { MenuKind, ModuleMenu } from "@/config/module-menus";

// Module landing page: the module's submenu map grouped by kind
// (functions / settings / configuration / logs), straight from
// src/config/module-menus.ts.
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
                API base <code>/api/v1{module.apiBase}</code> ·{" "}
                {module.routeCount} routes · {module.submenus.length} mục
                chức năng. Cấu trúc mục được sinh từ ROUTE_INVENTORY của
                backend — mỗi mục tương ứng một nhóm endpoint thật.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
      {KIND_ORDER.map(kind => {
        const subs = module.submenus.filter(s => s.kind === kind);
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
                      <p className="text-muted mb-0 fs-13">
                        {sub.endpoints.length} endpoints ·{" "}
                        {sub.endpoints
                          .map(e => e.method)
                          .filter((v, i, a) => a.indexOf(v) === i)
                          .join(", ")}
                      </p>
                      <Badge color="light" className="text-muted mt-2">
                        {sub.path}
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
