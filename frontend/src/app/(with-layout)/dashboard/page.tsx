"use client";

import React from "react";
import Link from "next/link";
import { Card, CardBody, Col, Row } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { MENU_GROUP_LABELS, MODULE_MENUS } from "@/config/module-menus";

// MER admin home: a navigation hub over every backend module. The cards
// come from src/config/module-menus.ts (generated from ROUTE_INVENTORY),
// so the hub can never drift from the real API surface. Business KPI
// widgets belong to reporting-alerts / bi-budgeting screens in later
// waves; this page intentionally shows no invented figures.
const GROUP_ORDER = [
  "system",
  "ecommerce",
  "finance",
  "sales",
  "supply",
  "people",
  "operations",
  "industry",
];

export default function DashboardPage() {
  return (
    <React.Fragment>
      <BreadCrumb title="Dashboard" pageTitle="MER Admin" />
      {GROUP_ORDER.map(group => {
        const modules = MODULE_MENUS.filter(m => m.group === group);
        if (modules.length === 0) return null;
        return (
          <React.Fragment key={group}>
            <h5 className="mb-3 mt-2">{MENU_GROUP_LABELS[group] || group}</h5>
            <Row>
              {modules.map(mod => (
                <Col key={mod.slug} md={6} xl={3} className="mb-3">
                  <Card className="h-100 mb-0">
                    <CardBody>
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <span className="avatar-xs">
                          <span className="avatar-title rounded-circle bg-primary-subtle text-primary fs-16">
                            <i className={mod.icon}></i>
                          </span>
                        </span>
                        <h6 className="mb-0">
                          <Link href={`/modules/${mod.slug}`}>
                            {mod.title}
                          </Link>
                        </h6>
                      </div>
                      <p className="text-muted mb-0 fs-13">
                        {mod.routeCount} routes · {mod.submenus.length} mục
                        chức năng
                      </p>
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
