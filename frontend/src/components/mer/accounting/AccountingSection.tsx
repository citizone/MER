"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { enumLabel, localizeRecordText } from "@/lib/mer/systemLabels";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { matchesSearch, normalizeSearchText } from "@/lib/mer/text";
import AccountingDashboard from "./AccountingDashboard";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
} from "@/components/mer/shared/CrudFormModal";
import {
  CrudToastContainer,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { formatDecimalTrim } from "@/lib/mer/money";
import {
  ErrorNotice,
  PanelErrorNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import {
  accOrgId,
  createAccount,
  getAccount,
  getEntry,
  getLedger,
  getTrialBalance,
  listAccounts,
  listEntries,
  lockPeriod,
  postEntry,
  validateInputInvoice,
  type AccountType,
  type InputInvoiceValidation,
  type JournalEntry,
  type LedgerAccount,
  type LedgerView,
  type NormalSide,
  type TrialBalance,
} from "@/lib/mer/accounting";

// Accounting admin (Velzon views via shared CRUD components):
// dashboard KPI/ApexCharts on the journal screen, chart of accounts,
// journal entries (list/detail/create), ledger, trial balance report,
// period locking and input-invoice VAT check. Real REST data only;
// posted entries are immutable in the backend, so there is no edit /
// delete control to fake. No technical codes or identifiers in the UI.

const PAGE_SIZE = 20;
const FETCH_SIZE = 200;

function useLang() {
  const { t, i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  return {
    en,
    t,
    locale: en ? "en-US" : "vi-VN",
  };
}

const fmtDate = (ms: number | undefined, locale: string) =>
  ms ? new Date(ms).toLocaleDateString(locale) : "—";

/** Block non-digit keystrokes immediately (inline validation). */
const digitsOnly = (v: string) => v.replace(/[^\d]/g, "");
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const cleanPeriod = (v: string) => v.replace(/[^\d-]/g, "").slice(0, 7);

const TYPE_LABEL: Record<AccountType, string> = {
  asset: "mer.accounting.assets",
  liability: "mer.accounting.liabilities",
  equity: "mer.accounting.equity",
  revenue: "mer.accounting.revenue",
  expense: "mer.accounting.expenses",
};
const ACCOUNT_TYPES = Object.keys(TYPE_LABEL) as AccountType[];

function usePaged<T>(
  rows: T[],
  search: string,
  match: (row: T, q: string) => boolean
) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [search]);
  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    return q ? rows.filter(r => match(r, q)) : rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, search]);
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return { filtered, pageRows, page, setPage };
}

// ── Chart of accounts ───────────────────────────────────────────────────────

const AccountsView = () => {
  const orgId = useOrgId(accOrgId);
  const { t } = useLang();
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<LedgerAccount | null>(null);
  const [detailLedger, setDetailLedger] = useState<LedgerView | null>(null);
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await listAccounts(orgId, 1, FETCH_SIZE);
      setAccounts(
        [...r.items].sort((a, b) =>
          a.code.localeCompare(b.code, "vi", { numeric: true })
        )
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => void load(), [load]);

  const visible = useMemo(
    () => (typeFilter ? accounts.filter(a => a.type === typeFilter) : accounts),
    [accounts, typeFilter]
  );
  const { filtered, pageRows, page, setPage } = usePaged(
    visible,
    search,
    (a, q) =>
      matchesSearch(q, `${a.code} ${a.name} ${t(TYPE_LABEL[a.type])}`)
  );

  const openDetail = async (account: LedgerAccount) => {
    setDetail(account);
    setDetailLedger(null);
    setError(null);
    setPanelErrors({});
    // The account is the primary record (its reload failure keeps the
    // page-wide error); the ledger totals are a related panel, so a
    // ledger failure only marks that panel inside the detail page
    // instead of silently showing "—" balances.
    const { errors } = await settlePanelLoads([
      {
        key: "account",
        load: () => getAccount(orgId, account.code),
        apply: setDetail,
      },
      {
        key: "ledger",
        load: () => getLedger(orgId, account.code),
        apply: setDetailLedger,
      },
    ]);
    const texts = panelErrorTexts(errors, e => errText(e));
    if (texts.account) setError(texts.account);
    const { account: _account, ...rest } = texts;
    setPanelErrors(rest);
  };

  const fields: CrudField[] = [
    {
      name: "code",
      label: t("mer.accounting.accountCode"),
      required: true,
      col: 4,
      placeholder: "1311",
      pattern: /^\d{3,10}$/,
      patternMessage: t("mer.accounting.accountCodeMustBe310Digits"),
      validate: v =>
        accounts.some(a => a.code === v)
          ? t("mer.accounting.thisAccountCodeAlreadyExists")
          : null,
    },
    {
      name: "name",
      label: t("mer.accounting.accountName"),
      required: true,
      col: 8,
    },
    {
      name: "type",
      label: t("mer.accounting.accountType"),
      type: "select",
      col: 6,
      options: ACCOUNT_TYPES.map(typeKey => ({
        value: typeKey,
        label: t(TYPE_LABEL[typeKey]),
      })),
    },
    {
      name: "normalSide",
      label: t("mer.accounting.normalBalanceSide"),
      type: "select",
      col: 6,
      options: [
        { value: "debit", label: t("mer.accounting.debit2") },
        { value: "credit", label: t("mer.accounting.credit2") },
      ],
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<LedgerAccount>
        title={t("mer.accounting.chartOfAccounts")}
        rows={pageRows}
        rowKey={a => a.code}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.accounting.searchByCodeName")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.accounting.addAccount")}
        emptyTitle={t("mer.accounting.noAccountsYet")}
        onRowClick={a => void openDetail(a)}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 190 }}
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            aria-label={t("mer.accounting.filterByType")}
          >
            <option value="">{t("mer.accounting.allTypes")}</option>
            {ACCOUNT_TYPES.map(typeKey => (
              <option key={typeKey} value={typeKey}>
                {t(TYPE_LABEL[typeKey])}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "code",
            header: t("mer.accounting.code"),
            render: a => (
              <span className="fw-medium font-monospace">{a.code}</span>
            ),
          },
          {
            key: "name",
            header: t("mer.accounting.accountName"),
            render: a => a.name,
          },
          {
            key: "type",
            header: t("mer.accounting.type"),
            render: a => TYPE_LABEL[a.type] ? t(TYPE_LABEL[a.type]) : enumLabel(t, a.type),
          },
          {
            key: "side",
            header: t("mer.accounting.normalSide"),
            render: a =>
              a.normalSide === "debit" ? t("mer.accounting.debit2") : t("mer.accounting.credit2"),
          },
          {
            key: "source",
            header: t("mer.accounting.source"),
            render: a => (
              <StatusBadge color={a.system ? "primary" : "info"}>
                {a.system ? t("mer.accounting.system") : t("mer.accounting.custom")}
              </StatusBadge>
            ),
          },
          {
            key: "status",
            header: t("mer.accounting.status"),
            render: a => (
              <StatusBadge color={a.active ? "success" : "secondary"}>
                {a.active
                  ? t("mer.accounting.active")
                  : t("mer.accounting.inactive")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: a => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.accounting.viewDetailLedger"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(a),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.accounting.addAccount")}
        fields={fields}
        initialValues={{
          code: "",
          name: "",
          type: "asset",
          normalSide: "debit",
        }}
        submitLabel={t("mer.accounting.addAccount")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createAccount(orgId, {
            code: String(values.code),
            name: String(values.name),
            type: values.type as AccountType,
            normalSide: values.normalSide as NormalSide,
          });
          notifySuccess(t("mer.accounting.accountAdded"));
          await load();
        }}
      />
      <EntityPage isOpen={detail !== null} title={<>{detail && `${detail.code} · ${detail.name}`}</>} mode="view" entityId={detail?.code} onClose={() => setDetail(null)} footer={<>
          <Button color="light" onClick={() => setDetail(null)}>
            {t("mer.accounting.close")}
          </Button>

      </>}>
          {detail && (
            <React.Fragment>
            <PanelErrorNotice
              error={panelErrors.ledger ?? null}
              onRetry={() => void openDetail(detail)}
            />
            <Table responsive className="mb-0" borderless size="sm">
              <tbody>
                <tr>
                  <td className="text-muted">{t("mer.accounting.type")}</td>
                  <td>{TYPE_LABEL[detail.type] ? t(TYPE_LABEL[detail.type]) : enumLabel(t, detail.type)}</td>
                </tr>
                <tr>
                  <td className="text-muted">
                    {t("mer.accounting.normalSide")}
                  </td>
                  <td>
                    {detail.normalSide === "debit"
                      ? t("mer.accounting.debit2")
                      : t("mer.accounting.credit2")}
                  </td>
                </tr>
                <tr>
                  <td className="text-muted">
                    {t("mer.accounting.totalDebit")}
                  </td>
                  <td>
                    {detailLedger ? fmtVnd(detailLedger.totalDebit) : "—"}
                  </td>
                </tr>
                <tr>
                  <td className="text-muted">
                    {t("mer.accounting.totalCredit")}
                  </td>
                  <td>
                    {detailLedger ? fmtVnd(detailLedger.totalCredit) : "—"}
                  </td>
                </tr>
                <tr>
                  <td className="text-muted">
                    {t("mer.accounting.closingBalance")}
                  </td>
                  <td className="fw-semibold">
                    {detailLedger ? fmtVnd(detailLedger.closingBalance) : "—"}
                  </td>
                </tr>
              </tbody>
            </Table>
            </React.Fragment>
          )}

      </EntityPage>
    </React.Fragment>
  );
};

// ── Journal entries ─────────────────────────────────────────────────────────

interface DraftLine {
  accountCode: string;
  debit: string;
  credit: string;
}

const JournalEntriesView = () => {
  const orgId = useOrgId(accOrgId);
  const { t, locale } = useLang();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [periodFilter, setPeriodFilter] = useState("");
  const [detail, setDetail] = useState<JournalEntry | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [memo, setMemo] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<DraftLine[]>([
    { accountCode: "", debit: "", credit: "" },
    { accountCode: "", debit: "", credit: "" },
  ]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, acc] = await Promise.all([
        listEntries(
          orgId,
          PERIOD_RE.test(periodFilter) ? { period: periodFilter } : {},
          1,
          FETCH_SIZE
        ),
        listAccounts(orgId, 1, FETCH_SIZE),
      ]);
      setEntries(
        [...r.items].sort(
          (a, b) => b.createdAt - a.createdAt || b.date - a.date
        )
      );
      const active = acc.items.filter(a => a.active);
      setAccounts(active);
      // Related selects auto-load with a seeded default: journal lines
      // start on the first active account instead of an empty option
      // that blocks the posting flow.
      if (active.length) {
        setLines(prev =>
          prev.map(l =>
            l.accountCode ? l : { ...l, accountCode: active[0].code }
          )
        );
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, periodFilter]);
  useEffect(() => void load(), [load]);

  const accountName = useCallback(
    (code: string) => accounts.find(a => a.code === code)?.name ?? "",
    [accounts]
  );
  const { filtered, pageRows, page, setPage } = usePaged(
    entries,
    search,
    (e, q) =>
      matchesSearch(
        q,
        `${e.memo} ${e.period} ${e.lines
          .map(l => `${l.accountCode} ${accountName(l.accountCode)}`)
          .join(" ")}`
      )
  );

  const totalDebit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const lineError = (l: DraftLine): string | null => {
    if (!l.accountCode) return t("mer.accounting.chooseAnAccount");
    const d = Number(l.debit) || 0;
    const c = Number(l.credit) || 0;
    if (d > 0 && c > 0)
      return t("mer.accounting.aLineIsDebitOrCreditNotBoth");
    if (d === 0 && c === 0)
      return t("mer.accounting.enterADebitOrCreditAmount");
    return null;
  };
  const formValid =
    memo.trim() !== "" &&
    lines.length >= 2 &&
    lines.every(l => lineError(l) === null) &&
    totalDebit > 0 &&
    totalDebit === totalCredit;

  const setLine = (idx: number, patch: Partial<DraftLine>) =>
    setLines(prev => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const submit = async () => {
    if (!formValid) return;
    setSaving(true);
    setFormError(null);
    try {
      await postEntry(orgId, {
        date: Date.parse(date) || undefined,
        memo: memo.trim(),
        lines: lines.map(l => ({
          accountCode: l.accountCode,
          debit: Number(l.debit) || 0,
          credit: Number(l.credit) || 0,
        })),
      });
      notifySuccess(
        t("mer.accounting.journalEntryPosted")
      );
      setCreateOpen(false);
      setMemo("");
      const fallback = accounts[0]?.code ?? "";
      setLines([
        { accountCode: fallback, debit: "", credit: "" },
        { accountCode: fallback, debit: "", credit: "" },
      ]);
      await load();
    } catch (e) {
      setFormError(errText(e));
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (entry: JournalEntry) => {
    setDetail(entry);
    try {
      setDetail(await getEntry(orgId, entry.id));
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<JournalEntry>
        title={t("mer.accounting.generalJournal")}
        rows={pageRows}
        rowKey={e => e.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.accounting.searchMemoAccountPeriod")}
        onAdd={() => setCreateOpen(true)}
        addLabel={t("mer.accounting.postEntry")}
        emptyTitle={t("mer.accounting.noJournalEntriesYet")}
        emptyHint={t("mer.accounting.automaticPostingsFromSalesPurchasingAppearHereOr")}
        onRowClick={e => void openDetail(e)}
        toolbar={
          <Input
            bsSize="sm"
            style={{ width: 150 }}
            placeholder={t("mer.accounting.periodYYYYMM")}
            value={periodFilter}
            invalid={periodFilter !== "" && !PERIOD_RE.test(periodFilter)}
            onChange={e => setPeriodFilter(cleanPeriod(e.target.value))}
            aria-label={t("mer.accounting.filterByPeriod")}
          />
        }
        columns={[
          {
            key: "date",
            header: t("mer.accounting.date"),
            render: e => fmtDate(e.date, locale),
          },
          { key: "period", header: t("mer.accounting.period"), render: e => e.period },
          {
            key: "memo",
            header: t("mer.accounting.memo"),
            render: e => <span className="fw-medium">{e.memo}</span>,
          },
          {
            key: "accounts",
            header: t("mer.accounting.accounts"),
            render: e => (
              <span className="text-muted fs-13">
                {[...new Set(e.lines.map(l => l.accountCode))].join(", ")}
              </span>
            ),
          },
          {
            key: "debit",
            header: t("mer.accounting.debit3"),
            className: "text-end",
            headerClassName: "text-end",
            render: e => fmtVnd(e.totalDebit),
          },
          {
            key: "credit",
            header: t("mer.accounting.credit3"),
            className: "text-end",
            headerClassName: "text-end",
            render: e => fmtVnd(e.totalCredit),
          },
          {
            key: "status",
            header: t("mer.accounting.status"),
            render: () => (
              <StatusBadge color="success">
                {t("mer.accounting.posted")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: e => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.accounting.viewDetail"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(e),
                  },
                ]}
              />
            ),
          },
        ]}
      />

      <EntityPage isOpen={detail !== null} title={<>{detail?.memo}</>} mode="view" entityId={detail?.id} onClose={() => setDetail(null)} footer={<>
          <Button color="light" onClick={() => setDetail(null)}>
            {t("mer.accounting.close")}
          </Button>

      </>}>
          {detail && (
            <React.Fragment>
              <p className="text-muted mb-3">
                {t("mer.accounting.date")}: {fmtDate(detail.date, locale)} ·{" "}
                {t("mer.accounting.period")}: {detail.period} ·{" "}
                {t("mer.accounting.postedAt")}: {fmtTime(detail.createdAt)}
              </p>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead className="table-light text-muted">
                    <tr>
                      <th>{t("mer.accounting.account")}</th>
                      <th className="text-end">{t("mer.accounting.debit2")}</th>
                      <th className="text-end">{t("mer.accounting.credit2")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.lines.map((l, i) => (
                      <tr key={i}>
                        <td>
                          <span className="font-monospace fw-medium">
                            {l.accountCode}
                          </span>{" "}
                          {accountName(l.accountCode)}
                        </td>
                        <td className="text-end">
                          {l.debit ? fmtVnd(l.debit) : "—"}
                        </td>
                        <td className="text-end">
                          {l.credit ? fmtVnd(l.credit) : "—"}
                        </td>
                      </tr>
                    ))}
                    <tr className="fw-semibold">
                      <td>{t("mer.accounting.total")}</td>
                      <td className="text-end">{fmtVnd(detail.totalDebit)}</td>
                      <td className="text-end">{fmtVnd(detail.totalCredit)}</td>
                    </tr>
                  </tbody>
                </Table>
              </div>
            </React.Fragment>
          )}

      </EntityPage>

      <EntityPage isOpen={createOpen} title={<>{t("mer.accounting.postManualJournalEntry")}</>} mode="new" onClose={() => setCreateOpen(false)} footer={<>
          <Button
            color="light"
            onClick={() => setCreateOpen(false)}
            disabled={saving}
          >
            {t("mer.accounting.cancel")}
          </Button>
          <Button
            color="primary"
            onClick={() => void submit()}
            disabled={!formValid || saving}
          >
            {saving ? <Spinner size="sm" /> : t("mer.accounting.postEntry2")}
          </Button>

      </>}>
          {formError && (
            <Alert color="danger" className="py-2">
              {formError}
            </Alert>
          )}
          <Row>
            <Col md={8}>
              <FormGroup className="mb-3">
                <Label>
                  {t("mer.accounting.memo")}{" "}
                  <span className="text-danger">*</span>
                </Label>
                <Input
                  value={memo}
                  onChange={e => setMemo(e.target.value)}
                  placeholder={t("mer.accounting.eGCustomerPayment")}
                />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-3">
                <Label>{t("mer.accounting.date")}</Label>
                <Input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                />
              </FormGroup>
            </Col>
          </Row>
          <div className="table-responsive">
            <Table className="align-middle mb-2">
              <thead className="table-light text-muted">
                <tr>
                  <th style={{ minWidth: "min(260px, 100%)" }}>{t("mer.accounting.account")}</th>
                  <th>{t("mer.accounting.debit4")}</th>
                  <th>{t("mer.accounting.credit4")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, idx) => {
                  const err = lineError(line);
                  const touched = line.accountCode || line.debit || line.credit;
                  return (
                    <tr key={idx}>
                      <td>
                        <Input
                          type="select"
                          value={line.accountCode}
                          invalid={!!touched && !line.accountCode}
                          onChange={e =>
                            setLine(idx, { accountCode: e.target.value })
                          }
                        >
                          {accounts.length === 0 && (
                            <option value="">
                              {t("mer.accounting.chooseAccount")}
                            </option>
                          )}
                          {accounts.map(a => (
                            <option key={a.code} value={a.code}>
                              {a.code} · {a.name}
                            </option>
                          ))}
                        </Input>
                        {!!touched && err && (
                          <div className="text-danger fs-12 mt-1">{err}</div>
                        )}
                      </td>
                      <td>
                        <Input
                          inputMode="numeric"
                          value={line.debit}
                          placeholder="0"
                          onChange={e =>
                            setLine(idx, {
                              debit: digitsOnly(e.target.value),
                              credit: "",
                            })
                          }
                        />
                        {line.debit && (
                          <div className="text-muted fs-12 mt-1">
                            {fmtVnd(Number(line.debit))}
                          </div>
                        )}
                      </td>
                      <td>
                        <Input
                          inputMode="numeric"
                          value={line.credit}
                          placeholder="0"
                          onChange={e =>
                            setLine(idx, {
                              credit: digitsOnly(e.target.value),
                              debit: "",
                            })
                          }
                        />
                        {line.credit && (
                          <div className="text-muted fs-12 mt-1">
                            {fmtVnd(Number(line.credit))}
                          </div>
                        )}
                      </td>
                      <td>
                        <Button
                          color="light"
                          size="sm"
                          disabled={lines.length <= 2}
                          onClick={() =>
                            setLines(lines.filter((_, i) => i !== idx))
                          }
                          aria-label={t("mer.accounting.removeLine")}
                        >
                          <i className="ri-delete-bin-line"></i>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
          <Button
            color="light"
            size="sm"
            onClick={() =>
              setLines([
                ...lines,
                { accountCode: accounts[0]?.code ?? "", debit: "", credit: "" },
              ])
            }
          >
            <i className="ri-add-line align-bottom me-1"></i>
            {t("mer.accounting.addLine")}
          </Button>
          <Alert
            color={
              totalDebit > 0 && totalDebit === totalCredit
                ? "success"
                : "warning"
            }
            className="py-2 mt-3 mb-0"
          >
            {t("mer.accounting.totalDebit2")}: <strong>{fmtVnd(totalDebit)}</strong>{" "}
            · {t("mer.accounting.totalCredit2")}:{" "}
            <strong>{fmtVnd(totalCredit)}</strong>
            {totalDebit !== totalCredit &&
              ` · ${t("mer.accounting.difference")}: ${fmtVnd(
                Math.abs(totalDebit - totalCredit)
              )}`}
          </Alert>

      </EntityPage>
    </React.Fragment>
  );
};

// ── Ledger ──────────────────────────────────────────────────────────────────

const LedgerView_ = () => {
  const orgId = useOrgId(accOrgId);
  const { t, locale } = useLang();
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [accountCode, setAccountCode] = useState("");
  const [period, setPeriod] = useState("");
  const [ledger, setLedger] = useState<LedgerView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    listAccounts(orgId, 1, FETCH_SIZE)
      .then(r => {
        setAccounts(r.items);
        // Seeded default: ledger opens on the first account instead
        // of an empty select that shows nothing.
        setAccountCode(prev => prev || r.items[0]?.code || "");
      })
      .catch(e => setError(errText(e)));
  }, [orgId]);

  const run = useCallback(async () => {
    if (!accountCode) return;
    setLoading(true);
    setError(null);
    try {
      setLedger(
        await getLedger(
          orgId,
          accountCode,
          PERIOD_RE.test(period) ? period : undefined
        )
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, accountCode, period]);
  useEffect(() => void run(), [run]);

  const lines = useMemo(() => ledger?.lines ?? [], [ledger]);
  const { filtered, pageRows, page, setPage } = usePaged(
    lines,
    search,
    (l, q) => matchesSearch(q, `${l.memo} ${l.period}`)
  );

  const chart = useMemo(
    () => ({
      options: {
        chart: {
          type: "area" as const,
          toolbar: { show: false },
          zoom: { enabled: false },
        },
        dataLabels: { enabled: false },
        stroke: { curve: "smooth" as const, width: 2.5 },
        fill: {
          type: "gradient",
          gradient: { opacityFrom: 0.35, opacityTo: 0.05 },
        },
        colors: ["#5a3418"],
        xaxis: { categories: lines.map(l => fmtDate(l.date, locale)) },
        yaxis: {
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? `${formatDecimalTrim((v / 1_000_000), locale)} ${t("mer.accounting.millionSuffix")}`
                : formatDecimalTrim(v, locale),
          },
        },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        {
          name: t("mer.accounting.runningBalance"),
          data: lines.map(l => l.balance),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lines, locale]
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="align-items-end g-3">
            <Col md={6}>
              <Label>{t("mer.accounting.account")}</Label>
              <Input
                type="select"
                value={accountCode}
                onChange={e => setAccountCode(e.target.value)}
              >
                {accounts.length === 0 && (
                  <option value="">
                    {t("mer.accounting.chooseAnAccount2")}
                  </option>
                )}
                {accounts.map(a => (
                  <option key={a.code} value={a.code}>
                    {a.code} · {a.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={3}>
              <Label>{t("mer.accounting.periodOptional")}</Label>
              <Input
                placeholder="YYYY-MM"
                value={period}
                invalid={period !== "" && !PERIOD_RE.test(period)}
                onChange={e => setPeriod(cleanPeriod(e.target.value))}
              />
              {period !== "" && !PERIOD_RE.test(period) && (
                <FormFeedback>
                  {t("mer.accounting.useYYYYMMEG202612")}
                </FormFeedback>
              )}
            </Col>
            {ledger && (
              <Col md={3} className="text-md-end">
                <div className="text-muted fs-13">
                  {t("mer.accounting.closingBalance2")}
                </div>
                <h4 className="mb-0">{fmtVnd(ledger.closingBalance)}</h4>
                <div className="text-muted fs-13">
                  {t("mer.accounting.debit2")} {fmtVnd(ledger.totalDebit)} ·{" "}
                  {t("mer.accounting.credit2")} {fmtVnd(ledger.totalCredit)}
                </div>
              </Col>
            )}
          </Row>
        </CardBody>
      </Card>
      {loading && (
        <div className="text-center py-3">
          <Spinner size="sm" />
        </div>
      )}
      {ledger && lines.length > 1 && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {t("mer.accounting.balanceMovement")} · {ledger.account.code}{" "}
              {ledger.account.name}
            </h5>
            <div dir="ltr">
              <ReactApexChart
                options={chart.options}
                series={chart.series}
                type="area"
                height={260}
                className="apex-charts"
              />
            </div>
          </CardBody>
        </Card>
      )}
      {ledger && (
        <CrudDataTable
          title={`${t("mer.accounting.ledger")} · ${ledger.account.code} ${ledger.account.name}`}
          rows={pageRows}
          rowKey={l => `${l.entryId}-${l.date}-${l.balance}`}
          total={filtered.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={t("mer.accounting.searchMemo")}
          emptyTitle={t("mer.accounting.noActivityOnThisAccount")}
          columns={[
            {
              key: "date",
              header: t("mer.accounting.date2"),
              render: l => fmtDate(l.date, locale),
            },
            { key: "period", header: t("mer.accounting.period"), render: l => l.period },
            {
              key: "memo",
              header: t("mer.accounting.memo"),
              render: l => l.memo,
            },
            {
              key: "debit",
              header: t("mer.accounting.debit2"),
              className: "text-end",
              headerClassName: "text-end",
              render: l => (l.debit ? fmtVnd(l.debit) : "—"),
            },
            {
              key: "credit",
              header: t("mer.accounting.credit2"),
              className: "text-end",
              headerClassName: "text-end",
              render: l => (l.credit ? fmtVnd(l.credit) : "—"),
            },
            {
              key: "balance",
              header: t("mer.accounting.balance"),
              className: "text-end fw-medium",
              headerClassName: "text-end",
              render: l => fmtVnd(l.balance),
            },
          ]}
        />
      )}
    </React.Fragment>
  );
};

// ── Trial balance report ────────────────────────────────────────────────────

const TrialBalanceView = () => {
  const orgId = useOrgId(accOrgId);
  const { t, locale } = useLang();
  const [period, setPeriod] = useState("");
  const [trial, setTrial] = useState<TrialBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTrial(
        await getTrialBalance(
          orgId,
          PERIOD_RE.test(period) ? period : undefined
        )
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, period]);
  useEffect(() => void load(), [load]);

  const rows = useMemo(
    () =>
      [...(trial?.rows ?? [])].sort(
        (a, b) => b.totalDebit + b.totalCredit - (a.totalDebit + a.totalCredit)
      ),
    [trial]
  );
  const { filtered, pageRows, page, setPage } = usePaged(rows, search, (r, q) =>
    matchesSearch(q, `${r.accountCode} ${r.name}`)
  );
  const top = useMemo(() => rows.slice(0, 10), [rows]);
  const balanced =
    trial && Math.abs(trial.totalDebit - trial.totalCredit) < 0.5;

  const chart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: {
          bar: { horizontal: true, barHeight: "55%", borderRadius: 4 },
        },
        dataLabels: { enabled: false },
        colors: ["#5a3418", "#2e7d4f"],
        xaxis: {
          categories: top.map(r => `${r.accountCode} ${r.name}`),
          labels: {
            formatter: (v: string) => {
              const n = Number(v);
              return Math.abs(n) >= 1_000_000
                ? `${formatDecimalTrim((n / 1_000_000), locale)} ${t("mer.accounting.millionSuffix")}`
                : formatDecimalTrim(n, locale);
            },
          },
        },
        legend: { position: "bottom" as const },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        { name: t("mer.accounting.debit"), data: top.map(r => r.totalDebit) },
        {
          name: t("mer.accounting.credit"),
          data: top.map(r => r.totalCredit),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [top, locale]
  );

  const kpiCard = (label: string, body: React.ReactNode) => (
    <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
      <CardBody>
        <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={label}>{label}</p>
        {body}
      </CardBody>
    </Card>
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <Col xl={4} md={6} sm={6} className="d-flex">
          {kpiCard(
            t("mer.accounting.totalDebit"),
            <React.Fragment>
              <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                {loading ? <Spinner size="sm" /> : fmtVnd(trial?.totalDebit)}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
            </React.Fragment>
          )}
        </Col>
        <Col xl={4} md={6} sm={6} className="d-flex">
          {kpiCard(
            t("mer.accounting.totalCredit"),
            <React.Fragment>
              <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                {loading ? <Spinner size="sm" /> : fmtVnd(trial?.totalCredit)}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
            </React.Fragment>
          )}
        </Col>
        <Col xl={4} md={12} sm={12} className="d-flex">
          {kpiCard(
            t("mer.accounting.balanceCheck"),
            <React.Fragment>
              <div className="mt-2">
                {loading ? (
                  <Spinner size="sm" />
                ) : balanced ? (
                  <StatusBadge color="success">
                    {t("mer.accounting.booksBalanced")}
                  </StatusBadge>
                ) : (
                  <StatusBadge color="danger">
                    {t("mer.accounting.outOfBalance")}{" "}
                    {fmtVnd(
                      Math.abs(
                        (trial?.totalDebit ?? 0) - (trial?.totalCredit ?? 0)
                      )
                    )}
                  </StatusBadge>
                )}
              </div>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                {fmtNum(rows.length)}{" "}
                {t("mer.accounting.accountsWithActivity")}
              </p>
            </React.Fragment>
          )}
        </Col>
      </Row>
      {top.length > 0 && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {t("mer.accounting.largestAccountsByActivity")}
            </h5>
            <div dir="ltr">
              <ReactApexChart
                options={chart.options}
                series={chart.series}
                type="bar"
                height={320}
                className="apex-charts"
              />
            </div>
          </CardBody>
        </Card>
      )}
      <CrudDataTable
        title={t("mer.accounting.trialBalance")}
        rows={pageRows}
        rowKey={r => r.accountCode}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.accounting.searchCodeName")}
        emptyTitle={t("mer.accounting.noActivityInThisPeriod")}
        toolbar={
          <Input
            bsSize="sm"
            style={{ width: 200 }}
            placeholder={t("mer.accounting.periodYYYYMM2")}
            value={period}
            invalid={period !== "" && !PERIOD_RE.test(period)}
            onChange={e => setPeriod(cleanPeriod(e.target.value))}
            aria-label={t("mer.accounting.reportPeriod")}
          />
        }
        columns={[
          {
            key: "code",
            header: t("mer.accounting.code"),
            render: r => (
              <span className="fw-medium font-monospace">{r.accountCode}</span>
            ),
          },
          {
            key: "name",
            header: t("mer.accounting.accountName"),
            render: r => r.name,
          },
          {
            key: "debit",
            header: t("mer.accounting.debit"),
            className: "text-end",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalDebit),
          },
          {
            key: "credit",
            header: t("mer.accounting.credit"),
            className: "text-end",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalCredit),
          },
          {
            key: "net",
            header: t("mer.accounting.netBalance"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalDebit - r.totalCredit),
          },
        ]}
      />
    </React.Fragment>
  );
};

// ── Periods (settings) ──────────────────────────────────────────────────────

const PeriodsView = () => {
  const orgId = useOrgId(accOrgId);
  const { t } = useLang();
  const [period, setPeriod] = useState("");
  const [locked, setLocked] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = PERIOD_RE.test(period);

  const lock = async () => {
    setBusy(true);
    setError(null);
    try {
      await lockPeriod(orgId, period);
      setLocked(prev => [period, ...prev.filter(p => p !== period)]);
      notifySuccess(t("mer.accounting.periodLocked", { v0: period }));
      setConfirmOpen(false);
      setPeriod("");
    } catch (e) {
      setError(errText(e));
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title">
                {t("mer.accounting.lockAccountingPeriod")}
              </h5>
              <p className="text-muted">
                {t("mer.accounting.aLockedPeriodAcceptsNoFurtherPostingsReconcile")}
              </p>
              <FormGroup className="mb-3">
                <Label>{t("mer.accounting.period2")}</Label>
                <Input
                  placeholder="2026-12"
                  value={period}
                  invalid={period !== "" && !valid}
                  onChange={e => setPeriod(cleanPeriod(e.target.value))}
                />
                {period !== "" && !valid && (
                  <FormFeedback>
                    {t("mer.accounting.useYYYYMMEG202612")}
                  </FormFeedback>
                )}
              </FormGroup>
              <Button
                color="primary"
                disabled={!valid}
                onClick={() => setConfirmOpen(true)}
              >
                <i className="ri-lock-line align-bottom me-1"></i>
                {t("mer.accounting.lockPeriod")}
              </Button>
            </CardBody>
          </Card>
        </Col>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title">
                {t("mer.accounting.periodsLockedInThisSession")}
              </h5>
              {locked.length === 0 ? (
                <div className="text-muted py-3">
                  {t("mer.accounting.noPeriodLockedInThisSessionYet")}
                </div>
              ) : (
                <div className="d-flex flex-wrap gap-2">
                  {locked.map(p => (
                    <StatusBadge key={p} color="dark">
                      <i className="ri-lock-line me-1"></i>
                      {p}
                    </StatusBadge>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
      <EntityPage isOpen={confirmOpen} title={<>{t("mer.accounting.confirmPeriodLock")}</>} mode="action" onClose={() => setConfirmOpen(false)} footer={<>
          <Button
            color="light"
            onClick={() => setConfirmOpen(false)}
            disabled={busy}
          >
            {t("mer.accounting.cancel")}
          </Button>
          <Button color="primary" onClick={() => void lock()} disabled={busy}>
            {busy ? <Spinner size="sm" /> : t("mer.accounting.lockPeriod")}
          </Button>

      </>}>
          {t("mer.accounting.lockPeriodPostingsIntoThisPeriodWillBe", { v0: period })}

      </EntityPage>
    </React.Fragment>
  );
};

// ── Input invoices ──────────────────────────────────────────────────────────

const ISSUE_LABEL: Record<string, string> = {
  "missing-invoice-number": "mer.accounting.missingInvoiceNumber",
  "invalid-tax-code": "mer.accounting.invalidTaxCode",
  "duplicate-invoice": "mer.accounting.invoiceAlreadyRecorded",
  "supplier-on-risk-list": "mer.accounting.supplierOnRiskList",
};

const InputInvoicesView = () => {
  const orgId = useOrgId(accOrgId);
  const { t } = useLang();
  const [results, setResults] = useState<InputInvoiceValidation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const { filtered, pageRows, page, setPage } = usePaged(
    results,
    search,
    (r, q) =>
      matchesSearch(q, `${r.invoiceNumber} ${r.supplierTaxCode}`)
  );

  const fields: CrudField[] = [
    {
      name: "invoiceNumber",
      label: t("mer.accounting.invoiceNumber"),
      required: true,
      col: 6,
    },
    {
      name: "supplierTaxCode",
      label: t("mer.accounting.supplierTaxCode"),
      required: true,
      col: 6,
      placeholder: "0312345678",
      pattern: /^\d{10}(-\d{3})?$/,
      patternMessage: t("mer.accounting.taxCodeIs10DigitsOr103"),
    },
    {
      name: "supplierName",
      label: t("mer.accounting.supplierName"),
      col: 6,
    },
    {
      name: "totalAmount",
      label: t("mer.accounting.totalAmount"),
      type: "number",
      min: 0,
      col: 6,
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<InputInvoiceValidation>
        title={t("mer.accounting.inputInvoiceCheck")}
        rows={pageRows}
        rowKey={r => `${r.supplierTaxCode}-${r.invoiceNumber}`}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.accounting.searchInvoiceTaxCode")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.accounting.checkInvoice")}
        emptyTitle={t("mer.accounting.noInvoicesCheckedYet")}
        emptyHint={t("mer.accounting.validateInvoiceNumberTaxCodeAndDuplicatesBefore")}
        columns={[
          {
            key: "invoice",
            header: t("mer.accounting.invoiceNumber"),
            render: r => <span className="fw-medium">{r.invoiceNumber}</span>,
          },
          {
            key: "tax",
            header: t("mer.accounting.supplierTaxCode2"),
            render: r => (
              <span className="font-monospace">{r.supplierTaxCode}</span>
            ),
          },
          {
            key: "result",
            header: t("mer.accounting.result"),
            render: r =>
              r.valid ? (
                <StatusBadge color="success">
                  {t("mer.accounting.valid")}
                </StatusBadge>
              ) : (
                <StatusBadge color="danger">
                  {t("mer.accounting.issuesFound")}
                </StatusBadge>
              ),
          },
          {
            key: "issues",
            header: t("mer.accounting.details"),
            render: r =>
              r.issues.length === 0 ? (
                <span className="text-muted">—</span>
              ) : (
                <span className="fs-13">
                  {r.issues
                    .map(i => i.messageKey ? localizeRecordText(t, i, "message") : ISSUE_LABEL[i.code] ? t(ISSUE_LABEL[i.code]) : i.message)
                    .join("; ")}
                </span>
              ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.accounting.checkInputInvoice")}
        fields={fields}
        initialValues={{
          invoiceNumber: "",
          supplierTaxCode: "",
          supplierName: "",
          totalAmount: "",
        }}
        submitLabel={t("mer.accounting.check")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const result = await validateInputInvoice(orgId, {
            invoiceNumber: String(values.invoiceNumber),
            supplierTaxCode: String(values.supplierTaxCode),
            supplierName: String(values.supplierName) || undefined,
            totalAmount: values.totalAmount
              ? Number(values.totalAmount)
              : undefined,
          });
          setResults(prev => [result, ...prev]);
          notifySuccess(
            result.valid
              ? t("mer.accounting.invoiceIsValid")
              : t("mer.accounting.invoiceHasIssuesToResolve")
          );
        }}
      />
    </React.Fragment>
  );
};

const AccountingSection = ({ section }: { section: string }) => {
  const orgId = useOrgId(accOrgId);
  const { t } = useLang();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={t("mer.accounting.accounting")}
          pageTitle={t("mer.accounting.finance")}
        />
        <CrudToastContainer />
        {section === "journal-entries" && (
          <React.Fragment>
            <AccountingDashboard orgId={orgId} />
            <JournalEntriesView />
          </React.Fragment>
        )}
        {section === "accounts" && <AccountsView />}
        {section === "ledger" && <LedgerView_ />}
        {section === "trial-balance" && <TrialBalanceView />}
        {section === "periods" && <PeriodsView />}
        {section === "input-invoices" && <InputInvoicesView />}
      </div>
    </div>
  );
};

export default AccountingSection;
