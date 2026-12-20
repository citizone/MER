"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import { RelatedActions } from "@/components/mer/shared";
import PlatformCrudView from "./PlatformCrudView";
import { classifiedsSections } from "./configs";

// Classified ads (classifieds): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx. CATALOG-FIX-2012:
// Market category/seller/order cross-links ride above every screen.
export default function ClassifiedsSection({ section }: { section: string }) {
  const { t } = useTranslation();
  const config =
    classifiedsSections()[section] ?? classifiedsSections()["listings"];
  return (
    <React.Fragment>
      <div className="page-content pb-0">
        <div className="container-fluid">
          <RelatedActions
            actions={[
              {
                label: t("mer.shared.classifieds"),
                href: "/modules/classifieds/listings",
                icon: "ri-megaphone-line",
              },
              {
                label: t("mer.catalog.categories"),
                href: "/modules/classifieds/categories",
                icon: "ri-folder-line",
              },
              {
                label: t("mer.shared.inbox"),
                href: "/modules/mer-platform/inbox",
                icon: "ri-inbox-line",
              },
              {
                label: t("mer.shared.orders"),
                href: "/modules/commerce-orders/orders",
                icon: "ri-shopping-bag-line",
              },
              {
                label: "MER Market",
                href: "https://mercms.shop/mer-market/rao-vat",
                icon: "ri-external-link-line",
                external: true,
              },
            ]}
          />
        </div>
      </div>
      <PlatformCrudView config={config} />
    </React.Fragment>
  );
}
