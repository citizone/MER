"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { frontendDeliveryKitSections } from "./configs";

// Frontend Delivery Kit (group I): dedicated Velzon screens (dashboard KPI + CRUD
// detail pages) over the real backend surface, configured in
// ./configs.tsx.
export default function FrontendDeliveryKitSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "kits") return <PlatformCrudView config={frontendDeliveryKitSections()["kits"]} />;
  if (section === "pages") return <PlatformCrudView config={frontendDeliveryKitSections()["pages"]} />;
  if (section === "components") return <PlatformCrudView config={frontendDeliveryKitSections()["components"]} />;
  return <PlatformCrudView config={frontendDeliveryKitSections()["kits"]} />;
}
