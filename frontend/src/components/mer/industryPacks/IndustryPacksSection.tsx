"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, Input, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime } from "@/components/mer/shared";
import {
  applyPack, commitImport, comparePacks, getConfiguration, industryPacksOrgId,
  listApplications, listFeatures, listPacks, packTemplates, previewImport,
  setFeature, starterKit, upgradeSuggestions,
  type FeatureToggle, type ImportPreview, type IndustryPack,
  type PackApplication, type PackComparison, type StarterKit,
  type TenantConfiguration, type UpgradeSuggestions,
} from "@/lib/mer/industryPacks";
import {
  ConfirmModal, DetailModal, DetailRows, KpiDashboard, StatusPill, countBy, newestFirst, useLang, type ConfirmState, type Lang,
} from "../documents/bizKit";
import { useTranslation } from "react-i18next";
import i18n from "@/components/Common/data/i18n";
import { matchesSearch } from "@/lib/mer/text";
import { localizeRecordText, normalizeLegacySystemText } from "@/lib/mer/systemLabels";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// StatusPill (bizKit, outside this cluster) still takes {vi,en,color}
// maps; resolve our locale keys into that shape at render time.
const statusPillMap = (
  map: Record<string, { key: string; color: string }>
): Record<string, { vi: string; en: string; color: never }> =>
  Object.fromEntries(
    Object.entries(map).map(([status, entry]) => [
      status,
      { vi: t(entry.key), en: t(entry.key), color: entry.color as never },
    ])
  );

// Industry packs: catalogue, compare, effective configuration, application
// history, starter kit checklist, templates, import preview and per-store
// feature toggles. Module/feature/template slugs are always rendered as
// human business labels — never as technical codes.

const MODULE_LABELS: Record<string, { key: string }> = {
  catalog: { key: "mer.industryPacks.productCatalog" },
  "product-pim": { key: "mer.industryPacks.productInformation" },
  "product-seo": { key: "mer.industryPacks.productSeo" },
  "catalog-inventory": { key: "mer.industryPacks.inventory" },
  purchasing: { key: "mer.industryPacks.purchasing" },
  "advanced-warehouse": { key: "mer.industryPacks.advancedWarehouse" },
  "customer-crm": { key: "mer.industryPacks.customers" },
  "pos-sales": { key: "mer.industryPacks.pointOfSale" },
  omnichannel: { key: "mer.industryPacks.omnichannel" },
  accounting: { key: "mer.industryPacks.accounting" },
  "finance-receivables": { key: "mer.industryPacks.financeReceivables" },
  "integrations-invoicing": { key: "mer.industryPacks.eInvoicing" },
  "marketing-automation": { key: "mer.industryPacks.marketing" },
  "delivery-cod": { key: "mer.industryPacks.deliveryCod" },
  "support-warranty": { key: "mer.industryPacks.supportWarranty" },
  "fnb-kitchen": { key: "mer.industryPacks.fBKitchen" },
  "hrm-payroll": { key: "mer.industryPacks.hrPayroll" },
  "services-booking": { key: "mer.industryPacks.servicesBooking" },
  performance: { key: "mer.industryPacks.performance" },
  "reporting-alerts": { key: "mer.industryPacks.reportsAlerts" },
  "multi-company": { key: "mer.industryPacks.multiCompany" },
  manufacturing: { key: "mer.industryPacks.manufacturing" },
};
const FEATURE_LABELS: Record<string, { key: string }> = {
  "size-color-variants": { key: "mer.industryPacks.sizeColorVariants" },
  "seasonal-clearance": { key: "mer.industryPacks.seasonalClearance" },
  "exchange-15d": { key: "mer.industryPacks.n15DayExchange" },
  "lot-expiry-tracking": { key: "mer.industryPacks.lotExpiryTracking" },
  "expiry-alerts": { key: "mer.industryPacks.expiryAlerts" },
  "prescription-sale": { key: "mer.industryPacks.prescriptionSales" },
  "treatment-packages": { key: "mer.industryPacks.treatmentPackages" },
  "technician-booking": { key: "mer.industryPacks.technicianBooking" },
  "service-commission": { key: "mer.industryPacks.serviceCommission" },
  "project-quotation": { key: "mer.industryPacks.projectQuotation" },
  "contractor-credit": { key: "mer.industryPacks.contractorCredit" },
  "bulky-delivery": { key: "mer.industryPacks.bulkyDelivery" },
  "table-service": { key: "mer.industryPacks.tableService" },
  "kitchen-ticketing": { key: "mer.industryPacks.kitchenTicketing" },
  "recipe-stock": { key: "mer.industryPacks.recipeStockDeduction" },
  "trade-in": { key: "mer.industryPacks.tradeIn" },
  installments: { key: "mer.industryPacks.installments" },
  "serial-warranty": { key: "mer.industryPacks.serialWarranty" },
  "booking-reminders": { key: "mer.industryPacks.bookingReminders" },
  "service-warranty": { key: "mer.industryPacks.serviceWarranty" },
  "bom-costing": { key: "mer.industryPacks.bomCosting" },
  "qc-gate": { key: "mer.industryPacks.qcGate" },
};
const humanize = (slug: string) =>
  slug.replace(/\.json$/, "").replace(/-/g, " ").replace(/^\w/, c => c.toUpperCase());
const moduleLabel = (lang: Lang, slug: string) =>
  MODULE_LABELS[slug] ? t(MODULE_LABELS[slug].key) : humanize(slug);
const featureLabel = (lang: Lang, slug: string) =>
  FEATURE_LABELS[slug] ? t(FEATURE_LABELS[slug].key) : humanize(slug);

const APP_STATUS = {
  applied: { key: "mer.industryPacks.applied", color: "success" as const },
  superseded: { key: "mer.industryPacks.superseded", color: "secondary" as const },
};

function usePacks(lang: Lang) {
  const { t } = useTranslation();
  const orgId = industryPacksOrgId();
  const [packs, setPacks] = useState<IndustryPack[]>([]);
  const [apps, setApps] = useState<PackApplication[]>([]);
  const [config, setConfig] = useState<TenantConfiguration | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [ps, as, cfg] = await Promise.all([
        listPacks(orgId), listApplications(orgId, 1, 100), getConfiguration(orgId),
      ]);
      setPacks(ps);
      setApps(newestFirst(as.items));
      setConfig(cfg);
    } catch (e) {
      setError(errText(e, t("mer.industryPacks.couldNotLoadIndustryPacks")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  const packName = useCallback(
    (code: string) => {
      const pack = packs.find(p => p.code === code);
      return pack ? localizeRecordText(t, pack, "name") : humanize(code);
    }, [packs, t]);
  return { orgId, packs, apps, config, loading, error, load, packName };
}
type PacksData = ReturnType<typeof usePacks>;

function Dashboard({ lang, data }: { lang: Lang; data: PacksData }) {
  const { t } = useTranslation();
  const byIndustry = countBy(data.packs, p => p.industry);
  return (
    <KpiDashboard
      kpis={[
        { label: t("mer.industryPacks.industryPacks"), value: data.packs.length, icon: "ri-apps-line", color: "primary" },
        { label: t("mer.industryPacks.currentlyApplied"),
          value: data.apps.filter(a => a.status === "applied").length, icon: "ri-checkbox-circle-line", color: "success" },
        { label: t("mer.industryPacks.enabledModules"),
          value: data.config?.enabledModules.length ?? 0, icon: "ri-layout-grid-line", color: "info" },
        { label: t("mer.industryPacks.packApplications"), value: data.apps.length, icon: "ri-history-line", color: "warning" },
      ]}
      chartTitle={t("mer.industryPacks.packsByIndustry")}
      chart={[...byIndustry.entries()].map(([k, v]) => ({ label: humanize(k), value: v }))}
    />
  );
}

const ModuleBadges = ({ lang, modules }: { lang: Lang; modules: string[] }) => (
  <div className="d-flex flex-wrap gap-1">
    {modules.map(m => (
      <Badge key={m} color="light" className="text-body">{moduleLabel(lang, m)}</Badge>
    ))}
    {modules.length === 0 && <span className="text-muted">—</span>}
  </div>
);

// ── Catalogue ───────────────────────────────────────────────────────────────
const PacksView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = usePacks(lang);
  const { orgId, packs, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<IndustryPack | null>(null);
  const [kit, setKit] = useState<StarterKit | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = packs.filter(p => matchesSearch(search, localizeRecordText(t, p, "name"), p.industry, localizeRecordText(t, p, "description")));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={t("mer.industryPacks.industryPackCatalogue")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.industryPacks.searchPacks")}
        emptyTitle={t("mer.industryPacks.noIndustryPacksYet")}
        onRowClick={setSelected} rowKey={p => p.code}
        columns={[
          { key: "name", header: t("mer.industryPacks.pack"), render: p => <span className="fw-medium">{localizeRecordText(t, p, "name")}</span> },
          { key: "industry", header: t("mer.industryPacks.industry"), render: p => humanize(p.industry) },
          { key: "modules", header: t("mer.industryPacks.recommendedModules"), render: p => p.recommendedModules.length },
          { key: "desc", header: t("mer.industryPacks.description"), render: p => localizeRecordText(t, p, "description") },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: t("mer.industryPacks.applyThisPack"), icon: "ri-check-line",
                onClick: () => setConfirm({
                  title: t("mer.industryPacks.applyIndustryPack"),
                  message: t("mer.industryPacks.applyingValueEnablesValueRecommendedModulesAnd", { v0: localizeRecordText(t, p, "name"), v1: p.recommendedModules.length }),
                  confirmLabel: t("mer.industryPacks.applyPack"),
                  onConfirm: async () => {
                    await applyPack(orgId, p.code);
                    notifySuccess(t("mer.industryPacks.industryPackApplied"));
                    void load();
                  },
                }) },
              { label: t("mer.industryPacks.n15MinuteStarterKit"), icon: "ri-rocket-line",
                onClick: async () => {
                  try {
                    setKit(await starterKit(orgId, p.code));
                    void load();
                  } catch (e) { notifyError(e); }
                } },
            ]} />
          ) },
        ]}
      />
      <DetailModal isOpen={!!selected} title={selected ? localizeRecordText(t, selected, "name") : ""}
        onClose={() => setSelected(null)} size="lg">
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [t("mer.industryPacks.industry"), humanize(selected.industry)],
              [t("mer.industryPacks.description"), localizeRecordText(t, selected, "description")],
              [t("mer.industryPacks.sampleData"),
                selected.seedDatasets.map(humanize).join(", ") || "—"],
              [t("mer.industryPacks.startingSettings"),
                t("mer.industryPacks.valueSettings", { v0: Object.keys(selected.settings).length })],
            ]} />
            <h6 className="mt-3">{t("mer.industryPacks.recommendedModules")}</h6>
            <ModuleBadges lang={lang} modules={selected.recommendedModules} />
          </React.Fragment>
        )}
      </DetailModal>
      <DetailModal isOpen={!!kit}
        title={t("mer.industryPacks.starterKit")} onClose={() => setKit(null)}>
        {kit && (
          <React.Fragment>
            <p className="text-muted">
              {t("mer.industryPacks.estimatedTotalValueMinutes", { v0: kit.totalEstimatedMinutes })}
            </p>
            <Table responsive className="align-middle">
              <thead><tr>
                <th>{t("mer.industryPacks.setupStep")}</th>
                <th>{t("mer.industryPacks.estimate")}</th>
                <th>{t("mer.industryPacks.status")}</th>
              </tr></thead>
              <tbody>
                {kit.steps.map((s, i) => (
                  <tr key={i}><td>{localizeRecordText(t, s, "title")}</td>
                    <td>{s.estimatedMinutes} {t("mer.industryPacks.min")}</td>
                    <td>{s.done
                      ? <Badge color="success">{t("mer.industryPacks.done")}</Badge>
                      : <Badge color="warning">{t("mer.industryPacks.toDo")}</Badge>}</td></tr>
                ))}
              </tbody>
            </Table>
            <h6>{t("mer.industryPacks.industryFeatures")}</h6>
            <div className="d-flex flex-wrap gap-1 mb-3">
              {kit.features.map(f => (
                <Badge key={f} color="light" className="text-body">{featureLabel(lang, f)}</Badge>
              ))}
              {kit.features.length === 0 && <span className="text-muted">—</span>}
            </div>
            <h6>{t("mer.industryPacks.reportDocumentTemplates")}</h6>
            <p className="mb-0">
              {[...kit.templates.reports, ...kit.templates.documents].map(humanize).join(", ") || "—"}
            </p>
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Compare ─────────────────────────────────────────────────────────────────
const CompareView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = usePacks(lang);
  const { orgId, packs, error, packName } = data;
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [result, setResult] = useState<PackComparison | null>(null);
  const options = packs.map(p => ({ value: p.code, label: localizeRecordText(t, p, "name") }));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.industryPacks.compareIndustryPacks")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: "min(240px, 100%)" }}>
            <label className="form-label">{t("mer.industryPacks.firstPack")}</label>
            <Input type="select" value={a} onChange={e => setA(e.target.value)}>
              <option value="">{t("mer.industryPacks.chooseAPack")}</option>
              {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Input>
          </div>
          <div style={{ minWidth: "min(240px, 100%)" }}>
            <label className="form-label">{t("mer.industryPacks.secondPack")}</label>
            <Input type="select" value={b} onChange={e => setB(e.target.value)}>
              <option value="">{t("mer.industryPacks.chooseAPack")}</option>
              {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Input>
          </div>
          <Button color="primary" disabled={!a || !b || a === b}
            onClick={async () => {
              try { setResult(await comparePacks(orgId, a, b)); }
              catch (e) { notifyError(e, t("mer.industryPacks.couldNotComparePacks")); }
            }}>
            {t("mer.industryPacks.compare")}
          </Button>
          {a && b && a === b && (
            <span className="text-danger fs-13">
              {t("mer.industryPacks.chooseTwoDifferentPacks")}
            </span>
          )}
        </div>
        {result && (
          <Table responsive className="align-middle mt-3 mb-0">
            <thead><tr>
              <th></th><th>{packName(result.a)}</th><th>{packName(result.b)}</th>
            </tr></thead>
            <tbody>
              <tr>
                <td className="fw-medium">{t("mer.industryPacks.exclusiveModules")}</td>
                <td><ModuleBadges lang={lang} modules={result.modulesOnlyInA} /></td>
                <td><ModuleBadges lang={lang} modules={result.modulesOnlyInB} /></td>
              </tr>
              <tr>
                <td className="fw-medium">{t("mer.industryPacks.commonModules")}</td>
                <td colSpan={2}><ModuleBadges lang={lang} modules={result.commonModules} /></td>
              </tr>
              <tr>
                <td className="fw-medium">{t("mer.industryPacks.settingDifferences")}</td>
                <td colSpan={2}>
                  {result.settingDiffs.length === 0
                    ? t("mer.industryPacks.noSettingDifferences")
                    : t("mer.industryPacks.valueSettingsDifferBetweenThePacks", { v0: result.settingDiffs.length })}
                </td>
              </tr>
            </tbody>
          </Table>
        )}
      </CardBody></Card>
    </React.Fragment>
  );
};

// ── Configuration + upgrade suggestions + features ──────────────────────────
const ConfigurationView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = usePacks(lang);
  const { orgId, packs, config, error, packName } = data;
  const [suggestions, setSuggestions] = useState<UpgradeSuggestions | null>(null);
  const [usageOpen, setUsageOpen] = useState(false);
  const [features, setFeatures] = useState<FeatureToggle[]>([]);
  const [featureOpen, setFeatureOpen] = useState(false);
  const loadFeatures = useCallback(async () => {
    try { setFeatures(newestFirst(await listFeatures(orgId).then(
      fs => fs.map(f => ({ ...f, createdAt: f.updatedAt }))))); }
    catch { setFeatures([]); }
  }, [orgId]);
  useEffect(() => { void loadFeatures(); }, [loadFeatures]);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.industryPacks.effectiveIndustryConfiguration")}</h5>
        <DetailRows rows={[
          [t("mer.industryPacks.appliedPacks"),
            config?.applications.filter(x => x.status === "applied")
              .map(x => packName(x.packCode)).join(", ") || t("mer.industryPacks.noPackApplied")],
          [t("mer.industryPacks.effectiveSettings"),
            t("mer.industryPacks.valueSettings", { v0: Object.keys(config?.settings ?? {}).length })],
        ]} />
        <h6 className="mt-3">{t("mer.industryPacks.enabledModules")}</h6>
        <ModuleBadges lang={lang} modules={config?.enabledModules ?? []} />
        <div className="d-flex gap-2 mt-3">
          <Button color="primary" size="sm" onClick={() => setUsageOpen(true)}>
            {t("mer.industryPacks.upgradeSuggestionsByScale")}
          </Button>
          <Button color="light" size="sm" onClick={() => setFeatureOpen(true)}>
            {t("mer.industryPacks.toggleIndustryFeature")}
          </Button>
        </div>
        {suggestions && (
          <div className="mt-3">
            <h6>{t("mer.industryPacks.upgradeSuggestions")}</h6>
            {suggestions.suggestions.length === 0
              ? <p className="text-muted mb-0">
                  {t("mer.industryPacks.currentScaleNeedsNoUpgradeYet")}
                </p>
              : suggestions.suggestions.map((s, i) => (
                  <div key={i} className="border rounded p-2 mb-2">
                    <div className="fw-medium">{localizeRecordText(t, s, "title")}</div>
                    <div className="text-muted fs-13">{s.reason}</div>
                  </div>
                ))}
          </div>
        )}
      </CardBody></Card>
      <CrudDataTable
        title={t("mer.industryPacks.industryFeaturesByStore")}
        rows={features} rowKey={f => f.id}
        emptyTitle={t("mer.industryPacks.noIndustryFeaturesToggledYet")}
        columns={[
          { key: "pack", header: t("mer.industryPacks.pack"), render: f => packName(f.packCode) },
          { key: "feature", header: t("mer.industryPacks.feature"), render: f => featureLabel(lang, f.feature) },
          { key: "enabled", header: t("mer.industryPacks.status"),
            render: f => f.enabled
              ? <Badge color="success">{t("mer.industryPacks.on")}</Badge>
              : <Badge color="secondary">{t("mer.industryPacks.off")}</Badge> },
          { key: "updated", header: t("mer.industryPacks.updated"), render: f => fmtTime(f.updatedAt) },
        ]}
      />
      <CrudFormModal isOpen={usageOpen}
        title={t("mer.industryPacks.currentOperatingScale")}
        submitLabel={t("mer.industryPacks.seeSuggestions")}
        onClose={() => setUsageOpen(false)}
        initialValues={{ ordersPerMonth: "", products: "", users: "", branches: "1" }}
        fields={[
          { name: "ordersPerMonth", label: t("mer.industryPacks.ordersPerMonth"), type: "number", min: 0, col: 6 },
          { name: "products", label: t("mer.industryPacks.products"), type: "number", min: 0, col: 6 },
          { name: "users", label: t("mer.industryPacks.users"), type: "number", min: 0, col: 6 },
          { name: "branches", label: t("mer.industryPacks.branches"), type: "number", min: 1, col: 6 },
        ]}
        onSubmit={async v => {
          setSuggestions(await upgradeSuggestions(orgId, {
            ordersPerMonth: Number(v.ordersPerMonth) || 0,
            products: Number(v.products) || 0,
            users: Number(v.users) || 0,
            branches: Number(v.branches) || 1,
          }));
        }} />
      <CrudFormModal isOpen={featureOpen}
        title={t("mer.industryPacks.toggleIndustryFeature")}
        submitLabel={t("mer.industryPacks.save")} onClose={() => setFeatureOpen(false)}
        initialValues={{ storeCode: "", packCode: packs[0]?.code ?? "", feature: "", enabled: true }}
        fields={[
          { name: "storeCode", label: t("mer.industryPacks.storeCode"), required: true, col: 6 },
          { name: "packCode", label: t("mer.industryPacks.pack"), type: "select", required: true, col: 6,
            options: packs.map(p => ({ value: p.code, label: localizeRecordText(t, p, "name") })) },
          { name: "feature", label: t("mer.industryPacks.feature"), type: "select", required: true, col: 6,
            options: Object.entries(FEATURE_LABELS).map(([k, v]) => ({
              value: k, label: t(v.key),
            })) },
          { name: "enabled", label: t("mer.industryPacks.enableFeature"), type: "checkbox", col: 6 },
        ]}
        onSubmit={async v => {
          await setFeature(orgId, {
            storeId: String(v.storeCode), packCode: String(v.packCode),
            feature: String(v.feature), enabled: v.enabled === true,
          });
          notifySuccess(t("mer.industryPacks.industryFeatureUpdated"));
          void loadFeatures();
        }} />
    </React.Fragment>
  );
};

// ── Applications + import preview ───────────────────────────────────────────
const ApplicationsView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = usePacks(lang);
  const { orgId, apps, loading, error, packName } = data;
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<PackApplication | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const filtered = apps.filter(a => matchesSearch(search, packName(a.packCode), a.status));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={t("mer.industryPacks.packApplicationHistory")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.industryPacks.searchPacks")}
        onAdd={() => setImportOpen(true)}
        addLabel={t("mer.industryPacks.previewDataImport")}
        emptyTitle={t("mer.industryPacks.noPackAppliedYet")}
        onRowClick={setSelected} rowKey={a => a.id}
        columns={[
          { key: "pack", header: t("mer.industryPacks.pack"), render: a => <span className="fw-medium">{packName(a.packCode)}</span> },
          { key: "modules", header: t("mer.industryPacks.enabledModulesdf1c"), render: a => a.enabledModules.length },
          { key: "created", header: t("mer.industryPacks.applied66bf"), render: a => fmtTime(a.createdAt) },
          { key: "status", header: t("mer.industryPacks.status"), render: a => <StatusPill status={a.status} map={statusPillMap(APP_STATUS)} lang={lang} /> },
        ]}
      />
      <DetailModal isOpen={!!selected} title={selected ? packName(selected.packCode) : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [t("mer.industryPacks.status"), <StatusPill key="s" status={selected.status} map={statusPillMap(APP_STATUS)} lang={lang} />],
              [t("mer.industryPacks.applied66bf"), fmtTime(selected.createdAt)],
              [t("mer.industryPacks.recordedSettings"),
                t("mer.industryPacks.valueSettingsFrozenAtApplyTime", { v0: Object.keys(selected.appliedSettings).length })],
            ]} />
            <h6 className="mt-3">{t("mer.industryPacks.enabledModulesdf1c")}</h6>
            <ModuleBadges lang={lang} modules={selected.enabledModules} />
          </React.Fragment>
        )}
      </DetailModal>
      <CrudFormModal isOpen={importOpen}
        title={t("mer.industryPacks.previewDataImport")}
        submitLabel={t("mer.industryPacks.validateData")}
        onClose={() => setImportOpen(false)}
        initialValues={{ entity: "product", sku: "", name: "", quantity: "" }}
        fields={[
          { name: "entity", label: t("mer.industryPacks.dataType"), type: "select", required: true, col: 6,
            options: [
              { value: "product", label: t("mer.industryPacks.product") },
              { value: "customer", label: t("mer.industryPacks.customer") },
              { value: "inventory", label: t("mer.industryPacks.inventory70e8") },
            ] },
          { name: "sku", label: "SKU", col: 6 },
          { name: "name", label: t("mer.industryPacks.name"), col: 6 },
          { name: "quantity", label: t("mer.industryPacks.stockQuantity"), type: "number", min: 0, col: 6 },
        ]}
        onSubmit={async v => {
          const row: Record<string, unknown> = {};
          if (v.sku) row.sku = String(v.sku);
          if (v.name) row.name = String(v.name);
          if (v.quantity) row.quantity = Number(v.quantity);
          setPreview(await previewImport(orgId, { entity: String(v.entity), rows: [row] }));
        }} />
      <DetailModal isOpen={!!preview}
        title={t("mer.industryPacks.importValidationResult")}
        onClose={() => setPreview(null)}
        footer={preview && preview.errors.length === 0 ? (
          <Button color="primary" onClick={async () => {
            try {
              await commitImport(orgId, preview.id);
              notifySuccess(t("mer.industryPacks.validDataAcceptedForImport"));
              setPreview(null);
            } catch (e) { notifyError(e); }
          }}>{t("mer.industryPacks.confirmImport")}</Button>
        ) : undefined}>
        {preview && (
          <React.Fragment>
            <p>
              {t("mer.industryPacks.valueValueRowsAreValid", { v0: preview.validRows.length, v1: preview.totalRows })}
            </p>
            {preview.errors.map((e, i) => (
              <div key={i} className="text-danger fs-13">
                {t("mer.industryPacks.row")} {e.row}: {normalizeLegacySystemText(t, e.message)}
              </div>
            ))}
          </React.Fragment>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Templates ───────────────────────────────────────────────────────────────
const TemplatesView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = usePacks(lang);
  const { orgId, packs, error } = data;
  const [code, setCode] = useState("");
  const [templates, setTemplates] = useState<{ reports: string[]; documents: string[] } | null>(null);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.industryPacks.industryReportDocumentTemplates")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: "min(260px, 100%)" }}>
            <label className="form-label">{t("mer.industryPacks.pack")}</label>
            <Input type="select" value={code} onChange={e => setCode(e.target.value)}>
              <option value="">{t("mer.industryPacks.chooseAPack")}</option>
              {packs.map(p => <option key={p.code} value={p.code}>{localizeRecordText(t, p, "name")}</option>)}
            </Input>
          </div>
          <Button color="primary" disabled={!code}
            onClick={async () => {
              try { setTemplates(await packTemplates(orgId, code)); }
              catch (e) { notifyError(e); }
            }}>
            {t("mer.industryPacks.viewTemplates")}
          </Button>
        </div>
        {templates && (
          <Table responsive className="align-middle mt-3 mb-0">
            <thead><tr><th>{t("mer.industryPacks.templateType")}</th><th>{t("mer.industryPacks.template")}</th></tr></thead>
            <tbody>
              {templates.reports.map(r => (
                <tr key={r}><td>{t("mer.industryPacks.report")}</td><td>{humanize(r)}</td></tr>
              ))}
              {templates.documents.map(d => (
                <tr key={d}><td>{t("mer.industryPacks.document")}</td><td>{humanize(d)}</td></tr>
              ))}
            </tbody>
          </Table>
        )}
      </CardBody></Card>
    </React.Fragment>
  );
};

const IndustryPacksSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={t("mer.industryPacks.industryPacks")}
        pageTitle={t("mer.industryPacks.system")} />
      {(section === "industry-packs" || section === "starter-kit" ||
        section === "upgrade-suggestions" || section === "features") && <PacksView />}
      {section === "compare" && <CompareView />}
      {section === "configuration" && <ConfigurationView />}
      {(section === "applications" || section === "import-preview") && <ApplicationsView />}
      {section === "templates" && <TemplatesView />}
    </div></div>
  );
};

export default IndustryPacksSection;
