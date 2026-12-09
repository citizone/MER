"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Card,
  Carousel,
  CarouselIndicators,
  CarouselItem,
  Col,
  Container,
  Row,
} from "reactstrap";

// MER auth cover shell — extracted from the Velzon (template_admin)
// sign-in cover layout: the page wrapper uses .auth-bg-cover with its
// pattern overlay; inside the card, the left column is the branded
// .auth-one-bg panel (logo + quotes carousel) and the right column
// hosts the form. All classes come from the template's own
// assets/scss/pages/_authentication.scss; only the brand marks and
// copy are MER's.
const quotes = [
  {
    text: "Quản trị bán hàng — tất cả trong một: bán hàng, kho, công nợ và báo cáo trên cùng một hệ thống.",
    author: "MER",
    role: "Nền tảng quản trị bán hàng",
  },
  {
    text: "Mỗi module một menu lớn — đúng nghiệp vụ của cửa hàng, dữ liệu liên thông theo thời gian thực.",
    author: "MER",
    role: "Thiết kế theo module nghiệp vụ",
  },
  {
    text: "Phân quyền theo vai trò và xác thực hai lớp cho tài khoản quản trị — an toàn ngay từ lần đăng nhập đầu tiên.",
    author: "MER",
    role: "Bảo mật là mặc định",
  },
];

const AuthCover = ({ children }: { children: React.ReactNode }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [animating, setAnimating] = useState(false);

  const goToIndex = (newIndex: number) => {
    if (animating) return;
    setActiveIndex(newIndex);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      if (!animating) {
        setActiveIndex(prev => (prev + 1) % quotes.length);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [animating]);

  const slides = quotes.map((item, idx) => (
    <CarouselItem
      onExiting={() => setAnimating(true)}
      onExited={() => setAnimating(false)}
      key={idx}
    >
      <p className="text-white-50 fs-15 fst-italic">
        &ldquo; {item.text} &rdquo;
      </p>
      <div className="d-flex align-items-center">
        <div className="flex-grow-1 ms-0">
          <h6 className="text-white mb-0">{item.author}</h6>
          <p className="text-white-50 mb-0 fs-13">{item.role}</p>
        </div>
      </div>
    </CarouselItem>
  ));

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
                          <Carousel
                            activeIndex={activeIndex}
                            next={() =>
                              goToIndex((activeIndex + 1) % quotes.length)
                            }
                            previous={() =>
                              goToIndex(
                                (activeIndex + quotes.length - 1) %
                                  quotes.length
                              )
                            }
                            fade={true}
                          >
                            {slides}
                            <CarouselIndicators
                              items={quotes}
                              activeIndex={activeIndex}
                              onClickHandler={goToIndex}
                            />
                          </Carousel>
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
