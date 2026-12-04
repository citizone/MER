"use client";

import React from "react";
import { Card, CardBody, Col, Row } from "reactstrap";

// Shared placeholder screen for MER areas whose detailed screens are
// scheduled in FE-05..FE-15 (FE-02). Every sidebar entry that is not built
// yet routes to a /mer/<section> page rendering this component.
const ComingSoon = ({
  title,
  section,
}: {
  title: string;
  section: string;
}) => {
  return (
    <React.Fragment>
      <Row>
        <Col lg={12}>
          <Card className="border-0 shadow-none">
            <CardBody className="text-center py-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mer-badge.svg"
                alt="MER"
                width={72}
                height={72}
                className="mb-3"
              />
              <h4 className="mb-2">{title}</h4>
              <p className="text-muted mb-1">
                Màn hình đang được phát triển.
              </p>
              <p className="text-muted mb-0">
                API tương ứng đã sẵn sàng tại{" "}
                <code>
                  /api/v1 — khu vực “{section}” sẽ được kết nối trong các thẻ
                  FEA của module Frontend Admin.
                </code>
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

export default ComingSoon;
