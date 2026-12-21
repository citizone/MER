"use client";

import React, { useEffect } from "react";
import { Button, Card, CardBody, Col, Container, Row } from "reactstrap";
import { useTranslation } from "react-i18next";
import EscapeActions from "@/components/mer/EscapeActions";

// Route-level error surface. Before this file existed, any client
// exception landed on Next.js's bare default error page ("Application
// error: a client-side exception has occurred") with no retry UI and
// no visible digest. This Velzon-styled card shows the digest so a
// recurrence is self-diagnosing, and offers a one-click retry.
// Retry alone can loop forever when the failure is a stale/corrupt
// session (the mobile card guests were stuck on: only a reload
// button, reloading into the same crash), so this surface always
// also offers the anti-trap exits — home, one-touch demo, Zalo —
// plus clearing the old session and signing in fresh.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();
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
                <h5 className="text-primary">{t("mer.errorPage.title")}</h5>
                <p className="text-muted">{t("mer.errorPage.body")}</p>
                {error.digest ? (
                  <p className="text-muted mb-4">
                    {t("mer.errorPage.code")} <code>{error.digest}</code>
                  </p>
                ) : null}
                <div className="d-flex flex-wrap justify-content-center gap-2 mb-4">
                  <Button color="primary" onClick={() => reset()}>
                    <i className="ri-refresh-line align-bottom me-1"></i>
                    {t("mer.errorPage.reload")}
                  </Button>
                  <Button
                    color="light"
                    onClick={() => {
                      try {
                        window.sessionStorage.removeItem("authUser");
                      } catch {
                        // Storage unavailable: the cookie clear below
                        // still breaks the stale-session loop.
                      }
                      document.cookie =
                        "authUser=; Max-Age=0; Path=/; SameSite=Lax";
                      window.location.assign("/login");
                    }}
                  >
                    <i className="ri-logout-circle-r-line align-bottom me-1"></i>
                    {t("mer.escape.relogin")}
                  </Button>
                </div>
                <EscapeActions />
              </CardBody>
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
  );
}
