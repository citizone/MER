"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { classifiedsSections } from "./configs";

// Classified ads (classifieds): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function ClassifiedsSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "listings") return <PlatformCrudView config={classifiedsSections()["listings"]} />;
  if (section === "categories") return <PlatformCrudView config={classifiedsSections()["categories"]} />;
  if (section === "reports") return <PlatformCrudView config={classifiedsSections()["reports"]} />;
  if (section === "posters") return <PlatformCrudView config={classifiedsSections()["posters"]} />;
  return <PlatformCrudView config={classifiedsSections()["listings"]} />;
}
