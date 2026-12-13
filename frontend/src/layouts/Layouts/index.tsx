"use client";

import { useEffect, useState } from "react";

//import Components
import BrandingProvider from "@/components/mer/branding/BrandingProvider";
import Header from "./Header";
import Sidebar from "./Sidebar";
import Footer from "./Footer";
import { ReadOnlyBanner } from "@/components/mer/shared";

//import actions
import {
  changeLayout,
  changeSidebarTheme,
  changeLayoutMode,
  changeLayoutThemeColor,
  changeLayoutTheme,
  changeLayoutWidth,
  changeLayoutPosition,
  changeTopbarTheme,
  changeLeftsidebarSizeType,
  changeLeftsidebarViewType,
  changeSidebarImageType,
  changeSidebarVisibility,
} from "@slices/thunks";

//redux
import { useSelector, useDispatch } from "react-redux";
import { createSelector } from "reselect";

// ─────────────────────────────────────────────────────────────────────────────
// One fixed MER admin theme (2026-12-12): espresso sidebar, cream header
// and content, wood/gold accents — the same palette as the public MER
// Platform frontend (assets/scss/custom.scss). The Velzon theme/layout/
// font-size customizer (floating gear + RightSidebar panel) was removed
// so demo visitors are never confused by theme choices; business
// settings remain in each module's Settings screen. The shell therefore
// pins every layout attribute to the MER defaults on mount, ignoring
// whatever a previous session may have left in the store, and clears
// the old font-size preference. Only the sidebar collapse (hamburger)
// stays interactive.
// ─────────────────────────────────────────────────────────────────────────────
const MER_LAYOUT = {
  layoutType: "vertical",
  leftSidebarType: "dark",
  layoutModeType: "light",
  layoutThemeColorType: "default",
  layoutThemeType: "default",
  layoutWidthType: "lg", // LAYOUT_WIDTH_TYPES.FLUID
  layoutPositionType: "fixed",
  topbarThemeType: "light",
  leftSidebarViewType: "default",
  leftSidebarImageType: "none",
} as const;

const Layout = ({ children }: { children: React.ReactNode }) => {
  const [headerClass, setHeaderClass] = useState("");
  const dispatch = useDispatch<any>();

  const selectLayoutState = (state: any) => state.Layout;
  const selectLayoutProperties = createSelector(selectLayoutState, layout => ({
    leftsidbarSizeType: layout.leftsidbarSizeType,
    sidebarVisibilitytype: layout.sidebarVisibilitytype,
  }));

  const { leftsidbarSizeType, sidebarVisibilitytype } = useSelector(
    selectLayoutProperties
  );

  useEffect(() => {
    window.dispatchEvent(new Event("resize"));
    dispatch(changeLayout(MER_LAYOUT.layoutType));
    dispatch(changeSidebarTheme(MER_LAYOUT.leftSidebarType));
    dispatch(changeLayoutMode(MER_LAYOUT.layoutModeType));
    dispatch(changeLayoutThemeColor(MER_LAYOUT.layoutThemeColorType));
    dispatch(changeLayoutTheme(MER_LAYOUT.layoutThemeType));
    dispatch(changeLayoutWidth(MER_LAYOUT.layoutWidthType));
    dispatch(changeLayoutPosition(MER_LAYOUT.layoutPositionType));
    dispatch(changeTopbarTheme(MER_LAYOUT.topbarThemeType));
    dispatch(changeLeftsidebarViewType(MER_LAYOUT.leftSidebarViewType));
    dispatch(changeSidebarImageType(MER_LAYOUT.leftSidebarImageType));
    // Drop the removed font-size customizer's persisted choice.
    document.documentElement.classList.remove(
      "mer-font-large",
      "mer-font-xlarge"
    );
    try {
      window.localStorage.removeItem("mer-font-size");
    } catch {
      // Storage unavailable (private mode): nothing persisted to clear.
    }
  }, [dispatch]);

  useEffect(() => {
    dispatch(changeLeftsidebarSizeType(leftsidbarSizeType));
    dispatch(changeSidebarVisibility(sidebarVisibilitytype));
  }, [leftsidbarSizeType, sidebarVisibilitytype, dispatch]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollup = document.documentElement.scrollTop;
      if (scrollup > 50) {
        setHeaderClass("topbar-shadow");
      } else {
        setHeaderClass("");
      }
    };

    window.addEventListener("scroll", handleScroll, true);
    return () => window.removeEventListener("scroll", handleScroll, true);
  }, []);

  useEffect(() => {
    const humberIcon = document.querySelector(".hamburger-icon") as HTMLElement;
    if (sidebarVisibilitytype === "show") {
      humberIcon?.classList.remove("open");
    } else {
      humberIcon?.classList.add("open");
    }
  }, [sidebarVisibilitytype]);

  return (
    <BrandingProvider>
      <div id="layout-wrapper">
        <Header headerClass={headerClass} />
        <Sidebar layoutType={MER_LAYOUT.layoutType} />
        <div className="main-content">
          {/* Velzon shell contract: every screen lives inside
              .page-content > .container-fluid, whose top padding clears
              the fixed topbar. Screens that render their own
              .page-content wrapper are neutralised by the nested-reset
              rules in custom.scss, so the offset applies exactly once
              for every module (POS/CRM/inventory/… used to render bare
              fragments and slid under the header, clipping KPI cards). */}
          <div className="page-content">
            <div className="container-fluid">
              <ReadOnlyBanner />
              {children}
            </div>
          </div>
          <Footer />
        </div>
      </div>
    </BrandingProvider>
  );
};

export default Layout;
