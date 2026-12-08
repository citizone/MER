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
  AGING_BUCKETS,
  approveInstallmentContract,
  autoMatchStatement,
  cancelInstallmentContract,
  createAgencyPartner,
  createInstallmentContract,
  createPayable,
  createReceivable,
  finOrgId,
  generateDueInstallments,
  getAging,
  getDocument,
  getInstallmentContract,
  getPayment,
  importStatementLines,
  listAgencyCollections,
  listAgencyPartners,
  listAgencySettlementRuns,
  listInstallmentContracts,
  listPayables,
  listPayments,
  listReceivables,
  listReminderLog,
  listStatementLines,
  matchStatementLine,
  outstandingOf,
  recordAgencyCollection,
  recordPayment,
  rejectInstallmentContract,
  runAgencySettlement,
  runDebtReminders,
  syncInstallmentStatuses,
  updateAgencyPartner,
  upsertReminderRule,
  type AgencyCollection,
  type AgencyPartner,
  type AgencySettlementRun,
  type AgingReport,
  type BankStatementLine,
  type DebtReminderLog,
  type DebtReminderRule,
  type FinanceDocument,
  type FinancePayment,
  type InstallmentDetail,
} from "@/lib/mer/finance";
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

const DOC_STATUS_LABEL: Record<string, string> = {
  open: "Đang mở",
  "partially-paid": "Thanh toán một phần",
  paid: "Đã thanh toán",
  void: "Đã huỷ bỏ",
};

const statusColor = (status: string): string => {
  switch (status) {
    case "paid":
    case "completed":
    case "matched":
    case "settled":
    case "verified":
      return "success";
    case "void":
    case "cancelled":
    case "defaulted":
      return "danger";
    case "partially-paid":
    case "active":
      return "info";
    default:
      return "warning";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Finance & receivables — AR/AP subledger, payments with allocation,
// aging, bank reconciliation, consumer installments (GAP-02), tiered
// debt reminders (FIN-REMIND-01) and agency bill collection (GAP-18).
// ─────────────────────────────────────────────────────────────────────────────

type DocDirection = "receivable" | "payable";

const DocumentsView = ({
  direction: fixedDirection,
}: {
  direction?: DocDirection;
}) => {
  const orgId = finOrgId();
  const [docs, setDocs] = useState<FinanceDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [counterpartyFilter, setCounterpartyFilter] = useState("");
  const [selected, setSelected] = useState<FinanceDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [formDirection, setFormDirection] = useState<DocDirection>("receivable");
  const [counterpartyId, setCounterpartyId] = useState("");
  const [sourceType, setSourceType] = useState("manual");
  const [sourceId, setSourceId] = useState("");
  const [subtotal, setSubtotal] = useState("");
  const [vatAmount, setVatAmount] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "bank-transfer">(
    "bank-transfer"
  );
  const [payReference, setPayReference] = useState("");

  const createDirection = fixedDirection ?? formDirection;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filter = {
        status: (statusFilter || undefined) as FinanceDocument["status"] | undefined,
        counterpartyId: counterpartyFilter || undefined,
      };
      if (fixedDirection === "receivable") {
        const r = await listReceivables(orgId, filter, page, pageSize);
        setDocs(r.items);
        setTotal(r.total);
      } else if (fixedDirection === "payable") {
        const r = await listPayables(orgId, filter, page, pageSize);
        setDocs(r.items);
        setTotal(r.total);
      } else {
        const [ar, ap] = await Promise.all([
          listReceivables(orgId, filter, 1, 100),
          listPayables(orgId, filter, 1, 100),
        ]);
        const merged = [...ar.items, ...ap.items].sort(
          (a, b) => b.createdAt - a.createdAt
        );
        setDocs(merged.slice((page - 1) * pageSize, page * pageSize));
        setTotal(ar.total + ap.total);
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, fixedDirection, statusFilter, counterpartyFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDoc = async (doc: FinanceDocument) => {
    setError(null);
    try {
      setSelected(await getDocument(orgId, doc.id));
    } catch (e) {
      setError(errText(e));
    }
  };

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    const body = {
      sourceType,
      sourceId,
      counterpartyId,
      issueDate: toMs(issueDate),
      dueDate: toMs(dueDate) ?? 0,
      subtotal: Number(subtotal) || 0,
      vatAmount: Number(vatAmount) || 0,
    };
    try {
      if (createDirection === "receivable") {
        await createReceivable(orgId, body);
      } else {
        await createPayable(orgId, body);
      }
      setSourceId("");
      setSubtotal("");
      setVatAmount("");
      setNotice("Đã tạo chứng từ công nợ.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const pay = async () => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    const amount = Number(payAmount) || 0;
    try {
      await recordPayment(orgId, {
        direction: selected.direction === "receivable" ? "in" : "out",
        counterpartyId: selected.counterpartyId,
        method: payMethod,
        amount,
        allocations: [{ documentId: selected.id, amount }],
        reference: payReference || undefined,
      });
      setPayAmount("");
      setPayReference("");
      setNotice("Đã ghi nhận thanh toán và phân bổ vào chứng từ.");
      await openDoc(selected);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const title = !fixedDirection
    ? "Tất cả chứng từ công nợ"
    : fixedDirection === "receivable"
      ? "Phải thu khách hàng (AR)"
      : "Phải trả nhà cung cấp (AP)";

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title">{title}</h5>
              <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
                <FormGroup className="mb-0">
                  <Label>Trạng thái</Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={statusFilter}
                    onChange={e => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Tất cả</option>
                    {Object.keys(DOC_STATUS_LABEL).map(s => (
                      <option key={s} value={s}>
                        {DOC_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup className="mb-0">
                  <Label>Mã đối tác</Label>
                  <Input
                    bsSize="sm"
                    value={counterpartyFilter}
                    onChange={e => {
                      setCounterpartyFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="customer / supplier id…"
                  />
                </FormGroup>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Chứng từ</th>
                      {!fixedDirection && <th>Chiều</th>}
                      <th>Đối tác</th>
                      <th>Nguồn</th>
                      <th>Phát sinh</th>
                      <th>Đến hạn</th>
                      <th className="text-end">Tổng</th>
                      <th className="text-end">Còn nợ</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {docs.map(doc => (
                      <tr
                        key={doc.id}
                        onClick={() => void openDoc(doc)}
                        style={{ cursor: "pointer" }}
                      >
                        <td className="fw-medium">{doc.id.slice(0, 8)}…</td>
                        {!fixedDirection && (
                          <td>
                            {doc.direction === "receivable" ? "Phải thu" : "Phải trả"}
                          </td>
                        )}
                        <td>{doc.counterpartyId}</td>
                        <td>
                          {doc.sourceType} · {doc.sourceId}
                        </td>
                        <td>{fmtDate(doc.issueDate)}</td>
                        <td>{fmtDate(doc.dueDate)}</td>
                        <td className="text-end">{fmtVnd(doc.total)}</td>
                        <td className="text-end">{fmtVnd(outstandingOf(doc))}</td>
                        <td>
                          <Badge color={statusColor(doc.status)}>
                            {DOC_STATUS_LABEL[doc.status] ?? doc.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {docs.length === 0 && (
                      <tr>
                        <td colSpan={fixedDirection ? 8 : 9} className="text-muted">
                          Chưa có chứng từ nào khớp bộ lọc.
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
                  <div className="d-flex justify-content-between">
                    <h6 className="mb-1">
                      Chứng từ {selected.id.slice(0, 8)}… — còn nợ{" "}
                      {fmtVnd(outstandingOf(selected))}
                    </h6>
                    <Button size="sm" onClick={() => setSelected(null)}>
                      Đóng
                    </Button>
                  </div>
                  <p className="mb-2">
                    Trước thuế {fmtVnd(selected.subtotal)} · VAT{" "}
                    {fmtVnd(selected.vatAmount)} · Đã thanh toán{" "}
                    {fmtVnd(selected.paidAmount)} / {fmtVnd(selected.total)}
                  </p>
                  {outstandingOf(selected) > 0 && selected.status !== "void" && (
                    <div className="d-flex flex-wrap gap-2 align-items-end">
                      <FormGroup className="mb-0">
                        <Label>Số tiền thanh toán</Label>
                        <Input
                          type="number"
                          min={0}
                          value={payAmount}
                          onChange={e => setPayAmount(e.target.value)}
                        />
                      </FormGroup>
                      <FormGroup className="mb-0">
                        <Label>Hình thức</Label>
                        <Input
                          type="select"
                          value={payMethod}
                          onChange={e =>
                            setPayMethod(e.target.value as "cash" | "bank-transfer")
                          }
                        >
                          <option value="bank-transfer">Chuyển khoản</option>
                          <option value="cash">Tiền mặt</option>
                        </Input>
                      </FormGroup>
                      <FormGroup className="mb-0">
                        <Label>Mã tham chiếu (sao kê)</Label>
                        <Input
                          value={payReference}
                          onChange={e => setPayReference(e.target.value)}
                          placeholder="FT…"
                        />
                      </FormGroup>
                      <Button color="primary" onClick={() => void pay()}>
                        {selected.direction === "receivable" ? "Thu tiền" : "Chi tiền"}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Tạo chứng từ thủ công</h5>
              <p className="text-muted">
                Phần lớn chứng từ được module nguồn (POS, mua hàng, B2B…) tạo tự
                động qua sự kiện; form này dùng cho khoản phát sinh ngoài hệ
                thống.
              </p>
              <Form onSubmit={create}>
                {!fixedDirection && (
                  <FormGroup>
                    <Label>Chiều công nợ</Label>
                    <Input
                      type="select"
                      value={formDirection}
                      onChange={e => setFormDirection(e.target.value as DocDirection)}
                    >
                      <option value="receivable">Phải thu</option>
                      <option value="payable">Phải trả</option>
                    </Input>
                  </FormGroup>
                )}
                <FormGroup>
                  <Label>Mã đối tác</Label>
                  <Input
                    required
                    value={counterpartyId}
                    onChange={e => setCounterpartyId(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Loại nguồn</Label>
                  <Input
                    value={sourceType}
                    onChange={e => setSourceType(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã chứng từ nguồn</Label>
                  <Input
                    required
                    value={sourceId}
                    onChange={e => setSourceId(e.target.value)}
                  />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Tiền trước thuế</Label>
                      <Input
                        type="number"
                        min={0}
                        required
                        value={subtotal}
                        onChange={e => setSubtotal(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>VAT</Label>
                      <Input
                        type="number"
                        min={0}
                        value={vatAmount}
                        onChange={e => setVatAmount(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Ngày phát sinh</Label>
                      <Input
                        type="date"
                        value={issueDate}
                        onChange={e => setIssueDate(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Hạn thanh toán</Label>
                      <Input
                        type="date"
                        required
                        value={dueDate}
                        onChange={e => setDueDate(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Button color="primary" type="submit">
                  Tạo chứng từ
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const PaymentsView = () => {
  const orgId = finOrgId();
  const [payments, setPayments] = useState<FinancePayment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [directionFilter, setDirectionFilter] = useState("");
  const [counterpartyFilter, setCounterpartyFilter] = useState("");
  const [selected, setSelected] = useState<FinancePayment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listPayments(
        orgId,
        {
          direction: (directionFilter || undefined) as "in" | "out" | undefined,
          counterpartyId: counterpartyFilter || undefined,
        },
        page,
        pageSize
      );
      setPayments(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, directionFilter, counterpartyFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openPayment = async (payment: FinancePayment) => {
    setError(null);
    try {
      setSelected(await getPayment(orgId, payment.id));
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Phiếu thu / chi &amp; phân bổ</h5>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Chiều</Label>
              <Input
                type="select"
                bsSize="sm"
                value={directionFilter}
                onChange={e => {
                  setDirectionFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                <option value="in">Thu vào</option>
                <option value="out">Chi ra</option>
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Mã đối tác</Label>
              <Input
                bsSize="sm"
                value={counterpartyFilter}
                onChange={e => {
                  setCounterpartyFilter(e.target.value);
                  setPage(1);
                }}
              />
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Chiều</th>
                  <th>Đối tác</th>
                  <th>Hình thức</th>
                  <th className="text-end">Số tiền</th>
                  <th>Phân bổ</th>
                  <th>Tham chiếu</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(p => (
                  <tr
                    key={p.id}
                    onClick={() => void openPayment(p)}
                    style={{ cursor: "pointer" }}
                  >
                    <td>{fmtTime(p.createdAt)}</td>
                    <td>
                      <Badge color={p.direction === "in" ? "success" : "warning"}>
                        {p.direction === "in" ? "Thu" : "Chi"}
                      </Badge>
                    </td>
                    <td>{p.counterpartyId}</td>
                    <td>{p.method === "cash" ? "Tiền mặt" : "Chuyển khoản"}</td>
                    <td className="text-end">{fmtVnd(p.amount)}</td>
                    <td>{p.allocations.length} chứng từ</td>
                    <td>{p.reference ?? "—"}</td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      Chưa có phiếu thu/chi nào.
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
              <div className="d-flex justify-content-between">
                <h6 className="mb-1">
                  Phân bổ của phiếu {fmtVnd(selected.amount)} —{" "}
                  {fmtTime(selected.createdAt)}
                </h6>
                <Button size="sm" onClick={() => setSelected(null)}>
                  Đóng
                </Button>
              </div>
              <Table responsive size="sm" className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Chứng từ công nợ</th>
                    <th className="text-end">Số tiền phân bổ</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.allocations.map((a, idx) => (
                    <tr key={idx}>
                      <td>{a.documentId}</td>
                      <td className="text-end">{fmtVnd(a.amount)}</td>
                    </tr>
                  ))}
                  {selected.allocations.length === 0 && (
                    <tr>
                      <td colSpan={2} className="text-muted">
                        Phiếu chưa phân bổ vào chứng từ nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AgingView = () => {
  const orgId = finOrgId();
  const [asOf, setAsOf] = useState("");
  const [report, setReport] = useState<AgingReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await getAging(orgId, toMs(asOf)));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  const bucketRow = (label: string, data: AgingReport["receivables"]) => (
    <tr>
      <td className="fw-medium">{label}</td>
      {AGING_BUCKETS.map(b => (
        <td key={b} className="text-end">
          {fmtVnd(data[b])}
        </td>
      ))}
      <td className="text-end fw-bold">{fmtVnd(data.total)}</td>
    </tr>
  );

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Báo cáo tuổi nợ</h5>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Tại ngày</Label>
              <Input
                type="date"
                value={asOf}
                onChange={e => setAsOf(e.target.value)}
              />
            </FormGroup>
            <Button color="primary" onClick={() => void run()}>
              Lập báo cáo
            </Button>
          </div>
          {loading && <Spinner size="sm" />}
          {report && (
            <React.Fragment>
              <Table responsive className="align-middle">
                <thead>
                  <tr>
                    <th>Nhóm</th>
                    <th className="text-end">Chưa đến hạn</th>
                    <th className="text-end">Quá hạn 1–30</th>
                    <th className="text-end">31–60</th>
                    <th className="text-end">61–90</th>
                    <th className="text-end">Trên 90</th>
                    <th className="text-end">Tổng</th>
                  </tr>
                </thead>
                <tbody>
                  {bucketRow("Phải thu", report.receivables)}
                  {bucketRow("Phải trả", report.payables)}
                </tbody>
              </Table>
              <h6 className="mt-3">Chi tiết chứng từ còn nợ</h6>
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Chứng từ</th>
                    <th>Loại</th>
                    <th>Đối tác</th>
                    <th>Hạn</th>
                    <th className="text-end">Còn nợ</th>
                    <th>Nhóm tuổi</th>
                  </tr>
                </thead>
                <tbody>
                  {report.documents.map(d => (
                    <tr key={d.documentId}>
                      <td>{d.documentId.slice(0, 8)}…</td>
                      <td>{d.direction === "receivable" ? "Phải thu" : "Phải trả"}</td>
                      <td>{d.counterpartyId}</td>
                      <td>{fmtDate(d.dueDate)}</td>
                      <td className="text-end">{fmtVnd(d.outstanding)}</td>
                      <td>
                        <Badge color={d.bucket === "current" ? "success" : "danger"}>
                          {d.bucket}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {report.documents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-muted">
                        Không còn chứng từ nào chưa thanh toán.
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

const BankReconciliationView = () => {
  const orgId = finOrgId();
  const [lines, setLines] = useState<BankStatementLine[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [linesJson, setLinesJson] = useState("");
  const [matchPayment, setMatchPayment] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listStatementLines(
        orgId,
        { status: (statusFilter || undefined) as "unmatched" | "matched" | undefined },
        page,
        pageSize
      );
      setLines(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const importLines = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const parsed = JSON.parse(linesJson || "[]");
      const created = await importStatementLines(orgId, parsed);
      setNotice(`Đã nhập ${created.length} dòng sao kê.`);
      setLinesJson("");
      await load();
    } catch (e) {
      setError(
        e instanceof SyntaxError ? "JSON dòng sao kê không hợp lệ." : errText(e)
      );
    }
  };

  const autoMatch = async () => {
    setError(null);
    setNotice(null);
    try {
      const matched = await autoMatchStatement(orgId);
      setNotice(`Tự khớp hoàn tất: ${matched.length} dòng đang ở trạng thái đã khớp.`);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const manualMatch = async (line: BankStatementLine) => {
    const paymentId = matchPayment[line.id];
    if (!paymentId) return;
    setError(null);
    setNotice(null);
    try {
      await matchStatementLine(orgId, line.id, paymentId);
      setNotice("Đã khớp dòng sao kê với phiếu thu/chi.");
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
              <div className="d-flex flex-wrap align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Đối soát sao kê ngân hàng</h5>
                <div className="d-flex gap-2">
                  <Button size="sm" color="primary" onClick={() => void autoMatch()}>
                    Tự khớp toàn bộ
                  </Button>
                  <Input
                    type="select"
                    bsSize="sm"
                    style={{ width: 160 }}
                    value={statusFilter}
                    onChange={e => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Tất cả</option>
                    <option value="unmatched">Chưa khớp</option>
                    <option value="matched">Đã khớp</option>
                  </Input>
                </div>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      <th className="text-end">Số tiền</th>
                      <th>Tham chiếu</th>
                      <th>Diễn giải</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 260 }}>Khớp thủ công (mã phiếu thu/chi)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map(line => (
                      <tr key={line.id}>
                        <td>{fmtDate(line.date)}</td>
                        <td className="text-end">
                          <span className={line.amount < 0 ? "text-danger" : ""}>
                            {fmtVnd(line.amount)}
                          </span>
                        </td>
                        <td>{line.reference ?? "—"}</td>
                        <td>{line.description ?? "—"}</td>
                        <td>
                          <Badge color={statusColor(line.status)}>
                            {line.status === "matched" ? "Đã khớp" : "Chưa khớp"}
                          </Badge>
                        </td>
                        <td>
                          {line.status === "unmatched" ? (
                            <div className="d-flex gap-1">
                              <Input
                                bsSize="sm"
                                placeholder="payment id…"
                                value={matchPayment[line.id] ?? ""}
                                onChange={e =>
                                  setMatchPayment({
                                    ...matchPayment,
                                    [line.id]: e.target.value,
                                  })
                                }
                              />
                              <Button
                                size="sm"
                                onClick={() => void manualMatch(line)}
                              >
                                Khớp
                              </Button>
                            </div>
                          ) : (
                            <span className="text-muted">
                              {line.matchedPaymentId ?? ""}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {lines.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Chưa có dòng sao kê nào.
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
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Nhập dòng sao kê</h5>
              <Form onSubmit={importLines}>
                <FormGroup>
                  <Label>
                    Các dòng (JSON: date, amount — âm là tiền ra, reference?,
                    description?)
                  </Label>
                  <Input
                    type="textarea"
                    rows={8}
                    value={linesJson}
                    onChange={e => setLinesJson(e.target.value)}
                    placeholder='[{"date":1733200000000,"amount":20000000,"reference":"FT243410001","description":"KH thanh toán"}]'
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Nhập sao kê
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0">
                Tự khớp dựa trên mã tham chiếu và số tiền khớp với phiếu thu/chi;
                dòng còn lại được khớp thủ công theo mã phiếu.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const INSTALLMENT_STATUS: Record<string, string> = {
  "pending-approval": "Chờ duyệt",
  active: "Đang trả góp",
  completed: "Hoàn tất",
  defaulted: "Nợ xấu",
  cancelled: "Đã huỷ",
};

const InstallmentsView = () => {
  const orgId = finOrgId();
  const [contracts, setContracts] = useState<InstallmentDetail["contract"][]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [view, setView] = useState<InstallmentDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [source, setSource] = useState("finance-company");
  const [provider, setProvider] = useState("");
  const [flatFee, setFlatFee] = useState("0");
  const [orderReference, setOrderReference] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [goodsAmount, setGoodsAmount] = useState("");
  const [downPayment, setDownPayment] = useState("");
  const [termMonths, setTermMonths] = useState("12");
  const [firstDueDate, setFirstDueDate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listInstallmentContracts(
        orgId,
        {
          status: (statusFilter || undefined) as
            | InstallmentDetail["contract"]["status"]
            | undefined,
        },
        page,
        pageSize
      );
      setContracts(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (id: string) => {
    setError(null);
    try {
      setView(await getInstallmentContract(orgId, id));
    } catch (e) {
      setError(errText(e));
    }
  };

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const created = await createInstallmentContract(orgId, {
        source: source as InstallmentDetail["contract"]["source"],
        provider,
        flatFeePercent: Number(flatFee) || 0,
        orderReference,
        customerId,
        goodsAmount: Number(goodsAmount) || 0,
        downPayment: Number(downPayment) || 0,
        termMonths: Number(termMonths) || 0,
        firstDueDate: toMs(firstDueDate),
      });
      setView(created);
      setNotice("Đã tạo hồ sơ trả góp qua đối tác tài chính (chờ duyệt).");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(message);
      if (view) await open(view.contract.id);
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
              <div className="d-flex flex-wrap align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Trả góp qua đối tác tài chính (GAP-02)</h5>
                <div className="d-flex gap-2">
                  <Button
                    size="sm"
                    color="light"
                    onClick={() =>
                      void act(
                        () => generateDueInstallments(orgId),
                        "Đã phát sinh chứng từ phải thu cho các kỳ đến hạn."
                      )
                    }
                  >
                    Phát sinh kỳ đến hạn
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    onClick={() =>
                      void act(
                        () => syncInstallmentStatuses(orgId),
                        "Đã đồng bộ trạng thái hồ sơ theo tiến độ thanh toán."
                      )
                    }
                  >
                    Đồng bộ trạng thái
                  </Button>
                  <Input
                    type="select"
                    bsSize="sm"
                    style={{ width: 170 }}
                    value={statusFilter}
                    onChange={e => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Tất cả trạng thái</option>
                    {Object.keys(INSTALLMENT_STATUS).map(s => (
                      <option key={s} value={s}>
                        {INSTALLMENT_STATUS[s]}
                      </option>
                    ))}
                  </Input>
                </div>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Đơn hàng</th>
                      <th>Khách hàng</th>
                      <th>Đối tác</th>
                      <th className="text-end">Giá trị hàng</th>
                      <th className="text-end">Số tiền tài trợ</th>
                      <th>Kỳ hạn</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contracts.map(c => (
                      <tr
                        key={c.id}
                        onClick={() => void open(c.id)}
                        style={{ cursor: "pointer" }}
                      >
                        <td className="fw-medium">{c.orderReference}</td>
                        <td>{c.customerId}</td>
                        <td>
                          {c.provider} · {c.source}
                        </td>
                        <td className="text-end">{fmtVnd(c.goodsAmount)}</td>
                        <td className="text-end">{fmtVnd(c.financedAmount)}</td>
                        <td>{c.termMonths} tháng</td>
                        <td>
                          <Badge color={statusColor(c.status)}>
                            {INSTALLMENT_STATUS[c.status] ?? c.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {contracts.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-muted">
                          Chưa có hồ sơ trả góp nào.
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
              {view && (
                <div className="border rounded p-3 mt-3">
                  <div className="d-flex flex-wrap justify-content-between align-items-center">
                    <h6 className="mb-0">
                      Hồ sơ đơn {view.contract.orderReference} — tổng phải trả{" "}
                      {fmtVnd(view.contract.totalPayable)} (phí{" "}
                      {fmtVnd(view.contract.feeAmount)})
                    </h6>
                    <div className="d-flex gap-1">
                      {view.contract.status === "pending-approval" && (
                        <React.Fragment>
                          <Button
                            size="sm"
                            color="success"
                            onClick={() =>
                              void act(
                                () =>
                                  approveInstallmentContract(orgId, view.contract.id),
                                "Đã duyệt hồ sơ trả góp."
                              )
                            }
                          >
                            Duyệt
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() =>
                              void act(
                                () =>
                                  rejectInstallmentContract(orgId, view.contract.id),
                                "Đã từ chối hồ sơ trả góp."
                              )
                            }
                          >
                            Từ chối
                          </Button>
                        </React.Fragment>
                      )}
                      {(view.contract.status === "pending-approval" ||
                        view.contract.status === "active") && (
                        <Button
                          size="sm"
                          color="light"
                          onClick={() =>
                            void act(
                              () =>
                                cancelInstallmentContract(orgId, view.contract.id),
                              "Đã huỷ hồ sơ trả góp."
                            )
                          }
                        >
                          Huỷ hồ sơ
                        </Button>
                      )}
                      <Button size="sm" onClick={() => setView(null)}>
                        Đóng
                      </Button>
                    </div>
                  </div>
                  <Table responsive size="sm" className="align-middle mt-2 mb-0">
                    <thead>
                      <tr>
                        <th>Kỳ</th>
                        <th>Hạn trả</th>
                        <th className="text-end">Số tiền kỳ</th>
                        <th>Chứng từ phải thu</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.periods.map(p => (
                        <tr key={p.id}>
                          <td>{p.periodIndex}</td>
                          <td>{fmtDate(p.dueDate)}</td>
                          <td className="text-end">{fmtVnd(p.amount)}</td>
                          <td>{p.documentId ?? "—"}</td>
                          <td>
                            <Badge
                              color={
                                p.status === "paid"
                                  ? "success"
                                  : p.status === "receivable-generated"
                                    ? "info"
                                    : "warning"
                              }
                            >
                              {p.status === "paid"
                                ? "Đã trả"
                                : p.status === "receivable-generated"
                                  ? "Đã phát sinh phải thu"
                                  : "Đã lên lịch"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                      {view.periods.length === 0 && (
                        <tr>
                          <td colSpan={5} className="text-muted">
                            Lịch kỳ trả được tạo khi hồ sơ được duyệt.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Tạo hồ sơ trả góp</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Nguồn trả góp</Label>
                  <Input
                    type="select"
                    value={source}
                    onChange={e => setSource(e.target.value)}
                  >
                    <option value="finance-company">Công ty tài chính</option>
                    <option value="credit-card">Thẻ tín dụng</option>
                    <option value="bnpl">BNPL (mua trước trả sau)</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Đối tác (provider)</Label>
                  <Input
                    required
                    value={provider}
                    onChange={e => setProvider(e.target.value)}
                    placeholder="Home Credit / FE Credit…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Phí phẳng % trên số tiền tài trợ</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={flatFee}
                    onChange={e => setFlatFee(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã đơn hàng</Label>
                  <Input
                    required
                    value={orderReference}
                    onChange={e => setOrderReference(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã khách hàng</Label>
                  <Input
                    required
                    value={customerId}
                    onChange={e => setCustomerId(e.target.value)}
                  />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Giá trị hàng</Label>
                      <Input
                        type="number"
                        min={0}
                        required
                        value={goodsAmount}
                        onChange={e => setGoodsAmount(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Trả trước</Label>
                      <Input
                        type="number"
                        min={0}
                        value={downPayment}
                        onChange={e => setDownPayment(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Số kỳ (tháng)</Label>
                      <Input
                        type="number"
                        min={1}
                        value={termMonths}
                        onChange={e => setTermMonths(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Hạn kỳ đầu</Label>
                      <Input
                        type="date"
                        value={firstDueDate}
                        onChange={e => setFirstDueDate(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Button color="primary" type="submit">
                  Tạo hồ sơ
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const DebtRemindersView = () => {
  const orgId = finOrgId();
  const [sessionRules, setSessionRules] = useState<DebtReminderRule[]>([]);
  const [log, setLog] = useState<DebtReminderLog[]>([]);
  const [logTotal, setLogTotal] = useState(0);
  const [logPage, setLogPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [direction, setDirection] = useState<DocDirection>("receivable");
  const [tier, setTier] = useState("before-due");
  const [offsetDays, setOffsetDays] = useState("3");
  const [channel, setChannel] = useState("zalo");
  const [template, setTemplate] = useState("");
  const [ruleActive, setRuleActive] = useState(true);
  const [runAsOf, setRunAsOf] = useState("");

  const loadLog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listReminderLog(orgId, {}, logPage, pageSize);
      setLog(result.items);
      setLogTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, logPage]);

  useEffect(() => {
    void loadLog();
  }, [loadLog]);

  const saveRule = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const saved = await upsertReminderRule(orgId, {
        direction,
        tier: tier as DebtReminderRule["tier"],
        offsetDays: Number(offsetDays) || 0,
        channel: channel as DebtReminderRule["channel"],
        template,
        active: ruleActive,
      });
      setSessionRules(prev => [
        saved,
        ...prev.filter(
          r => !(r.direction === saved.direction && r.tier === saved.tier)
        ),
      ]);
      setNotice("Đã lưu bậc nhắc nợ (ghi đè theo chiều + bậc).");
    } catch (e) {
      setError(errText(e));
    }
  };

  const run = async () => {
    setError(null);
    setNotice(null);
    try {
      await runDebtReminders(orgId, {
        asOf: toMs(runAsOf),
        direction,
      });
      setNotice("Đã chạy nhắc nợ — xem nhật ký bên dưới để đối chiếu lượt gửi.");
      await loadLog();
    } catch (e) {
      setError(errText(e));
    }
  };

  const TIER_LABEL: Record<string, string> = {
    "before-due": "Trước hạn",
    due: "Đến hạn",
    overdue: "Quá hạn",
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title">Bậc nhắc nợ đã lưu trong phiên</h5>
              <p className="text-muted">
                API nhắc nợ là upsert-only (không có endpoint đọc danh sách
                rule) — bảng này hiển thị các bậc đã lưu trong phiên làm việc
                này; nhật ký gửi bên dưới là dữ liệu thật từ API.
              </p>
              <Table responsive hover className="align-middle">
                <thead>
                  <tr>
                    <th>Chiều</th>
                    <th>Bậc</th>
                    <th>Lệch ngày</th>
                    <th>Kênh</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {sessionRules.map(r => (
                    <tr key={r.id + r.tier}>
                      <td>{r.direction === "receivable" ? "Phải thu" : "Phải trả"}</td>
                      <td className="fw-medium">{TIER_LABEL[r.tier] ?? r.tier}</td>
                      <td>{r.offsetDays} ngày</td>
                      <td>{r.channel}</td>
                      <td>
                        <Badge color={r.active ? "success" : "secondary"}>
                          {r.active ? "Bật" : "Tắt"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {sessionRules.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-muted">
                        Chưa lưu bậc nào trong phiên này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <div className="d-flex flex-wrap gap-2 align-items-end">
                <FormGroup className="mb-0">
                  <Label>Chạy nhắc nợ tại ngày</Label>
                  <Input
                    type="date"
                    value={runAsOf}
                    onChange={e => setRunAsOf(e.target.value)}
                  />
                </FormGroup>
                <Button color="warning" onClick={() => void run()}>
                  Chạy nhắc nợ ngay
                </Button>
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title">Nhật ký nhắc nợ</h5>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Thời gian gửi</th>
                      <th>Bậc</th>
                      <th>Kênh</th>
                      <th>Chứng từ</th>
                      <th>Đối tác</th>
                      <th className="text-end">Số tiền nhắc</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {log.map(entry => (
                      <tr key={entry.id}>
                        <td>{fmtTime(entry.sentAt)}</td>
                        <td>{TIER_LABEL[entry.tier] ?? entry.tier}</td>
                        <td>{entry.channel}</td>
                        <td>{entry.documentId.slice(0, 8)}…</td>
                        <td>{entry.counterpartyId}</td>
                        <td className="text-end">{fmtVnd(entry.outstanding)}</td>
                        <td>
                          <Badge color={entry.status === "sent" ? "success" : "danger"}>
                            {entry.status === "sent" ? "Đã gửi" : "Gửi lỗi"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {log.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-muted">
                          Chưa có lượt nhắc nợ nào được ghi nhận.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              <Pager
                page={{
                  items: [],
                  page: logPage,
                  total: logTotal,
                  pageSize: pageSize,
                  totalPages: Math.max(1, Math.ceil(logTotal / pageSize)),
                }}
                onChange={setLogPage}
              />
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title">Thêm / cập nhật bậc nhắc nợ</h5>
              <Form onSubmit={saveRule}>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Chiều công nợ</Label>
                      <Input
                        type="select"
                        value={direction}
                        onChange={e => setDirection(e.target.value as DocDirection)}
                      >
                        <option value="receivable">Phải thu</option>
                        <option value="payable">Phải trả</option>
                      </Input>
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Bậc nhắc</Label>
                      <Input
                        type="select"
                        value={tier}
                        onChange={e => setTier(e.target.value)}
                      >
                        <option value="before-due">Trước hạn</option>
                        <option value="due">Đến hạn</option>
                        <option value="overdue">Quá hạn</option>
                      </Input>
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Lệch ngày so với hạn (trước hạn: số ngày báo sớm)</Label>
                  <Input
                    type="number"
                    value={offsetDays}
                    onChange={e => setOffsetDays(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Kênh gửi</Label>
                  <Input
                    type="select"
                    value={channel}
                    onChange={e => setChannel(e.target.value)}
                  >
                    <option value="zalo">Zalo</option>
                    <option value="sms">SMS</option>
                    <option value="email">Email</option>
                    <option value="internal">Nội bộ (task)</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Mẫu nội dung</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    required
                    value={template}
                    onChange={e => setTemplate(e.target.value)}
                  />
                </FormGroup>
                <FormGroup check>
                  <Input
                    type="checkbox"
                    checked={ruleActive}
                    onChange={e => setRuleActive(e.target.checked)}
                  />{" "}
                  <Label check>Kích hoạt bậc này</Label>
                </FormGroup>
                <Button color="primary" type="submit" className="mt-2">
                  Lưu bậc nhắc nợ
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0">
                Việc gửi đi qua cổng thông báo (seam ở backend); mỗi lượt gửi đều
                ghi nhật ký kèm khoá chống trùng (idempotency key).
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AgencyPartnersView = () => {
  const orgId = finOrgId();
  const [partners, setPartners] = useState<AgencyPartner[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [commissionPercent, setCommissionPercent] = useState("1.5");
  const [editing, setEditing] = useState<AgencyPartner | null>(null);
  const [editName, setEditName] = useState("");
  const [editCommission, setEditCommission] = useState("");
  const [editStatus, setEditStatus] = useState<"active" | "inactive">("active");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPartners(await listAgencyPartners(orgId));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createAgencyPartner(orgId, {
        code,
        name,
        commissionPercent: Number(commissionPercent) || 0,
      });
      setCode("");
      setName("");
      setNotice("Đã thêm đối tác thu hộ.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setError(null);
    try {
      await updateAgencyPartner(orgId, editing.id, {
        name: editName,
        commissionPercent: Number(editCommission) || undefined,
        status: editStatus,
      });
      setEditing(null);
      setNotice("Đã cập nhật đối tác thu hộ.");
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
              <h5 className="card-title">Đối tác thu hộ (đại lý thu tiền hộ)</h5>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tên đối tác</th>
                      <th className="text-end">Hoa hồng %</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 90 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {partners.map(p => (
                      <tr key={p.id}>
                        <td className="fw-medium">{p.code}</td>
                        <td>{p.name}</td>
                        <td className="text-end">{p.commissionPercent}%</td>
                        <td>
                          <Badge color={p.status === "active" ? "success" : "secondary"}>
                            {p.status === "active" ? "Đang hợp tác" : "Ngừng"}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            color="light"
                            onClick={() => {
                              setEditing(p);
                              setEditName(p.name);
                              setEditCommission(String(p.commissionPercent));
                              setEditStatus(p.status);
                            }}
                          >
                            Sửa
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {partners.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          Chưa có đối tác thu hộ nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              {editing && (
                <div className="border rounded p-3 mt-3">
                  <h6>Sửa đối tác {editing.code}</h6>
                  <Row>
                    <Col md={5}>
                      <FormGroup>
                        <Label>Tên</Label>
                        <Input
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={3}>
                      <FormGroup>
                        <Label>Hoa hồng %</Label>
                        <Input
                          type="number"
                          min={0}
                          step="0.1"
                          value={editCommission}
                          onChange={e => setEditCommission(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={2}>
                      <FormGroup>
                        <Label>Trạng thái</Label>
                        <Input
                          type="select"
                          value={editStatus}
                          onChange={e =>
                            setEditStatus(e.target.value as "active" | "inactive")
                          }
                        >
                          <option value="active">Đang hợp tác</option>
                          <option value="inactive">Ngừng</option>
                        </Input>
                      </FormGroup>
                    </Col>
                    <Col md={2} className="d-flex align-items-end gap-2">
                      <Button color="primary" size="sm" onClick={() => void saveEdit()}>
                        Lưu
                      </Button>
                      <Button size="sm" onClick={() => setEditing(null)}>
                        Huỷ
                      </Button>
                    </Col>
                  </Row>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Thêm đối tác thu hộ</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã đối tác</Label>
                  <Input
                    required
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="EVN / VNPT / PAYOO…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên đối tác</Label>
                  <Input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Hoa hồng % trên số thu</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.1"
                    value={commissionPercent}
                    onChange={e => setCommissionPercent(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Thêm đối tác
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0">
                API không có endpoint xoá đối tác — ngừng hợp tác bằng cách
                chuyển trạng thái sang Ngừng.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AgencyCollectionsView = () => {
  const orgId = finOrgId();
  const [collections, setCollections] = useState<AgencyCollection[]>([]);
  const [partners, setPartners] = useState<AgencyPartner[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [partnerFilter, setPartnerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [partnerId, setPartnerId] = useState("");
  const [externalReference, setExternalReference] = useState("");
  const [customerReference, setCustomerReference] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"cash" | "bank-transfer">("cash");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listAgencyCollections(
        orgId,
        {
          partnerId: partnerFilter || undefined,
          status: (statusFilter || undefined) as "collected" | "settled" | undefined,
        },
        page,
        pageSize
      );
      setCollections(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, partnerFilter, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listAgencyPartners(orgId).then(setPartners).catch(() => undefined);
  }, [orgId]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const created = await recordAgencyCollection(orgId, {
        partnerId,
        externalReference,
        customerReference: customerReference || undefined,
        amount: Number(amount) || 0,
        method,
      });
      setExternalReference("");
      setAmount("");
      setNotice(
        `Đã ghi nhận thu hộ: hoa hồng ${fmtVnd(created.commissionAmount)}, phải trả khách/đơn vị phát hành ${fmtVnd(created.payableAmount)} — chứng từ phải trả ${created.payableDocumentId.slice(0, 8)}…`
      );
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
              <h5 className="card-title">Khoản thu hộ đã thu tại điểm đại lý</h5>
              <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
                <FormGroup className="mb-0">
                  <Label>Đối tác</Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={partnerFilter}
                    onChange={e => {
                      setPartnerFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Tất cả</option>
                    {partners.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup className="mb-0">
                  <Label>Trạng thái</Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={statusFilter}
                    onChange={e => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Tất cả</option>
                    <option value="collected">Đã thu, chờ quyết toán</option>
                    <option value="settled">Đã quyết toán</option>
                  </Input>
                </FormGroup>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Đối tác</th>
                      <th>Mã hoá đơn bên ngoài</th>
                      <th>Khách hàng</th>
                      <th className="text-end">Số thu</th>
                      <th className="text-end">Hoa hồng</th>
                      <th className="text-end">Phải trả</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {collections.map(c => (
                      <tr key={c.id}>
                        <td>{fmtTime(c.createdAt)}</td>
                        <td>
                          {partners.find(p => p.id === c.partnerId)?.name ?? c.partnerId}
                        </td>
                        <td className="fw-medium">{c.externalReference}</td>
                        <td>{c.customerReference ?? "—"}</td>
                        <td className="text-end">{fmtVnd(c.amount)}</td>
                        <td className="text-end">{fmtVnd(c.commissionAmount)}</td>
                        <td className="text-end">{fmtVnd(c.payableAmount)}</td>
                        <td>
                          <Badge color={statusColor(c.status)}>
                            {c.status === "collected" ? "Đã thu" : "Đã quyết toán"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {collections.length === 0 && (
                      <tr>
                        <td colSpan={8} className="text-muted">
                          Chưa có khoản thu hộ nào.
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
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Ghi nhận khoản thu hộ</h5>
              <p className="text-muted">
                Ghi nhận khi khách đã nộp tiền tại điểm thu hộ: hệ thống tách hoa
                hồng của đối tác và tạo chứng từ phải trả phần còn lại. Ghi trùng
                cùng mã hoá đơn + đối tác sẽ trả về bản ghi cũ (idempotent).
              </p>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Đối tác thu hộ</Label>
                  <Input
                    type="select"
                    required
                    value={partnerId}
                    onChange={e => setPartnerId(e.target.value)}
                  >
                    <option value="">— Chọn đối tác —</option>
                    {partners.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.commissionPercent}%)
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Mã hoá đơn bên ngoài</Label>
                  <Input
                    required
                    value={externalReference}
                    onChange={e => setExternalReference(e.target.value)}
                    placeholder="EVN-HD-884120…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã khách hàng (bên phát hành hoá đơn)</Label>
                  <Input
                    value={customerReference}
                    onChange={e => setCustomerReference(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Số tiền đã thu</Label>
                  <Input
                    type="number"
                    min={0}
                    required
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Hình thức khách nộp</Label>
                  <Input
                    type="select"
                    value={method}
                    onChange={e =>
                      setMethod(e.target.value as "cash" | "bank-transfer")
                    }
                  >
                    <option value="cash">Tiền mặt</option>
                    <option value="bank-transfer">Chuyển khoản</option>
                  </Input>
                </FormGroup>
                <Button color="primary" type="submit">
                  Ghi nhận thu hộ
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AgencySettlementsView = () => {
  const orgId = finOrgId();
  const [runs, setRuns] = useState<AgencySettlementRun[]>([]);
  const [partners, setPartners] = useState<AgencyPartner[]>([]);
  const [partnerFilter, setPartnerFilter] = useState("");
  const [runPartnerId, setRunPartnerId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRuns(await listAgencySettlementRuns(orgId, partnerFilter || undefined));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, partnerFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listAgencyPartners(orgId).then(setPartners).catch(() => undefined);
  }, [orgId]);

  const runSettlement = async () => {
    if (!runPartnerId) return;
    setError(null);
    setNotice(null);
    try {
      const run = await runAgencySettlement(orgId, runPartnerId);
      setNotice(
        `Đã quyết toán ${run.collectionCount} khoản thu: tổng thu ${fmtVnd(run.totalCollected)}, hoa hồng ${fmtVnd(run.totalCommission)}, phải trả ${fmtVnd(run.totalPayable)}.`
      );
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
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Các đợt quyết toán thu hộ</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 220 }}
                  value={partnerFilter}
                  onChange={e => setPartnerFilter(e.target.value)}
                >
                  <option value="">Tất cả đối tác</option>
                  {partners.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Input>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Đối tác</th>
                      <th className="text-end">Số khoản</th>
                      <th className="text-end">Tổng thu</th>
                      <th className="text-end">Hoa hồng</th>
                      <th className="text-end">Phải trả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map(r => (
                      <tr key={r.id}>
                        <td>{fmtTime(r.createdAt)}</td>
                        <td>
                          {partners.find(p => p.id === r.partnerId)?.name ?? r.partnerId}
                        </td>
                        <td className="text-end">{r.collectionCount}</td>
                        <td className="text-end">{fmtVnd(r.totalCollected)}</td>
                        <td className="text-end">{fmtVnd(r.totalCommission)}</td>
                        <td className="text-end">{fmtVnd(r.totalPayable)}</td>
                      </tr>
                    ))}
                    {runs.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Chưa có đợt quyết toán nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Chạy quyết toán</h5>
              <p className="text-muted">
                Đợt quyết toán gom mọi khoản thu hộ đang ở trạng thái đã thu của
                đối tác, chuyển chúng sang đã quyết toán và chốt tổng hoa hồng /
                phải trả.
              </p>
              <FormGroup>
                <Label>Đối tác</Label>
                <Input
                  type="select"
                  value={runPartnerId}
                  onChange={e => setRunPartnerId(e.target.value)}
                >
                  <option value="">— Chọn đối tác —</option>
                  {partners.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Input>
              </FormGroup>
              <Button
                color="primary"
                disabled={!runPartnerId}
                onClick={() => void runSettlement()}
              >
                Chạy quyết toán
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const FinanceSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Tài chính & công nợ" pageTitle="Tài chính" />
          {section === "receivables" && <DocumentsView direction="receivable" />}
          {section === "payables" && <DocumentsView direction="payable" />}
          {section === "documents" && <DocumentsView />}
          {section === "payments" && <PaymentsView />}
          {section === "aging" && <AgingView />}
          {section === "bank-reconciliation" && <BankReconciliationView />}
          {section === "installments" && <InstallmentsView />}
          {section === "debt-reminders" && <DebtRemindersView />}
          {section === "agency-partners" && <AgencyPartnersView />}
          {section === "agency-collections" && <AgencyCollectionsView />}
          {section === "agency-settlements" && <AgencySettlementsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default FinanceSection;
