"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { headlessApiSections } from "./configs";

// Website connections (headless-api): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function HeadlessApiSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "keys") return <PlatformCrudView config={headlessApiSections()["keys"]} />;
  return <PlatformCrudView config={headlessApiSections()["keys"]} />;
}
