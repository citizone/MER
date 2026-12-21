import React from "react";
import ComingSoon from "@/components/mer/ComingSoon";
import { notFound } from "next/navigation";

// Placeholder route for every MER business area (FE-02). The sidebar menu
// (src/layouts/Layouts/LayoutMenuData.tsx) links here; each section gets
// its real screen in FE-05..FE-15 and its REST wiring in the FEA cards.
const TITLES: Record<string, string> = {
  catalog: "mer.sectionTitle.catalog",
  pim: "mer.sectionTitle.pim",
  "product-seo": "mer.sectionTitle.product-seo",
  pos: "mer.sectionTitle.pos",
  "trade-in": "mer.sectionTitle.trade-in",
  orders: "mer.sectionTitle.orders",
  crm: "mer.sectionTitle.crm",
  accounting: "mer.sectionTitle.accounting",
  finance: "mer.sectionTitle.finance",
  purchasing: "mer.sectionTitle.purchasing",
  warehouse: "mer.sectionTitle.warehouse",
  inventory: "mer.sectionTitle.inventory",
  hrm: "mer.sectionTitle.hrm",
  performance: "mer.sectionTitle.performance",
  projects: "mer.sectionTitle.projects",
  approvals: "mer.sectionTitle.approvals",
  omnichannel: "mer.sectionTitle.omnichannel",
  b2b: "mer.sectionTitle.b2b",
  delivery: "mer.sectionTitle.delivery",
  services: "mer.sectionTitle.services",
  fnb: "mer.sectionTitle.fnb",
  manufacturing: "mer.sectionTitle.manufacturing",
  assets: "mer.sectionTitle.assets",
  marketing: "mer.sectionTitle.marketing",
  support: "mer.sectionTitle.support",
  reporting: "mer.sectionTitle.reporting",
  bi: "mer.sectionTitle.bi",
  okr: "mer.sectionTitle.okr",
  executive: "mer.sectionTitle.executive",
  "user-accounts": "mer.sectionTitle.user-accounts",
  audit: "mer.sectionTitle.audit",
  integrations: "mer.sectionTitle.integrations",
  automation: "mer.sectionTitle.automation",
  governance: "mer.sectionTitle.governance",
  "industry-packs": "mer.sectionTitle.industry-packs",
};

/** Shared by /mer/<section> and its [...entity] route (entity pages). */
export function MerSectionRenderer({ section }: { section: string }) {
  const title = TITLES[section];
  // Unknown section: a real 404 with escape actions, not a
  // "coming soon" soft-404 that looks like a working page.
  if (!title) notFound();
  return <ComingSoon title={title} section={section} />;
}
