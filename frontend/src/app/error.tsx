"use client";

import React, { useEffect } from "react";
import { Button, Card, CardBody, Col, Container, Row } from "reactstrap";

// Route-level error surface. Before this file existed, any client
// exception landed on Next.js's bare default error page ("Application
// error: a client-side exception has occurred") with no retry UI and
// no visible digest. This Velzon-styled card shows the digest so a
// recurrence is self-diagnosing, and offers a one-click retry.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="auth-page-wrapper py-5 d-flex justify-content-center align-items-center min-vh-100">
      <Container>
        <Row className="justify-content-center">
          <Col md={8} lg={6} xl={5}>
            <Card className="mt-4">
              <CardBody className="p-4 text-center">
                <div className="mb-4">
                  <img src="/images/mer-logo-dark.svg" alt="MER" height="36" />
                </div>
                <div className="avatar-lg mx-auto mb-4">
                  <div className="avatar-title bg-danger-subtle text-danger display-3 rounded-circle">
                    <i className="ri-error-warning-line"></i>
                  </div>
                </div>
                <h5 className="text-primary">Đã xảy ra lỗi</h5>
                <p className="text-muted">
                  Trang gặp sự cố trong lúc tải. Bạn có thể thử tải lại — nếu
                  lỗi vẫn lặp lại, hãy gửi mã lỗi bên dưới cho bộ phận kỹ thuật
                  để được hỗ trợ.
                </p>
                {error.digest ? (
                  <p className="text-muted mb-4">
                    Mã lỗi: <code>{error.digest}</code>
                  </p>
                ) : null}
                <Button color="primary" onClick={() => reset()}>
                  <i className="ri-refresh-line align-bottom me-1"></i>
                  Tải lại trang
                </Button>
              </CardBody>
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
  );
}
