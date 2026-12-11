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
import { landingText, type LandingKey, type LandingLanguage } from "./locales";

const ADMIN_URL = "https://admin.mercms.shop";
const DOCS_URL = "https://docs.mercms.shop";
const CONTACT_EMAIL = "phuc.pham.dev@gmail.com";

const LandingPage = () => {
  // Vietnamese by default; English only when the visitor previously
  // chose it in the admin language switcher (same storage key).
  const [language, setLanguage] = useState<LandingLanguage>("vi");
  useEffect(() => {
    if (window.localStorage.getItem("I18N_LANGUAGE") === "en") {
      setLanguage("en");
    }
  }, []);
  const t = (key: LandingKey, values?: Record<string, unknown>): string =>
    landingText[language][key].replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
      String(values?.[name] ?? "")
    );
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
      form.subject || t("mer.landing.contactFromTheMerWebsite")
    );
    const body = encodeURIComponent(
      t("mer.landing.fullNameValueEmailValueValue", { v0: form.name, v1: form.email, v2: form.comments })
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
              alt={t("mer.landing.merSalesManagementAllInOne")}
              height="38"
            />
          </Link>
          <button
            className="navbar-toggler py-0 fs-20 text-body"
            type="button"
            aria-controls="navbarSupportedContent"
            aria-expanded={isNavOpen}
            aria-label={t("mer.landing.openMenu")}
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
                  
                  {t("mer.landing.home")}
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#services" className="nav-link">
                  
                  {t("mer.landing.feature")}
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#features" className="nav-link">
                  
                  {t("mer.landing.highlights")}
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#process" className="nav-link">
                  
                  {t("mer.landing.roadmap")}
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#faqs" className="nav-link">
                  
                  {t("mer.landing.questions")}
                </Link>
              </li>
              <li className="nav-item">
                <Link href="#contact" className="nav-link">
                  
                  {t("mer.landing.contact")}
                </Link>
              </li>
            </ul>

            <div className="">
              <a
                href={`${ADMIN_URL}/login`}
                className="btn btn-link fw-medium text-decoration-none text-body"
              >
                
                {t("mer.landing.signIn")}
              </a>
              <Link href="#contact" className="btn btn-primary">
                
                {t("mer.landing.getNotified")}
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
                  <i className="ri-tools-line align-middle me-1"></i>  {t("mer.landing.projectUnderConstruction")}
                </span>
                <h1 className="display-6 fw-semibold mb-3 lh-base">
                  
                  {t("mer.landing.salesManagement")}{" "}
                  <span className="text-success">{t("mer.landing.allInOne")} </span>
                </h1>
                <p className="lead text-muted lh-base">
                  
                  {t("mer.landing.merIsAUnifiedSalesManagementSystem")}
                </p>

                <div className="d-flex gap-2 justify-content-center mt-4">
                  <Link href="#services" className="btn btn-primary">
                    
                    {t("mer.landing.exploreFeatures")}{" "}
                    <i className="ri-arrow-right-line align-middle ms-1"></i>
                  </Link>
                  <Link href="#contact" className="btn btn-danger">
                    
                    {t("mer.landing.getLaunchNotifications")}{" "}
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
                            
                            {t("mer.landing.merManagementSystem")}
                          </span>
                        </div>
                        <span className="badge bg-light text-success">
                          
                          {t("mer.landing.underConstruction")}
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
                              <h6 className="fs-14 mb-0">{t("mer.landing.posSales")}</h6>
                              <p className="text-muted fs-12 mb-0">
                                
                                {t("mer.landing.inStoreOnline")}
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
                              <h6 className="fs-14 mb-0">{t("mer.landing.inventoryProducts")}</h6>
                              <p className="text-muted fs-12 mb-0">
                                
                                {t("mer.landing.realTimeStock")}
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
                              <h6 className="fs-14 mb-0">{t("mer.landing.customerCrm")}</h6>
                              <p className="text-muted fs-12 mb-0">
                                
                                {t("mer.landing.rewardPointsMemberTiers")}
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
                              <h6 className="fs-14 mb-0">{t("mer.landing.omnichannel")}</h6>
                              <p className="text-muted fs-12 mb-0">
                                
                                {t("mer.landing.storeFacebookMarketplaces")}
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
                              <h6 className="fs-14 mb-0">{t("mer.landing.accountingPayables")}</h6>
                              <p className="text-muted fs-12 mb-0">
                                
                                {t("mer.landing.clearCashFlowReconciliation")}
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
                              <h6 className="fs-14 mb-0">{t("mer.landing.reportsAi")}</h6>
                              <p className="text-muted fs-12 mb-0">
                                
                                {t("mer.landing.realProfitPerOrder")}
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
                            
                            {t("mer.landing.backendRestApiCompleted")}
                          </span>
                        </div>
                        <div className="d-flex align-items-center">
                          <i className="ri-check-fill text-success fs-18 me-2"></i>
                          <span className="fs-14">
                            
                            {t("mer.landing.adminInterfaceCompleted")}
                          </span>
                        </div>
                        <div className="d-flex align-items-center">
                          <i className="ri-time-line text-warning fs-18 me-2"></i>
                          <span className="fs-14">
                            
                            {t("mer.landing.testingFinishingForLaunch")}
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
                  
                  {t("mer.landing.oneSystemForAllSalesOperations")}
                </h1>
                <p className="text-muted">
                  
                  {t("mer.landing.fromTheSalesCounterToTheWarehouse")}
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
                  <h5 className="fs-18">{t("mer.landing.salesPos")}</h5>
                  <p className="text-muted my-3 ff-secondary">
                    
                    {t("mer.landing.fastCheckoutAtTheCounterInvoicePrinting")}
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
                  <h5 className="fs-18">{t("mer.landing.inventoryProducts")}</h5>
                  <p className="text-muted my-3 ff-secondary">
                    
                    {t("mer.landing.manageStockBarcodesExpiryDatesAndMultiple")}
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
                  <h5 className="fs-18">{t("mer.landing.customersCrm")}</h5>
                  <p className="text-muted my-3 ff-secondary">
                    
                    {t("mer.landing.customerProfilesRewardPointsMemberTiersAnd")}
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
                  <h5 className="fs-18">{t("mer.landing.omnichannelMarketplaces")}</h5>
                  <p className="text-muted my-3 ff-secondary">
                    
                    {t("mer.landing.syncOrdersFromTheStoreFacebookZalo")}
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
                  <h5 className="fs-18">{t("mer.landing.accountingPayables")}</h5>
                  <p className="text-muted my-3 ff-secondary">
                    
                    {t("mer.landing.cashInOutSupplierCustomerPayablesAnd")}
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
                  <h5 className="fs-18">{t("mer.landing.reportsAi")}</h5>
                  <p className="text-muted my-3 ff-secondary">
                    
                    {t("mer.landing.revenueAndProfitLossPerOrderAnd")}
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
                  alt={t("mer.landing.merAllInOne")}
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
                  
                  {t("mer.landing.allInOneNoPatchworkOfMany")}
                </h3>
                <p className="mb-4 ff-secondary fs-16">
                  
                  {t("mer.landing.salesInventoryAndCustomerDataFlowIn")}
                </p>

                <div className="row pt-3">
                  <div className="col-3">
                    <div className="text-center">
                      <h4>40+</h4>
                      <p>{t("mer.landing.businessModules")}</p>
                    </div>
                  </div>
                  <div className="col-3">
                    <div className="text-center">
                      <h4>800+</h4>
                      <p>{t("mer.landing.restApiEndpoints")}</p>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="text-center">
                      <h4>01</h4>
                      <p>{t("mer.landing.unifiedPlatform")}</p>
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
                  
                  {t("mer.landing.yourStoreDeservesAUnifiedSystem")}
                </h4>
              </div>
            </div>
            {/* end col */}
            <div className="col-sm-auto">
              <div>
                <Link href="#contact" className="btn bg-gradient btn-danger">
                  <i className="ri-mail-line align-middle me-1"></i>  {t("mer.landing.getLaunchNotifications")}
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
                <h5 className="fs-12 text-uppercase text-success">{t("mer.landing.scale")}</h5>
                <h4 className="mb-3">{t("mer.landing.fromASmallStoreToAWhole")}</h4>
                <p className="mb-4 ff-secondary">
                  
                  {t("mer.landing.merGrowsWithYourStoreStartWith")}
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
                          <h5 className="fs-14 mb-0">{t("mer.landing.retailPos")}</h5>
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
                          <h5 className="fs-14 mb-0">{t("mer.landing.chainsFranchising")}</h5>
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
                          <h5 className="fs-14 mb-0">{t("mer.landing.onlineOmnichannel")}</h5>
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
                          <h5 className="fs-14 mb-0">{t("mer.landing.fBServices")}</h5>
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
                          <h5 className="fs-14 mb-0">{t("mer.landing.manufacturingWarehousing")}</h5>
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
                          <h5 className="fs-14 mb-0">{t("mer.landing.b2bDealers")}</h5>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <Link href="#services" className="btn btn-primary">
                    
                    {t("mer.landing.viewFeatures")}{" "}
                    <i className="ri-arrow-right-line align-middle ms-1"></i>
                  </Link>
                </div>
              </div>
            </div>
            <div className="col-lg-6 col-sm-7 col-10 ms-auto order-1 order-lg-2">
              <div>
                <Image
                  src="/images/landing/features/img-2.png"
                  alt={t("mer.landing.merFromOneStoreToAWhole")}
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
                  alt={t("mer.landing.merGrowWithoutChangingSoftware")}
                  height="300"
                  width="500"
                />
              </div>
            </div>
            <div className="col-lg-6">
              <div className="text-muted ps-lg-5">
                <h5 className="fs-12 text-uppercase text-success">{t("mer.landing.platform")}</h5>
                <h4 className="mb-3">{t("mer.landing.growWithoutChangingSoftware")}</h4>
                <p className="mb-4">
                  
                  {t("mer.landing.aSingleDataSourceForEveryModule")}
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
                        
                        {t("mer.landing.unifiedDataNoRepeatedEntry")}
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
                      <p className="mb-0">{t("mer.landing.permissionsByRoleBranch")}</p>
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
                        
                        {t("mer.landing.automaticBackupsNoLostData")}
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
                      <p className="mb-0">{t("mer.landing.continuousFeatureUpdates")}</p>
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
                <h3 className="mb-3 fw-semibold">{t("mer.landing.launchRoadmap")}</h3>
                <p className="text-muted mb-4 ff-secondary">
                  
                  {t("mer.landing.merIsInTheFinalFinishingStage")}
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

                <h5>{t("mer.landing.underConstruction")}</h5>
                <p className="text-muted ff-secondary">
                  
                  {t("mer.landing.completingTheSalesInventoryCrmAccountingModules")}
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

                <h5>{t("mer.landing.testingPackaging")}</h5>
                <p className="text-muted ff-secondary">
                  
                  {t("mer.landing.trialRunsWithRealDataSecurityChecks")}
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

                <h5>{t("mer.landing.officialLaunch")}</h5>
                <p className="text-muted ff-secondary">
                  
                  {t("mer.landing.openRegistrationForTheFirstStoresWith")}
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
                <h3 className="mb-3 fw-semibold">{t("mer.landing.frequentlyAskedQuestions")}</h3>
                <p className="text-muted mb-4 ff-secondary">
                  
                  {t("mer.landing.ifYouCannotFindTheAnswerYou")}
                </p>

                <div className="hstack gap-2 justify-content-center">
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="btn btn-primary btn-label rounded-pill"
                  >
                    <i className="ri-mail-line label-icon align-middle rounded-pill fs-16 me-2"></i>{" "}
                    
                    {t("mer.landing.emailUs")}
                  </a>
                  <Link
                    href="#contact"
                    className="btn btn-danger btn-label rounded-pill"
                  >
                    <i className="ri-notification-3-line label-icon align-middle rounded-pill fs-16 me-2"></i>{" "}
                    
                    {t("mer.landing.getNotified")}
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
                  <h5 className="mb-0 fw-semibold">{t("mer.landing.aboutMerTheLaunch")}</h5>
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
                      
                      {t("mer.landing.whatIsMer")}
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
                      
                      {t("mer.landing.merIsAnAllInOneSales")}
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
                      
                      {t("mer.landing.whenDoesMerLaunch")}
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
                      
                      {t("mer.landing.theSystemIsInTheFinalFinishing")}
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
                      
                      {t("mer.landing.whichBusinessModelsIsMerFor")}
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
                      
                      {t("mer.landing.fromSingleStoresAndMultiBranchChains")}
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
                      
                      {t("mer.landing.howCanITryItEarly")}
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
                      
                      {t("mer.landing.sendAnEmailTo")} {CONTACT_EMAIL}  {t("mer.landing.withYourStoreInformationTheMerTeam")}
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
                <h3 className="mb-3 fw-semibold">{t("mer.landing.contactTheMerTeam")}</h3>
                <p className="text-muted mb-4 ff-secondary">
                  
                  {t("mer.landing.leaveYourDetailsToBeNotifiedAs")}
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
                    
                    {t("mer.landing.adminPortal")}
                  </h5>
                  <div className="ff-secondary fw-semibold">
                    <a href={ADMIN_URL} target="_blank" rel="noreferrer">
                      admin.mercms.shop
                    </a>
                  </div>
                </div>
                <div className="mt-4">
                  <h5 className="fs-13 text-muted text-uppercase">
                    
                    {t("mer.landing.documentation")}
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
                          
                          {t("mer.landing.fullName")}
                        </label>
                        <input
                          name="name"
                          id="name"
                          type="text"
                          className="form-control bg-light border-light"
                          placeholder={t("mer.landing.yourFullName")}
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
                          placeholder={t("mer.landing.yourEmail")}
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
                          
                          {t("mer.landing.title")}
                        </label>
                        <input
                          type="text"
                          className="form-control bg-light border-light"
                          id="subject"
                          name="subject"
                          placeholder={t("mer.landing.subject")}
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
                          
                          {t("mer.landing.content")}
                        </label>
                        <textarea
                          name="comments"
                          id="comments"
                          rows={3}
                          className="form-control bg-light border-light"
                          placeholder={t("mer.landing.messageContent")}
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
                        
                        {t("mer.landing.sendMessage")}
                      </button>
                    </div>
                  </div>
                  {noticeSent && (
                    <div className="alert alert-success mt-3" role="alert">
                      
                      {t("mer.landing.yourEmailAppIsBeingOpenedTo")}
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
                    alt={t("mer.landing.merSalesManagementAllInOne")}
                    height="38"
                  />
                </div>
                <div className="mt-4 fs-13">
                  <p>{t("mer.landing.salesManagementAllInOne")}</p>
                  <p className="ff-secondary">
                    
                    {t("mer.landing.aUnifiedManagementSystemForVietnameseRetail")}
                  </p>
                </div>
              </div>
            </div>

            <div className="col-lg-7 ms-lg-auto">
              <div className="row">
                <div className="col-sm-4 mt-4">
                  <h5 className="text-white mb-0">{t("mer.landing.feature")}</h5>
                  <div className="text-muted mt-3">
                    <ul className="list-unstyled ff-secondary footer-list">
                      <li>
                        <Link href="#services">{t("mer.landing.salesPos")}</Link>
                      </li>
                      <li>
                        <Link href="#services">{t("mer.landing.inventoryProducts")}</Link>
                      </li>
                      <li>
                        <Link href="#services">{t("mer.landing.customersCrm")}</Link>
                      </li>
                      <li>
                        <Link href="#services">{t("mer.landing.omnichannelMarketplaces")}</Link>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="col-sm-4 mt-4">
                  <h5 className="text-white mb-0">{t("mer.landing.system")}</h5>
                  <div className="text-muted mt-3">
                    <ul className="list-unstyled ff-secondary footer-list">
                      <li>
                        <a href={ADMIN_URL} target="_blank" rel="noreferrer">
                          
                          {t("mer.landing.adminPortalf95d")}
                        </a>
                      </li>
                      <li>
                        <a href={DOCS_URL} target="_blank" rel="noreferrer">
                          
                          {t("mer.landing.documentationec70")}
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
                  <h5 className="text-white mb-0">{t("mer.landing.support")}</h5>
                  <div className="text-muted mt-3">
                    <ul className="list-unstyled ff-secondary footer-list">
                      <li>
                        <Link href="#faqs">{t("mer.landing.frequentlyAskedQuestions")}</Link>
                      </li>
                      <li>
                        <Link href="#contact">{t("mer.landing.contact")}</Link>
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
                  {new Date().getFullYear()}  {t("mer.landing.merSalesManagementAllInOnea772")}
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
                    <a href={ADMIN_URL} className="avatar-xs d-block" aria-label={t("mer.landing.adminPortalf95d")}>
                      <div className="avatar-title rounded-circle">
                        <i className="ri-admin-line"></i>
                      </div>
                    </a>
                  </li>
                  <li className="list-inline-item">
                    <a href={DOCS_URL} className="avatar-xs d-block" aria-label={t("mer.landing.documentationec70")}>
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
