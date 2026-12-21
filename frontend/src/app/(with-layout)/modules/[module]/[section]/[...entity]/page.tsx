"use client";

import React, { use } from "react";
import { notFound } from "next/navigation";
import { ModuleSectionRenderer } from "@/components/mer/ModuleSectionRenderer";
import { parseEntitySegments } from "@/components/mer/shared/EntityPage";

// Entity route (no-popup standard 2026-12-21):
//   /modules/<module>/<section>/new
//   /modules/<module>/<section>/<id>[/edit|/delete|/duplicate|/action]
// Renders the same section as the list route; EntityPage reopens the
// exact form/detail/delete page from the URL + stored intent, with
// related-module data loaded in-page. Unknown entity shapes 404.
// Client component because parseEntitySegments lives in the EntityPage
// client module.
export default function ModuleEntityPage({
  params,
}: {
  params: Promise<{ module: string; section: string; entity: string[] }>;
}) {
  const { module: slug, section, entity } = use(params);
  if (!parseEntitySegments(entity)) notFound();
  return <ModuleSectionRenderer slug={slug} section={section} />;
}
