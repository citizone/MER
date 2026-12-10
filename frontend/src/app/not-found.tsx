import React from "react";
import Link from "next/link";
import { Col, Container, Row } from "reactstrap";

// Trang 404 — Velzon cover 404 view (template_admin
// authinner/404/cover) adapted to MER branding and Vietnamese copy.
// Before this file existed, unknown routes (e.g. the old /profile
// dropdown target) landed on Next.js's bare default 404.
export default function NotFound() {
  return (
    <div className="auth-page-content">
      <div className="auth-page-wrapper py-5 d-flex justify-content-center align-items-center min-vh-100">
        <div className="auth-page-content overflow-hidden p-0">
          <Container>
            <Row className="justify-content-center">
              <Col xl={7} lg={8}>
                <div className="text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/mer-logo-dark.svg"
                    alt="MER"
                    height="40"
                    className="mb-4"
                  />
                  <h1 className="display-1 fw-semibold text-primary">404</h1>
                  <div className="mt-3">
                    <h3 className="text-uppercase">
                      Không tìm thấy trang
                    </h3>
                    <p className="text-muted mb-4">
                      Trang bạn đang tìm không tồn tại hoặc đã được chuyển
                      đi. Kiểm tra lại đường dẫn, hoặc quay về Dashboard để
                      tiếp tục công việc.
                    </p>
                    <Link href="/dashboard" className="btn btn-success">
                      <i className="mdi mdi-home me-1"></i>
                      Về Dashboard
                    </Link>
                    <Link href="/profile" className="btn btn-light ms-2">
                      <i className="mdi mdi-account-circle me-1"></i>
                      Hồ sơ cá nhân
                    </Link>
                  </div>
                </div>
              </Col>
            </Row>
          </Container>
        </div>
      </div>
    </div>
  );
}
