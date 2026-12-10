"use client";

import React from "react";
import PlatformCrudView from "./PlatformCrudView";
import { realEstateSections } from "./configs";

// Bất động sản (real-estate): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function RealEstateSection({ section }: { section: string }) {
  if (section === "listings") return <PlatformCrudView config={realEstateSections["listings"]} />;
  if (section === "properties") return <PlatformCrudView config={realEstateSections["properties"]} />;
  if (section === "projects") return <PlatformCrudView config={realEstateSections["projects"]} />;
  if (section === "leads") return <PlatformCrudView config={realEstateSections["leads"]} />;
  return <PlatformCrudView config={realEstateSections["listings"]} />;
}
