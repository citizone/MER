"use client";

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
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, L, StatusPill,
  TAX_CODE_RE, countBy, displayCode, matchQuery, newestFirst, sumBy, useLang,
  type ConfirmState, type Lang,
} from "../documents/bizKit";

// Multi-company: registry CRUD (tax-code inline validation), intercompany
// transactions, consolidation + realtime view + two-sided matching,
// chain-points settlement and outsourced-accountant grants. Consolidation
// is a plain sum of trial balances — the screen says so, per backend doc.

const COMPANY_STATUS = {
  active: { vi: "Đang hoạt động", en: "Active", color: "success" as const },
  inactive: { vi: "Ngừng hoạt động", en: "Inactive", color: "secondary" as const },
  revoked: { vi: "Đã thu hồi", en: "Revoked", color: "danger" as const },
};
const TX_TYPE: Record<string, { vi: string; en: string }> = {
  sale: { vi: "Bán hàng", en: "Sale" }, purchase: { vi: "Mua hàng", en: "Purchase" },
  loan: { vi: "Cho vay", en: "Loan" }, service: { vi: "Dịch vụ", en: "Service" },
  dividend: { vi: "Cổ tức", en: "Dividend" }, other: { vi: "Khác", en: "Other" },
};
const ROLE_LABEL: Record<string, { vi: string; en: string }> = {
  viewer: { vi: "Chỉ xem", en: "Viewer" },
  preparer: { vi: "Lập chứng từ", en: "Preparer" },
  approver: { vi: "Phê duyệt", en: "Approver" },
};

function useCompanies(lang: Lang) {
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
      setError(errText(e, L(lang, "Không tải được danh sách công ty.", "Could not load companies.")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  const nameOf = useCallback(
    (id: string) => companies.find(c => c.id === id)?.name ?? id, [companies]);
  return { orgId, companies, txs, loading, error, load, nameOf };
}

function Dashboard({ lang, companies, txs }: {
  lang: Lang; companies: Company[]; txs: IntercompanyTransaction[];
}) {
  const byType = countBy(txs, t => t.type);
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Tổng công ty", "Total companies"), value: companies.length, icon: "ri-building-line", color: "primary" },
        { label: L(lang, "Đang hoạt động", "Active"), value: companies.filter(c => c.status === "active").length, icon: "ri-checkbox-circle-line", color: "success" },
        { label: L(lang, "Giao dịch liên công ty", "Intercompany transactions"), value: txs.length, icon: "ri-exchange-line", color: "info" },
        { label: L(lang, "Tổng giá trị giao dịch", "Total transaction value"), value: fmtVnd(sumBy(txs, t => t.amount)), icon: "ri-money-dollar-circle-line", color: "warning" },
      ]}
      chartTitle={L(lang, "Giao dịch liên công ty theo loại", "Intercompany transactions by type")}
      chart={Object.entries(TX_TYPE).map(([k, v]) => ({
        label: L(lang, v.vi, v.en), value: byType.get(k) ?? 0,
      }))}
    />
  );
}

const companyOptions = (companies: Company[], lang: Lang, includeNone = false) => [
  ...(includeNone ? [{ value: "", label: L(lang, "— Không có công ty mẹ —", "— No parent company —") }] : []),
  ...companies.map(c => ({ value: c.id, label: `${c.code} · ${c.name}` })),
];
const taxField = (lang: Lang) => ({
  name: "taxCode", label: L(lang, "Mã số thuế", "Tax code"), col: 6, pattern: TAX_CODE_RE,
  patternMessage: L(lang, "Mã số thuế gồm 10 số (hoặc 10 số-3 số).", "Tax code is 10 digits (or 10-3 digits)."),
});

// ── Companies ───────────────────────────────────────────────────────────────
const CompaniesView = () => {
  const lang = useLang();
  const { orgId, companies, txs, loading, error, load, nameOf } = useCompanies(lang);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Company | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Company | null>(null);
  const [subsidiaries, setSubsidiaries] = useState<Company[]>([]);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = companies.filter(
    c => (!status || c.status === status) && matchQuery(search, c.code, c.name, c.taxCode));
  const openDetail = async (c: Company) => {
    setSelected(c);
    try { setSubsidiaries(newestFirst(await listSubsidiaries(orgId, c.id))); }
    catch { setSubsidiaries([]); }
  };
  const fields = (isEdit: boolean) => [
    { name: "code", label: L(lang, "Mã công ty", "Company code"), required: true, col: 4,
      disabled: isEdit, pattern: CODE_RE,
      patternMessage: L(lang, "Mã chỉ gồm chữ, số, dấu chấm/gạch.", "Code may contain letters, digits, dots and dashes.") },
    { name: "name", label: L(lang, "Tên công ty", "Company name"), required: true, col: 8 },
    taxField(lang),
    { name: "parentCompanyId", label: L(lang, "Công ty mẹ", "Parent company"),
      type: "select" as const, col: 6,
      options: companyOptions(companies.filter(c => c.id !== editing?.id), lang, true) },
    ...(isEdit ? [{ name: "status", label: L(lang, "Trạng thái", "Status"),
      type: "select" as const, col: 6,
      options: [
        { value: "active", label: L(lang, "Đang hoạt động", "Active") },
        { value: "inactive", label: L(lang, "Ngừng hoạt động", "Inactive") },
      ] }] : []),
  ];
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} companies={companies} txs={txs} />
      <CrudDataTable
        title={L(lang, "Công ty", "Companies")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm mã, tên, mã số thuế…", "Search code, name, tax code…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm công ty", "Add company")}
        emptyTitle={L(lang, "Chưa có công ty nào", "No companies yet")}
        onRowClick={c => void openDetail(c)} rowKey={c => c.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            <option value="active">{L(lang, "Đang hoạt động", "Active")}</option>
            <option value="inactive">{L(lang, "Ngừng hoạt động", "Inactive")}</option>
          </Input>
        }
        columns={[
          { key: "code", header: L(lang, "Mã", "Code"), render: c => <span className="fw-medium">{c.code}</span> },
          { key: "name", header: L(lang, "Tên công ty", "Company name"), render: c => c.name },
          { key: "tax", header: L(lang, "Mã số thuế", "Tax code"), render: c => c.taxCode ?? "—" },
          { key: "parent", header: L(lang, "Công ty mẹ", "Parent"), render: c => (c.parentCompanyId ? nameOf(c.parentCompanyId) : "—") },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: c => fmtTime(c.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: c => <StatusPill status={c.status} map={COMPANY_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: c => (
            <CrudRowActions actions={[
              { label: L(lang, "Xem chi tiết", "View detail"), icon: "ri-eye-fill", onClick: () => void openDetail(c) },
              { label: L(lang, "Sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(c) },
              { label: c.status === "active" ? L(lang, "Ngừng hoạt động", "Deactivate") : L(lang, "Kích hoạt lại", "Reactivate"),
                icon: "ri-forbid-line", color: c.status === "active" ? "warning" : "success",
                onClick: () => setConfirm({
                  title: c.status === "active" ? L(lang, "Ngừng hoạt động công ty?", "Deactivate company?") : L(lang, "Kích hoạt lại công ty?", "Reactivate company?"),
                  message: c.name, confirmLabel: L(lang, "Xác nhận", "Confirm"),
                  color: c.status === "active" ? "warning" : "success",
                  onConfirm: async () => {
                    await updateCompany(orgId, c.id, { status: c.status === "active" ? "inactive" : "active" });
                    notifySuccess(L(lang, "Đã cập nhật trạng thái công ty.", "Company status updated."));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm công ty", "Add company")}
        submitLabel={L(lang, "Thêm công ty", "Add company")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", taxCode: "", parentCompanyId: "" }}
        fields={fields(false)}
        onSubmit={async v => {
          await registerCompany(orgId, {
            code: String(v.code), name: String(v.name),
            taxCode: String(v.taxCode) || undefined,
            parentCompanyId: String(v.parentCompanyId) || undefined,
          });
          notifySuccess(L(lang, "Đã thêm công ty.", "Company added.")); void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={L(lang, "Sửa công ty", "Edit company")}
        submitLabel={L(lang, "Lưu thay đổi", "Save changes")} onClose={() => setEditing(null)}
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
          notifySuccess(L(lang, "Đã cập nhật công ty.", "Company updated.")); void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${selected.code} · ${selected.name}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [L(lang, "Mã số thuế", "Tax code"), selected.taxCode ?? "—"],
              [L(lang, "Công ty mẹ", "Parent company"), selected.parentCompanyId ? nameOf(selected.parentCompanyId) : "—"],
              [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={COMPANY_STATUS} lang={lang} />],
              [L(lang, "Tạo lúc", "Created"), fmtTime(selected.createdAt)],
            ]} />
            <h6 className="mt-3">{L(lang, "Công ty con trực tiếp", "Direct subsidiaries")}</h6>
            {subsidiaries.length === 0
              ? <p className="text-muted mb-0">{L(lang, "Chưa có công ty con.", "No subsidiaries yet.")}</p>
              : (
                <Table responsive className="align-middle mb-0">
                  <thead><tr><th>{L(lang, "Mã", "Code")}</th><th>{L(lang, "Tên", "Name")}</th>
                    <th>{L(lang, "Trạng thái", "Status")}</th></tr></thead>
                  <tbody>{subsidiaries.map(s => (
                    <tr key={s.id}><td>{s.code}</td><td>{s.name}</td>
                      <td><StatusPill status={s.status} map={COMPANY_STATUS} lang={lang} /></td></tr>
                  ))}</tbody>
                </Table>
              )}
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Intercompany transactions ───────────────────────────────────────────────
const IntercompanyView = () => {
  const lang = useLang();
  const { orgId, companies, txs, loading, error, load, nameOf } = useCompanies(lang);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<IntercompanyTransaction | null>(null);
  const filtered = txs.filter(t => (!type || t.type === type) &&
    matchQuery(search, nameOf(t.fromCompanyId), nameOf(t.toCompanyId), t.reference, t.note));
  const typeLabel = (t: string) => L(lang, TX_TYPE[t]?.vi ?? t, TX_TYPE[t]?.en ?? t);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} companies={companies} txs={txs} />
      <CrudDataTable
        title={L(lang, "Giao dịch liên công ty", "Intercompany transactions")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm công ty, tham chiếu…", "Search company, reference…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Ghi giao dịch", "Record transaction")}
        emptyTitle={L(lang, "Chưa có giao dịch nào", "No transactions yet")}
        onRowClick={setSelected} rowKey={t => t.id}
        toolbar={
          <Input type="select" style={{ width: 170 }} value={type}
            onChange={e => setType(e.target.value)}
            aria-label={L(lang, "Lọc loại giao dịch", "Filter by type")}>
            <option value="">{L(lang, "Mọi loại", "All types")}</option>
            {Object.entries(TX_TYPE).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "from", header: L(lang, "Từ công ty", "From"), render: t => nameOf(t.fromCompanyId) },
          { key: "to", header: L(lang, "Đến công ty", "To"), render: t => nameOf(t.toCompanyId) },
          { key: "type", header: L(lang, "Loại", "Type"), render: t => typeLabel(t.type) },
          { key: "amount", header: L(lang, "Số tiền", "Amount"), render: t => fmtVnd(t.amount) },
          { key: "date", header: L(lang, "Ngày", "Date"), render: t => fmtTime(t.date) },
          { key: "ref", header: L(lang, "Tham chiếu", "Reference"), render: t => t.reference ?? "—" },
        ]}
      />
      <CrudFormModal isOpen={createOpen}
        title={L(lang, "Ghi giao dịch liên công ty", "Record intercompany transaction")}
        submitLabel={L(lang, "Ghi giao dịch", "Record")} onClose={() => setCreateOpen(false)}
        initialValues={{ fromCompanyId: companies[0]?.id ?? "", toCompanyId: companies[1]?.id ?? "",
          type: "sale", amount: "", reference: "", note: "" }}
        fields={[
          { name: "fromCompanyId", label: L(lang, "Từ công ty", "From company"), type: "select", required: true, col: 6, options: companyOptions(companies, lang) },
          { name: "toCompanyId", label: L(lang, "Đến công ty", "To company"), type: "select", required: true, col: 6,
            options: companyOptions(companies, lang),
            validate: (v, values) => v && v === values.fromCompanyId
              ? L(lang, "Hai công ty phải khác nhau.", "The two companies must differ.") : null },
          { name: "type", label: L(lang, "Loại giao dịch", "Type"), type: "select", required: true, col: 6,
            options: Object.entries(TX_TYPE).map(([k, v]) => ({ value: k, label: L(lang, v.vi, v.en) })) },
          { name: "amount", label: L(lang, "Số tiền (₫)", "Amount (₫)"), type: "number", required: true, min: 1, col: 6 },
          { name: "reference", label: L(lang, "Tham chiếu", "Reference"), col: 6 },
          { name: "note", label: L(lang, "Ghi chú", "Note"), col: 6 },
        ]}
        onSubmit={async v => {
          await recordIntercompanyTransaction(orgId, {
            fromCompanyId: String(v.fromCompanyId), toCompanyId: String(v.toCompanyId),
            type: String(v.type) as IntercompanyTransaction["type"],
            amount: Number(v.amount),
            reference: String(v.reference) || undefined,
            note: String(v.note) || undefined,
          });
          notifySuccess(L(lang, "Đã ghi giao dịch liên công ty.", "Transaction recorded."));
          void load();
        }} />
      <DetailModal isOpen={!!selected} title={L(lang, "Chi tiết giao dịch", "Transaction detail")}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [L(lang, "Từ công ty", "From"), nameOf(selected.fromCompanyId)],
            [L(lang, "Đến công ty", "To"), nameOf(selected.toCompanyId)],
            [L(lang, "Loại", "Type"), typeLabel(selected.type)],
            [L(lang, "Số tiền", "Amount"), fmtVnd(selected.amount)],
            [L(lang, "Ngày", "Date"), fmtTime(selected.date)],
            [L(lang, "Tham chiếu", "Reference"), selected.reference ?? "—"],
            [L(lang, "Ghi chú", "Note"), selected.note ?? "—"],
            [L(lang, "Ghi chú đối ứng", "Mirror note"), selected.mirrorNote],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Consolidation (+ realtime + matching) ───────────────────────────────────
const ConsolidationView = () => {
  const lang = useLang();
  const { orgId, companies, txs, error, nameOf } = useCompanies(lang);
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
      notifySuccess(L(lang, "Đã hợp nhất báo cáo.", "Consolidation generated."));
    } catch (e) {
      notifyError(e, L(lang, "Không hợp nhất được báo cáo.", "Could not consolidate."));
    } finally { setBusy(false); }
  };
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} companies={companies} txs={txs} />
      <Card><CardBody>
        <h5 className="card-title mb-2">{L(lang, "Hợp nhất báo cáo", "Consolidated report")}</h5>
        <Alert color="info" className="py-2">
          {L(lang,
            "Báo cáo hợp nhất là tổng cộng bảng cân đối của các đơn vị; chưa loại trừ giao dịch nội bộ và chưa tính lợi ích cổ đông thiểu số.",
            "The consolidated report is a plain sum of entity trial balances; intercompany eliminations and minority interests are not applied.")}
        </Alert>
        <div className="d-flex gap-2 align-items-end flex-wrap">
          <div style={{ width: 220 }}>
            <label className="form-label">{L(lang, "Kỳ báo cáo (YYYY-MM)", "Period (YYYY-MM)")}</label>
            <Input value={period} placeholder="2026-12" invalid={periodInvalid}
              onChange={e => setPeriod(e.target.value.replace(/[^0-9-]/g, ""))} />
            {periodInvalid && (
              <div className="invalid-feedback d-block">
                {L(lang, "Kỳ phải theo dạng YYYY-MM.", "Period must be YYYY-MM.")}
              </div>)}
          </div>
          <Button color="primary" disabled={busy || periodInvalid} onClick={() => void run()}>
            {L(lang, "Hợp nhất ngay", "Consolidate now")}
          </Button>
        </div>
        {report && (
          <React.Fragment>
            <p className="text-muted fs-13 mt-3">
              {L(lang, "Tạo lúc", "Generated")} {fmtTime(report.generatedAt)} ·{" "}
              {report.balanced ? L(lang, "Cân đối", "Balanced") : L(lang, "Chưa cân đối", "Not balanced")} ·{" "}
              {L(lang, "Tổng nợ", "Total debit")} {fmtVnd(report.totalDebit)} ·{" "}
              {L(lang, "Tổng có", "Total credit")} {fmtVnd(report.totalCredit)}
            </p>
            <Table responsive hover className="align-middle">
              <thead><tr>
                <th>{L(lang, "Tài khoản", "Account")}</th>
                <th>{L(lang, "Tên tài khoản", "Account name")}</th>
                <th className="text-end">{L(lang, "Nợ", "Debit")}</th>
                <th className="text-end">{L(lang, "Có", "Credit")}</th>
              </tr></thead>
              <tbody>
                {report.rows.map(r => (
                  <tr key={r.accountCode}><td>{r.accountCode}</td><td>{r.name}</td>
                    <td className="text-end">{fmtVnd(r.totalDebit)}</td>
                    <td className="text-end">{fmtVnd(r.totalCredit)}</td></tr>
                ))}
                {report.rows.length === 0 && (
                  <tr><td colSpan={4} className="text-muted">
                    {L(lang, "Chưa có số liệu cân đối trong kỳ.", "No trial-balance data for this period.")}
                  </td></tr>)}
              </tbody>
            </Table>
          </React.Fragment>
        )}
      </CardBody></Card>
      {realtime && (
        <CrudDataTable
          title={L(lang, "Dòng tiền liên công ty theo đơn vị (thời gian thực)", "Intercompany flow by entity (realtime)")}
          rows={realtime.perCompany} rowKey={r => r.companyId}
          emptyTitle={L(lang, "Chưa có đơn vị nào", "No entities yet")}
          columns={[
            { key: "company", header: L(lang, "Công ty", "Company"), render: r => `${r.code} · ${r.name}` },
            { key: "in", header: L(lang, "Nhận vào", "Incoming"), render: r => fmtVnd(r.intercompanyIn) },
            { key: "out", header: L(lang, "Chi ra", "Outgoing"), render: r => fmtVnd(r.intercompanyOut) },
            { key: "net", header: L(lang, "Ròng", "Net"), render: r => fmtVnd(r.netIntercompany) },
          ]} />
      )}
      {matching && (
        <Card><CardBody>
          <h5 className="card-title mb-2">{L(lang, "Đối chiếu giao dịch hai chiều", "Two-sided matching")}</h5>
          <p className="mb-2">
            {L(lang, `Đã khớp ${matching.matchedCount} cặp`, `${matching.matchedCount} pairs matched`)} ·{" "}
            {L(lang, `chưa khớp ${matching.unmatchedCount} giao dịch`, `${matching.unmatchedCount} unmatched`)}
            {realtime && <> · {L(lang, "Ứng viên loại trừ", "Elimination candidates")}: {fmtVnd(realtime.eliminationTotal)}</>}
          </p>
          {matching.unmatched.length > 0 && (
            <Table responsive className="align-middle mb-0">
              <thead><tr>
                <th>{L(lang, "Từ", "From")}</th><th>{L(lang, "Đến", "To")}</th>
                <th>{L(lang, "Loại", "Type")}</th><th>{L(lang, "Số tiền", "Amount")}</th>
                <th>{L(lang, "Ngày", "Date")}</th>
              </tr></thead>
              <tbody>{matching.unmatched.map(u => (
                <tr key={u.id}><td>{nameOf(u.fromCompanyId)}</td><td>{nameOf(u.toCompanyId)}</td>
                  <td>{L(lang, TX_TYPE[u.type]?.vi ?? u.type, TX_TYPE[u.type]?.en ?? u.type)}</td>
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
  const lang = useLang();
  const { orgId, companies, txs, error, load } = useCompanies(lang);
  const [createOpen, setCreateOpen] = useState(false);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} companies={companies} txs={txs} />
      <Card><CardBody>
        <h5 className="card-title mb-2">{L(lang, "Quyết toán điểm chuỗi", "Chain points settlement")}</h5>
        <p className="text-muted">
          {L(lang,
            "Quyết toán điểm tích lũy giữa các công ty trong chuỗi; kết quả được ghi thành giao dịch liên công ty.",
            "Settle loyalty points between chain companies; the result is recorded as an intercompany transaction.")}
        </p>
        <Button color="primary" onClick={() => setCreateOpen(true)}>
          <i className="ri-add-line me-1"></i>{L(lang, "Quyết toán điểm", "Settle points")}
        </Button>
      </CardBody></Card>
      <CrudFormModal isOpen={createOpen}
        title={L(lang, "Quyết toán điểm chuỗi", "Chain points settlement")}
        submitLabel={L(lang, "Quyết toán", "Settle")} onClose={() => setCreateOpen(false)}
        initialValues={{ chainId: "", fromCompanyId: companies[0]?.id ?? "",
          toCompanyId: companies[1]?.id ?? "", netPoints: "", pointsToVnd: "1", reference: "" }}
        fields={[
          { name: "chainId", label: L(lang, "Mã chuỗi", "Chain code"), required: true, col: 6, pattern: CODE_RE,
            patternMessage: L(lang, "Mã chỉ gồm chữ, số, dấu chấm/gạch.", "Code may contain letters, digits, dots and dashes.") },
          { name: "reference", label: L(lang, "Tham chiếu", "Reference"), col: 6 },
          { name: "fromCompanyId", label: L(lang, "Từ công ty", "From company"), type: "select", required: true, col: 6, options: companyOptions(companies, lang) },
          { name: "toCompanyId", label: L(lang, "Đến công ty", "To company"), type: "select", required: true, col: 6,
            options: companyOptions(companies, lang),
            validate: (v, values) => v && v === values.fromCompanyId
              ? L(lang, "Hai công ty phải khác nhau.", "The two companies must differ.") : null },
          { name: "netPoints", label: L(lang, "Điểm ròng", "Net points"), type: "number", required: true, min: 1, col: 6 },
          { name: "pointsToVnd", label: L(lang, "Giá trị 1 điểm (₫)", "Value per point (₫)"), type: "number", required: true, min: 1, col: 6 },
        ]}
        onSubmit={async v => {
          await recordPointsSettlement(orgId, {
            chainId: String(v.chainId), fromCompanyId: String(v.fromCompanyId),
            toCompanyId: String(v.toCompanyId), netPoints: Number(v.netPoints),
            pointsToVnd: Number(v.pointsToVnd),
            reference: String(v.reference) || undefined,
          });
          notifySuccess(L(lang, "Đã quyết toán điểm chuỗi.", "Points settled."));
          void load();
        }} />
    </React.Fragment>
  );
};

// ── Accountant grants / portfolio ───────────────────────────────────────────
const AccountantGrantsView = () => {
  const lang = useLang();
  const { orgId, companies, txs, error, nameOf } = useCompanies(lang);
  const [grants, setGrants] = useState<AccountantGrant[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [portfolioId, setPortfolioId] = useState("");
  const [portfolio, setPortfolio] = useState<{ code: string; name: string; role: string }[]>([]);
  const loadGrants = useCallback(async () => {
    try { setGrants(newestFirst(await listAccountantGrants(orgId))); }
    catch (e) { notifyError(e, L(lang, "Không tải được quyền kế toán.", "Could not load accountant grants.")); }
  }, [orgId, lang]);
  useEffect(() => { void loadGrants(); }, [loadGrants]);
  const filtered = grants.filter(g =>
    matchQuery(search, g.accountantId, nameOf(g.companyId), g.role, g.status));
  const roleLabel = (r: string) => L(lang, ROLE_LABEL[r]?.vi ?? r, ROLE_LABEL[r]?.en ?? r);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} companies={companies} txs={txs} />
      <CrudDataTable
        title={L(lang, "Cấp quyền kế toán thuê ngoài", "Outsourced accountant access")}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm kế toán, công ty…", "Search accountant, company…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Cấp quyền", "Grant access")}
        emptyTitle={L(lang, "Chưa cấp quyền cho kế toán nào", "No accountant grants yet")}
        rowKey={g => g.id}
        columns={[
          { key: "accountant", header: L(lang, "Kế toán", "Accountant"), render: g => displayCode(g.accountantId, L(lang, "Kế toán thuê ngoài", "Outsourced accountant")) },
          { key: "company", header: L(lang, "Công ty", "Company"), render: g => nameOf(g.companyId) },
          { key: "role", header: L(lang, "Vai trò", "Role"), render: g => roleLabel(g.role) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: g => <StatusPill status={g.status} map={COMPANY_STATUS} lang={lang} /> },
          { key: "created", header: L(lang, "Cấp lúc", "Granted"), render: g => fmtTime(g.createdAt) },
          { key: "actions", header: "", render: g => (
            <CrudRowActions actions={[
              { label: L(lang, "Thu hồi quyền", "Revoke access"), icon: "ri-forbid-line", color: "danger",
                hidden: g.status !== "active",
                onClick: () => setConfirm({
                  title: L(lang, "Thu hồi quyền kế toán?", "Revoke accountant access?"),
                  message: `${displayCode(g.accountantId, L(lang, "Kế toán thuê ngoài", "Outsourced accountant"))} · ${nameOf(g.companyId)}`,
                  confirmLabel: L(lang, "Thu hồi", "Revoke"), color: "danger",
                  onConfirm: async () => {
                    await revokeAccountantAccess(orgId, g.id);
                    notifySuccess(L(lang, "Đã thu hồi quyền.", "Access revoked."));
                    void loadGrants();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <Card><CardBody>
        <h5 className="card-title mb-3">{L(lang, "Danh mục công ty của kế toán", "Accountant portfolio")}</h5>
        <div className="d-flex gap-2 flex-wrap">
          <Input style={{ maxWidth: 320 }} value={portfolioId}
            placeholder={L(lang, "Mã kế toán", "Accountant code")}
            onChange={e => setPortfolioId(e.target.value)} />
          <Button color="primary" disabled={!portfolioId.trim()}
            onClick={async () => {
              try {
                const p = await accountantPortfolio(orgId, portfolioId.trim());
                setPortfolio(p.companies);
              } catch (e) { notifyError(e); }
            }}>
            {L(lang, "Tra cứu", "Look up")}
          </Button>
        </div>
        {portfolio.length > 0 && (
          <Table responsive className="align-middle mt-3 mb-0">
            <thead><tr><th>{L(lang, "Mã", "Code")}</th><th>{L(lang, "Công ty", "Company")}</th>
              <th>{L(lang, "Vai trò", "Role")}</th></tr></thead>
            <tbody>{portfolio.map(c => (
              <tr key={c.code}><td>{c.code}</td><td>{c.name}</td><td>{roleLabel(c.role)}</td></tr>
            ))}</tbody>
          </Table>
        )}
      </CardBody></Card>
      <CrudFormModal isOpen={createOpen}
        title={L(lang, "Cấp quyền kế toán", "Grant accountant access")}
        submitLabel={L(lang, "Cấp quyền", "Grant")} onClose={() => setCreateOpen(false)}
        initialValues={{ accountantId: "", companyId: companies[0]?.id ?? "", role: "viewer" }}
        fields={[
          { name: "accountantId", label: L(lang, "Mã kế toán", "Accountant code"), required: true, col: 6 },
          { name: "companyId", label: L(lang, "Công ty", "Company"), type: "select", required: true, col: 6, options: companyOptions(companies, lang) },
          { name: "role", label: L(lang, "Vai trò", "Role"), type: "select", required: true, col: 6,
            options: Object.entries(ROLE_LABEL).map(([k, v]) => ({ value: k, label: L(lang, v.vi, v.en) })) },
        ]}
        onSubmit={async v => {
          await grantAccountantAccess(orgId, {
            accountantId: String(v.accountantId), companyId: String(v.companyId),
            role: String(v.role) as AccountantGrant["role"],
          });
          notifySuccess(L(lang, "Đã cấp quyền kế toán.", "Accountant access granted."));
          void loadGrants();
        }} />
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

const CompaniesSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={L(lang, "Đa công ty", "Multi-company")}
        pageTitle={L(lang, "Hệ thống", "System")} />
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
