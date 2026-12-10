"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button, Card, CardBody, Input } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  TRADE_IN_GRADES, acceptValuation, collectValuation, createSubsidy,
  createValuation, expireOverdueValuations, getTradeInConfig, listSubsidies,
  listValuations, tradeInOrgId, updateTradeInConfig,
  type TradeInConfig, type TradeInSubsidyRule, type TradeInValuation,
} from "@/lib/mer/tradeIn";
import {
  ConfirmModal, DetailModal, DetailRows, KpiDashboard, L, StatusPill,
  countBy, matchQuery, newestFirst, sumBy, useLang,
  type ConfirmState, type Lang,
} from "../documents/bizKit";

// Trade-in: valuation workflow (quote → accept against a sale → collect
// the device into used stock), condition-grade factors and target-model
// subsidies. Device model / used SKU are business codes; internal ids
// are never shown.

const VAL_STATUS = {
  quoted: { vi: "Đã báo giá", en: "Quoted", color: "info" as const },
  accepted: { vi: "Đã chấp nhận", en: "Accepted", color: "primary" as const },
  collected: { vi: "Đã thu máy", en: "Collected", color: "success" as const },
  expired: { vi: "Hết hạn thu", en: "Expired", color: "danger" as const },
  cancelled: { vi: "Đã huỷ", en: "Cancelled", color: "secondary" as const },
};
const GRADE_LABEL: Record<string, { vi: string; en: string }> = {
  A: { vi: "A — như mới", en: "A — like new" },
  B: { vi: "B — tốt", en: "B — good" },
  C: { vi: "C — trung bình", en: "C — fair" },
  D: { vi: "D — kém", en: "D — poor" },
};

function useTradeIn(lang: Lang) {
  const orgId = tradeInOrgId();
  const [vals, setVals] = useState<TradeInValuation[]>([]);
  const [subsidies, setSubsidies] = useState<TradeInSubsidyRule[]>([]);
  const [config, setConfig] = useState<TradeInConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [v, s, c] = await Promise.all([
        listValuations(orgId, {}, 1, 100), listSubsidies(orgId), getTradeInConfig(orgId),
      ]);
      setVals(newestFirst(v.items));
      setSubsidies(newestFirst(s));
      setConfig(c);
    } catch (e) {
      setError(errText(e, L(lang, "Không tải được dữ liệu thu cũ.", "Could not load trade-in data.")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  return { orgId, vals, subsidies, config, loading, error, load };
}
type TradeInData = ReturnType<typeof useTradeIn>;

function Dashboard({ lang, data }: { lang: Lang; data: TradeInData }) {
  const byStatus = countBy(data.vals, v => v.status);
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Lượt định giá", "Valuations"), value: data.vals.length, icon: "ri-smartphone-line", color: "primary" },
        { label: L(lang, "Chờ thu máy", "Awaiting collection"),
          value: data.vals.filter(v => v.status === "accepted").length, icon: "ri-time-line", color: "warning" },
        { label: L(lang, "Đã thu máy", "Collected"),
          value: data.vals.filter(v => v.status === "collected").length, icon: "ri-checkbox-circle-line", color: "success" },
        { label: L(lang, "Tổng trợ giá đã áp", "Total deduction applied"),
          value: fmtVnd(sumBy(data.vals, v => v.totalDeduction)), icon: "ri-money-dollar-circle-line", color: "info" },
      ]}
      chartTitle={L(lang, "Định giá theo trạng thái", "Valuations by status")}
      chart={Object.entries(VAL_STATUS).map(([k, v]) => ({
        label: L(lang, v.vi, v.en), value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Valuations ──────────────────────────────────────────────────────────────
const ValuationsView = () => {
  const lang = useLang();
  const data = useTradeIn(lang);
  const { orgId, vals, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<TradeInValuation | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = vals.filter(v => (!status || v.status === status) &&
    matchQuery(search, v.deviceModel, v.deviceSerial, v.targetModel, v.usedSkuCode));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Định giá thu cũ", "Trade-in valuations")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm mẫu máy, serial, máy đích…", "Search device, serial, target model…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Định giá máy cũ", "New valuation")}
        emptyTitle={L(lang, "Chưa có lượt định giá nào", "No valuations yet")}
        onRowClick={setSelected} rowKey={v => v.id}
        toolbar={
          <React.Fragment>
            <Input type="select" style={{ width: 180 }} value={status}
              onChange={e => setStatus(e.target.value)}
              aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
              <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
              {Object.entries(VAL_STATUS).map(([k, v]) => (
                <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
            </Input>
            <Button color="light" onClick={async () => {
              try {
                await expireOverdueValuations(orgId);
                notifySuccess(L(lang, "Đã quét các lượt định giá quá hạn thu.", "Overdue valuations expired."));
                void load();
              } catch (e) { notifyError(e); }
            }}>
              {L(lang, "Quét quá hạn", "Expire overdue")}
            </Button>
          </React.Fragment>
        }
        columns={[
          { key: "device", header: L(lang, "Máy cũ", "Old device"), render: v => <span className="fw-medium">{v.deviceModel}</span> },
          { key: "grade", header: L(lang, "Tình trạng", "Condition"), render: v => L(lang, GRADE_LABEL[v.conditionGrade].vi, GRADE_LABEL[v.conditionGrade].en) },
          { key: "value", header: L(lang, "Giá thu", "Trade-in value"), render: v => fmtVnd(v.tradeInValue) },
          { key: "deduction", header: L(lang, "Tổng trừ", "Total deduction"), render: v => fmtVnd(v.totalDeduction) },
          { key: "deadline", header: L(lang, "Hạn thu máy", "Collection deadline"), render: v => fmtTime(v.collectionDeadline) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: v => fmtTime(v.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: v => <StatusPill status={v.status} map={VAL_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: v => (
            <CrudRowActions actions={[
              { label: L(lang, "Chấp nhận thu cũ", "Accept trade-in"), icon: "ri-check-line",
                hidden: v.status !== "quoted",
                onClick: () => setConfirm({
                  title: L(lang, "Chấp nhận thu cũ?", "Accept this trade-in?"),
                  message: `${v.deviceModel} · ${fmtVnd(v.totalDeduction)}`,
                  confirmLabel: L(lang, "Chấp nhận", "Accept"),
                  onConfirm: async () => {
                    await acceptValuation(orgId, v.id, {});
                    notifySuccess(L(lang, "Đã chấp nhận, chờ khách mang máy đến thu.", "Accepted; awaiting device collection."));
                    void load();
                  },
                }) },
              { label: L(lang, "Đã thu máy", "Device collected"), icon: "ri-inbox-archive-line",
                hidden: v.status !== "accepted",
                onClick: () => setConfirm({
                  title: L(lang, "Xác nhận đã thu máy?", "Confirm device collection?"),
                  message: L(lang,
                    `Máy ${v.deviceModel} sẽ nhập kho hàng cũ với mã ${v.usedSkuCode}.`,
                    `${v.deviceModel} will enter used stock as ${v.usedSkuCode}.`),
                  confirmLabel: L(lang, "Đã thu máy", "Collected"),
                  onConfirm: async () => {
                    await collectValuation(orgId, v.id, {});
                    notifySuccess(L(lang, "Đã thu máy và nhập kho hàng cũ.", "Device collected into used stock."));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Định giá máy cũ", "New trade-in valuation")}
        submitLabel={L(lang, "Định giá", "Value device")} onClose={() => setCreateOpen(false)}
        initialValues={{ deviceModel: "", deviceSerial: "", conditionGrade: "B",
          basePrice: "", targetModel: "", salePrice: "", customerCode: "" }}
        fields={[
          { name: "deviceModel", label: L(lang, "Mẫu máy cũ", "Old device model"), required: true, col: 6 },
          { name: "deviceSerial", label: L(lang, "Serial / IMEI máy cũ", "Old device serial / IMEI"), col: 6 },
          { name: "conditionGrade", label: L(lang, "Cấp tình trạng", "Condition grade"), type: "select", required: true, col: 6,
            options: TRADE_IN_GRADES.map(g => ({ value: g, label: L(lang, GRADE_LABEL[g].vi, GRADE_LABEL[g].en) })) },
          { name: "basePrice", label: L(lang, "Giá gốc thu cũ (₫)", "Base trade-in price (₫)"),
            type: "number", required: true, min: 0, col: 6 },
          { name: "targetModel", label: L(lang, "Mẫu máy khách mua mới", "Target new model"), col: 6 },
          { name: "salePrice", label: L(lang, "Giá máy mới (₫)", "New device price (₫)"), type: "number", min: 0, col: 6 },
          { name: "customerCode", label: L(lang, "Mã khách hàng", "Customer code"), col: 6 },
        ]}
        onSubmit={async v => {
          await createValuation(orgId, {
            deviceModel: String(v.deviceModel),
            deviceSerial: String(v.deviceSerial) || undefined,
            conditionGrade: String(v.conditionGrade) as TradeInValuation["conditionGrade"],
            basePrice: Number(v.basePrice),
            targetModel: String(v.targetModel) || undefined,
            salePrice: v.salePrice ? Number(v.salePrice) : undefined,
            customerId: String(v.customerCode) || undefined,
          });
          notifySuccess(L(lang, "Đã định giá máy cũ.", "Device valued."));
          void load();
        }} />
      <DetailModal isOpen={!!selected} title={selected?.deviceModel ?? ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={VAL_STATUS} lang={lang} />],
            [L(lang, "Serial / IMEI", "Serial / IMEI"), selected.deviceSerial ?? "—"],
            [L(lang, "Cấp tình trạng", "Condition grade"), L(lang, GRADE_LABEL[selected.conditionGrade].vi, GRADE_LABEL[selected.conditionGrade].en)],
            [L(lang, "Giá gốc", "Base price"), fmtVnd(selected.basePrice)],
            [L(lang, "Giá thu theo tình trạng", "Condition-adjusted value"), fmtVnd(selected.tradeInValue)],
            [L(lang, "Thưởng hạng khách", "Loyalty tier bonus"), fmtVnd(selected.tierBonusAmount)],
            [L(lang, "Trợ giá máy đích", "Target-model subsidy"), fmtVnd(selected.subsidyAmount)],
            [L(lang, "Tổng được trừ", "Total deduction"), fmtVnd(selected.totalDeduction)],
            [L(lang, "Máy mua mới", "Target model"), selected.targetModel ?? "—"],
            [L(lang, "Số tiền khách còn phải trả", "Amount due"),
              selected.amountDue === undefined ? "—" : fmtVnd(selected.amountDue)],
            [L(lang, "Mã hàng cũ khi nhập kho", "Used-stock SKU"), selected.usedSkuCode],
            [L(lang, "Hạn thu máy", "Collection deadline"), fmtTime(selected.collectionDeadline)],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Condition grades (settings) ─────────────────────────────────────────────
const ConditionGradesView = () => {
  const lang = useLang();
  const data = useTradeIn(lang);
  const { orgId, config, error, load } = data;
  const [editOpen, setEditOpen] = useState(false);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{L(lang, "Cấp tình trạng máy", "Device condition grades")}</h5>
        <DetailRows rows={[
          ...TRADE_IN_GRADES.map(g => [
            L(lang, GRADE_LABEL[g].vi, GRADE_LABEL[g].en),
            config ? `${Math.round(config.conditionFactors[g] * 100)}% ${L(lang, "giá gốc", "of base price")}` : "—",
          ] as [string, React.ReactNode]),
          [L(lang, "Trần thưởng hạng khách", "Loyalty bonus cap"),
            config ? fmtVnd(config.tierBonusCap) : "—"],
          [L(lang, "Thời hạn thu máy", "Collection window"),
            config ? `${config.collectionWindowDays} ${L(lang, "ngày", "days")}` : "—"],
        ]} />
        <Button color="primary" className="mt-3" onClick={() => setEditOpen(true)}>
          {L(lang, "Điều chỉnh hệ số", "Adjust factors")}
        </Button>
      </CardBody></Card>
      <CrudFormModal isOpen={editOpen}
        title={L(lang, "Điều chỉnh cấp tình trạng", "Adjust condition grades")}
        submitLabel={L(lang, "Lưu cấu hình", "Save settings")}
        onClose={() => setEditOpen(false)}
        initialValues={{
          factorA: String(Math.round((config?.conditionFactors.A ?? 1) * 100)),
          factorB: String(Math.round((config?.conditionFactors.B ?? 0.8) * 100)),
          factorC: String(Math.round((config?.conditionFactors.C ?? 0.6) * 100)),
          factorD: String(Math.round((config?.conditionFactors.D ?? 0.4) * 100)),
          tierBonusCap: String(config?.tierBonusCap ?? ""),
          collectionWindowDays: String(config?.collectionWindowDays ?? 3),
        }}
        fields={[
          ...TRADE_IN_GRADES.map(g => ({
            name: `factor${g}`,
            label: `${L(lang, GRADE_LABEL[g].vi, GRADE_LABEL[g].en)} (% ${L(lang, "giá gốc", "of base")})`,
            type: "number" as const, required: true, min: 0, max: 100, col: 6,
          })),
          { name: "tierBonusCap", label: L(lang, "Trần thưởng hạng khách (₫)", "Loyalty bonus cap (₫)"),
            type: "number", min: 0, col: 6 },
          { name: "collectionWindowDays", label: L(lang, "Thời hạn thu máy (ngày)", "Collection window (days)"),
            type: "number", min: 1, max: 30, col: 6 },
        ]}
        onSubmit={async v => {
          await updateTradeInConfig(orgId, {
            conditionFactors: {
              A: Number(v.factorA) / 100, B: Number(v.factorB) / 100,
              C: Number(v.factorC) / 100, D: Number(v.factorD) / 100,
            },
            tierBonusCap: v.tierBonusCap ? Number(v.tierBonusCap) : undefined,
            collectionWindowDays: Number(v.collectionWindowDays) || undefined,
          });
          notifySuccess(L(lang, "Đã lưu cấu hình thu cũ.", "Trade-in settings saved."));
          void load();
        }} />
    </React.Fragment>
  );
};

// ── Subsidies ───────────────────────────────────────────────────────────────
const SubsidiesView = () => {
  const lang = useLang();
  const data = useTradeIn(lang);
  const { orgId, subsidies, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const filtered = subsidies.filter(s => matchQuery(search, s.targetModelPattern));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Trợ giá thu cũ", "Trade-in subsidies")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm mẫu máy đích…", "Search target model…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm trợ giá", "Add subsidy")}
        emptyTitle={L(lang, "Chưa có chương trình trợ giá nào", "No subsidies yet")}
        rowKey={s => s.id}
        columns={[
          { key: "pattern", header: L(lang, "Mẫu máy đích áp dụng", "Target model pattern"),
            render: s => <span className="fw-medium">{s.targetModelPattern}</span> },
          { key: "amount", header: L(lang, "Mức trợ giá", "Subsidy amount"), render: s => fmtVnd(s.subsidyAmount) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: s => fmtTime(s.createdAt) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm trợ giá thu cũ", "Add trade-in subsidy")}
        submitLabel={L(lang, "Thêm trợ giá", "Add subsidy")} onClose={() => setCreateOpen(false)}
        initialValues={{ targetModelPattern: "", subsidyAmount: "" }}
        fields={[
          { name: "targetModelPattern", label: L(lang, "Mẫu máy đích (ví dụ: iPhone 16)", "Target model (e.g. iPhone 16)"),
            required: true, col: 7 },
          { name: "subsidyAmount", label: L(lang, "Mức trợ giá (₫)", "Subsidy amount (₫)"),
            type: "number", required: true, min: 1, col: 5 },
        ]}
        onSubmit={async v => {
          await createSubsidy(orgId, {
            targetModelPattern: String(v.targetModelPattern),
            subsidyAmount: Number(v.subsidyAmount),
          });
          notifySuccess(L(lang, "Đã thêm trợ giá.", "Subsidy added."));
          void load();
        }} />
    </React.Fragment>
  );
};

const TradeInSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={L(lang, "Thu cũ đổi mới", "Trade-in")}
        pageTitle={L(lang, "Bán hàng", "Sales")} />
      {section === "valuations" && <ValuationsView />}
      {section === "condition-grades" && <ConditionGradesView />}
      {section === "subsidies" && <SubsidiesView />}
    </div></div>
  );
};

export default TradeInSection;
