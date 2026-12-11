"use client";

import React from "react";
import PlatformCrudView from "./PlatformCrudView";
import { extensionSdkSections } from "./configs";

// System extensions (extension-sdk): dedicated Velzon screens (dashboard KPI + CRUD) over the real
// backend surface, configured in ./configs.tsx.
export default function ExtensionSdkSection({ section }: { section: string }) {
  if (section === "plugins") return <PlatformCrudView config={extensionSdkSections["plugins"]} />;
  if (section === "installed") return <PlatformCrudView config={extensionSdkSections["installed"]} />;
  if (section === "hooks") return <PlatformCrudView config={extensionSdkSections["hooks"]} />;
  if (section === "policy") return <PlatformCrudView config={extensionSdkSections["policy"]} />;
  if (section === "admin-extensions") return <PlatformCrudView config={extensionSdkSections["admin-extensions"]} />;
  return <PlatformCrudView config={extensionSdkSections["plugins"]} />;
}
