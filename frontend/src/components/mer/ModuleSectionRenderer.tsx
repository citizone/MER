import React from "react";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { isSectionHandled } from "@/config/section-coverage";
import { findSubmenu } from "@/config/module-menus";
// Admin performance (MER-017): every dedicated module screen is a
// lazy chunk. Statically importing all ~65 sections here put every
// module (5.0 MB of source) into the single /modules/[module]/[section]
// route bundle, so opening one list downloaded the whole ERP. With
// next/dynamic each slug loads only its own section chunk (still
// server-rendered on first paint; the spinner only shows on client
// navigation while the chunk streams in). Guarded by
// tests/contract/admin-bundle-budget.test.ts.
const SectionLoading = () => (
  <div className="text-center py-5" role="status" aria-busy="true">
    <div className="spinner-border text-primary" />
  </div>
);
const lazySection = <P extends object>(
  load: () => Promise<{ default: React.ComponentType<P> }>
) => dynamic(load, { loading: SectionLoading });

const InventorySection = lazySection(() => import("@/components/mer/inventory/InventorySection"));
const PosSection = lazySection(() => import("@/components/mer/pos/PosSection"));
const CrmSection = lazySection(() => import("@/components/mer/crm/CrmSection"));
const OmnichannelSection = lazySection(() => import("@/components/mer/omnichannel/OmnichannelSection"));
const MultivendorSection = lazySection(() => import("@/components/mer/multivendor/MultivendorSection"));
const SocialSection = lazySection(() => import("@/components/mer/social/SocialSection"));
const AccountingSection = lazySection(() => import("@/components/mer/accounting/AccountingSection"));
const FinanceSection = lazySection(() => import("@/components/mer/finance/FinanceSection"));
const CompaniesSection = lazySection(() => import("@/components/mer/companies/CompaniesSection"));
const PurchasingSection = lazySection(() => import("@/components/mer/purchasing/PurchasingSection"));
const WarehouseSection = lazySection(() => import("@/components/mer/warehouse/WarehouseSection"));
const DeliverySection = lazySection(() => import("@/components/mer/delivery/DeliverySection"));
const LogisticsSection = lazySection(() => import("@/components/mer/logistics/LogisticsSection"));
const SupplierPortalSection = lazySection(() => import("@/components/mer/supplierPortal/SupplierPortalSection"));
const PimSection = lazySection(() => import("@/components/mer/pim/PimSection"));
const HrmSection = lazySection(() => import("@/components/mer/hrm/HrmSection"));
const PerformanceSection = lazySection(() => import("@/components/mer/performance/PerformanceSection"));
const ProjectsSection = lazySection(() => import("@/components/mer/projects/ProjectsSection"));
const DocumentsSection = lazySection(() => import("@/components/mer/documents/DocumentsSection"));
const B2bSection = lazySection(() => import("@/components/mer/b2b/B2bSection"));
const ServicesSection = lazySection(() => import("@/components/mer/services/ServicesSection"));
const FnbSection = lazySection(() => import("@/components/mer/fnb/FnbSection"));
const ManufacturingSection = lazySection(() => import("@/components/mer/manufacturing/ManufacturingSection"));
const AssetsSection = lazySection(() => import("@/components/mer/assets/AssetsSection"));
const IndustryPacksSection = lazySection(() => import("@/components/mer/industryPacks/IndustryPacksSection"));
const MarketingSection = lazySection(() => import("@/components/mer/marketing/MarketingSection"));
const SupportSection = lazySection(() => import("@/components/mer/support/SupportSection"));
const IntegrationsSection = lazySection(() => import("@/components/mer/integrations/IntegrationsSection"));
const CatalogSection = lazySection(() => import("@/components/mer/catalog/CatalogSection"));
const ProductSeoSection = lazySection(() => import("@/components/mer/productSeo/ProductSeoSection"));
const UsersSection = lazySection(() => import("@/components/mer/users/UsersSection"));
const AuditSection = lazySection(() => import("@/components/mer/audit/AuditSection"));
const AutomationSection = lazySection(() => import("@/components/mer/automation/AutomationSection"));
const ReportingSection = lazySection(() => import("@/components/mer/reporting/ReportingSection"));
const BiSection = lazySection(() => import("@/components/mer/bi/BiSection"));
const OkrSection = lazySection(() => import("@/components/mer/okr/OkrSection"));
const ExecutiveSection = lazySection(() => import("@/components/mer/executive/ExecutiveSection"));
const ReleaseSection = lazySection(() => import("@/components/mer/release/ReleaseSection"));
const AiSection = lazySection(() => import("@/components/mer/ai/AiSection"));
const SelfServiceSection = lazySection(() => import("@/components/mer/selfService/SelfServiceSection"));
const TradeInSection = lazySection(() => import("@/components/mer/tradeIn/TradeInSection"));
const PlatformAdminSection = lazySection(() => import("@/components/mer/platformAdmin/PlatformAdminSection"));
const PlatformSeoSection = lazySection(() => import("@/components/mer/platformSeo/PlatformSeoSection"));
const OperationsSection = lazySection(() => import("@/components/mer/operations/OperationsSection"));
const GrowthAiSection = lazySection(() => import("@/components/mer/growthAi/GrowthAiSection"));
const PlatformCoreSection = lazySection(() => import("@/components/mer/platform/PlatformCoreSection"));
const SiteBuilderSection = lazySection(() => import("@/components/mer/platform/SiteBuilderSection"));
const ContentCmsSection = lazySection(() => import("@/components/mer/platform/ContentCmsSection"));
const MerPlatformSection = lazySection(() => import("@/components/mer/platform/MerPlatformSection"));
const WebsitePacksSection = lazySection(() => import("@/components/mer/platform/WebsitePacksSection"));
const CustomizationEngineSection = lazySection(() => import("@/components/mer/platform/CustomizationEngineSection"));
const HeadlessApiSection = lazySection(() => import("@/components/mer/platform/HeadlessApiSection"));
const ExtensionSdkSection = lazySection(() => import("@/components/mer/platform/ExtensionSdkSection"));
const CustomerDeliverySection = lazySection(() => import("@/components/mer/platform/CustomerDeliverySection"));
const DataMigrationSection = lazySection(() => import("@/components/mer/platform/DataMigrationSection"));
const FrontendDeliveryKitSection = lazySection(() => import("@/components/mer/platform/FrontendDeliveryKitSection"));
const ProductInsightsSection = lazySection(() => import("@/components/mer/platform/ProductInsightsSection"));
const SiteOperationsSection = lazySection(() => import("@/components/mer/platform/SiteOperationsSection"));
const MediaPublishingSection = lazySection(() => import("@/components/mer/platform/MediaPublishingSection"));
const RealEstateSection = lazySection(() => import("@/components/mer/platform/RealEstateSection"));
const ClassifiedsSection = lazySection(() => import("@/components/mer/platform/ClassifiedsSection"));
const PaymentsSection = lazySection(() => import("@/components/mer/payments/PaymentsSection"));
const NotificationsSection = lazySection(() => import("@/components/mer/notifications/NotificationsSection"));
const CommerceSection = lazySection(() => import("@/components/mer/commerce/CommerceSection"));
const GenericSectionView = lazySection(() => import("@/components/mer/GenericSectionView"));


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
