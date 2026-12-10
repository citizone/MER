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
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import BreadCrumb from "@/components/Common/BreadCrumb";
import AccountingDashboard from "./AccountingDashboard";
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
import {
  ErrorNotice,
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
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  return {
    en,
    L: (vi: string, enText: string) => (en ? enText : vi),
    locale: en ? "en-US" : "vi-VN",
  };
}

const fmtDate = (ms: number | undefined, locale: string) =>
  ms ? new Date(ms).toLocaleDateString(locale) : "—";

/** Block non-digit keystrokes immediately (inline validation). */
const digitsOnly = (v: string) => v.replace(/[^\d]/g, "");
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const cleanPeriod = (v: string) => v.replace(/[^\d-]/g, "").slice(0, 7);

const TYPE_LABEL: Record<AccountType, [string, string]> = {
  asset: ["Tài sản", "Assets"],
  liability: ["Nợ phải trả", "Liabilities"],
  equity: ["Vốn chủ sở hữu", "Equity"],
  revenue: ["Doanh thu", "Revenue"],
  expense: ["Chi phí", "Expenses"],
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
    const q = search.trim().toLowerCase();
    return q ? rows.filter(r => match(r, q)) : rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, search]);
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return { filtered, pageRows, page, setPage };
}

// ── Chart of accounts ───────────────────────────────────────────────────────

const AccountsView = () => {
  const orgId = useOrgId(accOrgId);
  const { en, L } = useLang();
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<LedgerAccount | null>(null);
  const [detailLedger, setDetailLedger] = useState<LedgerView | null>(null);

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
      `${a.code} ${a.name} ${TYPE_LABEL[a.type][en ? 1 : 0]}`
        .toLowerCase()
        .includes(q)
  );

  const openDetail = async (account: LedgerAccount) => {
    setDetail(account);
    setDetailLedger(null);
    try {
      const [fresh, ledger] = await Promise.all([
        getAccount(orgId, account.code),
        getLedger(orgId, account.code).catch(() => null),
      ]);
      setDetail(fresh);
      setDetailLedger(ledger);
    } catch (e) {
      setError(errText(e));
    }
  };

  const fields: CrudField[] = [
    {
      name: "code",
      label: L("Mã tài khoản", "Account code"),
      required: true,
      col: 4,
      placeholder: "1311",
      pattern: /^\d{3,10}$/,
      patternMessage: L(
        "Mã tài khoản gồm 3–10 chữ số.",
        "Account code must be 3–10 digits."
      ),
      validate: v =>
        accounts.some(a => a.code === v)
          ? L(
              "Mã tài khoản này đã tồn tại.",
              "This account code already exists."
            )
          : null,
    },
    {
      name: "name",
      label: L("Tên tài khoản", "Account name"),
      required: true,
      col: 8,
    },
    {
      name: "type",
      label: L("Loại tài khoản", "Account type"),
      type: "select",
      col: 6,
      options: ACCOUNT_TYPES.map(t => ({
        value: t,
        label: TYPE_LABEL[t][en ? 1 : 0],
      })),
    },
    {
      name: "normalSide",
      label: L("Bên số dư thường", "Normal balance side"),
      type: "select",
      col: 6,
      options: [
        { value: "debit", label: L("Nợ", "Debit") },
        { value: "credit", label: L("Có", "Credit") },
      ],
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<LedgerAccount>
        title={L("Hệ thống tài khoản", "Chart of accounts")}
        rows={pageRows}
        rowKey={a => a.code}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm theo mã / tên tài khoản…",
          "Search by code / name…"
        )}
        onAdd={() => setFormOpen(true)}
        addLabel={L("Thêm tài khoản", "Add account")}
        emptyTitle={L("Chưa có tài khoản nào", "No accounts yet")}
        onRowClick={a => void openDetail(a)}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 190 }}
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            aria-label={L("Lọc theo loại", "Filter by type")}
          >
            <option value="">{L("Tất cả loại", "All types")}</option>
            {ACCOUNT_TYPES.map(t => (
              <option key={t} value={t}>
                {TYPE_LABEL[t][en ? 1 : 0]}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "code",
            header: L("Mã TK", "Code"),
            render: a => (
              <span className="fw-medium font-monospace">{a.code}</span>
            ),
          },
          {
            key: "name",
            header: L("Tên tài khoản", "Account name"),
            render: a => a.name,
          },
          {
            key: "type",
            header: L("Loại", "Type"),
            render: a => TYPE_LABEL[a.type]?.[en ? 1 : 0] ?? a.type,
          },
          {
            key: "side",
            header: L("Số dư thường", "Normal side"),
            render: a =>
              a.normalSide === "debit" ? L("Nợ", "Debit") : L("Có", "Credit"),
          },
          {
            key: "source",
            header: L("Nguồn", "Source"),
            render: a => (
              <StatusBadge color={a.system ? "primary" : "info"}>
                {a.system ? L("Hệ thống", "System") : L("Tự thêm", "Custom")}
              </StatusBadge>
            ),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: a => (
              <StatusBadge color={a.active ? "success" : "secondary"}>
                {a.active
                  ? L("Đang dùng", "Active")
                  : L("Ngừng dùng", "Inactive")}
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
                    label: L("Xem chi tiết & sổ cái", "View detail & ledger"),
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
        title={L("Thêm tài khoản", "Add account")}
        fields={fields}
        initialValues={{
          code: "",
          name: "",
          type: "asset",
          normalSide: "debit",
        }}
        submitLabel={L("Thêm tài khoản", "Add account")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createAccount(orgId, {
            code: String(values.code),
            name: String(values.name),
            type: values.type as AccountType,
            normalSide: values.normalSide as NormalSide,
          });
          notifySuccess(L("Đã thêm tài khoản.", "Account added."));
          await load();
        }}
      />
      <Modal isOpen={detail !== null} toggle={() => setDetail(null)} centered>
        <ModalHeader toggle={() => setDetail(null)}>
          {detail && `${detail.code} · ${detail.name}`}
        </ModalHeader>
        <ModalBody>
          {detail && (
            <Table className="mb-0" borderless size="sm">
              <tbody>
                <tr>
                  <td className="text-muted">{L("Loại", "Type")}</td>
                  <td>{TYPE_LABEL[detail.type][en ? 1 : 0]}</td>
                </tr>
                <tr>
                  <td className="text-muted">
                    {L("Số dư thường", "Normal side")}
                  </td>
                  <td>
                    {detail.normalSide === "debit"
                      ? L("Nợ", "Debit")
                      : L("Có", "Credit")}
                  </td>
                </tr>
                <tr>
                  <td className="text-muted">
                    {L("Tổng phát sinh Nợ", "Total debit")}
                  </td>
                  <td>
                    {detailLedger ? fmtVnd(detailLedger.totalDebit) : "—"}
                  </td>
                </tr>
                <tr>
                  <td className="text-muted">
                    {L("Tổng phát sinh Có", "Total credit")}
                  </td>
                  <td>
                    {detailLedger ? fmtVnd(detailLedger.totalCredit) : "—"}
                  </td>
                </tr>
                <tr>
                  <td className="text-muted">
                    {L("Số dư cuối", "Closing balance")}
                  </td>
                  <td className="fw-semibold">
                    {detailLedger ? fmtVnd(detailLedger.closingBalance) : "—"}
                  </td>
                </tr>
              </tbody>
            </Table>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={() => setDetail(null)}>
            {L("Đóng", "Close")}
          </Button>
        </ModalFooter>
      </Modal>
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
  const { L, locale } = useLang();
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
      setAccounts(acc.items.filter(a => a.active));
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
      `${e.memo} ${e.period} ${e.lines
        .map(l => `${l.accountCode} ${accountName(l.accountCode)}`)
        .join(" ")}`
        .toLowerCase()
        .includes(q)
  );

  const totalDebit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const lineError = (l: DraftLine): string | null => {
    if (!l.accountCode) return L("Chọn tài khoản.", "Choose an account.");
    const d = Number(l.debit) || 0;
    const c = Number(l.credit) || 0;
    if (d > 0 && c > 0)
      return L(
        "Một dòng chỉ ghi Nợ hoặc Có.",
        "A line is debit or credit, not both."
      );
    if (d === 0 && c === 0)
      return L("Nhập số tiền Nợ hoặc Có.", "Enter a debit or credit amount.");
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
        L("Đã ghi bút toán vào sổ nhật ký.", "Journal entry posted.")
      );
      setCreateOpen(false);
      setMemo("");
      setLines([
        { accountCode: "", debit: "", credit: "" },
        { accountCode: "", debit: "", credit: "" },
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
        title={L("Sổ nhật ký chung", "General journal")}
        rows={pageRows}
        rowKey={e => e.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm diễn giải / tài khoản / kỳ…",
          "Search memo / account / period…"
        )}
        onAdd={() => setCreateOpen(true)}
        addLabel={L("Ghi bút toán", "Post entry")}
        emptyTitle={L("Chưa có bút toán nào", "No journal entries yet")}
        emptyHint={L(
          "Bút toán tự động từ bán hàng, mua hàng sẽ hiện tại đây; hoặc ghi bút toán thủ công.",
          "Automatic postings from sales/purchasing appear here, or post a manual entry."
        )}
        onRowClick={e => void openDetail(e)}
        toolbar={
          <Input
            bsSize="sm"
            style={{ width: 150 }}
            placeholder={L("Kỳ (YYYY-MM)", "Period (YYYY-MM)")}
            value={periodFilter}
            invalid={periodFilter !== "" && !PERIOD_RE.test(periodFilter)}
            onChange={e => setPeriodFilter(cleanPeriod(e.target.value))}
            aria-label={L("Lọc theo kỳ", "Filter by period")}
          />
        }
        columns={[
          {
            key: "date",
            header: L("Ngày ghi sổ", "Date"),
            render: e => fmtDate(e.date, locale),
          },
          { key: "period", header: L("Kỳ", "Period"), render: e => e.period },
          {
            key: "memo",
            header: L("Diễn giải", "Memo"),
            render: e => <span className="fw-medium">{e.memo}</span>,
          },
          {
            key: "accounts",
            header: L("Tài khoản", "Accounts"),
            render: e => (
              <span className="text-muted fs-13">
                {[...new Set(e.lines.map(l => l.accountCode))].join(", ")}
              </span>
            ),
          },
          {
            key: "debit",
            header: L("Tổng Nợ", "Debit"),
            className: "text-end",
            headerClassName: "text-end",
            render: e => fmtVnd(e.totalDebit),
          },
          {
            key: "credit",
            header: L("Tổng Có", "Credit"),
            className: "text-end",
            headerClassName: "text-end",
            render: e => fmtVnd(e.totalCredit),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: () => (
              <StatusBadge color="success">
                {L("Đã ghi sổ", "Posted")}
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
                    label: L("Xem chi tiết", "View detail"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(e),
                  },
                ]}
              />
            ),
          },
        ]}
      />

      <Modal
        isOpen={detail !== null}
        toggle={() => setDetail(null)}
        centered
        size="lg"
      >
        <ModalHeader toggle={() => setDetail(null)}>{detail?.memo}</ModalHeader>
        <ModalBody>
          {detail && (
            <React.Fragment>
              <p className="text-muted mb-3">
                {L("Ngày ghi sổ", "Date")}: {fmtDate(detail.date, locale)} ·{" "}
                {L("Kỳ", "Period")}: {detail.period} ·{" "}
                {L("Ghi lúc", "Posted at")}: {fmtTime(detail.createdAt)}
              </p>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead className="table-light text-muted">
                    <tr>
                      <th>{L("Tài khoản", "Account")}</th>
                      <th className="text-end">{L("Nợ", "Debit")}</th>
                      <th className="text-end">{L("Có", "Credit")}</th>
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
                      <td>{L("Tổng cộng", "Total")}</td>
                      <td className="text-end">{fmtVnd(detail.totalDebit)}</td>
                      <td className="text-end">{fmtVnd(detail.totalCredit)}</td>
                    </tr>
                  </tbody>
                </Table>
              </div>
            </React.Fragment>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={() => setDetail(null)}>
            {L("Đóng", "Close")}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={createOpen}
        toggle={() => setCreateOpen(false)}
        centered
        size="xl"
      >
        <ModalHeader toggle={() => setCreateOpen(false)}>
          {L("Ghi bút toán thủ công", "Post manual journal entry")}
        </ModalHeader>
        <ModalBody>
          {formError && (
            <Alert color="danger" className="py-2">
              {formError}
            </Alert>
          )}
          <Row>
            <Col md={8}>
              <FormGroup className="mb-3">
                <Label>
                  {L("Diễn giải", "Memo")}{" "}
                  <span className="text-danger">*</span>
                </Label>
                <Input
                  value={memo}
                  onChange={e => setMemo(e.target.value)}
                  placeholder={L(
                    "Ví dụ: Thu tiền khách hàng…",
                    "E.g. Customer payment…"
                  )}
                />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-3">
                <Label>{L("Ngày ghi sổ", "Date")}</Label>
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
                  <th style={{ minWidth: 260 }}>{L("Tài khoản", "Account")}</th>
                  <th>{L("Nợ (₫)", "Debit (₫)")}</th>
                  <th>{L("Có (₫)", "Credit (₫)")}</th>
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
                          <option value="">
                            {L("— Chọn tài khoản —", "— Choose account —")}
                          </option>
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
                          aria-label={L("Xoá dòng", "Remove line")}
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
              setLines([...lines, { accountCode: "", debit: "", credit: "" }])
            }
          >
            <i className="ri-add-line align-bottom me-1"></i>
            {L("Thêm dòng", "Add line")}
          </Button>
          <Alert
            color={
              totalDebit > 0 && totalDebit === totalCredit
                ? "success"
                : "warning"
            }
            className="py-2 mt-3 mb-0"
          >
            {L("Tổng Nợ", "Total debit")}: <strong>{fmtVnd(totalDebit)}</strong>{" "}
            · {L("Tổng Có", "Total credit")}:{" "}
            <strong>{fmtVnd(totalCredit)}</strong>
            {totalDebit !== totalCredit &&
              ` · ${L("Chênh lệch", "Difference")}: ${fmtVnd(
                Math.abs(totalDebit - totalCredit)
              )}`}
          </Alert>
        </ModalBody>
        <ModalFooter>
          <Button
            color="light"
            onClick={() => setCreateOpen(false)}
            disabled={saving}
          >
            {L("Hủy", "Cancel")}
          </Button>
          <Button
            color="primary"
            onClick={() => void submit()}
            disabled={!formValid || saving}
          >
            {saving ? <Spinner size="sm" /> : L("Ghi sổ", "Post entry")}
          </Button>
        </ModalFooter>
      </Modal>
    </React.Fragment>
  );
};

// ── Ledger ──────────────────────────────────────────────────────────────────

const LedgerView_ = () => {
  const orgId = useOrgId(accOrgId);
  const { L, locale } = useLang();
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [accountCode, setAccountCode] = useState("");
  const [period, setPeriod] = useState("");
  const [ledger, setLedger] = useState<LedgerView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    listAccounts(orgId, 1, FETCH_SIZE)
      .then(r => setAccounts(r.items))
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
    (l, q) => `${l.memo} ${l.period}`.toLowerCase().includes(q)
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
        colors: ["#405189"],
        xaxis: { categories: lines.map(l => fmtDate(l.date, locale)) },
        yaxis: {
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? `${(v / 1_000_000).toLocaleString(locale)} tr`
                : v.toLocaleString(locale),
          },
        },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        {
          name: L("Số dư luỹ kế", "Running balance"),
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
              <Label>{L("Tài khoản", "Account")}</Label>
              <Input
                type="select"
                value={accountCode}
                onChange={e => setAccountCode(e.target.value)}
              >
                <option value="">
                  {L(
                    "— Chọn tài khoản để xem sổ cái —",
                    "— Choose an account —"
                  )}
                </option>
                {accounts.map(a => (
                  <option key={a.code} value={a.code}>
                    {a.code} · {a.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={3}>
              <Label>{L("Kỳ (tuỳ chọn)", "Period (optional)")}</Label>
              <Input
                placeholder="YYYY-MM"
                value={period}
                invalid={period !== "" && !PERIOD_RE.test(period)}
                onChange={e => setPeriod(cleanPeriod(e.target.value))}
              />
              {period !== "" && !PERIOD_RE.test(period) && (
                <FormFeedback>
                  {L(
                    "Kỳ đúng định dạng YYYY-MM, ví dụ 2026-12.",
                    "Use YYYY-MM, e.g. 2026-12."
                  )}
                </FormFeedback>
              )}
            </Col>
            {ledger && (
              <Col md={3} className="text-md-end">
                <div className="text-muted fs-13">
                  {L("Số dư cuối kỳ", "Closing balance")}
                </div>
                <h4 className="mb-0">{fmtVnd(ledger.closingBalance)}</h4>
                <div className="text-muted fs-13">
                  {L("Nợ", "Debit")} {fmtVnd(ledger.totalDebit)} ·{" "}
                  {L("Có", "Credit")} {fmtVnd(ledger.totalCredit)}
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
              {L("Biến động số dư", "Balance movement")} · {ledger.account.code}{" "}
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
          title={`${L("Sổ cái", "Ledger")} · ${ledger.account.code} ${ledger.account.name}`}
          rows={pageRows}
          rowKey={l => `${l.entryId}-${l.date}-${l.balance}`}
          total={filtered.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={L("Tìm diễn giải…", "Search memo…")}
          emptyTitle={L(
            "Tài khoản chưa có phát sinh",
            "No activity on this account"
          )}
          columns={[
            {
              key: "date",
              header: L("Ngày", "Date"),
              render: l => fmtDate(l.date, locale),
            },
            { key: "period", header: L("Kỳ", "Period"), render: l => l.period },
            {
              key: "memo",
              header: L("Diễn giải", "Memo"),
              render: l => l.memo,
            },
            {
              key: "debit",
              header: L("Nợ", "Debit"),
              className: "text-end",
              headerClassName: "text-end",
              render: l => (l.debit ? fmtVnd(l.debit) : "—"),
            },
            {
              key: "credit",
              header: L("Có", "Credit"),
              className: "text-end",
              headerClassName: "text-end",
              render: l => (l.credit ? fmtVnd(l.credit) : "—"),
            },
            {
              key: "balance",
              header: L("Số dư", "Balance"),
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
  const { L, locale } = useLang();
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
    `${r.accountCode} ${r.name}`.toLowerCase().includes(q)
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
        colors: ["#405189", "#0ab39c"],
        xaxis: {
          categories: top.map(r => `${r.accountCode} ${r.name}`),
          labels: {
            formatter: (v: string) => {
              const n = Number(v);
              return Math.abs(n) >= 1_000_000
                ? `${(n / 1_000_000).toLocaleString(locale)} tr`
                : n.toLocaleString(locale);
            },
          },
        },
        legend: { position: "bottom" as const },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        { name: L("Phát sinh Nợ", "Debit"), data: top.map(r => r.totalDebit) },
        {
          name: L("Phát sinh Có", "Credit"),
          data: top.map(r => r.totalCredit),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [top, locale]
  );

  const kpiCard = (label: string, body: React.ReactNode) => (
    <Card className="card-animate h-100 mb-0">
      <CardBody>
        <p className="text-uppercase fw-medium text-muted mb-2">{label}</p>
        {body}
      </CardBody>
    </Card>
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <Col xl={4} md={6}>
          {kpiCard(
            L("Tổng phát sinh Nợ", "Total debit"),
            <h4 className="fs-22 fw-semibold ff-secondary mb-0">
              {loading ? <Spinner size="sm" /> : fmtVnd(trial?.totalDebit)}
            </h4>
          )}
        </Col>
        <Col xl={4} md={6}>
          {kpiCard(
            L("Tổng phát sinh Có", "Total credit"),
            <h4 className="fs-22 fw-semibold ff-secondary mb-0">
              {loading ? <Spinner size="sm" /> : fmtVnd(trial?.totalCredit)}
            </h4>
          )}
        </Col>
        <Col xl={4} md={12}>
          {kpiCard(
            L("Đối chiếu cân bằng", "Balance check"),
            <React.Fragment>
              {loading ? (
                <Spinner size="sm" />
              ) : balanced ? (
                <StatusBadge color="success">
                  {L("Sổ cân bằng", "Books balanced")}
                </StatusBadge>
              ) : (
                <StatusBadge color="danger">
                  {L("Lệch", "Out of balance")}{" "}
                  {fmtVnd(
                    Math.abs(
                      (trial?.totalDebit ?? 0) - (trial?.totalCredit ?? 0)
                    )
                  )}
                </StatusBadge>
              )}
              <div className="text-muted fs-13 mt-2">
                {fmtNum(rows.length)}{" "}
                {L("tài khoản có phát sinh", "accounts with activity")}
              </div>
            </React.Fragment>
          )}
        </Col>
      </Row>
      {top.length > 0 && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {L(
                "Tài khoản phát sinh lớn nhất",
                "Largest accounts by activity"
              )}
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
        title={L("Bảng cân đối số phát sinh", "Trial balance")}
        rows={pageRows}
        rowKey={r => r.accountCode}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L("Tìm mã / tên tài khoản…", "Search code / name…")}
        emptyTitle={L(
          "Chưa có phát sinh trong kỳ",
          "No activity in this period"
        )}
        toolbar={
          <Input
            bsSize="sm"
            style={{ width: 200 }}
            placeholder={L("Kỳ (YYYY-MM, trống = tất cả)", "Period (YYYY-MM)")}
            value={period}
            invalid={period !== "" && !PERIOD_RE.test(period)}
            onChange={e => setPeriod(cleanPeriod(e.target.value))}
            aria-label={L("Kỳ báo cáo", "Report period")}
          />
        }
        columns={[
          {
            key: "code",
            header: L("Mã TK", "Code"),
            render: r => (
              <span className="fw-medium font-monospace">{r.accountCode}</span>
            ),
          },
          {
            key: "name",
            header: L("Tên tài khoản", "Account name"),
            render: r => r.name,
          },
          {
            key: "debit",
            header: L("Phát sinh Nợ", "Debit"),
            className: "text-end",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalDebit),
          },
          {
            key: "credit",
            header: L("Phát sinh Có", "Credit"),
            className: "text-end",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalCredit),
          },
          {
            key: "net",
            header: L("Số dư thuần", "Net balance"),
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
  const { L } = useLang();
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
      notifySuccess(L(`Đã khoá kỳ ${period}.`, `Period ${period} locked.`));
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
                {L("Khoá kỳ kế toán", "Lock accounting period")}
              </h5>
              <p className="text-muted">
                {L(
                  "Kỳ đã khoá không ghi thêm bút toán được nữa. Hãy đối chiếu bảng cân đối phát sinh trước khi khoá.",
                  "A locked period accepts no further postings. Reconcile the trial balance first."
                )}
              </p>
              <FormGroup className="mb-3">
                <Label>{L("Kỳ kế toán", "Period")}</Label>
                <Input
                  placeholder="2026-12"
                  value={period}
                  invalid={period !== "" && !valid}
                  onChange={e => setPeriod(cleanPeriod(e.target.value))}
                />
                {period !== "" && !valid && (
                  <FormFeedback>
                    {L(
                      "Kỳ đúng định dạng YYYY-MM, ví dụ 2026-12.",
                      "Use YYYY-MM, e.g. 2026-12."
                    )}
                  </FormFeedback>
                )}
              </FormGroup>
              <Button
                color="primary"
                disabled={!valid}
                onClick={() => setConfirmOpen(true)}
              >
                <i className="ri-lock-line align-bottom me-1"></i>
                {L("Khoá kỳ", "Lock period")}
              </Button>
            </CardBody>
          </Card>
        </Col>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title">
                {L(
                  "Kỳ đã khoá trong phiên này",
                  "Periods locked in this session"
                )}
              </h5>
              {locked.length === 0 ? (
                <div className="text-muted py-3">
                  {L(
                    "Chưa khoá kỳ nào trong phiên làm việc này.",
                    "No period locked in this session yet."
                  )}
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
      <Modal isOpen={confirmOpen} toggle={() => setConfirmOpen(false)} centered>
        <ModalHeader toggle={() => setConfirmOpen(false)}>
          {L("Xác nhận khoá kỳ", "Confirm period lock")}
        </ModalHeader>
        <ModalBody>
          {L(
            `Khoá kỳ ${period}? Sau khi khoá, hệ thống từ chối mọi bút toán ghi vào kỳ này.`,
            `Lock period ${period}? Postings into this period will be rejected afterwards.`
          )}
        </ModalBody>
        <ModalFooter>
          <Button
            color="light"
            onClick={() => setConfirmOpen(false)}
            disabled={busy}
          >
            {L("Hủy", "Cancel")}
          </Button>
          <Button color="primary" onClick={() => void lock()} disabled={busy}>
            {busy ? <Spinner size="sm" /> : L("Khoá kỳ", "Lock period")}
          </Button>
        </ModalFooter>
      </Modal>
    </React.Fragment>
  );
};

// ── Input invoices ──────────────────────────────────────────────────────────

const ISSUE_LABEL: Record<string, [string, string]> = {
  "missing-invoice-number": ["Thiếu số hoá đơn", "Missing invoice number"],
  "invalid-tax-code": ["Mã số thuế không hợp lệ", "Invalid tax code"],
  "duplicate-invoice": [
    "Hoá đơn đã ghi nhận trước đó",
    "Invoice already recorded",
  ],
  "supplier-on-risk-list": [
    "Nhà cung cấp thuộc danh sách rủi ro",
    "Supplier on risk list",
  ],
};

const InputInvoicesView = () => {
  const orgId = useOrgId(accOrgId);
  const { en, L } = useLang();
  const [results, setResults] = useState<InputInvoiceValidation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const { filtered, pageRows, page, setPage } = usePaged(
    results,
    search,
    (r, q) =>
      `${r.invoiceNumber} ${r.supplierTaxCode}`.toLowerCase().includes(q)
  );

  const fields: CrudField[] = [
    {
      name: "invoiceNumber",
      label: L("Số hoá đơn", "Invoice number"),
      required: true,
      col: 6,
    },
    {
      name: "supplierTaxCode",
      label: L("Mã số thuế nhà cung cấp", "Supplier tax code"),
      required: true,
      col: 6,
      placeholder: "0312345678",
      pattern: /^\d{10}(-\d{3})?$/,
      patternMessage: L(
        "Mã số thuế gồm 10 chữ số (hoặc 10-3 cho chi nhánh).",
        "Tax code is 10 digits (or 10-3 for a branch)."
      ),
    },
    {
      name: "supplierName",
      label: L("Tên nhà cung cấp", "Supplier name"),
      col: 6,
    },
    {
      name: "totalAmount",
      label: L("Tổng tiền (₫)", "Total amount (₫)"),
      type: "number",
      min: 0,
      col: 6,
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<InputInvoiceValidation>
        title={L("Kiểm tra hoá đơn đầu vào", "Input invoice check")}
        rows={pageRows}
        rowKey={r => `${r.supplierTaxCode}-${r.invoiceNumber}`}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm số hoá đơn / mã số thuế…",
          "Search invoice / tax code…"
        )}
        onAdd={() => setFormOpen(true)}
        addLabel={L("Kiểm tra hoá đơn", "Check invoice")}
        emptyTitle={L("Chưa kiểm tra hoá đơn nào", "No invoices checked yet")}
        emptyHint={L(
          "Kiểm tra số hoá đơn, mã số thuế và trùng lặp trước khi ghi nhận chi phí.",
          "Validate invoice number, tax code and duplicates before booking the expense."
        )}
        columns={[
          {
            key: "invoice",
            header: L("Số hoá đơn", "Invoice number"),
            render: r => <span className="fw-medium">{r.invoiceNumber}</span>,
          },
          {
            key: "tax",
            header: L("Mã số thuế NCC", "Supplier tax code"),
            render: r => (
              <span className="font-monospace">{r.supplierTaxCode}</span>
            ),
          },
          {
            key: "result",
            header: L("Kết quả", "Result"),
            render: r =>
              r.valid ? (
                <StatusBadge color="success">
                  {L("Hợp lệ", "Valid")}
                </StatusBadge>
              ) : (
                <StatusBadge color="danger">
                  {L("Có vấn đề", "Issues found")}
                </StatusBadge>
              ),
          },
          {
            key: "issues",
            header: L("Chi tiết", "Details"),
            render: r =>
              r.issues.length === 0 ? (
                <span className="text-muted">—</span>
              ) : (
                <span className="fs-13">
                  {r.issues
                    .map(i => ISSUE_LABEL[i.code]?.[en ? 1 : 0] ?? i.message)
                    .join("; ")}
                </span>
              ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={L("Kiểm tra hoá đơn đầu vào", "Check input invoice")}
        fields={fields}
        initialValues={{
          invoiceNumber: "",
          supplierTaxCode: "",
          supplierName: "",
          totalAmount: "",
        }}
        submitLabel={L("Kiểm tra", "Check")}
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
              ? L("Hoá đơn hợp lệ.", "Invoice is valid.")
              : L(
                  "Hoá đơn có vấn đề cần xử lý.",
                  "Invoice has issues to resolve."
                )
          );
        }}
      />
    </React.Fragment>
  );
};

const AccountingSection = ({ section }: { section: string }) => {
  const orgId = useOrgId(accOrgId);
  const { L } = useLang();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={L("Kế toán", "Accounting")}
          pageTitle={L("Tài chính", "Finance")}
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
