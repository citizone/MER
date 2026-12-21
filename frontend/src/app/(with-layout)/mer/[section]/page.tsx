import React from "react";
import { MerSectionRenderer } from "@/components/mer/MerSectionRenderer";

// Placeholder route for every MER business area; entity actions live on
// the sibling [...entity] route (full pages, never popups).
export default async function MerSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  return <MerSectionRenderer section={section} />;
}
