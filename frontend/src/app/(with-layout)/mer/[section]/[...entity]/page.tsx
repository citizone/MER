import { notFound } from "next/navigation";
import { MerSectionRenderer } from "@/components/mer/MerSectionRenderer";
import { parseEntitySegments } from "@/components/mer/shared/entityRoute";

// Legacy entity route (no-popup standard 2026-12-21):
//   /mer/<section>/new | /mer/<section>/<id>[/edit|/delete|…]
// Redirects to the same entity page under the real module section
// (/modules/<slug>/<section>/…); unknown entity shapes 404.
export default async function MerEntityPage({
  params,
}: {
  params: Promise<{ section: string; entity: string[] }>;
}) {
  const { section, entity } = await params;
  if (!parseEntitySegments(entity)) notFound();
  return <MerSectionRenderer section={section} entity={entity} />;
}
