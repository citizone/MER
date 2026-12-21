"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { mediaPublishingSections } from "./configs";

// News publishing (media-publishing): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function MediaPublishingSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "homepage") return <PlatformCrudView config={mediaPublishingSections()["homepage"]} />;
  if (section === "categories") return <PlatformCrudView config={mediaPublishingSections()["categories"]} />;
  if (section === "breaking") return <PlatformCrudView config={mediaPublishingSections()["breaking"]} />;
  if (section === "assignments") return <PlatformCrudView config={mediaPublishingSections()["assignments"]} />;
  return <PlatformCrudView config={mediaPublishingSections()["homepage"]} />;
}
