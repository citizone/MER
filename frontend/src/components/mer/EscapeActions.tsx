"use client";

import React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";

/**
 * Anti-trap escape actions shared by every admin failure surface
 * (runtime error, 404, no-permission): whatever went wrong, the
 * visitor always has a visible way out — the public home page, the
 * one-touch read-only demo, or Zalo — instead of a lone reload
 * button that can loop on the same failure (the mobile error card
 * guests were stuck on). Full-page anchors for the cross-origin
 * exits so a broken client router cannot trap the click either.
 */
export const MER_HOME_URL = "https://mercms.shop";
export const MER_ZALO_URL = "https://zalo.me/0938788091";

export default function EscapeActions({
  showDashboard = false,
}: {
  showDashboard?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="text-muted mb-3">{t("mer.escape.hint")}</p>
      <div className="d-flex flex-wrap justify-content-center gap-2">
        {showDashboard ? (
          <Link href="/dashboard" className="btn btn-success">
            <i className="mdi mdi-home me-1"></i>
            {t("mer.escape.dashboard")}
          </Link>
        ) : null}
        <a href={MER_HOME_URL} className="btn btn-primary">
          <i className="ri-home-4-line align-bottom me-1"></i>
          {t("mer.escape.home")}
        </a>
        <a href="/login?demo=1" className="btn btn-outline-success">
          <i className="ri-eye-line align-bottom me-1"></i>
          {t("mer.escape.demo")}
        </a>
        <a
          href={MER_ZALO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-light"
        >
          <i className="ri-chat-3-line align-bottom me-1"></i>
          {t("mer.escape.zalo")}
        </a>
      </div>
    </div>
  );
}
