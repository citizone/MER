"use client";

import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { Card, Col, Container, Row } from "reactstrap";

// MER auth cover shell — extracted from the Velzon (template_admin)
// sign-in cover layout: the page wrapper uses .auth-bg-cover with its
// pattern overlay; inside the card, the left column is the branded
// .auth-one-bg panel (logo + quotes carousel) and the right column
// hosts the form. All classes come from the template's own
// assets/scss/pages/_authentication.scss; only the brand marks and
// copy are MER's.
const quotes = [
  {
    textKey: "mer.auth.quote1.text",
    author: "MER",
    roleKey: "mer.auth.quote1.role",
  },
  {
    textKey: "mer.auth.quote2.text",
    author: "MER",
    roleKey: "mer.auth.quote2.role",
  },
  {
    textKey: "mer.auth.quote3.text",
    author: "MER",
    roleKey: "mer.auth.quote3.role",
  },
];

const AuthCover = ({ children }: { children: React.ReactNode }) => {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex(prev => (prev + 1) % quotes.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // NOTE: reactstrap's Carousel/CarouselItem crash on React 19
  // (react-transition-group calls the removed ReactDOM.findDOMNode),
  // which took the whole login screen down behind the error boundary
  // — guests could not sign in at all. The quote rotation below keeps
  // the template's carousel markup/classes without the Transition.
  const quote = quotes[activeIndex]!;

  return (
    <div className="auth-page-wrapper auth-bg-cover py-5 d-flex justify-content-center align-items-center min-vh-100">
      <div className="bg-overlay"></div>
      <div className="auth-page-content overflow-hidden pt-lg-5">
        <Container>
          <Row>
            <Col lg={12}>
              <Card className="overflow-hidden">
                <Row className="g-0">
                  <Col lg={6}>
                    <div className="p-lg-5 p-4 auth-one-bg h-100">
                      <div className="bg-overlay"></div>
                      <div className="position-relative h-100 d-flex flex-column">
                        <div className="mb-4">
                          <Link href="/" className="d-block">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/mer-logo-light.svg"
                              alt="MER"
                              height="28"
                            />
                          </Link>
                        </div>
                        <div className="mt-auto">
                          <div className="mb-3">
                            <i className="ri-double-quotes-l display-4 text-success"></i>
                          </div>
                          <div className="carousel slide carousel-fade">
                            <div className="carousel-inner">
                              <div
                                className="carousel-item active"
                                key={activeIndex}
                              >
                                <p className="text-white-50 fs-15 fst-italic">
                                  &ldquo; {t(quote.textKey)} &rdquo;
                                </p>
                                <div className="d-flex align-items-center">
                                  <div className="flex-grow-1 ms-0">
                                    <h6 className="text-white mb-0">
                                      {quote.author}
                                    </h6>
                                    <p className="text-white-50 mb-0 fs-13">
                                      {t(quote.roleKey)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="carousel-indicators">
                              {quotes.map((item, idx) => (
                                <button
                                  key={item.textKey}
                                  type="button"
                                  className={
                                    idx === activeIndex ? "active" : ""
                                  }
                                  aria-label={t(item.textKey)}
                                  aria-current={
                                    idx === activeIndex ? "true" : undefined
                                  }
                                  onClick={() => setActiveIndex(idx)}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Col>
                  <Col lg={6}>
                    <div className="p-lg-5 p-4">{children}</div>
                  </Col>
                </Row>
              </Card>
            </Col>
          </Row>
        </Container>
      </div>
    </div>
  );
};

export default AuthCover;
