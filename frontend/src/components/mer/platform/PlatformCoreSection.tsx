"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import SettingsSection from "./SettingsSection";
import { platformCoreSections } from "./configs";
import {
  PackageSection,
  SolutionComposerSection,
} from "./EntitlementsComposerSection";

// Platform core (platform-core): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function PlatformCoreSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "settings") return <SettingsSection />;
  if (section === "entitlements") return <PackageSection />;
  if (section === "solution-composer") return <SolutionComposerSection />;
  if (section === "modules") return <PlatformCrudView config={platformCoreSections()["modules"]} />;
  if (section === "site-modules") return <PlatformCrudView config={platformCoreSections()["site-modules"]} />;
  if (section === "flags") return <PlatformCrudView config={platformCoreSections()["flags"]} />;
  if (section === "history") return <PlatformCrudView config={platformCoreSections()["history"]} />;
  if (section === "lifecycle") return <PlatformCrudView config={platformCoreSections()["lifecycle"]} />;
  return <PlatformCrudView config={platformCoreSections()["modules"]} />;
}
