"use client";

import React, { use } from "react";
import { notFound } from "next/navigation";
import { MerSectionRenderer } from "@/components/mer/MerSectionRenderer";
import { parseEntitySegments } from "@/components/mer/shared/EntityPage";

// Entity route (no-popup standard 2026-12-21):
//   /mer/<section>/new | /mer/<section>/<id>[/edit|/delete|…]
// Renders the same section as the list route; unknown entity shapes 404.
export default function MerEntityPage({
  params,
}: {
  params: Promise<{ section: string; entity: string[] }>;
}) {
  const { section, entity } = use(params);
  if (!parseEntitySegments(entity)) notFound();
  return <MerSectionRenderer section={section} />;
}
