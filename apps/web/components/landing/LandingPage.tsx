"use client";

/**
 * MER public landing page (apex — mercms.shop).
 *
 * Extracted from the Velzon template landing page
 * (template_admin/src/components/landing/LandingPage.tsx) per the project
 * rule: never design a new interface — take the view, components and styles
 * the template ships and wire MER content/APIs into it. Markup, class names
 * and section structure are the template's; the copy is MER's (Vietnamese,
 * "project under construction" announcement).
 *
 * Sections kept from the template: navbar, hero, services, features,
 * CTA band, features detail, work process, FAQ, contact, footer.
 * Sections dropped (not applicable to a pre-launch announcement): client
 * logos, pricing plans, testimonials, team. The hero demo carousel is
 * replaced by a static panel built from the same template classes, because
 * the template's demo screenshots are Velzon product shots, not MER's.
 *
 * Styles: src/assets/scss/landing.scss (extracted Velzon partials) compiled
 * to public/landing.css by scripts/build-landing-css.sh. Binary assets
 * (Remix Icon fonts, landing images) are mirrored from template_admin by
 * scripts/sync-landing-assets.sh.
 */
import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";

const ADMIN_URL = "https://admin.mercms.shop";
const DOCS_URL = "https://docs.mercms.shop";
const CONTACT_EMAIL = "phuc.pham.dev@gmail.com";

const LandingPage = () => {
  const [isNavbarShrunk, setIsNavbarShrunk] = useState(false);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [activeAccordion, setActiveAccordion] = useState("genques-collapseOne");
  const [noticeSent, setNoticeSent] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: "",
    comments: "",
  });

  const handleAccordionClick = (accordionId: string) => {
    setActiveAccordion(accordionId === activeAccordion ? "" : accordionId);
  };

  useEffect(() => {
    const scrollNavigation = () => {
      if (
        document.body.scrollTop >= 50 ||
        document.documentElement.scrollTop >= 50
      ) {
        setIsNavbarShrunk(true);
      } else {
        setIsNavbarShrunk(false);
      }
    };

    window.addEventListener("scroll", scrollNavigation);

    return () => {
      window.removeEventListener("scroll", scrollNavigation);
    };
  }, []);

  const handleContactSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const subject = encodeURIComponent(
      form.subject || "Liên hệ từ website MER"
    );
    const body = encodeURIComponent(
      `Họ tên: ${form.name}\nEmail: ${form.email}\n\n${form.comments}`
    );
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    setNoticeSent(true);
  };

  const updateForm =
    (field: keyof typeof form) =>
    (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };

  return (
    <div className="layout-wrapper landing">
      <nav
        className={`navbar navbar-expand-lg navbar-landing fixed-top ${
          isNavbarShrunk ? "is-sticky" : ""
        }`}
        id="navbar"
      >
        <div className="container">
          <Link href="/" className="navbar-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mer-logo-dark.svg"
              alt="MER — Quản trị bán hàng, tất cả trong một"
              height="38"
            />
          </Link>
          <button
            className="navbar-toggler py-0 fs-20 text-body"
            type="button"
            aria-controls="navbarSupportedContent"
            aria-expanded={isNavOpen}
            aria-label="Mở menu"
            onClick={() => setIsNavOpen((open) => !open)}
          >
            <i className="ri-menu-line"></i>
          </button>

          <div
            className={`collapse navbar-collapse ${isNavOpen ? "show" : ""}`}
            id="navbarSupportedContent"
          >
            <ul className="navbar-nav mx-auto mt-2 mt-lg-0" id="navbar-example">
              <li className="nav-item">
                <Link href="#hero" className="nav-link active">
                  Trang chủ
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#services" className="nav-link">
                  Tính năng
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#features" className="nav-link">
                  Nổi bật
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#process" className="nav-link">
                  Lộ trình
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#faqs" className="nav-link">
                  Câu hỏi
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#contact" className="nav-link">
                  Liên hệ
                </Link>
              </li>
            </ul>

            <div className="">
              <a
                href={`${ADMIN_URL}/login`}
                className="btn btn-link fw-medium text-decoration-none text-body"
              >
                Đăng nhập
              </a>
              <Link href="#contact" className="btn btn-primary">
                Nhận thông báo
              </Link>
            </div>
          </div>
        </div>
      </nav>
      {/* end navbar */}
      {isNavOpen && (
        <div
          className="vertical-overlay"
          onClick={() => setIsNavOpen(false)}
        ></div>
      )}

      {/* start hero section */}
      <section className="section pb-0 hero-section" id="hero">
        <div className="bg-overlay bg-overlay-pattern"></div>
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8 col-sm-10">
              <div className="text-center mt-lg-5 pt-5">
                <span className="badge rounded-pill bg-light text-primary fs-12 fw-medium mb-3 px-3 py-2">
                  <i className="ri-tools-line align-middle me-1"></i> Dự án
                  đang được xây dựng
                </span>
                <h1 className="display-6 fw-semibold mb-3 lh-base">
                  Quản trị bán hàng —{" "}
                  <span className="text-success">tất cả trong một </span>
                </h1>
                <p className="lead text-muted lh-base">
                  MER là hệ thống quản trị bán hàng hợp nhất cho cửa hàng bán
                  lẻ Việt Nam: bán hàng, kho, khách hàng, đa kênh và kế toán
                  trên cùng một nền tảng. Hệ thống đang được hoàn thiện và sẽ
                  sớm ra mắt.
                </p>

                <div className="d-flex gap-2 justify-content-center mt-4">
                  <Link href="#services" className="btn btn-primary">
                    Khám phá tính năng{" "}
                    <i className="ri-arrow-right-line align-middle ms-1"></i>
                  </Link>
                  <Link href="#contact" className="btn btn-danger">
                    Nhận thông báo ra mắt{" "}
                    <i className="ri-mail-line align-middle ms-1"></i>
                  </Link>
                </div>
              </div>

              <div className="mt-4 mt-sm-5 pt-sm-5 mb-sm-n5 demo-carousel">
                <div className="demo-img-patten-top d-none d-sm-block">
                  <Image
                    src="/images/landing/img-pattern.png"
                    alt=""
                    height="100"
                    width="100"
                  />
                </div>
                <div className="demo-img-patten-bottom d-none d-sm-block">
                  <Image
                    src="/images/landing/img-pattern.png"
                    alt=""
                    height="100"
                    width="100"
                  />
                </div>
                <div className="carousel slide">
                  <div className="carousel-inner shadow-lg p-2 bg-white rounded">
                    <div className="p-3 p-sm-4 text-start">
                      <div className="d-flex align-items-center justify-content-between mb-4">
                        <div className="d-flex align-items-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="/images/mer-badge.svg"
                            alt="MER"
                            width="30"
                            height="30"
                            className="me-2"
                          />
                          <span className="fw-semibold fs-16">
                            MER — Hệ thống quản trị
                          </span>
                        </div>
                        <span className="badge bg-light text-success">
                          Đang xây dựng
                        </span>
                      </div>

                      <div className="row g-3">
                        <div className="col-6 col-sm-4">
                          <div className="d-flex align-items-center">
                            <div className="flex-shrink-0 me-2">
                              <div className="avatar-sm icon-effect">
                                <div className="avatar-title bg-transparent text-success rounded-circle">
                                  <i className="ri-shopping-cart-2-line fs-24"></i>
                                </div>
                              </div>
                            </div>
                            <div>
                              <h6 className="fs-14 mb-0">POS &amp; bán hàng</h6>
                              <p className="text-muted fs-12 mb-0">
                                Tại quầy &amp; online
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="col-6 col-sm-4">
                          <div className="d-flex align-items-center">
                            <div className="flex-shrink-0 me-2">
                              <div className="avatar-sm icon-effect">
                                <div className="avatar-title bg-transparent text-success rounded-circle">
                                  <i className="ri-archive-line fs-24"></i>
                                </div>
                              </div>
                            </div>
                            <div>
                              <h6 className="fs-14 mb-0">Kho &amp; sản phẩm</h6>
                              <p className="text-muted fs-12 mb-0">
                                Tồn kho theo thời gian thực
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="col-6 col-sm-4">
                          <div className="d-flex align-items-center">
                            <div className="flex-shrink-0 me-2">
                              <div className="avatar-sm icon-effect">
                                <div className="avatar-title bg-transparent text-success rounded-circle">
                                  <i className="ri-team-line fs-24"></i>
                                </div>
                              </div>
                            </div>
                            <div>
                              <h6 className="fs-14 mb-0">Khách hàng CRM</h6>
                              <p className="text-muted fs-12 mb-0">
                                Điểm thưởng &amp; hạng thành viên
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="col-6 col-sm-4">
                          <div className="d-flex align-items-center">
                            <div className="flex-shrink-0 me-2">
                              <div className="avatar-sm icon-effect">
                                <div className="avatar-title bg-transparent text-success rounded-circle">
                                  <i className="ri-global-line fs-24"></i>
                                </div>
                              </div>
                            </div>
                            <div>
                              <h6 className="fs-14 mb-0">Đa kênh</h6>
                              <p className="text-muted fs-12 mb-0">
                                Cửa hàng, Facebook, sàn TMĐT
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="col-6 col-sm-4">
                          <div className="d-flex align-items-center">
                            <div className="flex-shrink-0 me-2">
                              <div className="avatar-sm icon-effect">
                                <div className="avatar-title bg-transparent text-success rounded-circle">
                                  <i className="ri-calculator-line fs-24"></i>
                                </div>
                              </div>
                            </div>
                            <div>
                              <h6 className="fs-14 mb-0">Kế toán &amp; công nợ</h6>
                              <p className="text-muted fs-12 mb-0">
                                Thu chi &amp; đối soát rõ ràng
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="col-6 col-sm-4">
                          <div className="d-flex align-items-center">
                            <div className="flex-shrink-0 me-2">
                              <div className="avatar-sm icon-effect">
                                <div className="avatar-title bg-transparent text-success rounded-circle">
                                  <i className="ri-line-chart-line fs-24"></i>
                                </div>
                              </div>
                            </div>
                            <div>
                              <h6 className="fs-14 mb-0">Báo cáo &amp; AI</h6>
                              <p className="text-muted fs-12 mb-0">
                                Lãi thật theo từng đơn
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <hr className="my-4" />
                      <div className="vstack gap-2">
                        <div className="d-flex align-items-center">
                          <i className="ri-check-fill text-success fs-18 me-2"></i>
                          <span className="fs-14">
                            Backend &amp; API REST — đã hoàn thành
                          </span>
                        </div>
                        <div className="d-flex align-items-center">
                          <i className="ri-check-fill text-success fs-18 me-2"></i>
                          <span className="fs-14">
                            Giao diện quản trị — đã hoàn thành
                          </span>
                        </div>
                        <div className="d-flex align-items-center">
                          <i className="ri-time-line text-warning fs-18 me-2"></i>
                          <span className="fs-14">
                            Đang kiểm thử &amp; hoàn thiện để ra mắt
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* end row */}
        </div>
        {/* end container */}
        <div className="position-absolute start-0 end-0 bottom-0 hero-shape-svg">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            version="1.1"
            xmlnsXlink="http://www.w3.org/1999/xlink"
            viewBox="0 0 1440 120"
          >
            <g mask='url("#SvgjsMask1003")' fill="none">
              <path d="M 0,118 C 288,98.6 1152,40.4 1440,21L1440 140L0 140z"></path>
            </g>
          </svg>
        </div>
        {/* end shape */}
      </section>
      {/* end hero section */}

      {/* start services */}
      <section className="section" id="services">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="text-center mb-5">
                <h1 className="mb-3 ff-secondary fw-semibold lh-base">
                  Một hệ thống cho toàn bộ vận hành bán hàng
                </h1>
                <p className="text-muted">
                  Từ quầy bán hàng đến kho, từ khách hàng đến sổ sách — MER hợp
                  nhất mọi khâu trên một nền tảng duy nhất, để chủ shop nhìn
                  thấy lãi thật theo từng đơn, từng kênh.
                </p>
              </div>
            </div>
            {/* end col */}
          </div>
          {/* end row */}

          <div className="row g-3">
            <div className="col-lg-4">
              <div className="d-flex p-3">
                <div className="flex-shrink-0 me-3">
                  <div className="avatar-sm icon-effect">
                    <div className="avatar-title bg-transparent text-success rounded-circle">
                      <i className="ri-shopping-cart-2-line fs-36"></i>
                    </div>
                  </div>
                </div>
                <div className="flex-grow-1">
                  <h5 className="fs-18">Bán hàng &amp; POS</h5>
                  <p className="text-muted my-3 ff-secondary">
                    Thanh toán nhanh tại quầy, in hoá đơn, áp khuyến mãi và
                    tích điểm ngay trong một màn hình.
                  </p>
                </div>
              </div>
            </div>
            {/* end col */}
            <div className="col-lg-4">
              <div className="d-flex p-3">
                <div className="flex-shrink-0 me-3">
                  <div className="avatar-sm icon-effect">
                    <div className="avatar-title bg-transparent text-success rounded-circle">
                      <i className="ri-archive-line fs-36"></i>
                    </div>
                  </div>
                </div>
                <div className="flex-grow-1">
                  <h5 className="fs-18">Kho &amp; sản phẩm</h5>
                  <p className="text-muted my-3 ff-secondary">
                    Quản lý tồn kho, mã vạch, hạn dùng và nhiều chi nhánh —
                    cảnh báo kịp thời khi sắp hết hàng.
                  </p>
                </div>
              </div>
            </div>
            {/* end col */}
            <div className="col-lg-4">
              <div className="d-flex p-3">
                <div className="flex-shrink-0 me-3">
                  <div className="avatar-sm icon-effect">
                    <div className="avatar-title bg-transparent text-success rounded-circle">
                      <i className="ri-team-line fs-36"></i>
                    </div>
                  </div>
                </div>
                <div className="flex-grow-1">
                  <h5 className="fs-18">Khách hàng &amp; CRM</h5>
                  <p className="text-muted my-3 ff-secondary">
                    Hồ sơ khách hàng, điểm thưởng, hạng thành viên và chăm sóc
                    để khách quay lại mua tiếp.
                  </p>
                </div>
              </div>
            </div>
            {/* end col */}
            <div className="col-lg-4">
              <div className="d-flex p-3">
                <div className="flex-shrink-0 me-3">
                  <div className="avatar-sm icon-effect">
                    <div className="avatar-title bg-transparent text-success rounded-circle">
                      <i className="ri-global-line fs-36"></i>
                    </div>
                  </div>
                </div>
                <div className="flex-grow-1">
                  <h5 className="fs-18">Đa kênh &amp; sàn TMĐT</h5>
                  <p className="text-muted my-3 ff-secondary">
                    Đồng bộ đơn hàng từ cửa hàng, Facebook, Zalo và các sàn
                    thương mại điện tử về một nơi xử lý.
                  </p>
                </div>
              </div>
            </div>
            {/* end col */}
            <div className="col-lg-4">
              <div className="d-flex p-3">
                <div className="flex-shrink-0 me-3">
                  <div className="avatar-sm icon-effect">
                    <div className="avatar-title bg-transparent text-success rounded-circle">
                      <i className="ri-calculator-line fs-36"></i>
                    </div>
                  </div>
                </div>
                <div className="flex-grow-1">
                  <h5 className="fs-18">Kế toán &amp; công nợ</h5>
                  <p className="text-muted my-3 ff-secondary">
                    Thu chi, công nợ nhà cung cấp — khách hàng và đối soát dòng
                    tiền rõ ràng mỗi ngày.
                  </p>
                </div>
              </div>
            </div>
            {/* end col */}
            <div className="col-lg-4">
              <div className="d-flex p-3">
                <div className="flex-shrink-0 me-3">
                  <div className="avatar-sm icon-effect">
                    <div className="avatar-title bg-transparent text-success rounded-circle">
                      <i className="ri-line-chart-line fs-36"></i>
                    </div>
                  </div>
                </div>
                <div className="flex-grow-1">
                  <h5 className="fs-18">Báo cáo &amp; AI</h5>
                  <p className="text-muted my-3 ff-secondary">
                    Doanh thu, lãi lỗ theo từng đơn và kênh bán; gợi ý nhập
                    hàng thông minh từ dữ liệu thật của cửa hàng.
                  </p>
                </div>
              </div>
            </div>
            {/* end col */}
          </div>
          {/* end row */}
        </div>
        {/* end container */}
      </section>
      {/* end services */}

      {/* start features */}
      <section className="section bg-light py-5" id="features">
        <div className="container">
          <div className="row align-items-center gy-4">
            <div className="col-lg-6 col-sm-7 mx-auto">
              <div>
                <Image
                  src="/images/landing/features/img-1.png"
                  alt="MER — tất cả trong một"
                  height="300"
                  width="500"
                />
              </div>
            </div>
            <div className="col-lg-6">
              <div className="text-muted">
                <div className="avatar-sm icon-effect mb-4">
                  <div className="avatar-title bg-transparent rounded-circle text-success h1">
                    <i className="ri-collage-line fs-36"></i>
                  </div>
                </div>
                <h3 className="mb-3 fs-20">
                  Tất cả trong một — không chắp vá nhiều phần mềm
                </h3>
                <p className="mb-4 ff-secondary fs-16">
                  Dữ liệu bán hàng, kho và khách hàng liên thông theo thời
                  gian thực giữa các module, nên con số bạn nhìn thấy luôn là
                  con số thật của cửa hàng — không nhập lại, không lệch số.
                </p>

                <div className="row pt-3">
                  <div className="col-3">
                    <div className="text-center">
                      <h4>40+</h4>
                      <p>Module nghiệp vụ</p>
                    </div>
                  </div>
                  <div className="col-3">
                    <div className="text-center">
                      <h4>800+</h4>
                      <p>Đầu API REST</p>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="text-center">
                      <h4>01</h4>
                      <p>Nền tảng hợp nhất</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {/* end col */}
          </div>
          {/* end row */}
        </div>
        {/* end container */}
      </section>
      {/* end features */}

      {/* start cta */}
      <section className="py-5 bg-primary position-relative">
        <div className="bg-overlay bg-overlay-pattern opacity-50"></div>
        <div className="container">
          <div className="row align-items-center gy-4">
            <div className="col-sm">
              <div>
                <h4 className="text-white mb-0 fw-semibold">
                  Cửa hàng của bạn xứng đáng một hệ thống hợp nhất
                </h4>
              </div>
            </div>
            {/* end col */}
            <div className="col-sm-auto">
              <div>
                <Link href="#contact" className="btn bg-gradient btn-danger">
                  <i className="ri-mail-line align-middle me-1"></i> Nhận
                  thông báo ra mắt
                </Link>
              </div>
            </div>
            {/* end col */}
          </div>
          {/* end row */}
        </div>
        {/* end container */}
      </section>
      {/* end cta */}

      {/* start features detail */}
      <section className="section">
        <div className="container">
          <div className="row align-items-center gy-4">
            <div className="col-lg-6 order-2 order-lg-1">
              <div className="text-muted">
                <h5 className="fs-12 text-uppercase text-success">Quy mô</h5>
                <h4 className="mb-3">Từ một cửa hàng nhỏ đến cả chuỗi</h4>
                <p className="mb-4 ff-secondary">
                  MER lớn lên cùng cửa hàng của bạn: bắt đầu với một điểm bán,
                  mở thêm chi nhánh hay kênh online mà không phải thay phần
                  mềm khác.
                </p>

                <div className="row">
                  <div className="col-sm-5">
                    <div className="vstack gap-2">
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0 me-2">
                          <div className="avatar-xs icon-effect">
                            <div className="avatar-title bg-transparent text-success rounded-circle h2">
                              <i className="ri-check-fill"></i>
                            </div>
                          </div>
                        </div>
                        <div className="flex-grow-1">
                          <h5 className="fs-14 mb-0">Bán lẻ &amp; POS</h5>
                        </div>
                      </div>
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0 me-2">
                          <div className="avatar-xs icon-effect">
                            <div className="avatar-title bg-transparent text-success rounded-circle h2">
                              <i className="ri-check-fill"></i>
                            </div>
                          </div>
                        </div>
                        <div className="flex-grow-1">
                          <h5 className="fs-14 mb-0">Chuỗi &amp; nhượng quyền</h5>
                        </div>
                      </div>
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0 me-2">
                          <div className="avatar-xs icon-effect">
                            <div className="avatar-title bg-transparent text-success rounded-circle h2">
                              <i className="ri-check-fill"></i>
                            </div>
                          </div>
                        </div>
                        <div className="flex-grow-1">
                          <h5 className="fs-14 mb-0">Đa kênh online</h5>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-5">
                    <div className="vstack gap-2">
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0 me-2">
                          <div className="avatar-xs icon-effect">
                            <div className="avatar-title bg-transparent text-success rounded-circle h2">
                              <i className="ri-check-fill"></i>
                            </div>
                          </div>
                        </div>
                        <div className="flex-grow-1">
                          <h5 className="fs-14 mb-0">F&amp;B &amp; dịch vụ</h5>
                        </div>
                      </div>
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0 me-2">
                          <div className="avatar-xs icon-effect">
                            <div className="avatar-title bg-transparent text-success rounded-circle h2">
                              <i className="ri-check-fill"></i>
                            </div>
                          </div>
                        </div>
                        <div className="flex-grow-1">
                          <h5 className="fs-14 mb-0">Sản xuất &amp; kho vận</h5>
                        </div>
                      </div>
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0 me-2">
                          <div className="avatar-xs icon-effect">
                            <div className="avatar-title bg-transparent text-success rounded-circle h2">
                              <i className="ri-check-fill"></i>
                            </div>
                          </div>
                        </div>
                        <div className="flex-grow-1">
                          <h5 className="fs-14 mb-0">B2B &amp; đại lý</h5>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <Link href="#services" className="btn btn-primary">
                    Xem tính năng{" "}
                    <i className="ri-arrow-right-line align-middle ms-1"></i>
                  </Link>
                </div>
              </div>
            </div>
            <div className="col-lg-6 col-sm-7 col-10 ms-auto order-1 order-lg-2">
              <div>
                <Image
                  src="/images/landing/features/img-2.png"
                  alt="MER — từ một cửa hàng đến cả chuỗi"
                  height="300"
                  width="500"
                />
              </div>
            </div>
          </div>
          {/* end row */}

          <div className="row align-items-center mt-5 pt-lg-5 gy-4">
            <div className="col-lg-6 col-sm-7 col-10 mx-auto">
              <div>
                <Image
                  src="/images/landing/features/img-3.png"
                  alt="MER — lớn lên không phải đổi phần mềm"
                  height="300"
                  width="500"
                />
              </div>
            </div>
            <div className="col-lg-6">
              <div className="text-muted ps-lg-5">
                <h5 className="fs-12 text-uppercase text-success">Nền tảng</h5>
                <h4 className="mb-3">Lớn lên không phải đổi phần mềm</h4>
                <p className="mb-4">
                  Một nguồn dữ liệu duy nhất cho mọi module, phân quyền rõ
                  theo vai trò và chi nhánh, dữ liệu được sao lưu an toàn mỗi
                  ngày.
                </p>

                <div className="vstack gap-2">
                  <div className="d-flex align-items-center">
                    <div className="flex-shrink-0 me-2">
                      <div className="avatar-xs icon-effect">
                        <div className="avatar-title bg-transparent text-success rounded-circle h2">
                          <i className="ri-check-fill"></i>
                        </div>
                      </div>
                    </div>
                    <div className="flex-grow-1">
                      <p className="mb-0">
                        Dữ liệu hợp nhất, không nhập lại nhiều lần
                      </p>
                    </div>
                  </div>
                  <div className="d-flex align-items-center">
                    <div className="flex-shrink-0 me-2">
                      <div className="avatar-xs icon-effect">
                        <div className="avatar-title bg-transparent text-success rounded-circle h2">
                          <i className="ri-check-fill"></i>
                        </div>
                      </div>
                    </div>
                    <div className="flex-grow-1">
                      <p className="mb-0">Phân quyền theo vai trò &amp; chi nhánh</p>
                    </div>
                  </div>
                  <div className="d-flex align-items-center">
                    <div className="flex-shrink-0 me-2">
                      <div className="avatar-xs icon-effect">
                        <div className="avatar-title bg-transparent text-success rounded-circle h2">
                          <i className="ri-check-fill"></i>
                        </div>
                      </div>
                    </div>
                    <div className="flex-grow-1">
                      <p className="mb-0">
                        Sao lưu tự động, dữ liệu không thất lạc
                      </p>
                    </div>
                  </div>
                  <div className="d-flex align-items-center">
                    <div className="flex-shrink-0 me-2">
                      <div className="avatar-xs icon-effect">
                        <div className="avatar-title bg-transparent text-success rounded-circle h2">
                          <i className="ri-check-fill"></i>
                        </div>
                      </div>
                    </div>
                    <div className="flex-grow-1">
                      <p className="mb-0">Cập nhật tính năng liên tục</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {/* end col */}
          </div>
          {/* end row */}
        </div>
        {/* end container */}
      </section>
      {/* end features detail */}

      {/* start work process */}
      <section className="section bg-light" id="process">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="text-center mb-5">
                <h3 className="mb-3 fw-semibold">Lộ trình ra mắt</h3>
                <p className="text-muted mb-4 ff-secondary">
                  MER đang ở giai đoạn hoàn thiện cuối trước khi mở cho các
                  cửa hàng đầu tiên.
                </p>
              </div>
            </div>
          </div>
          {/* end row */}

          <div className="row text-center">
            <div className="col-lg-4">
              <div className="process-card mt-4">
                <div className="process-arrow-img d-none d-lg-block">
                  <Image
                    src="/images/landing/process-arrow-img.png"
                    alt=""
                    height="50"
                    width="100"
                  />
                </div>
                <div className="avatar-sm icon-effect mx-auto mb-4">
                  <div className="avatar-title bg-transparent text-success rounded-circle h1">
                    <i className="ri-code-s-slash-line"></i>
                  </div>
                </div>

                <h5>Đang xây dựng</h5>
                <p className="text-muted ff-secondary">
                  Hoàn thiện các module bán hàng, kho, CRM, kế toán và cổng
                  quản trị.
                </p>
              </div>
            </div>
            {/* end col */}
            <div className="col-lg-4">
              <div className="process-card mt-4">
                <div className="process-arrow-img d-none d-lg-block">
                  <Image
                    src="/images/landing/process-arrow-img.png"
                    alt=""
                    height="50"
                    width="100"
                  />
                </div>
                <div className="avatar-sm icon-effect mx-auto mb-4">
                  <div className="avatar-title bg-transparent text-success rounded-circle h1">
                    <i className="ri-flask-line"></i>
                  </div>
                </div>

                <h5>Kiểm thử &amp; đóng gói</h5>
                <p className="text-muted ff-secondary">
                  Chạy thử với dữ liệu thật, kiểm tra bảo mật và tối ưu tốc độ
                  vận hành.
                </p>
              </div>
            </div>
            {/* end col */}
            <div className="col-lg-4">
              <div className="process-card mt-4">
                <div className="avatar-sm icon-effect mx-auto mb-4">
                  <div className="avatar-title bg-transparent text-success rounded-circle h1">
                    <i className="ri-rocket-line"></i>
                  </div>
                </div>

                <h5>Ra mắt chính thức</h5>
                <p className="text-muted ff-secondary">
                  Mở đăng ký cho các cửa hàng đầu tiên cùng chương trình hỗ
                  trợ tận nơi.
                </p>
              </div>
            </div>
            {/* end col */}
          </div>
          {/* end row */}
        </div>
        {/* end container */}
      </section>
      {/* end Work Process */}

      {/* start faqs */}
      <section className="section" id="faqs">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="text-center mb-5">
                <h3 className="mb-3 fw-semibold">Câu hỏi thường gặp</h3>
                <p className="text-muted mb-4 ff-secondary">
                  Nếu chưa tìm thấy câu trả lời, bạn luôn có thể liên hệ hoặc
                  gửi email cho chúng tôi. Đội ngũ MER sẽ phản hồi sớm nhất!
                </p>

                <div className="hstack gap-2 justify-content-center">
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="btn btn-primary btn-label rounded-pill"
                  >
                    <i className="ri-mail-line label-icon align-middle rounded-pill fs-16 me-2"></i>{" "}
                    Gửi email cho chúng tôi
                  </a>
                  <Link
                    href="#contact"
                    className="btn btn-danger btn-label rounded-pill"
                  >
                    <i className="ri-notification-3-line label-icon align-middle rounded-pill fs-16 me-2"></i>{" "}
                    Nhận thông báo
                  </Link>
                </div>
              </div>
            </div>
          </div>
          {/* end row */}

          <div className="row g-lg-5 g-4 justify-content-center">
            <div className="col-lg-8">
              <div className="d-flex align-items-center mb-2">
                <div className="flex-shrink-0 me-1">
                  <i className="ri-question-line fs-24 align-middle text-success me-1"></i>
                </div>
                <div className="flex-grow-1">
                  <h5 className="mb-0 fw-semibold">Về MER &amp; đợt ra mắt</h5>
                </div>
              </div>
              <div
                className="accordion custom-accordionwithicon custom-accordion-border accordion-border-box"
                id="genques-accordion"
              >
                <div className="accordion-item">
                  <h2 className="accordion-header" id="genques-headingOne">
                    <button
                      className={`accordion-button ${
                        activeAccordion === "genques-collapseOne"
                          ? ""
                          : "collapsed"
                      }`}
                      type="button"
                      onClick={() =>
                        handleAccordionClick("genques-collapseOne")
                      }
                    >
                      MER là gì?
                    </button>
                  </h2>
                  <div
                    id="genques-collapseOne"
                    className={`accordion-collapse collapse ${
                      activeAccordion === "genques-collapseOne" ? "show" : ""
                    }`}
                    aria-labelledby="genques-headingOne"
                    data-bs-parent="#genques-accordion"
                  >
                    <div className="accordion-body ff-secondary">
                      MER là hệ thống quản trị bán hàng tất cả trong một cho
                      cửa hàng bán lẻ Việt Nam: bán hàng (POS), kho, khách
                      hàng (CRM), bán đa kênh, kế toán và báo cáo — chạy trên
                      cùng một nền tảng thay vì nhiều phần mềm rời rạc.
                    </div>
                  </div>
                </div>
                <div className="accordion-item">
                  <h2 className="accordion-header" id="genques-headingTwo">
                    <button
                      className={`accordion-button ${
                        activeAccordion === "genques-collapseTwo"
                          ? ""
                          : "collapsed"
                      }`}
                      type="button"
                      onClick={() =>
                        handleAccordionClick("genques-collapseTwo")
                      }
                    >
                      Khi nào MER ra mắt?
                    </button>
                  </h2>
                  <div
                    id="genques-collapseTwo"
                    className={`accordion-collapse collapse ${
                      activeAccordion === "genques-collapseTwo" ? "show" : ""
                    }`}
                    aria-labelledby="genques-headingTwo"
                    data-bs-parent="#genques-accordion"
                  >
                    <div className="accordion-body ff-secondary">
                      Hệ thống đang ở giai đoạn hoàn thiện và kiểm thử cuối.
                      Bạn để lại email ở mục Liên hệ — chúng tôi sẽ thông báo
                      ngay khi mở đăng ký cho các cửa hàng đầu tiên.
                    </div>
                  </div>
                </div>
                <div className="accordion-item">
                  <h2 className="accordion-header" id="genques-headingThree">
                    <button
                      className={`accordion-button ${
                        activeAccordion === "genques-collapseThree"
                          ? ""
                          : "collapsed"
                      }`}
                      type="button"
                      onClick={() =>
                        handleAccordionClick("genques-collapseThree")
                      }
                    >
                      MER phù hợp với mô hình nào?
                    </button>
                  </h2>
                  <div
                    id="genques-collapseThree"
                    className={`accordion-collapse collapse ${
                      activeAccordion === "genques-collapseThree" ? "show" : ""
                    }`}
                    aria-labelledby="genques-headingThree"
                    data-bs-parent="#genques-accordion"
                  >
                    <div className="accordion-body ff-secondary">
                      Từ cửa hàng đơn lẻ, chuỗi nhiều chi nhánh đến bán đa
                      kênh online, F&amp;B, dịch vụ và sản xuất nhỏ — MER có
                      sẵn gói module theo từng ngành.
                    </div>
                  </div>
                </div>
                <div className="accordion-item">
                  <h2 className="accordion-header" id="genques-headingFour">
                    <button
                      className={`accordion-button ${
                        activeAccordion === "genques-collapseFour"
                          ? ""
                          : "collapsed"
                      }`}
                      type="button"
                      onClick={() =>
                        handleAccordionClick("genques-collapseFour")
                      }
                    >
                      Tôi muốn dùng thử sớm thì làm thế nào?
                    </button>
                  </h2>
                  <div
                    id="genques-collapseFour"
                    className={`accordion-collapse collapse ${
                      activeAccordion === "genques-collapseFour" ? "show" : ""
                    }`}
                    aria-labelledby="genques-headingFour"
                    data-bs-parent="#genques-accordion"
                  >
                    <div className="accordion-body ff-secondary">
                      Gửi email về {CONTACT_EMAIL} kèm thông tin cửa hàng của
                      bạn. Đội ngũ MER sẽ liên hệ để sắp xếp buổi demo và
                      dùng thử sớm.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* end row */}
        </div>
        {/* end container */}
      </section>
      {/* end faqs */}

      {/* start contact */}
      <section className="section bg-light" id="contact">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="text-center mb-5">
                <h3 className="mb-3 fw-semibold">Liên hệ với đội ngũ MER</h3>
                <p className="text-muted mb-4 ff-secondary">
                  Để lại thông tin để nhận thông báo ngay khi MER ra mắt, hoặc
                  trao đổi về nhu cầu quản trị của cửa hàng bạn.
                </p>
              </div>
            </div>
          </div>
          {/* end row */}

          <div className="row gy-4">
            <div className="col-lg-4">
              <div>
                <div className="mt-4">
                  <h5 className="fs-13 text-muted text-uppercase">Email:</h5>
                  <div className="ff-secondary fw-semibold">
                    <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                  </div>
                </div>
                <div className="mt-4">
                  <h5 className="fs-13 text-muted text-uppercase">
                    Trang quản trị:
                  </h5>
                  <div className="ff-secondary fw-semibold">
                    <a href={ADMIN_URL} target="_blank" rel="noreferrer">
                      admin.mercms.shop
                    </a>
                  </div>
                </div>
                <div className="mt-4">
                  <h5 className="fs-13 text-muted text-uppercase">
                    Tài liệu:
                  </h5>
                  <div className="ff-secondary fw-semibold">
                    <a href={DOCS_URL} target="_blank" rel="noreferrer">
                      docs.mercms.shop
                    </a>
                  </div>
                </div>
              </div>
            </div>
            {/* end col */}
            <div className="col-lg-8">
              <div>
                <form onSubmit={handleContactSubmit}>
                  <div className="row">
                    <div className="col-lg-6">
                      <div className="mb-4">
                        <label htmlFor="name" className="form-label fs-13">
                          Họ tên
                        </label>
                        <input
                          name="name"
                          id="name"
                          type="text"
                          className="form-control bg-light border-light"
                          placeholder="Họ tên của bạn*"
                          value={form.name}
                          onChange={updateForm("name")}
                          required
                        />
                      </div>
                    </div>
                    <div className="col-lg-6">
                      <div className="mb-4">
                        <label htmlFor="email" className="form-label fs-13">
                          Email
                        </label>
                        <input
                          name="email"
                          id="email"
                          type="email"
                          className="form-control bg-light border-light"
                          placeholder="Email của bạn*"
                          value={form.email}
                          onChange={updateForm("email")}
                          required
                        />
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <div className="col-lg-12">
                      <div className="mb-4">
                        <label htmlFor="subject" className="form-label fs-13">
                          Tiêu đề
                        </label>
                        <input
                          type="text"
                          className="form-control bg-light border-light"
                          id="subject"
                          name="subject"
                          placeholder="Tiêu đề.."
                          value={form.subject}
                          onChange={updateForm("subject")}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <div className="col-lg-12">
                      <div className="mb-3">
                        <label htmlFor="comments" className="form-label fs-13">
                          Nội dung
                        </label>
                        <textarea
                          name="comments"
                          id="comments"
                          rows={3}
                          className="form-control bg-light border-light"
                          placeholder="Nội dung tin nhắn..."
                          value={form.comments}
                          onChange={updateForm("comments")}
                        ></textarea>
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <div className="col-lg-12 text-end">
                      <button
                        type="submit"
                        id="submit"
                        className="submitBnt btn btn-primary"
                      >
                        Gửi tin nhắn
                      </button>
                    </div>
                  </div>
                  {noticeSent && (
                    <div className="alert alert-success mt-3" role="alert">
                      Ứng dụng email của bạn đang được mở để gửi thư cho đội
                      ngũ MER. Tính năng gửi trực tiếp trên website sẽ có khi
                      hệ thống ra mắt.
                    </div>
                  )}
                </form>
              </div>
            </div>
          </div>
          {/* end row */}
        </div>
        {/* end container */}
      </section>
      {/* end contact */}

      {/* start footer */}
      <footer className="custom-footer bg-dark py-5 position-relative">
        <div className="container">
          <div className="row">
            <div className="col-lg-4 mt-4">
              <div>
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/mer-logo-light.svg"
                    alt="MER — Quản trị bán hàng, tất cả trong một"
                    height="38"
                  />
                </div>
                <div className="mt-4 fs-13">
                  <p>Quản trị bán hàng — tất cả trong một</p>
                  <p className="ff-secondary">
                    Hệ thống quản trị hợp nhất cho cửa hàng bán lẻ Việt Nam:
                    bán hàng, kho, khách hàng, đa kênh và kế toán trên cùng một
                    nền tảng.
                  </p>
                </div>
              </div>
            </div>

            <div className="col-lg-7 ms-lg-auto">
              <div className="row">
                <div className="col-sm-4 mt-4">
                  <h5 className="text-white mb-0">Tính năng</h5>
                  <div className="text-muted mt-3">
                    <ul className="list-unstyled ff-secondary footer-list">
                      <li>
                        <Link href="#services">Bán hàng &amp; POS</Link>
                      </li>
                      <li>
                        <Link href="#services">Kho &amp; sản phẩm</Link>
                      </li>
                      <li>
                        <Link href="#services">Khách hàng &amp; CRM</Link>
                      </li>
                      <li>
                        <Link href="#services">Đa kênh &amp; sàn TMĐT</Link>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="col-sm-4 mt-4">
                  <h5 className="text-white mb-0">Hệ thống</h5>
                  <div className="text-muted mt-3">
                    <ul className="list-unstyled ff-secondary footer-list">
                      <li>
                        <a href={ADMIN_URL} target="_blank" rel="noreferrer">
                          Trang quản trị
                        </a>
                      </li>
                      <li>
                        <a href={DOCS_URL} target="_blank" rel="noreferrer">
                          Tài liệu
                        </a>
                      </li>
                      <li>
                        <a
                          href="https://api.mercms.shop"
                          target="_blank"
                          rel="noreferrer"
                        >
                          API
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="col-sm-4 mt-4">
                  <h5 className="text-white mb-0">Hỗ trợ</h5>
                  <div className="text-muted mt-3">
                    <ul className="list-unstyled ff-secondary footer-list">
                      <li>
                        <Link href="#faqs">Câu hỏi thường gặp</Link>
                      </li>
                      <li>
                        <Link href="#contact">Liên hệ</Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="row text-center text-sm-start align-items-center mt-5">
            <div className="col-sm-6">
              <div>
                <p className="copy-rights mb-0">
                  {new Date().getFullYear()} © MER — Quản trị bán hàng, tất cả
                  trong một
                </p>
              </div>
            </div>
            <div className="col-sm-6">
              <div className="text-sm-end mt-3 mt-sm-0">
                <ul className="list-inline mb-0 footer-social-link">
                  <li className="list-inline-item">
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="avatar-xs d-block"
                      aria-label="Email"
                    >
                      <div className="avatar-title rounded-circle">
                        <i className="ri-mail-fill"></i>
                      </div>
                    </a>
                  </li>
                  <li className="list-inline-item">
                    <a href={ADMIN_URL} className="avatar-xs d-block" aria-label="Trang quản trị">
                      <div className="avatar-title rounded-circle">
                        <i className="ri-admin-line"></i>
                      </div>
                    </a>
                  </li>
                  <li className="list-inline-item">
                    <a href={DOCS_URL} className="avatar-xs d-block" aria-label="Tài liệu">
                      <div className="avatar-title rounded-circle">
                        <i className="ri-book-open-line"></i>
                      </div>
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </footer>
      {/* end footer */}
    </div>
  );
};

export default LandingPage;
