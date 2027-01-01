"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { dataMigrationSections } from "./configs";

// Data Migration (group I): dedicated Velzon screens (dashboard KPI + CRUD
// detail pages) over the real backend surface, configured in
// ./configs.tsx.
export default function DataMigrationSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "jobs") return <PlatformCrudView config={dataMigrationSections()["jobs"]} />;
  if (section === "mappings") return <PlatformCrudView config={dataMigrationSections()["mappings"]} />;
  if (section === "runs") return <PlatformCrudView config={dataMigrationSections()["runs"]} />;
  return <PlatformCrudView config={dataMigrationSections()["jobs"]} />;
}
