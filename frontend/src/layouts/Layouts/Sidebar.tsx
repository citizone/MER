"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import SimpleBar from "simplebar-react";

//import logo — MER brand assets (FE-01): store badge + wordmark SVGs
const logoSm = "/images/mer-badge.svg";
const logoDark = "/images/mer-logo-dark.svg";
const logoLight = "/images/mer-logo-light.svg";

//Import Components
import VerticalLayout from "./VerticalLayouts";
import TwoColumnLayout from "./TwoColumnLayout";
import {
  Container,
  DropdownMenu,
  DropdownToggle,
  UncontrolledDropdown,
} from "reactstrap";
import HorizontalLayout from "./HorizontalLayout";
import { getStoredSession } from "@/lib/mer/api";
import { useTranslation } from "react-i18next";

const Sidebar = ({ layoutType }: any) => {
  const { t } = useTranslation();
  // Real signed-in user from the stored MER session (no template demo
  // profile). Falls back to a neutral label before hydration.
  const [sessionUser, setSessionUser] = useState<{
    displayName?: string;
    email?: string;
  } | null>(null);
  useEffect(() => {
    const session = getStoredSession();
    if (session) {
      setSessionUser({
        displayName: session.displayName,
        email: session.email,
      });
    }
  }, []);
  const userName =
    sessionUser?.displayName || sessionUser?.email || t("mer.shell.merUser");
  const userInitial = userName.trim().charAt(0).toUpperCase() || "M";

  useEffect(() => {
    const verticalOverlay = document.getElementsByClassName("vertical-overlay");
    if (verticalOverlay?.[0]) {
      verticalOverlay[0].addEventListener("click", () => {
        document.body.classList.remove("vertical-sidebar-enable");
      });
    }
  }, []);

  const addEventListenerOnSmHoverMenu = () => {
    const attr = document.documentElement.getAttribute("data-sidebar-size");
    if (attr === "sm-hover") {
      document.documentElement.setAttribute(
        "data-sidebar-size",
        "sm-hover-active"
      );
    } else {
      document.documentElement.setAttribute("data-sidebar-size", "sm-hover");
    }
  };

  return (
    <React.Fragment>
      <div className="app-menu navbar-menu">
        <div className="navbar-brand-box">
          <Link href="/" className="logo logo-dark">
            <span className="logo-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoSm} alt="MER" width={32} height={32} />
            </span>
            <span className="logo-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoDark} alt="MER" width={118} height={32} />
            </span>
          </Link>

          <Link href="/" className="logo logo-light">
            <span className="logo-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoSm} alt="MER" width={32} height={32} />
            </span>
            <span className="logo-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoLight}
                alt="MER"
                width={118}
                height={32}
                style={{ width: "118px", height: "32px" }}
              />
            </span>
          </Link>

          <button
            onClick={addEventListenerOnSmHoverMenu}
            type="button"
            className="btn btn-sm p-0 fs-20 header-item float-end btn-vertical-sm-hover"
            id="vertical-hover"
          >
            <i className="ri-record-circle-line"></i>
          </button>
        </div>

        <UncontrolledDropdown className="sidebar-user m-1 rounded">
          <DropdownToggle
            tag="button"
            type="button"
            className="btn material-shadow-none"
            id="page-header-user-dropdown"
          >
            <span className="d-flex align-items-center gap-2">
              <span
                className="rounded header-profile-user d-inline-flex align-items-center justify-content-center bg-primary-subtle text-primary fw-semibold"
                style={{ width: 40, height: 40 }}
                aria-hidden="true"
              >
                {userInitial}
              </span>
              <span className="text-start">
                <span className="d-block fw-medium sidebar-user-name-text">
                  {userName}
                </span>
                <span className="d-block fs-14 sidebar-user-name-sub-text">
                  <i className="ri ri-circle-fill fs-10 text-success align-baseline"></i>{" "}
                  <span className="align-middle">
                    {sessionUser?.email || t("mer.shell.active")}
                  </span>
                </span>
              </span>
            </span>
          </DropdownToggle>
          <DropdownMenu className="dropdown-menu-end">
            <h6 className="dropdown-header">
              {t("mer.shell.greeting", { name: userName })}
            </h6>
            <a className="dropdown-item" href="/dashboard">
              <i className="mdi mdi-view-dashboard-outline text-muted fs-16 align-middle me-1"></i>{" "}
              <span className="align-middle">{t("mer.shell.overview")}</span>
            </a>
            <a
              className="dropdown-item"
              href="/modules/user-accounts/user-accounts"
            >
              <i className="mdi mdi-account-circle text-muted fs-16 align-middle me-1"></i>{" "}
              <span className="align-middle">
                {t("mer.shell.userAccounts")}
              </span>
            </a>
            <div className="dropdown-divider"></div>
            <a className="dropdown-item" href="/login">
              <i className="mdi mdi-logout text-muted fs-16 align-middle me-1"></i>{" "}
              <span className="align-middle" data-key="t-logout">
                {t("mer.shell.logout")}
              </span>
            </a>
          </DropdownMenu>
        </UncontrolledDropdown>

        {layoutType === "horizontal" ? (
          <div id="scrollbar">
            <Container fluid>
              <div id="two-column-menu"></div>
              <ul className="navbar-nav" id="navbar-nav">
                <HorizontalLayout />
              </ul>
            </Container>
          </div>
        ) : layoutType === "twocolumn" ? (
          <>
            <TwoColumnLayout layoutType={layoutType} />
            <div className="sidebar-background"></div>
          </>
        ) : (
          <>
            <SimpleBar id="scrollbar" className="h-100">
              <Container fluid>
                <div id="two-column-menu"></div>
                <ul className="navbar-nav" id="navbar-nav">
                  <VerticalLayout layoutType={layoutType} />
                </ul>
              </Container>
            </SimpleBar>
            <div className="sidebar-background"></div>
          </>
        )}
      </div>
      <div className="vertical-overlay"></div>
    </React.Fragment>
  );
};

export default Sidebar;
