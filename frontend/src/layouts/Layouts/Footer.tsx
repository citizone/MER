import React from "react";
import { Col, Container, Row } from "reactstrap";
import { useTranslation } from "react-i18next";

// Admin footer. The phuc.pham credit is admin-only (explicit owner
// request 2026-12-12): the public website/SEO surfaces keep showing
// only "Leader team dev MER" / MER Team, never a real name.
const Footer = () => {
  const { t } = useTranslation();
  return (
    <React.Fragment>
      <footer className="footer">
        <Container fluid>
          <Row className="align-items-center gy-1">
            <Col md={5}>
              {new Date().getFullYear()} © MER ERP ·{" "}
              {t("mer.shell.footerTagline")}
            </Col>
            <Col md={7}>
              <div className="text-md-end mer-footer-credit">
                {t("mer.shell.footerCreditPrefix")}{" "}
                <strong>phuc.pham</strong>
              </div>
            </Col>
          </Row>
        </Container>
      </footer>
    </React.Fragment>
  );
};

export default Footer;
