"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { customerDeliverySections } from "./configs";

// Customer Delivery (group I): dedicated Velzon screens (dashboard KPI + CRUD
// detail pages) over the real backend surface, configured in
// ./configs.tsx.
export default function CustomerDeliverySection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "projects") return <PlatformCrudView config={customerDeliverySections()["projects"]} />;
  if (section === "milestones") return <PlatformCrudView config={customerDeliverySections()["milestones"]} />;
  if (section === "handovers") return <PlatformCrudView config={customerDeliverySections()["handovers"]} />;
  return <PlatformCrudView config={customerDeliverySections()["projects"]} />;
}
