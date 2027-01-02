"use client";

import { useTranslation } from "react-i18next";
import { matchesSearch } from "@/lib/mer/text";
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
  ConfirmModal, DetailModal, DetailRows, KpiDashboard, StatusPill,
  countBy, newestFirst, sumBy,
  type ConfirmState,
} from "../documents/bizKit";
import { roundTo } from "@/lib/mer/core";

// Trade-in: valuation workflow (quote → accept against a sale → collect
// the device into used stock), condition-grade factors and target-model
// subsidies. Device model / used SKU are business codes; internal ids
// are never shown.

const VAL_STATUS = {
  quoted: { labelKey: "mer.tradeIn.quoted", color: "info" as const },
  accepted: { labelKey: "mer.tradeIn.accepted", color: "primary" as const },
  collected: { labelKey: "mer.tradeIn.collected", color: "success" as const },
  expired: { labelKey: "mer.tradeIn.expired", color: "danger" as const },
  cancelled: { labelKey: "mer.tradeIn.cancelled", color: "secondary" as const },
};
const GRADE_LABEL: Record<string, { labelKey: string }> = {
  A: { labelKey: "mer.tradeIn.aLikeNew" },
  B: { labelKey: "mer.tradeIn.bGood" },
  C: { labelKey: "mer.tradeIn.cFair" },
  D: { labelKey: "mer.tradeIn.dPoor" },
};

function useTradeIn() {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.tradeIn.couldNotLoadTradeInData")));
    } finally { setLoading(false); }
  }, [orgId]);
  useEffect(() => { void load(); }, [load]);
  return { orgId, vals, subsidies, config, loading, error, load };
}
type TradeInData = ReturnType<typeof useTradeIn>;

function Dashboard({ data }: { data: TradeInData }) {
  const { t } = useTranslation();
  const byStatus = countBy(data.vals, v => v.status);
  return (
    <KpiDashboard
      kpis={[
        { label: t("mer.tradeIn.valuations"), value: data.vals.length, icon: "ri-smartphone-line", color: "primary" },
        { label: t("mer.tradeIn.awaitingCollection"),
          value: data.vals.filter(v => v.status === "accepted").length, icon: "ri-time-line", color: "warning" },
        { label: t("mer.tradeIn.collected"),
          value: data.vals.filter(v => v.status === "collected").length, icon: "ri-checkbox-circle-line", color: "success" },
        { label: t("mer.tradeIn.totalDeductionApplied"),
          value: fmtVnd(sumBy(data.vals, v => v.totalDeduction)), icon: "ri-money-dollar-circle-line", color: "info" },
      ]}
      chartTitle={t("mer.tradeIn.valuationsByStatus")}
      chart={Object.entries(VAL_STATUS).map(([k, v]) => ({
        label: t(v.labelKey), value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Valuations ──────────────────────────────────────────────────────────────
const ValuationsView = () => {
  const { t } = useTranslation();
  const data = useTradeIn();
  const { orgId, vals, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<TradeInValuation | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = vals.filter(v => (!status || v.status === status) &&
    matchesSearch(search, v.deviceModel, v.deviceSerial, v.targetModel, v.usedSkuCode));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.tradeIn.tradeInValuations")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.tradeIn.searchDeviceSerialTargetModel")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.tradeIn.newValuation")}
        emptyTitle={t("mer.tradeIn.noValuationsYet")}
        onRowClick={setSelected} rowKey={v => v.id}
        toolbar={
          <React.Fragment>
            <Input type="select" style={{ width: 180 }} value={status}
              onChange={e => setStatus(e.target.value)}
              aria-label={t("mer.tradeIn.filterByStatus")}>
              <option value="">{t("mer.tradeIn.allStatuses")}</option>
              {Object.entries(VAL_STATUS).map(([k, v]) => (
                <option key={k} value={k}>{t(v.labelKey)}</option>))}
            </Input>
            <Button color="light" onClick={async () => {
              try {
                await expireOverdueValuations(orgId);
                notifySuccess(t("mer.tradeIn.overdueValuationsExpired"));
                void load();
              } catch (e) { notifyError(e); }
            }}>
              {t("mer.tradeIn.expireOverdue")}
            </Button>
          </React.Fragment>
        }
        columns={[
          { key: "device", header: t("mer.tradeIn.oldDevice"), render: v => <span className="fw-medium">{v.deviceModel}</span> },
          { key: "grade", header: t("mer.tradeIn.condition"), render: v => t(GRADE_LABEL[v.conditionGrade].labelKey) },
          { key: "value", header: t("mer.tradeIn.tradeInValue"), render: v => fmtVnd(v.tradeInValue) },
          { key: "deduction", header: t("mer.tradeIn.totalDeduction"), render: v => fmtVnd(v.totalDeduction) },
          { key: "deadline", header: t("mer.tradeIn.collectionDeadline"), render: v => fmtTime(v.collectionDeadline) },
          { key: "created", header: t("mer.tradeIn.created"), render: v => fmtTime(v.createdAt) },
          { key: "status", header: t("mer.tradeIn.status"), render: v => <StatusPill status={v.status} map={VAL_STATUS} /> },
          { key: "actions", header: "", render: v => (
            <CrudRowActions actions={[
              { label: t("mer.tradeIn.acceptTradeIn"), icon: "ri-check-line",
                hidden: v.status !== "quoted",
                onClick: () => setConfirm({
                  title: t("mer.tradeIn.acceptThisTradeIn"),
                  message: `${v.deviceModel} · ${fmtVnd(v.totalDeduction)}`,
                  confirmLabel: t("mer.tradeIn.accept"),
                  onConfirm: async () => {
                    await acceptValuation(orgId, v.id, {});
                    notifySuccess(t("mer.tradeIn.acceptedAwaitingDeviceCollection"));
                    void load();
                  },
                }) },
              { label: t("mer.tradeIn.deviceCollected"), icon: "ri-inbox-archive-line",
                hidden: v.status !== "accepted",
                onClick: () => setConfirm({
                  title: t("mer.tradeIn.confirmDeviceCollection"),
                  message: t("mer.tradeIn.willEnterUsedStockAs", { v0: v.deviceModel, v1: v.usedSkuCode }),
                  confirmLabel: t("mer.tradeIn.collected"),
                  onConfirm: async () => {
                    await collectValuation(orgId, v.id, {});
                    notifySuccess(t("mer.tradeIn.deviceCollectedIntoUsedStock"));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.tradeIn.newTradeInValuation")}
        submitLabel={t("mer.tradeIn.valueDevice")} onClose={() => setCreateOpen(false)}
        initialValues={{ deviceModel: "", deviceSerial: "", conditionGrade: "B",
          basePrice: "", targetModel: "", salePrice: "", customerCode: "" }}
        fields={[
          { name: "deviceModel", label: t("mer.tradeIn.oldDeviceModel"), required: true, col: 6 },
          { name: "deviceSerial", label: t("mer.tradeIn.oldDeviceSerialImei"), col: 6 },
          { name: "conditionGrade", label: t("mer.tradeIn.conditionGrade"), type: "select", required: true, col: 6,
            options: TRADE_IN_GRADES.map(g => ({ value: g, label: t(GRADE_LABEL[g].labelKey) })) },
          { name: "basePrice", label: t("mer.tradeIn.baseTradeInPrice"),
            type: "number", required: true, min: 0, col: 6 },
          { name: "targetModel", label: t("mer.tradeIn.targetNewModel"), col: 6 },
          { name: "salePrice", label: t("mer.tradeIn.newDevicePrice"), type: "number", min: 0, col: 6 },
          { name: "customerCode", label: t("mer.tradeIn.customerCode"), col: 6 },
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
          notifySuccess(t("mer.tradeIn.deviceValued"));
          void load();
        }} />
      <DetailModal isOpen={!!selected} title={selected?.deviceModel ?? ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [t("mer.tradeIn.status"), <StatusPill key="s" status={selected.status} map={VAL_STATUS} />],
            [t("mer.tradeIn.serialImei"), selected.deviceSerial ?? "—"],
            [t("mer.tradeIn.conditionGrade"), t(GRADE_LABEL[selected.conditionGrade].labelKey)],
            [t("mer.tradeIn.basePrice"), fmtVnd(selected.basePrice)],
            [t("mer.tradeIn.conditionAdjustedValue"), fmtVnd(selected.tradeInValue)],
            [t("mer.tradeIn.loyaltyTierBonus"), fmtVnd(selected.tierBonusAmount)],
            [t("mer.tradeIn.targetModelSubsidy"), fmtVnd(selected.subsidyAmount)],
            [t("mer.tradeIn.totalDeduction2"), fmtVnd(selected.totalDeduction)],
            [t("mer.tradeIn.targetModel"), selected.targetModel ?? "—"],
            [t("mer.tradeIn.amountDue"),
              selected.amountDue === undefined ? "—" : fmtVnd(selected.amountDue)],
            [t("mer.tradeIn.usedStockSku"), selected.usedSkuCode],
            [t("mer.tradeIn.collectionDeadline"), fmtTime(selected.collectionDeadline)],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Condition grades (settings) ─────────────────────────────────────────────
const ConditionGradesView = () => {
  const { t } = useTranslation();
  const data = useTradeIn();
  const { orgId, config, error, load } = data;
  const [editOpen, setEditOpen] = useState(false);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.tradeIn.deviceConditionGrades")}</h5>
        <DetailRows rows={[
          ...TRADE_IN_GRADES.map(g => [
            t(GRADE_LABEL[g].labelKey),
            config ? `${roundTo(config.conditionFactors[g] * 100)}% ${t("mer.tradeIn.ofBasePrice")}` : "—",
          ] as [string, React.ReactNode]),
          [t("mer.tradeIn.loyaltyBonusCap"),
            config ? fmtVnd(config.tierBonusCap) : "—"],
          [t("mer.tradeIn.collectionWindow"),
            config ? `${config.collectionWindowDays} ${t("mer.tradeIn.days")}` : "—"],
        ]} />
        <Button color="primary" className="mt-3" onClick={() => setEditOpen(true)}>
          {t("mer.tradeIn.adjustFactors")}
        </Button>
      </CardBody></Card>
      <CrudFormModal isOpen={editOpen}
        title={t("mer.tradeIn.adjustConditionGrades")}
        submitLabel={t("mer.tradeIn.saveSettings")}
        onClose={() => setEditOpen(false)}
        initialValues={{
          factorA: String(roundTo((config?.conditionFactors.A ?? 1) * 100)),
          factorB: String(roundTo((config?.conditionFactors.B ?? 0.8) * 100)),
          factorC: String(roundTo((config?.conditionFactors.C ?? 0.6) * 100)),
          factorD: String(roundTo((config?.conditionFactors.D ?? 0.4) * 100)),
          tierBonusCap: String(config?.tierBonusCap ?? ""),
          collectionWindowDays: String(config?.collectionWindowDays ?? 3),
        }}
        fields={[
          ...TRADE_IN_GRADES.map(g => ({
            name: `factor${g}`,
            label: `${t(GRADE_LABEL[g].labelKey)} (% ${t("mer.tradeIn.ofBase")})`,
            type: "number" as const, required: true, min: 0, max: 100, col: 6,
          })),
          { name: "tierBonusCap", label: t("mer.tradeIn.loyaltyBonusCap2"),
            type: "number", min: 0, col: 6 },
          { name: "collectionWindowDays", label: t("mer.tradeIn.collectionWindowDays"),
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
          notifySuccess(t("mer.tradeIn.tradeInSettingsSaved"));
          void load();
        }} />
    </React.Fragment>
  );
};

// ── Subsidies ───────────────────────────────────────────────────────────────
const SubsidiesView = () => {
  const { t } = useTranslation();
  const data = useTradeIn();
  const { orgId, subsidies, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const filtered = subsidies.filter(s => matchesSearch(search, s.targetModelPattern));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.tradeIn.tradeInSubsidies")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.tradeIn.searchTargetModel")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.tradeIn.addSubsidy")}
        emptyTitle={t("mer.tradeIn.noSubsidiesYet")}
        rowKey={s => s.id}
        columns={[
          { key: "pattern", header: t("mer.tradeIn.targetModelPattern"),
            render: s => <span className="fw-medium">{s.targetModelPattern}</span> },
          { key: "amount", header: t("mer.tradeIn.subsidyAmount"), render: s => fmtVnd(s.subsidyAmount) },
          { key: "created", header: t("mer.tradeIn.created"), render: s => fmtTime(s.createdAt) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.tradeIn.addTradeInSubsidy")}
        submitLabel={t("mer.tradeIn.addSubsidy")} onClose={() => setCreateOpen(false)}
        initialValues={{ targetModelPattern: "", subsidyAmount: "" }}
        fields={[
          { name: "targetModelPattern", label: t("mer.tradeIn.targetModelEGIphone16"),
            required: true, col: 7 },
          { name: "subsidyAmount", label: t("mer.tradeIn.subsidyAmount2"),
            type: "number", required: true, min: 1, col: 5 },
        ]}
        onSubmit={async v => {
          await createSubsidy(orgId, {
            targetModelPattern: String(v.targetModelPattern),
            subsidyAmount: Number(v.subsidyAmount),
          });
          notifySuccess(t("mer.tradeIn.subsidyAdded"));
          void load();
        }} />
    </React.Fragment>
  );
};

const TradeInSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={t("mer.tradeIn.tradeIn")}
        pageTitle={t("mer.tradeIn.sales")} />
      {section === "valuations" && <ValuationsView />}
      {section === "condition-grades" && <ConditionGradesView />}
      {section === "subsidies" && <SubsidiesView />}
    </div></div>
  );
};

export default TradeInSection;
