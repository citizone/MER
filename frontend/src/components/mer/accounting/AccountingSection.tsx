"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Form,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  accOrgId,
  createAccount,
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
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString("vi-VN") : "—";

const toMs = (value: string): number | undefined => {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const ACCOUNT_TYPES: AccountType[] = [
  "asset",
  "liability",
  "equity",
  "revenue",
  "expense",
];

const TYPE_LABEL: Record<string, string> = {
  asset: "Tài sản",
  liability: "Nợ phải trả",
  equity: "Vốn chủ sở hữu",
  revenue: "Doanh thu",
  expense: "Chi phí",
};

// ─────────────────────────────────────────────────────────────────────────────
// Accounting — chart of accounts, journal entries, ledger, trial
// balance, period locking and the input-invoice VAT check
// (ACC-EINVOICE-01). Manual entries are the only write path here:
// automatic postings arrive from the emitting modules over the
// outbox backbone. The backend exposes no account update/delete and
// no period list/unlock endpoints — the screens say so instead of
// faking controls.
// ─────────────────────────────────────────────────────────────────────────────

const AccountsView = () => {
  const orgId = accOrgId();
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("asset");
  const [normalSide, setNormalSide] = useState<NormalSide>("debit");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listAccounts(orgId, page, pageSize);
      setAccounts(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createAccount(orgId, {
        code,
        name,
        type: accountType,
        normalSide,
      });
      setCode("");
      setName("");
      setNotice("Đã thêm tài khoản vào hệ thống tài khoản.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title">Hệ thống tài khoản</h5>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Mã TK</th>
                      <th>Tên tài khoản</th>
                      <th>Loại</th>
                      <th>Bên số dư thường</th>
                      <th>Nguồn</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map(a => (
                      <tr key={a.code}>
                        <td className="fw-medium">{a.code}</td>
                        <td>{a.name}</td>
                        <td>{TYPE_LABEL[a.type] ?? a.type}</td>
                        <td>{a.normalSide === "debit" ? "Nợ" : "Có"}</td>
                        <td>
                          <Badge color={a.system ? "primary" : "light"}>
                            {a.system ? "Hệ thống" : "Tự thêm"}
                          </Badge>
                        </td>
                        <td>
                          <Badge color={a.active ? "success" : "secondary"}>
                            {a.active ? "Đang dùng" : "Ngừng dùng"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {accounts.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Chưa có tài khoản nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              <Pager
                page={{
                  items: [],
                  page: page,
                  total: total,
                  pageSize: pageSize,
                  totalPages: Math.max(1, Math.ceil(total / pageSize)),
                }}
                onChange={setPage}
              />
              <p className="text-muted mt-3 mb-0">
                API kế toán hiện chưa có endpoint sửa/xoá tài khoản — tài khoản
                tự thêm được quản trị qua API khi cần; danh mục mặc định tiếng
                Việt được seed sẵn cho mỗi tenant.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Thêm tài khoản</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã tài khoản</Label>
                  <Input
                    required
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="Ví dụ: 1311"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên tài khoản</Label>
                  <Input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Loại</Label>
                  <Input
                    type="select"
                    value={accountType}
                    onChange={e => setAccountType(e.target.value as AccountType)}
                  >
                    {ACCOUNT_TYPES.map(t => (
                      <option key={t} value={t}>
                        {TYPE_LABEL[t]}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Bên số dư thường</Label>
                  <Input
                    type="select"
                    value={normalSide}
                    onChange={e => setNormalSide(e.target.value as NormalSide)}
                  >
                    <option value="debit">Nợ</option>
                    <option value="credit">Có</option>
                  </Input>
                </FormGroup>
                <Button color="primary" type="submit">
                  Thêm tài khoản
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

interface DraftLine {
  accountCode: string;
  debit: string;
  credit: string;
}

const JournalEntriesView = () => {
  const orgId = accOrgId();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [periodFilter, setPeriodFilter] = useState("");
  const [referenceFilter, setReferenceFilter] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [selected, setSelected] = useState<JournalEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [date, setDate] = useState("");
  const [memo, setMemo] = useState("");
  const [referenceType, setReferenceType] = useState("");
  const [referenceId, setReferenceId] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([
    { accountCode: "", debit: "", credit: "" },
    { accountCode: "", debit: "", credit: "" },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listEntries(
        orgId,
        {
          period: periodFilter || undefined,
          referenceId: referenceFilter || undefined,
          accountCode: accountFilter || undefined,
        },
        page,
        pageSize
      );
      setEntries(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, periodFilter, referenceFilter, accountFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listAccounts(orgId, 1, 200)
      .then(r => setAccounts(r.items))
      .catch(() => undefined);
  }, [orgId]);

  const openEntry = async (entry: JournalEntry) => {
    setError(null);
    try {
      setSelected(await getEntry(orgId, entry.id));
    } catch (e) {
      setError(errText(e));
    }
  };

  const totalDebit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await postEntry(orgId, {
        date: toMs(date),
        memo,
        referenceType: referenceType || undefined,
        referenceId: referenceId || undefined,
        lines: lines
          .filter(l => l.accountCode)
          .map(l => ({
            accountCode: l.accountCode,
            debit: Number(l.debit) || 0,
            credit: Number(l.credit) || 0,
          })),
      });
      setMemo("");
      setLines([
        { accountCode: "", debit: "", credit: "" },
        { accountCode: "", debit: "", credit: "" },
      ]);
      setNotice("Đã ghi bút toán vào sổ nhật ký chung.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const accountName = (code: string) =>
    accounts.find(a => a.code === code)?.name ?? "";

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">Sổ nhật ký chung</h5>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Kỳ (YYYY-MM)</Label>
              <Input
                bsSize="sm"
                value={periodFilter}
                onChange={e => {
                  setPeriodFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="2024-12"
              />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Tài khoản</Label>
              <Input
                type="select"
                bsSize="sm"
                value={accountFilter}
                onChange={e => {
                  setAccountFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                {accounts.map(a => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Mã chứng từ tham chiếu</Label>
              <Input
                bsSize="sm"
                value={referenceFilter}
                onChange={e => {
                  setReferenceFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="pos-0001…"
              />
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Kỳ</th>
                  <th>Diễn giải</th>
                  <th>Tham chiếu</th>
                  <th className="text-end">Tổng Nợ</th>
                  <th className="text-end">Tổng Có</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(entry => (
                  <tr
                    key={entry.id}
                    onClick={() => void openEntry(entry)}
                    style={{ cursor: "pointer" }}
                  >
                    <td>{fmtDate(entry.date)}</td>
                    <td>{entry.period}</td>
                    <td className="fw-medium">{entry.memo}</td>
                    <td>
                      {entry.referenceType
                        ? `${entry.referenceType} · ${entry.referenceId ?? ""}`
                        : "—"}
                    </td>
                    <td className="text-end">{fmtVnd(entry.totalDebit)}</td>
                    <td className="text-end">{fmtVnd(entry.totalCredit)}</td>
                    <td>
                      <Badge color="success">Đã ghi sổ</Badge>
                    </td>
                  </tr>
                ))}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      Chưa có bút toán nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager
            page={{
              items: [],
              page: page,
              total: total,
              pageSize: pageSize,
              totalPages: Math.max(1, Math.ceil(total / pageSize)),
            }}
            onChange={setPage}
          />
          {selected && (
            <div className="border rounded p-3 mt-3">
              <div className="d-flex justify-content-between align-items-center">
                <h6 className="mb-0">
                  Chi tiết bút toán — {selected.memo}
                </h6>
                <Button size="sm" onClick={() => setSelected(null)}>
                  Đóng
                </Button>
              </div>
              <p className="text-muted mb-1">
                Ngày {fmtDate(selected.date)} · Kỳ {selected.period} · Ghi lúc{" "}
                {fmtTime(selected.createdAt)}
                {selected.correlationId
                  ? ` · Correlation: ${selected.correlationId}`
                  : ""}
              </p>
              <Table responsive className="align-middle mt-2 mb-0">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th className="text-end">Nợ</th>
                    <th className="text-end">Có</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.lines.map((line, idx) => (
                    <tr key={idx}>
                      <td>
                        {line.accountCode}
                        {accountName(line.accountCode)
                          ? ` — ${accountName(line.accountCode)}`
                          : ""}
                      </td>
                      <td className="text-end">{fmtVnd(line.debit)}</td>
                      <td className="text-end">{fmtVnd(line.credit)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h5 className="card-title">Ghi bút toán thủ công</h5>
          <p className="text-muted">
            Bút toán tự động (doanh thu POS, giá vốn, thu chi…) được các module
            phát sinh qua outbox — màn hình này chỉ dành cho bút toán thủ
            công/điều chỉnh. Tổng Nợ phải bằng Tổng Có; kỳ đã khoá sẽ từ chối
            ghi thêm.
          </p>
          <Form onSubmit={submit}>
            <Row>
              <Col md={3}>
                <FormGroup>
                  <Label>Ngày ghi (để trống = hôm nay)</Label>
                  <Input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={5}>
                <FormGroup>
                  <Label>Diễn giải</Label>
                  <Input
                    required
                    value={memo}
                    onChange={e => setMemo(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Loại tham chiếu</Label>
                  <Input
                    value={referenceType}
                    onChange={e => setReferenceType(e.target.value)}
                    placeholder="manual…"
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Mã tham chiếu</Label>
                  <Input
                    value={referenceId}
                    onChange={e => setReferenceId(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            {lines.map((line, idx) => (
              <Row key={idx} className="align-items-end">
                <Col md={6}>
                  <FormGroup>
                    <Label>Tài khoản {idx + 1}</Label>
                    <Input
                      type="select"
                      value={line.accountCode}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], accountCode: e.target.value };
                        setLines(next);
                      }}
                    >
                      <option value="">— Chọn tài khoản —</option>
                      {accounts.map(a => (
                        <option key={a.code} value={a.code}>
                          {a.code} — {a.name}
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Label>Nợ</Label>
                    <Input
                      type="number"
                      min={0}
                      value={line.debit}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], debit: e.target.value };
                        setLines(next);
                      }}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Label>Có</Label>
                    <Input
                      type="number"
                      min={0}
                      value={line.credit}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], credit: e.target.value };
                        setLines(next);
                      }}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Button
                      size="sm"
                      color="light"
                      disabled={lines.length <= 2}
                      onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    >
                      Xoá dòng
                    </Button>
                  </FormGroup>
                </Col>
              </Row>
            ))}
            <div className="d-flex flex-wrap gap-3 align-items-center">
              <Button
                size="sm"
                color="light"
                onClick={() =>
                  setLines([...lines, { accountCode: "", debit: "", credit: "" }])
                }
              >
                + Thêm dòng
              </Button>
              <span>
                Tổng Nợ: <strong>{fmtVnd(totalDebit)}</strong> · Tổng Có:{" "}
                <strong>{fmtVnd(totalCredit)}</strong>
                {totalDebit !== totalCredit && (
                  <span className="text-danger ms-2">
                    Chưa cân — API sẽ từ chối.
                  </span>
                )}
              </span>
              <Button color="primary" type="submit" className="ms-auto">
                Ghi sổ
              </Button>
            </div>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const LedgerView_ = () => {
  const orgId = accOrgId();
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [accountCode, setAccountCode] = useState("");
  const [period, setPeriod] = useState("");
  const [ledger, setLedger] = useState<LedgerView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listAccounts(orgId, 1, 200)
      .then(r => {
        setAccounts(r.items);
        if (r.items.length > 0) setAccountCode(r.items[0].code);
      })
      .catch(() => undefined);
  }, [orgId]);

  const run = async () => {
    if (!accountCode) return;
    setLoading(true);
    setError(null);
    try {
      setLedger(await getLedger(orgId, accountCode, period || undefined));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Sổ cái tài khoản</h5>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Tài khoản</Label>
              <Input
                type="select"
                value={accountCode}
                onChange={e => setAccountCode(e.target.value)}
              >
                {accounts.map(a => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Kỳ (YYYY-MM, để trống = tất cả)</Label>
              <Input
                value={period}
                onChange={e => setPeriod(e.target.value)}
                placeholder="2024-12"
              />
            </FormGroup>
            <Button color="primary" onClick={() => void run()}>
              Xem sổ cái
            </Button>
          </div>
          {loading && <Spinner size="sm" />}
          {ledger && (
            <React.Fragment>
              <p className="mb-2">
                <strong>
                  {ledger.account.code} — {ledger.account.name}
                </strong>{" "}
                · Phát sinh Nợ {fmtVnd(ledger.totalDebit)} · Có{" "}
                {fmtVnd(ledger.totalCredit)} · Số dư cuối{" "}
                <strong>{fmtVnd(ledger.closingBalance)}</strong>
              </p>
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Ngày</th>
                    <th>Kỳ</th>
                    <th>Diễn giải</th>
                    <th className="text-end">Nợ</th>
                    <th className="text-end">Có</th>
                    <th className="text-end">Số dư</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.lines.map((line, idx) => (
                    <tr key={idx}>
                      <td>{fmtDate(line.date)}</td>
                      <td>{line.period}</td>
                      <td>{line.memo}</td>
                      <td className="text-end">{fmtVnd(line.debit)}</td>
                      <td className="text-end">{fmtVnd(line.credit)}</td>
                      <td className="text-end">{fmtVnd(line.balance)}</td>
                    </tr>
                  ))}
                  {ledger.lines.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-muted">
                        Không có phát sinh trong kỳ đã chọn.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const TrialBalanceView = () => {
  const orgId = accOrgId();
  const [period, setPeriod] = useState("");
  const [view, setView] = useState<TrialBalance | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      setView(await getTrialBalance(orgId, period || undefined));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Bảng cân đối phát sinh</h5>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Kỳ (YYYY-MM, để trống = tất cả)</Label>
              <Input
                value={period}
                onChange={e => setPeriod(e.target.value)}
                placeholder="2024-12"
              />
            </FormGroup>
            <Button color="primary" onClick={() => void run()}>
              Lập bảng cân đối
            </Button>
          </div>
          {loading && <Spinner size="sm" />}
          {view && (
            <React.Fragment>
              <Table responsive hover className="align-middle">
                <thead>
                  <tr>
                    <th>Mã TK</th>
                    <th>Tên tài khoản</th>
                    <th className="text-end">Tổng Nợ</th>
                    <th className="text-end">Tổng Có</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map(row => (
                    <tr key={row.accountCode}>
                      <td className="fw-medium">{row.accountCode}</td>
                      <td>{row.name}</td>
                      <td className="text-end">{fmtVnd(row.totalDebit)}</td>
                      <td className="text-end">{fmtVnd(row.totalCredit)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th colSpan={2}>Tổng cộng</th>
                    <th className="text-end">{fmtVnd(view.totalDebit)}</th>
                    <th className="text-end">{fmtVnd(view.totalCredit)}</th>
                  </tr>
                </tfoot>
              </Table>
              <p className="text-muted mb-0">
                Bảng cân đối cân khi tổng Nợ bằng tổng Có trên toàn bộ bút toán
                đã ghi sổ của kỳ.
              </p>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PeriodsView = () => {
  const orgId = accOrgId();
  const [period, setPeriod] = useState("");
  const [locked, setLocked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const lock = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await lockPeriod(orgId, period);
      setLocked(prev =>
        prev.includes(result.period) ? prev : [...prev, result.period]
      );
      setNotice(
        `Đã khoá kỳ ${result.period} — bút toán mới ghi vào kỳ này sẽ bị từ chối.`
      );
      setPeriod("");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={6}>
          <Card>
            <CardBody>
              <h5 className="card-title">Khoá kỳ kế toán</h5>
              <p className="text-muted">
                Khoá kỳ chốt sổ: sau khi khoá, mọi bút toán ghi vào kỳ đó (kể cả
                bút toán tự động từ các module khác) đều bị từ chối. API hiện
                chưa có endpoint liệt kê kỳ đã khoá hay mở lại kỳ — danh sách
                bên phải chỉ gồm các kỳ vừa khoá trong phiên làm việc này.
              </p>
              <Form onSubmit={lock}>
                <FormGroup>
                  <Label>Kỳ cần khoá (YYYY-MM)</Label>
                  <Input
                    required
                    value={period}
                    onChange={e => setPeriod(e.target.value)}
                    placeholder="2024-12"
                  />
                </FormGroup>
                <Button color="warning" type="submit" disabled={busy}>
                  Khoá kỳ
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
        <Col xl={6}>
          <Card>
            <CardBody>
              <h5 className="card-title">Kỳ đã khoá trong phiên này</h5>
              {locked.length === 0 ? (
                <p className="text-muted mb-0">
                  Chưa khoá kỳ nào trong phiên làm việc này.
                </p>
              ) : (
                <Table responsive className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Kỳ</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {locked.map(p => (
                      <tr key={p}>
                        <td className="fw-medium">{p}</td>
                        <td>
                          <Badge color="dark">Đã khoá</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const InputInvoicesView = () => {
  const orgId = accOrgId();
  const [history, setHistory] = useState<InputInvoiceValidation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [supplierTaxCode, setSupplierTaxCode] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [totalAmount, setTotalAmount] = useState("");

  const validate = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await validateInputInvoice(orgId, {
        invoiceNumber,
        supplierTaxCode,
        supplierName: supplierName || undefined,
        totalAmount: totalAmount ? Number(totalAmount) : undefined,
      });
      setHistory(prev => [result, ...prev]);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title">Kiểm tra hoá đơn đầu vào (ACC-EINVOICE-01)</h5>
              <p className="text-muted">
                Kiểm tra điều kiện khấu trừ VAT trước khi ghi nhận: số hoá đơn
                không được thiếu, mã số thuế nhà cung cấp phải đúng định dạng và
                không nằm trong danh sách rủi ro, hoá đơn không được trùng với
                hoá đơn đã ghi nhận. Endpoint chỉ kiểm tra — việc ghi nhận hoá
                đơn vào sổ đi qua quy trình mua hàng/kế toán của tenant.
              </p>
              <Form onSubmit={validate}>
                <FormGroup>
                  <Label>Số hoá đơn</Label>
                  <Input
                    required
                    value={invoiceNumber}
                    onChange={e => setInvoiceNumber(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã số thuế nhà cung cấp</Label>
                  <Input
                    required
                    value={supplierTaxCode}
                    onChange={e => setSupplierTaxCode(e.target.value)}
                    placeholder="0312345678 hoặc 0312345678-001"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên nhà cung cấp</Label>
                  <Input
                    value={supplierName}
                    onChange={e => setSupplierName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tổng tiền hoá đơn</Label>
                  <Input
                    type="number"
                    min={0}
                    value={totalAmount}
                    onChange={e => setTotalAmount(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  Kiểm tra hoá đơn
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title">Kết quả kiểm tra trong phiên</h5>
              {history.length === 0 ? (
                <p className="text-muted mb-0">
                  Chưa kiểm tra hoá đơn nào trong phiên này.
                </p>
              ) : (
                <Table responsive className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Số hoá đơn</th>
                      <th>MST nhà cung cấp</th>
                      <th>Kết quả</th>
                      <th>Vấn đề phát hiện</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((v, idx) => (
                      <tr key={idx}>
                        <td className="fw-medium">{v.invoiceNumber}</td>
                        <td>{v.supplierTaxCode}</td>
                        <td>
                          <Badge color={v.valid ? "success" : "danger"}>
                            {v.valid ? "Hợp lệ" : "Không hợp lệ"}
                          </Badge>
                        </td>
                        <td>
                          {v.issues.length === 0
                            ? "—"
                            : v.issues.map(i => i.message).join(" · ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AccountingSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Kế toán" pageTitle="Tài chính" />
          {section === "accounts" && <AccountsView />}
          {section === "journal-entries" && <JournalEntriesView />}
          {section === "ledger" && <LedgerView_ />}
          {section === "trial-balance" && <TrialBalanceView />}
          {section === "periods" && <PeriodsView />}
          {section === "input-invoices" && <InputInvoicesView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default AccountingSection;
