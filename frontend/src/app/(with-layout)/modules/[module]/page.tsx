import React from "react";
import { notFound } from "next/navigation";
import ModuleOverview from "@/components/mer/ModuleOverview";
import { findModuleMenu } from "@/config/module-menus";

// Module landing page: /modules/<module-slug> — the submenu map of the
// module grouped by kind, generated from the backend route inventory.
export default async function ModuleIndexPage({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module: slug } = await params;
  const menu = findModuleMenu(slug);
  if (!menu) notFound();
  return <ModuleOverview module={menu} />;
}
