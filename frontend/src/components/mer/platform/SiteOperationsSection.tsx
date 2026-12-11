"use client";

import React from "react";
import PlatformCrudView from "./PlatformCrudView";
import { siteOperationsSections } from "./configs";

// Website operations (site-operations): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function SiteOperationsSection({ section }: { section: string }) {
  if (section === "operations") return <PlatformCrudView config={siteOperationsSections["operations"]} />;
  if (section === "upgrade-waves") return <PlatformCrudView config={siteOperationsSections["upgrade-waves"]} />;
  if (section === "provision") return <PlatformCrudView config={siteOperationsSections["provision"]} />;
  return <PlatformCrudView config={siteOperationsSections["operations"]} />;
}
