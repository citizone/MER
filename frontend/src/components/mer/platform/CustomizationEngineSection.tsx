"use client";

import React from "react";
import PlatformCrudView from "./PlatformCrudView";
import { customizationSections } from "./configs";

// Customization engine (customization-engine): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function CustomizationEngineSection({ section }: { section: string }) {
  if (section === "objects") return <PlatformCrudView config={customizationSections["objects"]} />;
  if (section === "fields") return <PlatformCrudView config={customizationSections["fields"]} />;
  if (section === "rules") return <PlatformCrudView config={customizationSections["rules"]} />;
  if (section === "versions") return <PlatformCrudView config={customizationSections["versions"]} />;
  return <PlatformCrudView config={customizationSections["objects"]} />;
}
