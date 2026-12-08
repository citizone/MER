import React from "react";
import { notFound } from "next/navigation";
import InventorySection from "@/components/mer/inventory/InventorySection";
import ModulePlaceholder from "@/components/mer/ModulePlaceholder";
import { findSubmenu } from "@/config/module-menus";

// One dynamic route serves every module submenu:
//   /modules/<module-slug>/<submenu-id>
// Modules with dedicated screens (reference: catalog-inventory) render
// them here; every other submenu renders the honest endpoint-map
// placeholder until its frontend wave lands.
export default async function ModuleSectionPage({
  params,
}: {
  params: Promise<{ module: string; section: string }>;
}) {
  const { module: slug, section } = await params;
  const found = findSubmenu(slug, section);
  if (!found) notFound();

  if (slug === "catalog-inventory") {
    return <InventorySection section={section} />;
  }
  return (
    <ModulePlaceholder module={found.module} submenu={found.submenu} />
  );
}
