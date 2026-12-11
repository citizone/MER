"use client";

import React from "react";
import PlatformCrudView from "./PlatformCrudView";
import { contentCmsSections } from "./configs";

// CMS content management (content-cms): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function ContentCmsSection({ section }: { section: string }) {
  if (section === "types") return <PlatformCrudView config={contentCmsSections["types"]} />;
  if (section === "entries") return <PlatformCrudView config={contentCmsSections["entries"]} />;
  return <PlatformCrudView config={contentCmsSections["types"]} />;
}
