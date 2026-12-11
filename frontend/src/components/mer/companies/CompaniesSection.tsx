"use client";

import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import type { TFunction } from "i18next";
import { matchesSearch } from "@/lib/mer/text";
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, CardBody, Input, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  accountantPortfolio, companiesOrgId, consolidatedRealtime, consolidate,
  grantAccountantAccess, intercompanyMatching, listAccountantGrants,
  listCompanies, listIntercompanyTransactions, listSubsidiaries,
  recordIntercompanyTransaction, recordPointsSettlement, registerCompany,
  revokeAccountantAccess, updateCompany,
  type AccountantGrant, type Company, type ConsolidationReport,
  type ConsolidatedRealtime, type IntercompanyMatching,
  type IntercompanyTransaction,
} from "@/lib/mer/companies";
import {
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, StatusPill,
  TAX_CODE_RE, countBy, displayCode, newestFirst, sumBy,
  type ConfirmState,
} from "../documents/bizKit";

// Multi-company: registry CRUD (tax-code inline validation), intercompany
// transactions, consolidation + realtime view + two-sided matching,
// chain-points settlement and outsourced-accountant grants. Consolidation
// is a plain sum of trial balances — the screen says so, per backend doc.

const COMPANY_STATUS = {
  active: { labelKey: "mer.companies.active", color: "success" as const },
  inactive: { labelKey: "mer.companies.inactive", color: "secondary" as const },
  revoked: { labelKey: "mer.companies.revoked", color: "danger" as const },
};
const TX_TYPE: Record<string, { labelKey: string }> = {
  sale: { labelKey: "mer.companies.sale" }, purchase: { labelKey: "mer.companies.purchase" },
  loan: { labelKey: "mer.companies.loan" }, service: { labelKey: "mer.companies.service" },
  dividend: { labelKey: "mer.companies.dividend" }, other: { labelKey: "mer.companies.other" },
};
const ROLE_LABEL: Record<string, { labelKey: string }> = {
  viewer: { labelKey: "mer.companies.viewer" },
  preparer: { labelKey: "mer.companies.preparer" },
  approver: { labelKey: "mer.companies.approver" },
};

function useCompanies() {
  const { t } = useTranslation();
  const orgId = companiesOrgId();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [txs, setTxs] = useState<IntercompanyTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [cs, ts] = await Promise.all([
        listCompanies(orgId, {}, 1, 100),
        listIntercompanyTransactions(orgId, {}, 1, 100),
      ]);
      setCompanies(newestFirst(cs.items));
      setTxs(newestFirst(ts.items));
    } catch (e) {
      setError(errText(e, t("mer.companies.couldNotLoadCompanies")));
    } finally { setLoading(false); }
  }, [orgId]);
  useEffect(() => { void load(); }, [load]);
  const nameOf = useCallback(
    (id: string) => companies.find(c => c.id === id)?.name ?? t("mer.companies.unknownCompany"), [companies, t]);
  return { orgId, companies, txs, loading, error, load, nameOf };
}

function Dashboard({ companies, txs }: {
  companies: Company[]; txs: IntercompanyTransaction[];
}) {
  const { t } = useTranslation();
  const byType = countBy(txs, t => t.type);
  return (
    <KpiDashboard
      kpis={[
        { label: t("mer.companies.totalCompanies"), value: companies.length, icon: "ri-building-line", color: "primary" },
        { label: t("mer.companies.active"), value: companies.filter(c => c.status === "active").length, icon: "ri-checkbox-circle-line", color: "success" },
        { label: t("mer.companies.intercompanyTransactions"), value: txs.length, icon: "ri-exchange-line", color: "info" },
        { label: t("mer.companies.totalTransactionValue"), value: fmtVnd(sumBy(txs, t => t.amount)), icon: "ri-money-dollar-circle-line", color: "warning" },
      ]}
      chartTitle={t("mer.companies.intercompanyTransactionsByType")}
      chart={Object.entries(TX_TYPE).map(([k, v]) => ({
        label: t(v.labelKey), value: byType.get(k) ?? 0,
      }))}
    />
  );
}

const companyOptions = (companies: Company[], t: TFunction, includeNone = false) => [
  ...(includeNone ? [{ value: "", label: t("mer.companies.noParentCompany") }] : []),
  ...companies.map(c => ({ value: c.id, label: `${c.code} · ${c.name}` })),
];
const taxField = (t: TFunction) => ({
  name: "taxCode", label: t("mer.companies.taxCode"), col: 6, pattern: TAX_CODE_RE,
  patternMessage: t("mer.companies.taxCodeIs10DigitsOr10"),
});

// ── Companies ───────────────────────────────────────────────────────────────
const CompaniesView = () => {
  const { t } = useTranslation();
  const { orgId, companies, txs, loading, error, load, nameOf } = useCompanies();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Company | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Company | null>(null);
  const [subsidiaries, setSubsidiaries] = useState<Company[]>([]);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = companies.filter(
    c => (!status || c.status === status) && matchesSearch(search, c.code, c.name, c.taxCode));
  const openDetail = async (c: Company) => {
    setSelected(c);
    try { setSubsidiaries(newestFirst(await listSubsidiaries(orgId, c.id))); }
    catch { setSubsidiaries([]); }
  };
  const fields = (isEdit: boolean) => [
    { name: "code", label: t("mer.companies.companyCode"), required: true, col: 4,
      disabled: isEdit, pattern: CODE_RE,
      patternMessage: t("mer.companies.codeMayContainLettersDigitsDotsAnd") },
    { name: "name", label: t("mer.companies.companyName"), required: true, col: 8 },
    taxField(t),
    { name: "parentCompanyId", label: t("mer.companies.parentCompany"),
      type: "select" as const, col: 6,
      options: companyOptions(companies.filter(c => c.id !== editing?.id), t, true) },
    ...(isEdit ? [{ name: "status", label: t("mer.companies.status"),
      type: "select" as const, col: 6,
      options: [
        { value: "active", label: t("mer.companies.active") },
        { value: "inactive", label: t("mer.companies.inactive") },
      ] }] : []),
  ];
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard companies={companies} txs={txs} />
      <CrudDataTable
        title={t("mer.companies.companies")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.companies.searchCodeNameTaxCode")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.companies.addCompany")}
        emptyTitle={t("mer.companies.noCompaniesYet")}
        onRowClick={c => void openDetail(c)} rowKey={c => c.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.companies.filterByStatus")}>
            <option value="">{t("mer.companies.allStatuses")}</option>
            <option value="active">{t("mer.companies.active")}</option>
            <option value="inactive">{t("mer.companies.inactive")}</option>
          </Input>
        }
        columns={[
          { key: "code", header: t("mer.companies.code"), render: c => <span className="fw-medium">{c.code}</span> },
          { key: "name", header: t("mer.companies.companyName"), render: c => c.name },
          { key: "tax", header: t("mer.companies.taxCode"), render: c => c.taxCode ?? "—" },
          { key: "parent", header: t("mer.companies.parent"), render: c => (c.parentCompanyId ? nameOf(c.parentCompanyId) : "—") },
          { key: "created", header: t("mer.companies.created"), render: c => fmtTime(c.createdAt) },
          { key: "status", header: t("mer.companies.status"), render: c => <StatusPill status={c.status} map={COMPANY_STATUS} /> },
          { key: "actions", header: "", render: c => (
            <CrudRowActions actions={[
              { label: t("mer.companies.viewDetail"), icon: "ri-eye-fill", onClick: () => void openDetail(c) },
              { label: t("mer.companies.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(c) },
              { label: c.status === "active" ? t("mer.companies.deactivate") : t("mer.companies.reactivate"),
                icon: "ri-forbid-line", color: c.status === "active" ? "warning" : "success",
                onClick: () => setConfirm({
                  title: c.status === "active" ? t("mer.companies.deactivateCompany") : t("mer.companies.reactivateCompany"),
                  message: c.name, confirmLabel: t("mer.companies.confirm"),
                  color: c.status === "active" ? "warning" : "success",
                  onConfirm: async () => {
                    await updateCompany(orgId, c.id, { status: c.status === "active" ? "inactive" : "active" });
                    notifySuccess(t("mer.companies.companyStatusUpdated"));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.companies.addCompany")}
        submitLabel={t("mer.companies.addCompany")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", taxCode: "", parentCompanyId: "" }}
        fields={fields(false)}
        onSubmit={async v => {
          await registerCompany(orgId, {
            code: String(v.code), name: String(v.name),
            taxCode: String(v.taxCode) || undefined,
            parentCompanyId: String(v.parentCompanyId) || undefined,
          });
          notifySuccess(t("mer.companies.companyAdded")); void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={t("mer.companies.editCompany")}
        submitLabel={t("mer.companies.saveChanges")} onClose={() => setEditing(null)}
        initialValues={{ code: editing?.code ?? "", name: editing?.name ?? "",
          taxCode: editing?.taxCode ?? "", parentCompanyId: editing?.parentCompanyId ?? "",
          status: editing?.status ?? "active" }}
        fields={fields(true)}
        onSubmit={async v => {
          if (!editing) return;
          await updateCompany(orgId, editing.id, {
            name: String(v.name), taxCode: String(v.taxCode) || undefined,
            parentCompanyId: String(v.parentCompanyId) || undefined,
            status: String(v.status) as Company["status"],
          });
          notifySuccess(t("mer.companies.companyUpdated")); void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${selected.code} · ${selected.name}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [t("mer.companies.taxCode"), selected.taxCode ?? "—"],
              [t("mer.companies.parentCompany"), selected.parentCompanyId ? nameOf(selected.parentCompanyId) : "—"],
              [t("mer.companies.status"), <StatusPill key="s" status={selected.status} map={COMPANY_STATUS} />],
              [t("mer.companies.created"), fmtTime(selected.createdAt)],
            ]} />
            <h6 className="mt-3">{t("mer.companies.directSubsidiaries")}</h6>
            {subsidiaries.length === 0
              ? <p className="text-muted mb-0">{t("mer.companies.noSubsidiariesYet")}</p>
              : (
                <Table responsive className="align-middle mb-0">
                  <thead><tr><th>{t("mer.companies.code")}</th><th>{t("mer.companies.name")}</th>
                    <th>{t("mer.companies.status")}</th></tr></thead>
                  <tbody>{subsidiaries.map(s => (
                    <tr key={s.id}><td>{s.code}</td><td>{s.name}</td>
                      <td><StatusPill status={s.status} map={COMPANY_STATUS} /></td></tr>
                  ))}</tbody>
                </Table>
              )}
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Intercompany transactions ───────────────────────────────────────────────
const IntercompanyView = () => {
  const { t } = useTranslation();
  const { orgId, companies, txs, loading, error, load, nameOf } = useCompanies();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<IntercompanyTransaction | null>(null);
  const filtered = txs.filter(t => (!type || t.type === type) &&
    matchesSearch(search, nameOf(t.fromCompanyId), nameOf(t.toCompanyId), t.reference, t.note));
  const typeLabel = (type: string) => (TX_TYPE[type] ? t(TX_TYPE[type].labelKey) : enumLabel(t, type));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard companies={companies} txs={txs} />
      <CrudDataTable
        title={t("mer.companies.intercompanyTransactions")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.companies.searchCompanyReference")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.companies.recordTransaction")}
        emptyTitle={t("mer.companies.noTransactionsYet")}
        onRowClick={setSelected} rowKey={t => t.id}
        toolbar={
          <Input type="select" style={{ width: 170 }} value={type}
            onChange={e => setType(e.target.value)}
            aria-label={t("mer.companies.filterByType")}>
            <option value="">{t("mer.companies.allTypes")}</option>
            {Object.entries(TX_TYPE).map(([k, v]) => (
              <option key={k} value={k}>{t(v.labelKey)}</option>))}
          </Input>
        }
        columns={[
          { key: "from", header: t("mer.companies.from"), render: t => nameOf(t.fromCompanyId) },
          { key: "to", header: t("mer.companies.to"), render: t => nameOf(t.toCompanyId) },
          { key: "type", header: t("mer.companies.type"), render: t => typeLabel(t.type) },
          { key: "amount", header: t("mer.companies.amount"), render: t => fmtVnd(t.amount) },
          { key: "date", header: t("mer.companies.date"), render: t => fmtTime(t.date) },
          { key: "ref", header: t("mer.companies.reference"), render: t => t.reference ?? "—" },
        ]}
      />
      <CrudFormModal isOpen={createOpen}
        title={t("mer.companies.recordIntercompanyTransaction")}
        submitLabel={t("mer.companies.record")} onClose={() => setCreateOpen(false)}
        initialValues={{ fromCompanyId: companies[0]?.id ?? "", toCompanyId: companies[1]?.id ?? "",
          type: "sale", amount: "", reference: "", note: "" }}
        fields={[
          { name: "fromCompanyId", label: t("mer.companies.fromCompany"), type: "select", required: true, col: 6, options: companyOptions(companies, t) },
          { name: "toCompanyId", label: t("mer.companies.toCompany"), type: "select", required: true, col: 6,
            options: companyOptions(companies, t),
            validate: (v, values) => v && v === values.fromCompanyId
              ? t("mer.companies.theTwoCompaniesMustDiffer") : null },
          { name: "type", label: t("mer.companies.type2"), type: "select", required: true, col: 6,
            options: Object.entries(TX_TYPE).map(([k, v]) => ({ value: k, label: t(v.labelKey) })) },
          { name: "amount", label: t("mer.companies.amount2"), type: "number", required: true, min: 1, col: 6 },
          { name: "reference", label: t("mer.companies.reference"), col: 6 },
          { name: "note", label: t("mer.companies.note"), col: 6 },
        ]}
        onSubmit={async v => {
          await recordIntercompanyTransaction(orgId, {
            fromCompanyId: String(v.fromCompanyId), toCompanyId: String(v.toCompanyId),
            type: String(v.type) as IntercompanyTransaction["type"],
            amount: Number(v.amount),
            reference: String(v.reference) || undefined,
            note: String(v.note) || undefined,
          });
          notifySuccess(t("mer.companies.transactionRecorded"));
          void load();
        }} />
      <DetailModal isOpen={!!selected} title={t("mer.companies.transactionDetail")}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [t("mer.companies.from"), nameOf(selected.fromCompanyId)],
            [t("mer.companies.to"), nameOf(selected.toCompanyId)],
            [t("mer.companies.type"), typeLabel(selected.type)],
            [t("mer.companies.amount"), fmtVnd(selected.amount)],
            [t("mer.companies.date"), fmtTime(selected.date)],
            [t("mer.companies.reference"), selected.reference ?? "—"],
            [t("mer.companies.note"), selected.note ?? "—"],
            [t("mer.companies.mirrorNote"), selected.mirrorNote],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Consolidation (+ realtime + matching) ───────────────────────────────────
const ConsolidationView = () => {
  const { t } = useTranslation();
  const { orgId, companies, txs, error, nameOf } = useCompanies();
  const [period, setPeriod] = useState("");
  const [report, setReport] = useState<ConsolidationReport | null>(null);
  const [realtime, setRealtime] = useState<ConsolidatedRealtime | null>(null);
  const [matching, setMatching] = useState<IntercompanyMatching | null>(null);
  const [busy, setBusy] = useState(false);
  const periodInvalid = !!period && !/^\d{4}-\d{2}$/.test(period);
  const run = async () => {
    setBusy(true);
    try {
      const [rep, rt, match] = await Promise.all([
        consolidate(orgId, [orgId], period || undefined),
        consolidatedRealtime(orgId, { period: period || undefined }),
        intercompanyMatching(orgId),
      ]);
      setReport(rep); setRealtime(rt); setMatching(match);
      notifySuccess(t("mer.companies.consolidationGenerated"));
    } catch (e) {
      notifyError(e, t("mer.companies.couldNotConsolidate"));
    } finally { setBusy(false); }
  };
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard companies={companies} txs={txs} />
      <Card><CardBody>
        <h5 className="card-title mb-2">{t("mer.companies.consolidatedReport")}</h5>
        <Alert color="info" className="py-2">
          {t("mer.companies.theConsolidatedReportIsAPlainSum")}
        </Alert>
        <div className="d-flex gap-2 align-items-end flex-wrap">
          <div style={{ width: 220 }}>
            <label className="form-label">{t("mer.companies.periodYyyyMm")}</label>
            <Input value={period} placeholder="2026-12" invalid={periodInvalid}
              onChange={e => setPeriod(e.target.value.replace(/[^0-9-]/g, ""))} />
            {periodInvalid && (
              <div className="invalid-feedback d-block">
                {t("mer.companies.periodMustBeYyyyMm")}
              </div>)}
          </div>
          <Button color="primary" disabled={busy || periodInvalid} onClick={() => void run()}>
            {t("mer.companies.consolidateNow")}
          </Button>
        </div>
        {report && (
          <React.Fragment>
            <p className="text-muted fs-13 mt-3">
              {t("mer.companies.generated")} {fmtTime(report.generatedAt)} ·{" "}
              {report.balanced ? t("mer.companies.balanced") : t("mer.companies.notBalanced")} ·{" "}
              {t("mer.companies.totalDebit")} {fmtVnd(report.totalDebit)} ·{" "}
              {t("mer.companies.totalCredit")} {fmtVnd(report.totalCredit)}
            </p>
            <Table responsive hover className="align-middle">
              <thead><tr>
                <th>{t("mer.companies.account")}</th>
                <th>{t("mer.companies.accountName")}</th>
                <th className="text-end">{t("mer.companies.debit")}</th>
                <th className="text-end">{t("mer.companies.credit")}</th>
              </tr></thead>
              <tbody>
                {report.rows.map(r => (
                  <tr key={r.accountCode}><td>{r.accountCode}</td><td>{r.name}</td>
                    <td className="text-end">{fmtVnd(r.totalDebit)}</td>
                    <td className="text-end">{fmtVnd(r.totalCredit)}</td></tr>
                ))}
                {report.rows.length === 0 && (
                  <tr><td colSpan={4} className="text-muted">
                    {t("mer.companies.noTrialBalanceDataForThisPeriod")}
                  </td></tr>)}
              </tbody>
            </Table>
          </React.Fragment>
        )}
      </CardBody></Card>
      {realtime && (
        <CrudDataTable
          title={t("mer.companies.intercompanyFlowByEntityRealtime")}
          rows={realtime.perCompany} rowKey={r => r.companyId}
          emptyTitle={t("mer.companies.noEntitiesYet")}
          columns={[
            { key: "company", header: t("mer.companies.company"), render: r => `${r.code} · ${r.name}` },
            { key: "in", header: t("mer.companies.incoming"), render: r => fmtVnd(r.intercompanyIn) },
            { key: "out", header: t("mer.companies.outgoing"), render: r => fmtVnd(r.intercompanyOut) },
            { key: "net", header: t("mer.companies.net"), render: r => fmtVnd(r.netIntercompany) },
          ]} />
      )}
      {matching && (
        <Card><CardBody>
          <h5 className="card-title mb-2">{t("mer.companies.twoSidedMatching")}</h5>
          <p className="mb-2">
            {t("mer.companies.pairsMatched", { v0: matching.matchedCount })} ·{" "}
            {t("mer.companies.unmatched", { v0: matching.unmatchedCount })}
            {realtime && <> · {t("mer.companies.eliminationCandidates")}: {fmtVnd(realtime.eliminationTotal)}</>}
          </p>
          {matching.unmatched.length > 0 && (
            <Table responsive className="align-middle mb-0">
              <thead><tr>
                <th>{t("mer.companies.from2")}</th><th>{t("mer.companies.to2")}</th>
                <th>{t("mer.companies.type")}</th><th>{t("mer.companies.amount")}</th>
                <th>{t("mer.companies.date")}</th>
              </tr></thead>
              <tbody>{matching.unmatched.map(u => (
                <tr key={u.id}><td>{nameOf(u.fromCompanyId)}</td><td>{nameOf(u.toCompanyId)}</td>
                  <td>{(TX_TYPE[u.type] ? t(TX_TYPE[u.type].labelKey) : enumLabel(t, u.type))}</td>
                  <td>{fmtVnd(u.amount)}</td><td>{fmtTime(u.date)}</td></tr>
              ))}</tbody>
            </Table>
          )}
        </CardBody></Card>
      )}
    </React.Fragment>
  );
};

// ── Chain points settlement ─────────────────────────────────────────────────
const PointsSettlementsView = () => {
  const { t } = useTranslation();
  const { orgId, companies, txs, error, load } = useCompanies();
  const [createOpen, setCreateOpen] = useState(false);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard companies={companies} txs={txs} />
      <Card><CardBody>
        <h5 className="card-title mb-2">{t("mer.companies.chainPointsSettlement")}</h5>
        <p className="text-muted">
          {t("mer.companies.settleLoyaltyPointsBetweenChainCompaniesThe")}
        </p>
        <Button color="primary" onClick={() => setCreateOpen(true)}>
          <i className="ri-add-line me-1"></i>{t("mer.companies.settlePoints")}
        </Button>
      </CardBody></Card>
      <CrudFormModal isOpen={createOpen}
        title={t("mer.companies.chainPointsSettlement")}
        submitLabel={t("mer.companies.settle")} onClose={() => setCreateOpen(false)}
        initialValues={{ chainId: "", fromCompanyId: companies[0]?.id ?? "",
          toCompanyId: companies[1]?.id ?? "", netPoints: "", pointsToVnd: "1", reference: "" }}
        fields={[
          { name: "chainId", label: t("mer.companies.chainCode"), required: true, col: 6, pattern: CODE_RE,
            patternMessage: t("mer.companies.codeMayContainLettersDigitsDotsAnd") },
          { name: "reference", label: t("mer.companies.reference"), col: 6 },
          { name: "fromCompanyId", label: t("mer.companies.fromCompany"), type: "select", required: true, col: 6, options: companyOptions(companies, t) },
          { name: "toCompanyId", label: t("mer.companies.toCompany"), type: "select", required: true, col: 6,
            options: companyOptions(companies, t),
            validate: (v, values) => v && v === values.fromCompanyId
              ? t("mer.companies.theTwoCompaniesMustDiffer") : null },
          { name: "netPoints", label: t("mer.companies.netPoints"), type: "number", required: true, min: 1, col: 6 },
          { name: "pointsToVnd", label: t("mer.companies.valuePerPoint"), type: "number", required: true, min: 1, col: 6 },
        ]}
        onSubmit={async v => {
          await recordPointsSettlement(orgId, {
            chainId: String(v.chainId), fromCompanyId: String(v.fromCompanyId),
            toCompanyId: String(v.toCompanyId), netPoints: Number(v.netPoints),
            pointsToVnd: Number(v.pointsToVnd),
            reference: String(v.reference) || undefined,
          });
          notifySuccess(t("mer.companies.pointsSettled"));
          void load();
        }} />
    </React.Fragment>
  );
};

// ── Accountant grants / portfolio ───────────────────────────────────────────
const AccountantGrantsView = () => {
  const { t } = useTranslation();
  const { orgId, companies, txs, error, nameOf } = useCompanies();
  const [grants, setGrants] = useState<AccountantGrant[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [portfolioId, setPortfolioId] = useState("");
  const [portfolio, setPortfolio] = useState<{ code: string; name: string; role: string }[]>([]);
  const loadGrants = useCallback(async () => {
    try { setGrants(newestFirst(await listAccountantGrants(orgId))); }
    catch (e) { notifyError(e, t("mer.companies.couldNotLoadAccountantGrants")); }
  }, [orgId]);
  useEffect(() => { void loadGrants(); }, [loadGrants]);
  const filtered = grants.filter(g =>
    matchesSearch(search, g.accountantId, nameOf(g.companyId), g.role, g.status));
  const roleLabel = (r: string) => (ROLE_LABEL[r] ? t(ROLE_LABEL[r].labelKey) : enumLabel(t, r));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard companies={companies} txs={txs} />
      <CrudDataTable
        title={t("mer.companies.outsourcedAccountantAccess")}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.companies.searchAccountantCompany")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.companies.grantAccess")}
        emptyTitle={t("mer.companies.noAccountantGrantsYet")}
        rowKey={g => g.id}
        columns={[
          { key: "accountant", header: t("mer.companies.accountant"), render: g => displayCode(g.accountantId, t("mer.companies.outsourcedAccountant")) },
          { key: "company", header: t("mer.companies.company"), render: g => nameOf(g.companyId) },
          { key: "role", header: t("mer.companies.role"), render: g => roleLabel(g.role) },
          { key: "status", header: t("mer.companies.status"), render: g => <StatusPill status={g.status} map={COMPANY_STATUS} /> },
          { key: "created", header: t("mer.companies.granted"), render: g => fmtTime(g.createdAt) },
          { key: "actions", header: "", render: g => (
            <CrudRowActions actions={[
              { label: t("mer.companies.revokeAccess"), icon: "ri-forbid-line", color: "danger",
                hidden: g.status !== "active",
                onClick: () => setConfirm({
                  title: t("mer.companies.revokeAccountantAccess"),
                  message: `${displayCode(g.accountantId, t("mer.companies.outsourcedAccountant"))} · ${nameOf(g.companyId)}`,
                  confirmLabel: t("mer.companies.revoke"), color: "danger",
                  onConfirm: async () => {
                    await revokeAccountantAccess(orgId, g.id);
                    notifySuccess(t("mer.companies.accessRevoked"));
                    void loadGrants();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.companies.accountantPortfolio")}</h5>
        <div className="d-flex gap-2 flex-wrap">
          <Input style={{ maxWidth: 320 }} value={portfolioId}
            placeholder={t("mer.companies.accountantCode")}
            onChange={e => setPortfolioId(e.target.value)} />
          <Button color="primary" disabled={!portfolioId.trim()}
            onClick={async () => {
              try {
                const p = await accountantPortfolio(orgId, portfolioId.trim().replace(/\s+/g, " "));
                setPortfolio(p.companies);
              } catch (e) { notifyError(e); }
            }}>
            {t("mer.companies.lookUp")}
          </Button>
        </div>
        {portfolio.length > 0 && (
          <Table responsive className="align-middle mt-3 mb-0">
            <thead><tr><th>{t("mer.companies.code")}</th><th>{t("mer.companies.company")}</th>
              <th>{t("mer.companies.role")}</th></tr></thead>
            <tbody>{portfolio.map(c => (
              <tr key={c.code}><td>{c.code}</td><td>{c.name}</td><td>{roleLabel(c.role)}</td></tr>
            ))}</tbody>
          </Table>
        )}
      </CardBody></Card>
      <CrudFormModal isOpen={createOpen}
        title={t("mer.companies.grantAccountantAccess")}
        submitLabel={t("mer.companies.grant")} onClose={() => setCreateOpen(false)}
        initialValues={{ accountantId: "", companyId: companies[0]?.id ?? "", role: "viewer" }}
        fields={[
          { name: "accountantId", label: t("mer.companies.accountantCode"), required: true, col: 6 },
          { name: "companyId", label: t("mer.companies.company"), type: "select", required: true, col: 6, options: companyOptions(companies, t) },
          { name: "role", label: t("mer.companies.role"), type: "select", required: true, col: 6,
            options: Object.entries(ROLE_LABEL).map(([k, v]) => ({ value: k, label: t(v.labelKey) })) },
        ]}
        onSubmit={async v => {
          await grantAccountantAccess(orgId, {
            accountantId: String(v.accountantId), companyId: String(v.companyId),
            role: String(v.role) as AccountantGrant["role"],
          });
          notifySuccess(t("mer.companies.accountantAccessGranted"));
          void loadGrants();
        }} />
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

const CompaniesSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={t("mer.companies.multiCompany")}
        pageTitle={t("mer.companies.system")} />
      {section === "companies" && <CompaniesView />}
      {section === "intercompany-transactions" && <IntercompanyView />}
      {(section === "consolidation" || section === "consolidated-realtime" ||
        section === "intercompany-matching") && <ConsolidationView />}
      {section === "points-settlements" && <PointsSettlementsView />}
      {(section === "accountant-grants" || section === "accountant-portfolio") &&
        <AccountantGrantsView />}
    </div></div>
  );
};

export default CompaniesSection;
