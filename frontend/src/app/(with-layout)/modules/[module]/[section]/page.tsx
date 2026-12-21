import React from "react";
import { ModuleSectionRenderer } from "@/components/mer/ModuleSectionRenderer";

// One dynamic route serves every module submenu:
//   /modules/<module-slug>/<submenu-id>
// Entity actions live on the sibling [...entity] route (full pages,
// never popups) and render this same section.
export default async function ModuleSectionPage({
  params,
}: {
  params: Promise<{ module: string; section: string }>;
}) {
  const { module: slug, section } = await params;
  return <ModuleSectionRenderer slug={slug} section={section} />;
}
