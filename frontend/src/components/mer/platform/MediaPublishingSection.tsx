"use client";

import React from "react";
import PlatformCrudView from "./PlatformCrudView";
import { mediaPublishingSections } from "./configs";

// Xuất bản tin tức (media-publishing): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function MediaPublishingSection({ section }: { section: string }) {
  if (section === "homepage") return <PlatformCrudView config={mediaPublishingSections["homepage"]} />;
  if (section === "categories") return <PlatformCrudView config={mediaPublishingSections["categories"]} />;
  if (section === "breaking") return <PlatformCrudView config={mediaPublishingSections["breaking"]} />;
  if (section === "assignments") return <PlatformCrudView config={mediaPublishingSections["assignments"]} />;
  return <PlatformCrudView config={mediaPublishingSections["homepage"]} />;
}
