import React from "react";
import { notFound } from "next/navigation";
import InventorySection from "@/components/mer/inventory/InventorySection";
import PosSection from "@/components/mer/pos/PosSection";
import CrmSection from "@/components/mer/crm/CrmSection";
import OmnichannelSection from "@/components/mer/omnichannel/OmnichannelSection";
import MultivendorSection from "@/components/mer/multivendor/MultivendorSection";
import SocialSection from "@/components/mer/social/SocialSection";
import AccountingSection from "@/components/mer/accounting/AccountingSection";
import FinanceSection from "@/components/mer/finance/FinanceSection";
import CompaniesSection from "@/components/mer/companies/CompaniesSection";
import PurchasingSection from "@/components/mer/purchasing/PurchasingSection";
import WarehouseSection from "@/components/mer/warehouse/WarehouseSection";
import DeliverySection from "@/components/mer/delivery/DeliverySection";
import LogisticsSection from "@/components/mer/logistics/LogisticsSection";
import SupplierPortalSection from "@/components/mer/supplierPortal/SupplierPortalSection";
import PimSection from "@/components/mer/pim/PimSection";
import HrmSection from "@/components/mer/hrm/HrmSection";
import PerformanceSection from "@/components/mer/performance/PerformanceSection";
import ProjectsSection from "@/components/mer/projects/ProjectsSection";
import DocumentsSection from "@/components/mer/documents/DocumentsSection";
import B2bSection from "@/components/mer/b2b/B2bSection";
import ServicesSection from "@/components/mer/services/ServicesSection";
import FnbSection from "@/components/mer/fnb/FnbSection";
import ManufacturingSection from "@/components/mer/manufacturing/ManufacturingSection";
import AssetsSection from "@/components/mer/assets/AssetsSection";
import IndustryPacksSection from "@/components/mer/industryPacks/IndustryPacksSection";
import MarketingSection from "@/components/mer/marketing/MarketingSection";
import SupportSection from "@/components/mer/support/SupportSection";
import IntegrationsSection from "@/components/mer/integrations/IntegrationsSection";
import CatalogSection from "@/components/mer/catalog/CatalogSection";
import ProductSeoSection from "@/components/mer/productSeo/ProductSeoSection";
import UsersSection from "@/components/mer/users/UsersSection";
import AuditSection from "@/components/mer/audit/AuditSection";
import AutomationSection from "@/components/mer/automation/AutomationSection";
import ReportingSection from "@/components/mer/reporting/ReportingSection";
import BiSection from "@/components/mer/bi/BiSection";
import OkrSection from "@/components/mer/okr/OkrSection";
import ExecutiveSection from "@/components/mer/executive/ExecutiveSection";
import ReleaseSection from "@/components/mer/release/ReleaseSection";
import AiSection from "@/components/mer/ai/AiSection";
import SelfServiceSection from "@/components/mer/selfService/SelfServiceSection";
import TradeInSection from "@/components/mer/tradeIn/TradeInSection";
import PlatformAdminSection from "@/components/mer/platformAdmin/PlatformAdminSection";
import PlatformSeoSection from "@/components/mer/platformSeo/PlatformSeoSection";
import OperationsSection from "@/components/mer/operations/OperationsSection";
import GrowthAiSection from "@/components/mer/growthAi/GrowthAiSection";
import PlatformCoreSection from "@/components/mer/platform/PlatformCoreSection";
import SiteBuilderSection from "@/components/mer/platform/SiteBuilderSection";
import ContentCmsSection from "@/components/mer/platform/ContentCmsSection";
import MerPlatformSection from "@/components/mer/platform/MerPlatformSection";
import WebsitePacksSection from "@/components/mer/platform/WebsitePacksSection";
import CustomizationEngineSection from "@/components/mer/platform/CustomizationEngineSection";
import HeadlessApiSection from "@/components/mer/platform/HeadlessApiSection";
import ExtensionSdkSection from "@/components/mer/platform/ExtensionSdkSection";
import CustomerDeliverySection from "@/components/mer/platform/CustomerDeliverySection";
import DataMigrationSection from "@/components/mer/platform/DataMigrationSection";
import FrontendDeliveryKitSection from "@/components/mer/platform/FrontendDeliveryKitSection";
import ProductInsightsSection from "@/components/mer/platform/ProductInsightsSection";
import SiteOperationsSection from "@/components/mer/platform/SiteOperationsSection";
import MediaPublishingSection from "@/components/mer/platform/MediaPublishingSection";
import RealEstateSection from "@/components/mer/platform/RealEstateSection";
import ClassifiedsSection from "@/components/mer/platform/ClassifiedsSection";
import PaymentsSection from "@/components/mer/payments/PaymentsSection";
import NotificationsSection from "@/components/mer/notifications/NotificationsSection";
import CommerceSection from "@/components/mer/commerce/CommerceSection";
import GenericSectionView from "@/components/mer/GenericSectionView";
import { isSectionHandled } from "@/config/section-coverage";
import { findSubmenu } from "@/config/module-menus";

// Dispatch for one module submenu screen, shared by the list route
// (/modules/<module>/<section>) and the entity route
// (/modules/<module>/<section>/[...entity] — new/<id>/<id>/edit/delete…,
// no-popup standard 2026-12-21). Both render the same section; the
// entity page shell (EntityPage) reflects/reopens the action from the
// URL + stored intent. Modules with dedicated screens render them here.
// A declared submenu the dedicated screen does not handle
// (section-coverage registry) — or a module without a dedicated screen
// yet — renders GenericSectionView with real API data instead of the
// blank page body the dispatch chains used to produce.
export function ModuleSectionRenderer({
  slug,
  section,
}: {
  slug: string;
  section: string;
}) {
  const found = findSubmenu(slug, section);
  if (!found) notFound();
  if (!isSectionHandled(slug, section)) {
    return (
      <GenericSectionView module={found.module} submenu={found.submenu} />
    );
  }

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
  if (slug === "multivendor") {
    return <MultivendorSection section={section} />;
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
  if (slug === "product-pim") {
    return <PimSection section={section} />;
  }
  if (slug === "hrm-payroll") {
    return <HrmSection section={section} />;
  }
  if (slug === "performance") {
    return <PerformanceSection section={section} />;
  }
  if (slug === "projects-tasks") {
    return <ProjectsSection section={section} />;
  }
  if (slug === "documents-approvals") {
    return <DocumentsSection section={section} />;
  }
  if (slug === "b2b-sales") {
    return <B2bSection section={section} />;
  }
  if (slug === "services-booking") {
    return <ServicesSection section={section} />;
  }
  if (slug === "fnb-kitchen") {
    return <FnbSection section={section} />;
  }
  if (slug === "manufacturing-quality") {
    return <ManufacturingSection section={section} />;
  }
  if (slug === "assets-maintenance") {
    return <AssetsSection section={section} />;
  }
  if (slug === "industry-packs") {
    return <IndustryPacksSection section={section} />;
  }
  if (slug === "marketing-automation") {
    return <MarketingSection section={section} />;
  }
  if (slug === "support-warranty") {
    return <SupportSection section={section} />;
  }
  if (slug === "integrations-invoicing") {
    return <IntegrationsSection section={section} />;
  }
  if (slug === "catalog") {
    return <CatalogSection section={section} />;
  }
  if (slug === "product-seo") {
    return <ProductSeoSection section={section} />;
  }
  if (slug === "user-accounts") {
    return <UsersSection section={section} />;
  }
  if (slug === "audit-activity") {
    return <AuditSection section={section} />;
  }
  if (slug === "automation-api") {
    return <AutomationSection section={section} />;
  }
  if (slug === "reporting-alerts") {
    return <ReportingSection section={section} />;
  }
  if (slug === "bi-budgeting") {
    return <BiSection section={section} />;
  }
  if (slug === "strategy-okr") {
    return <OkrSection section={section} />;
  }
  if (slug === "executive-workspace") {
    return <ExecutiveSection section={section} />;
  }
  if (slug === "release-progress") {
    return <ReleaseSection section={section} />;
  }
  if (slug === "ai-copilot") {
    return <AiSection section={section} />;
  }
  if (slug === "customer-self-service") {
    return <SelfServiceSection section={section} />;
  }
  if (slug === "trade-in") {
    return <TradeInSection section={section} />;
  }
  if (slug === "platform-admin") {
    return <PlatformAdminSection section={section} />;
  }
  if (slug === "platform-seo") {
    return <PlatformSeoSection section={section} />;
  }
  if (slug === "architecture-operations") {
    return <OperationsSection section={section} />;
  }
  if (slug === "growth-ai") {
    return <GrowthAiSection section={section} />;
  }
  if (slug === "platform-core") {
    return <PlatformCoreSection section={section} />;
  }
  if (slug === "site-builder") {
    return <SiteBuilderSection section={section} />;
  }
  if (slug === "content-cms") {
    return <ContentCmsSection section={section} />;
  }
  if (slug === "mer-platform") {
    return <MerPlatformSection section={section} />;
  }
  if (slug === "website-packs") {
    return <WebsitePacksSection section={section} />;
  }
  if (slug === "customization-engine") {
    return <CustomizationEngineSection section={section} />;
  }
  if (slug === "headless-api") {
    return <HeadlessApiSection section={section} />;
  }
  if (slug === "extension-sdk") {
    return <ExtensionSdkSection section={section} />;
  }
  if (slug === "customer-delivery") {
    return <CustomerDeliverySection section={section} />;
  }
  if (slug === "data-migration") {
    return <DataMigrationSection section={section} />;
  }
  if (slug === "frontend-delivery-kit") {
    return <FrontendDeliveryKitSection section={section} />;
  }
  if (slug === "product-insights") {
    return <ProductInsightsSection section={section} />;
  }
  if (slug === "site-operations") {
    return <SiteOperationsSection section={section} />;
  }
  if (slug === "media-publishing") {
    return <MediaPublishingSection section={section} />;
  }
  if (slug === "real-estate") {
    return <RealEstateSection section={section} />;
  }
  if (slug === "classifieds") {
    return <ClassifiedsSection section={section} />;
  }
  if (slug === "payment-gateways") {
    return <PaymentsSection module="payment-gateways" section={section} />;
  }
  if (slug === "wallet-payments") {
    return <PaymentsSection module="wallet-payments" section={section} />;
  }
  if (slug === "bank-qr-payments") {
    return <PaymentsSection module="bank-qr-payments" section={section} />;
  }
  if (slug === "notifications") {
    return <NotificationsSection section={section} />;
  }
  if (slug === "commerce-cart") {
    return <CommerceSection module="commerce-cart" section={section} />;
  }
  if (slug === "commerce-checkout") {
    return <CommerceSection module="commerce-checkout" section={section} />;
  }
  if (slug === "commerce-orders") {
    return <CommerceSection module="commerce-orders" section={section} />;
  }
  if (slug === "commerce-transactions") {
    return <CommerceSection module="commerce-transactions" section={section} />;
  }
  if (slug === "commerce-shipping-tax") {
    return <CommerceSection module="commerce-shipping-tax" section={section} />;
  }
  if (slug === "commerce-promotions") {
    return <CommerceSection module="commerce-promotions" section={section} />;
  }
  if (slug === "commerce-reviews") {
    return <CommerceSection module="commerce-reviews" section={section} />;
  }
  return (
    <GenericSectionView module={found.module} submenu={found.submenu} />
  );
}
