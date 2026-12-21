"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { websitePacksSections } from "./configs";

// Website packages (website-packs): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function WebsitePacksSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "blueprints") return <PlatformCrudView config={websitePacksSections()["blueprints"]} />;
  if (section === "provision") return <PlatformCrudView config={websitePacksSections()["provision"]} />;
  return <PlatformCrudView config={websitePacksSections()["blueprints"]} />;
}
