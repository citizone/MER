"use client";

import React from "react";
import PlatformCrudView from "./PlatformCrudView";
import { siteBuilderSections } from "./configs";

// Site builder (site-builder): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function SiteBuilderSection({ section }: { section: string }) {
  if (section === "sites") return <PlatformCrudView config={siteBuilderSections["sites"]} />;
  return <PlatformCrudView config={siteBuilderSections["sites"]} />;
}
