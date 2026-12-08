import React from "react";
import { notFound } from "next/navigation";
import InventorySection from "@/components/mer/inventory/InventorySection";
import PosSection from "@/components/mer/pos/PosSection";
import CrmSection from "@/components/mer/crm/CrmSection";
import OmnichannelSection from "@/components/mer/omnichannel/OmnichannelSection";
import SocialSection from "@/components/mer/social/SocialSection";
import AccountingSection from "@/components/mer/accounting/AccountingSection";
import FinanceSection from "@/components/mer/finance/FinanceSection";
import CompaniesSection from "@/components/mer/companies/CompaniesSection";
import PurchasingSection from "@/components/mer/purchasing/PurchasingSection";
import WarehouseSection from "@/components/mer/warehouse/WarehouseSection";
import DeliverySection from "@/components/mer/delivery/DeliverySection";
import LogisticsSection from "@/components/mer/logistics/LogisticsSection";
import SupplierPortalSection from "@/components/mer/supplierPortal/SupplierPortalSection";
import ModulePlaceholder from "@/components/mer/ModulePlaceholder";
import { findSubmenu } from "@/config/module-menus";

// One dynamic route serves every module submenu:
//   /modules/<module-slug>/<submenu-id>
// Modules with dedicated screens (reference: catalog-inventory; sales
// core in Phase 2; finance + supply in Phase 3) render them here;
// every other submenu renders the honest endpoint-map placeholder
// until its frontend wave lands.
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
  if (slug === "pos-sales") {
    return <PosSection section={section} />;
  }
  if (slug === "customer-crm") {
    return <CrmSection section={section} />;
  }
  if (slug === "omnichannel") {
    return <OmnichannelSection section={section} />;
  }
  if (slug === "social-live-commerce") {
    return <SocialSection section={section} />;
  }
  if (slug === "accounting") {
    return <AccountingSection section={section} />;
  }
  if (slug === "finance-receivables") {
    return <FinanceSection section={section} />;
  }
  if (slug === "multi-company") {
    return <CompaniesSection section={section} />;
  }
  if (slug === "purchasing") {
    return <PurchasingSection section={section} />;
  }
  if (slug === "advanced-warehouse") {
    return <WarehouseSection section={section} />;
  }
  if (slug === "delivery-cod") {
    return <DeliverySection section={section} />;
  }
  if (slug === "logistics-fulfilment") {
    return <LogisticsSection section={section} />;
  }
  if (slug === "supplier-portal") {
    return <SupplierPortalSection section={section} />;
  }
  return (
    <ModulePlaceholder module={found.module} submenu={found.submenu} />
  );
}
