"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { productInsightsSections } from "./configs";

// Product Insights (group I): dedicated Velzon screens (dashboard KPI + CRUD
// detail pages) over the real backend surface, configured in
// ./configs.tsx.
export default function ProductInsightsSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "metrics") return <PlatformCrudView config={productInsightsSections()["metrics"]} />;
  if (section === "snapshots") return <PlatformCrudView config={productInsightsSections()["snapshots"]} />;
  if (section === "insights") return <PlatformCrudView config={productInsightsSections()["insights"]} />;
  return <PlatformCrudView config={productInsightsSections()["metrics"]} />;
}
