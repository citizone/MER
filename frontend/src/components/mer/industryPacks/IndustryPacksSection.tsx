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
  ConfirmModal, DetailModal, DetailRows, KpiDashboard, L, StatusPill,
  countBy, matchQuery, newestFirst, useLang,
  type ConfirmState, type Lang,
} from "../documents/bizKit";

// Industry packs: catalogue, compare, effective configuration, application
// history, starter kit checklist, templates, import preview and per-store
// feature toggles. Module/feature/template slugs are always rendered as
// human business labels — never as technical codes.

const MODULE_LABELS: Record<string, { vi: string; en: string }> = {
  catalog: { vi: "Danh mục sản phẩm", en: "Product catalog" },
  "product-pim": { vi: "Thông tin sản phẩm", en: "Product information" },
  "product-seo": { vi: "SEO sản phẩm", en: "Product SEO" },
  "catalog-inventory": { vi: "Kho & tồn kho", en: "Inventory" },
  purchasing: { vi: "Mua hàng", en: "Purchasing" },
  "advanced-warehouse": { vi: "Kho nâng cao", en: "Advanced warehouse" },
  "customer-crm": { vi: "Khách hàng", en: "Customers" },
  "pos-sales": { vi: "Bán hàng tại quầy", en: "Point of sale" },
  omnichannel: { vi: "Bán đa kênh", en: "Omnichannel" },
  accounting: { vi: "Kế toán", en: "Accounting" },
  "finance-receivables": { vi: "Tài chính & công nợ", en: "Finance & receivables" },
  "integrations-invoicing": { vi: "Hoá đơn điện tử", en: "E-invoicing" },
  "marketing-automation": { vi: "Marketing", en: "Marketing" },
  "delivery-cod": { vi: "Giao hàng & thu hộ", en: "Delivery & COD" },
  "support-warranty": { vi: "Hỗ trợ & bảo hành", en: "Support & warranty" },
  "fnb-kitchen": { vi: "Nhà hàng & bếp", en: "F&B kitchen" },
  "hrm-payroll": { vi: "Nhân sự & lương", en: "HR & payroll" },
  "services-booking": { vi: "Dịch vụ & đặt lịch", en: "Services & booking" },
  performance: { vi: "Hiệu suất", en: "Performance" },
  "reporting-alerts": { vi: "Báo cáo & cảnh báo", en: "Reports & alerts" },
  "multi-company": { vi: "Đa công ty", en: "Multi-company" },
  manufacturing: { vi: "Sản xuất", en: "Manufacturing" },
};
const FEATURE_LABELS: Record<string, { vi: string; en: string }> = {
  "size-color-variants": { vi: "Biến thể size/màu", en: "Size/color variants" },
  "seasonal-clearance": { vi: "Xả hàng theo mùa", en: "Seasonal clearance" },
  "exchange-15d": { vi: "Đổi hàng 15 ngày", en: "15-day exchange" },
  "lot-expiry-tracking": { vi: "Theo dõi lô & hạn dùng", en: "Lot & expiry tracking" },
  "expiry-alerts": { vi: "Cảnh báo hết hạn", en: "Expiry alerts" },
  "prescription-sale": { vi: "Bán theo đơn thuốc", en: "Prescription sales" },
  "treatment-packages": { vi: "Gói liệu trình", en: "Treatment packages" },
  "technician-booking": { vi: "Đặt lịch kỹ thuật viên", en: "Technician booking" },
  "service-commission": { vi: "Hoa hồng dịch vụ", en: "Service commission" },
  "project-quotation": { vi: "Báo giá công trình", en: "Project quotation" },
  "contractor-credit": { vi: "Công nợ nhà thầu", en: "Contractor credit" },
  "bulky-delivery": { vi: "Giao hàng cồng kềnh", en: "Bulky delivery" },
  "table-service": { vi: "Phục vụ theo bàn", en: "Table service" },
  "kitchen-ticketing": { vi: "Phiếu bếp", en: "Kitchen ticketing" },
  "recipe-stock": { vi: "Trừ kho theo công thức", en: "Recipe stock deduction" },
  "trade-in": { vi: "Thu cũ đổi mới", en: "Trade-in" },
  installments: { vi: "Trả góp", en: "Installments" },
  "serial-warranty": { vi: "Bảo hành theo serial", en: "Serial warranty" },
  "booking-reminders": { vi: "Nhắc lịch hẹn", en: "Booking reminders" },
  "service-warranty": { vi: "Bảo hành dịch vụ", en: "Service warranty" },
  "bom-costing": { vi: "Tính giá thành định mức", en: "BOM costing" },
  "qc-gate": { vi: "Cổng kiểm tra chất lượng", en: "QC gate" },
};
const humanize = (slug: string) =>
  slug.replace(/\.json$/, "").replace(/-/g, " ").replace(/^\w/, c => c.toUpperCase());
const moduleLabel = (lang: Lang, slug: string) =>
  MODULE_LABELS[slug] ? L(lang, MODULE_LABELS[slug].vi, MODULE_LABELS[slug].en) : humanize(slug);
const featureLabel = (lang: Lang, slug: string) =>
  FEATURE_LABELS[slug] ? L(lang, FEATURE_LABELS[slug].vi, FEATURE_LABELS[slug].en) : humanize(slug);

const APP_STATUS = {
  applied: { vi: "Đang áp dụng", en: "Applied", color: "success" as const },
  superseded: { vi: "Đã thay thế", en: "Superseded", color: "secondary" as const },
};

function usePacks(lang: Lang) {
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
      setError(errText(e, L(lang, "Không tải được gói ngành.", "Could not load industry packs.")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  const packName = useCallback(
    (code: string) => packs.find(p => p.code === code)?.name ?? humanize(code), [packs]);
  return { orgId, packs, apps, config, loading, error, load, packName };
}
type PacksData = ReturnType<typeof usePacks>;

function Dashboard({ lang, data }: { lang: Lang; data: PacksData }) {
  const byIndustry = countBy(data.packs, p => p.industry);
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Gói ngành", "Industry packs"), value: data.packs.length, icon: "ri-apps-line", color: "primary" },
        { label: L(lang, "Đang áp dụng", "Currently applied"),
          value: data.apps.filter(a => a.status === "applied").length, icon: "ri-checkbox-circle-line", color: "success" },
        { label: L(lang, "Phân hệ đang bật", "Enabled modules"),
          value: data.config?.enabledModules.length ?? 0, icon: "ri-layout-grid-line", color: "info" },
        { label: L(lang, "Lượt áp gói", "Pack applications"), value: data.apps.length, icon: "ri-history-line", color: "warning" },
      ]}
      chartTitle={L(lang, "Gói ngành theo lĩnh vực", "Packs by industry")}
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
  const lang = useLang();
  const data = usePacks(lang);
  const { orgId, packs, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<IndustryPack | null>(null);
  const [kit, setKit] = useState<StarterKit | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = packs.filter(p => matchQuery(search, p.name, p.industry, p.description));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Danh mục gói ngành", "Industry pack catalogue")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm gói ngành…", "Search packs…")}
        emptyTitle={L(lang, "Chưa có gói ngành nào", "No industry packs yet")}
        onRowClick={setSelected} rowKey={p => p.code}
        columns={[
          { key: "name", header: L(lang, "Gói ngành", "Pack"), render: p => <span className="fw-medium">{p.name}</span> },
          { key: "industry", header: L(lang, "Lĩnh vực", "Industry"), render: p => humanize(p.industry) },
          { key: "modules", header: L(lang, "Phân hệ đề xuất", "Recommended modules"), render: p => p.recommendedModules.length },
          { key: "desc", header: L(lang, "Mô tả", "Description"), render: p => p.description },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: L(lang, "Áp gói này", "Apply this pack"), icon: "ri-check-line",
                onClick: () => setConfirm({
                  title: L(lang, "Áp gói ngành?", "Apply industry pack?"),
                  message: L(lang,
                    `Áp gói “${p.name}” sẽ bật ${p.recommendedModules.length} phân hệ đề xuất và ghi lại cấu hình khởi tạo.`,
                    `Applying “${p.name}” enables ${p.recommendedModules.length} recommended modules and records the starting configuration.`),
                  confirmLabel: L(lang, "Áp gói", "Apply pack"),
                  onConfirm: async () => {
                    await applyPack(orgId, p.code);
                    notifySuccess(L(lang, "Đã áp gói ngành.", "Industry pack applied."));
                    void load();
                  },
                }) },
              { label: L(lang, "Bộ khởi đầu 15 phút", "15-minute starter kit"), icon: "ri-rocket-line",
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
      <DetailModal isOpen={!!selected} title={selected?.name ?? ""}
        onClose={() => setSelected(null)} size="lg">
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [L(lang, "Lĩnh vực", "Industry"), humanize(selected.industry)],
              [L(lang, "Mô tả", "Description"), selected.description],
              [L(lang, "Dữ liệu mẫu", "Sample data"),
                selected.seedDatasets.map(humanize).join(", ") || "—"],
              [L(lang, "Cấu hình khởi tạo", "Starting settings"),
                L(lang, `${Object.keys(selected.settings).length} thiết lập`,
                  `${Object.keys(selected.settings).length} settings`)],
            ]} />
            <h6 className="mt-3">{L(lang, "Phân hệ đề xuất", "Recommended modules")}</h6>
            <ModuleBadges lang={lang} modules={selected.recommendedModules} />
          </React.Fragment>
        )}
      </DetailModal>
      <DetailModal isOpen={!!kit}
        title={L(lang, "Bộ khởi đầu", "Starter kit")} onClose={() => setKit(null)}>
        {kit && (
          <React.Fragment>
            <p className="text-muted">
              {L(lang, `Tổng thời gian dự kiến ${kit.totalEstimatedMinutes} phút.`,
                `Estimated total ${kit.totalEstimatedMinutes} minutes.`)}
            </p>
            <Table responsive className="align-middle">
              <thead><tr>
                <th>{L(lang, "Bước khởi tạo", "Setup step")}</th>
                <th>{L(lang, "Dự kiến", "Estimate")}</th>
                <th>{L(lang, "Trạng thái", "Status")}</th>
              </tr></thead>
              <tbody>
                {kit.steps.map((s, i) => (
                  <tr key={i}><td>{s.title}</td>
                    <td>{s.estimatedMinutes} {L(lang, "phút", "min")}</td>
                    <td>{s.done
                      ? <Badge color="success">{L(lang, "Đã xong", "Done")}</Badge>
                      : <Badge color="warning">{L(lang, "Chưa làm", "To do")}</Badge>}</td></tr>
                ))}
              </tbody>
            </Table>
            <h6>{L(lang, "Tính năng riêng ngành", "Industry features")}</h6>
            <div className="d-flex flex-wrap gap-1 mb-3">
              {kit.features.map(f => (
                <Badge key={f} color="light" className="text-body">{featureLabel(lang, f)}</Badge>
              ))}
              {kit.features.length === 0 && <span className="text-muted">—</span>}
            </div>
            <h6>{L(lang, "Mẫu báo cáo & chứng từ", "Report & document templates")}</h6>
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
  const lang = useLang();
  const data = usePacks(lang);
  const { orgId, packs, error, packName } = data;
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [result, setResult] = useState<PackComparison | null>(null);
  const options = packs.map(p => ({ value: p.code, label: p.name }));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{L(lang, "So sánh gói ngành", "Compare industry packs")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: 240 }}>
            <label className="form-label">{L(lang, "Gói thứ nhất", "First pack")}</label>
            <Input type="select" value={a} onChange={e => setA(e.target.value)}>
              <option value="">{L(lang, "Chọn gói…", "Choose a pack…")}</option>
              {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Input>
          </div>
          <div style={{ minWidth: 240 }}>
            <label className="form-label">{L(lang, "Gói thứ hai", "Second pack")}</label>
            <Input type="select" value={b} onChange={e => setB(e.target.value)}>
              <option value="">{L(lang, "Chọn gói…", "Choose a pack…")}</option>
              {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Input>
          </div>
          <Button color="primary" disabled={!a || !b || a === b}
            onClick={async () => {
              try { setResult(await comparePacks(orgId, a, b)); }
              catch (e) { notifyError(e, L(lang, "Không so sánh được hai gói.", "Could not compare packs.")); }
            }}>
            {L(lang, "So sánh", "Compare")}
          </Button>
          {a && b && a === b && (
            <span className="text-danger fs-13">
              {L(lang, "Hãy chọn hai gói khác nhau.", "Choose two different packs.")}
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
                <td className="fw-medium">{L(lang, "Phân hệ riêng", "Exclusive modules")}</td>
                <td><ModuleBadges lang={lang} modules={result.modulesOnlyInA} /></td>
                <td><ModuleBadges lang={lang} modules={result.modulesOnlyInB} /></td>
              </tr>
              <tr>
                <td className="fw-medium">{L(lang, "Phân hệ chung", "Common modules")}</td>
                <td colSpan={2}><ModuleBadges lang={lang} modules={result.commonModules} /></td>
              </tr>
              <tr>
                <td className="fw-medium">{L(lang, "Khác biệt cấu hình", "Setting differences")}</td>
                <td colSpan={2}>
                  {result.settingDiffs.length === 0
                    ? L(lang, "Không có khác biệt cấu hình.", "No setting differences.")
                    : L(lang, `${result.settingDiffs.length} thiết lập khác nhau giữa hai gói.`,
                        `${result.settingDiffs.length} settings differ between the packs.`)}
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
        <h5 className="card-title mb-3">{L(lang, "Cấu hình ngành đang áp dụng", "Effective industry configuration")}</h5>
        <DetailRows rows={[
          [L(lang, "Gói đang áp dụng", "Applied packs"),
            config?.applications.filter(x => x.status === "applied")
              .map(x => packName(x.packCode)).join(", ") || L(lang, "Chưa áp gói nào", "No pack applied")],
          [L(lang, "Thiết lập đang hiệu lực", "Effective settings"),
            L(lang, `${Object.keys(config?.settings ?? {}).length} thiết lập`,
              `${Object.keys(config?.settings ?? {}).length} settings`)],
        ]} />
        <h6 className="mt-3">{L(lang, "Phân hệ đang bật", "Enabled modules")}</h6>
        <ModuleBadges lang={lang} modules={config?.enabledModules ?? []} />
        <div className="d-flex gap-2 mt-3">
          <Button color="primary" size="sm" onClick={() => setUsageOpen(true)}>
            {L(lang, "Gợi ý nâng cấp theo quy mô", "Upgrade suggestions by scale")}
          </Button>
          <Button color="light" size="sm" onClick={() => setFeatureOpen(true)}>
            {L(lang, "Bật/tắt tính năng ngành", "Toggle industry feature")}
          </Button>
        </div>
        {suggestions && (
          <div className="mt-3">
            <h6>{L(lang, "Gợi ý nâng cấp", "Upgrade suggestions")}</h6>
            {suggestions.suggestions.length === 0
              ? <p className="text-muted mb-0">
                  {L(lang, "Quy mô hiện tại chưa cần nâng cấp thêm.", "Current scale needs no upgrade yet.")}
                </p>
              : suggestions.suggestions.map((s, i) => (
                  <div key={i} className="border rounded p-2 mb-2">
                    <div className="fw-medium">{s.title}</div>
                    <div className="text-muted fs-13">{s.reason}</div>
                  </div>
                ))}
          </div>
        )}
      </CardBody></Card>
      <CrudDataTable
        title={L(lang, "Tính năng ngành theo gian hàng", "Industry features by store")}
        rows={features} rowKey={f => f.id}
        emptyTitle={L(lang, "Chưa bật tính năng ngành nào", "No industry features toggled yet")}
        columns={[
          { key: "pack", header: L(lang, "Gói ngành", "Pack"), render: f => packName(f.packCode) },
          { key: "feature", header: L(lang, "Tính năng", "Feature"), render: f => featureLabel(lang, f.feature) },
          { key: "enabled", header: L(lang, "Trạng thái", "Status"),
            render: f => f.enabled
              ? <Badge color="success">{L(lang, "Đang bật", "On")}</Badge>
              : <Badge color="secondary">{L(lang, "Đang tắt", "Off")}</Badge> },
          { key: "updated", header: L(lang, "Cập nhật", "Updated"), render: f => fmtTime(f.updatedAt) },
        ]}
      />
      <CrudFormModal isOpen={usageOpen}
        title={L(lang, "Quy mô vận hành hiện tại", "Current operating scale")}
        submitLabel={L(lang, "Xem gợi ý", "See suggestions")}
        onClose={() => setUsageOpen(false)}
        initialValues={{ ordersPerMonth: "", products: "", users: "", branches: "1" }}
        fields={[
          { name: "ordersPerMonth", label: L(lang, "Đơn mỗi tháng", "Orders per month"), type: "number", min: 0, col: 6 },
          { name: "products", label: L(lang, "Số sản phẩm", "Products"), type: "number", min: 0, col: 6 },
          { name: "users", label: L(lang, "Số người dùng", "Users"), type: "number", min: 0, col: 6 },
          { name: "branches", label: L(lang, "Số chi nhánh", "Branches"), type: "number", min: 1, col: 6 },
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
        title={L(lang, "Bật/tắt tính năng ngành", "Toggle industry feature")}
        submitLabel={L(lang, "Lưu", "Save")} onClose={() => setFeatureOpen(false)}
        initialValues={{ storeCode: "", packCode: packs[0]?.code ?? "", feature: "", enabled: true }}
        fields={[
          { name: "storeCode", label: L(lang, "Mã gian hàng", "Store code"), required: true, col: 6 },
          { name: "packCode", label: L(lang, "Gói ngành", "Pack"), type: "select", required: true, col: 6,
            options: packs.map(p => ({ value: p.code, label: p.name })) },
          { name: "feature", label: L(lang, "Tính năng", "Feature"), type: "select", required: true, col: 6,
            options: Object.entries(FEATURE_LABELS).map(([k, v]) => ({
              value: k, label: L(lang, v.vi, v.en),
            })) },
          { name: "enabled", label: L(lang, "Bật tính năng", "Enable feature"), type: "checkbox", col: 6 },
        ]}
        onSubmit={async v => {
          await setFeature(orgId, {
            storeId: String(v.storeCode), packCode: String(v.packCode),
            feature: String(v.feature), enabled: v.enabled === true,
          });
          notifySuccess(L(lang, "Đã cập nhật tính năng ngành.", "Industry feature updated."));
          void loadFeatures();
        }} />
    </React.Fragment>
  );
};

// ── Applications + import preview ───────────────────────────────────────────
const ApplicationsView = () => {
  const lang = useLang();
  const data = usePacks(lang);
  const { orgId, apps, loading, error, packName } = data;
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<PackApplication | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const filtered = apps.filter(a => matchQuery(search, packName(a.packCode), a.status));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Lịch sử áp gói ngành", "Pack application history")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm gói ngành…", "Search packs…")}
        onAdd={() => setImportOpen(true)}
        addLabel={L(lang, "Xem trước nhập dữ liệu", "Preview data import")}
        emptyTitle={L(lang, "Chưa áp gói ngành nào", "No pack applied yet")}
        onRowClick={setSelected} rowKey={a => a.id}
        columns={[
          { key: "pack", header: L(lang, "Gói ngành", "Pack"), render: a => <span className="fw-medium">{packName(a.packCode)}</span> },
          { key: "modules", header: L(lang, "Phân hệ đã bật", "Enabled modules"), render: a => a.enabledModules.length },
          { key: "created", header: L(lang, "Áp lúc", "Applied"), render: a => fmtTime(a.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: a => <StatusPill status={a.status} map={APP_STATUS} lang={lang} /> },
        ]}
      />
      <DetailModal isOpen={!!selected} title={selected ? packName(selected.packCode) : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={APP_STATUS} lang={lang} />],
              [L(lang, "Áp lúc", "Applied"), fmtTime(selected.createdAt)],
              [L(lang, "Cấu hình đã ghi nhận", "Recorded settings"),
                L(lang, `${Object.keys(selected.appliedSettings).length} thiết lập (đóng băng tại thời điểm áp gói)`,
                  `${Object.keys(selected.appliedSettings).length} settings (frozen at apply time)`)],
            ]} />
            <h6 className="mt-3">{L(lang, "Phân hệ đã bật", "Enabled modules")}</h6>
            <ModuleBadges lang={lang} modules={selected.enabledModules} />
          </React.Fragment>
        )}
      </DetailModal>
      <CrudFormModal isOpen={importOpen}
        title={L(lang, "Xem trước nhập dữ liệu", "Preview data import")}
        submitLabel={L(lang, "Kiểm tra dữ liệu", "Validate data")}
        onClose={() => setImportOpen(false)}
        initialValues={{ entity: "product", sku: "", name: "", quantity: "" }}
        fields={[
          { name: "entity", label: L(lang, "Loại dữ liệu", "Data type"), type: "select", required: true, col: 6,
            options: [
              { value: "product", label: L(lang, "Sản phẩm", "Product") },
              { value: "customer", label: L(lang, "Khách hàng", "Customer") },
              { value: "inventory", label: L(lang, "Tồn kho", "Inventory") },
            ] },
          { name: "sku", label: "SKU", col: 6 },
          { name: "name", label: L(lang, "Tên", "Name"), col: 6 },
          { name: "quantity", label: L(lang, "Số lượng tồn", "Stock quantity"), type: "number", min: 0, col: 6 },
        ]}
        onSubmit={async v => {
          const row: Record<string, unknown> = {};
          if (v.sku) row.sku = String(v.sku);
          if (v.name) row.name = String(v.name);
          if (v.quantity) row.quantity = Number(v.quantity);
          setPreview(await previewImport(orgId, { entity: String(v.entity), rows: [row] }));
        }} />
      <DetailModal isOpen={!!preview}
        title={L(lang, "Kết quả kiểm tra dữ liệu", "Import validation result")}
        onClose={() => setPreview(null)}
        footer={preview && preview.errors.length === 0 ? (
          <Button color="primary" onClick={async () => {
            try {
              await commitImport(orgId, preview.id);
              notifySuccess(L(lang, "Đã ghi nhận dữ liệu hợp lệ để nhập.", "Valid data accepted for import."));
              setPreview(null);
            } catch (e) { notifyError(e); }
          }}>{L(lang, "Xác nhận nhập", "Confirm import")}</Button>
        ) : undefined}>
        {preview && (
          <React.Fragment>
            <p>
              {L(lang,
                `${preview.validRows.length}/${preview.totalRows} dòng hợp lệ.`,
                `${preview.validRows.length}/${preview.totalRows} rows are valid.`)}
            </p>
            {preview.errors.map((e, i) => (
              <div key={i} className="text-danger fs-13">
                {L(lang, "Dòng", "Row")} {e.row}: {e.message}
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
        <h5 className="card-title mb-3">{L(lang, "Mẫu báo cáo & chứng từ theo ngành", "Industry report & document templates")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: 260 }}>
            <label className="form-label">{L(lang, "Gói ngành", "Pack")}</label>
            <Input type="select" value={code} onChange={e => setCode(e.target.value)}>
              <option value="">{L(lang, "Chọn gói…", "Choose a pack…")}</option>
              {packs.map(p => <option key={p.code} value={p.code}>{p.name}</option>)}
            </Input>
          </div>
          <Button color="primary" disabled={!code}
            onClick={async () => {
              try { setTemplates(await packTemplates(orgId, code)); }
              catch (e) { notifyError(e); }
            }}>
            {L(lang, "Xem mẫu", "View templates")}
          </Button>
        </div>
        {templates && (
          <Table responsive className="align-middle mt-3 mb-0">
            <thead><tr><th>{L(lang, "Loại mẫu", "Template type")}</th><th>{L(lang, "Tên mẫu", "Template")}</th></tr></thead>
            <tbody>
              {templates.reports.map(r => (
                <tr key={r}><td>{L(lang, "Báo cáo", "Report")}</td><td>{humanize(r)}</td></tr>
              ))}
              {templates.documents.map(d => (
                <tr key={d}><td>{L(lang, "Chứng từ", "Document")}</td><td>{humanize(d)}</td></tr>
              ))}
            </tbody>
          </Table>
        )}
      </CardBody></Card>
    </React.Fragment>
  );
};

const IndustryPacksSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={L(lang, "Gói ngành", "Industry packs")}
        pageTitle={L(lang, "Hệ thống", "System")} />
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
