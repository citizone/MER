"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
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
import FinanceDashboard from "./FinanceDashboard";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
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
  type InstallmentContract,
  type InstallmentDetail,
} from "@/lib/mer/finance";
import { listCustomers } from "@/lib/mer/crm";
import { listSuppliers } from "@/lib/mer/purchasing";

// Finance & receivables admin (Velzon views via shared CRUD
// components): module dashboard KPI/ApexCharts, AR/AP documents with
// detail + collect/pay, payments, aging report, bank reconciliation,
// installments, debt reminders and agency collection. Real REST data
// only; counterparty names resolve from CRM / purchasing so no raw
// identifiers are shown. Settled documents are immutable in the
// backend — updates happen through payments, not edits.

const PAGE_SIZE = 20;
const FETCH_SIZE = 200;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
const digitsOnly = (v: string) => v.replace(/[^\d]/g, "");
const signedDigits = (v: string) =>
  (v.startsWith("-") ? "-" : "") + v.replace(/[^\d]/g, "");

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

// Counterparty name resolution (customers + suppliers), cached per org.
interface Party {
  id: string;
  name: string;
  kind: "customer" | "supplier";
}
const partyCache = new Map<string, Promise<Party[]>>();
function loadParties(orgId: string): Promise<Party[]> {
  let cached = partyCache.get(orgId);
  if (!cached) {
    cached = Promise.all([
      listCustomers(orgId, {}, 1, FETCH_SIZE).catch(() => null),
      listSuppliers(orgId, {}, 1, FETCH_SIZE).catch(() => null),
    ]).then(([customers, suppliers]) => [
      ...(customers?.items ?? []).map(c => ({
        id: c.id,
        name: c.name,
        kind: "customer" as const,
      })),
      ...(suppliers?.items ?? []).map(s => ({
        id: s.id,
        name: s.name,
        kind: "supplier" as const,
      })),
    ]);
    partyCache.set(orgId, cached);
  }
  return cached;
}

function useParties(orgId: string) {
  const { L } = useLang();
  const [parties, setParties] = useState<Party[]>([]);
  useEffect(() => {
    let cancelled = false;
    loadParties(orgId).then(p => {
      if (!cancelled) setParties(p);
    });
    return () => {
      cancelled = true;
    };
  }, [orgId]);
  const nameOf = useCallback(
    (id: string | undefined, fallbackKind?: "customer" | "supplier") => {
      const found = parties.find(p => p.id === id);
      if (found) return found.name;
      if (!id || UUID_RE.test(id))
        return fallbackKind === "supplier"
          ? L("Nhà cung cấp", "Supplier")
          : L("Khách hàng", "Customer");
      return id;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parties]
  );
  return { parties, nameOf };
}

const DOC_STATUS: Record<string, [string, string, CrudBadgeColor]> = {
  open: ["Đang mở", "Open", "warning"],
  "partially-paid": ["Thanh toán một phần", "Partially paid", "info"],
  paid: ["Đã thanh toán", "Paid", "success"],
  void: ["Đã huỷ bỏ", "Void", "danger"],
};

const SOURCE_LABEL: Record<string, [string, string]> = {
  manual: ["Nhập thủ công", "Manual entry"],
  "goods-receipt": ["Nhập hàng mua", "Goods receipt"],
  "b2b-invoice": ["Hoá đơn B2B", "B2B invoice"],
  "logistics-cod-reconciliation": ["Đối soát COD", "COD reconciliation"],
  "pos-order": ["Đơn bán tại quầy", "POS order"],
  installment: ["Trả góp", "Installment"],
  "agency-collection": ["Thu hộ đại lý", "Agency collection"],
};

const sourceLabel = (doc: FinanceDocument, en: boolean) =>
  SOURCE_LABEL[doc.sourceType]?.[en ? 1 : 0] ??
  (en ? "Business document" : "Chứng từ nghiệp vụ");

const docRef = (doc: FinanceDocument) =>
  doc.sourceId && !UUID_RE.test(doc.sourceId) ? doc.sourceId : null;

type DocDirection = "receivable" | "payable";

// ── Receivables / payables / all documents ──────────────────────────────────

const DocumentsView = ({
  direction: fixedDirection,
}: {
  direction?: DocDirection;
}) => {
  const orgId = useOrgId(finOrgId);
  const { en, L, locale } = useLang();
  const { parties, nameOf } = useParties(orgId);
  const [docs, setDocs] = useState<FinanceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [detail, setDetail] = useState<FinanceDocument | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [formDirection, setFormDirection] =
    useState<DocDirection>("receivable");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "bank-transfer">(
    "bank-transfer"
  );
  const [payReference, setPayReference] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const createDirection = fixedDirection ?? formDirection;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filter = {
        status: (statusFilter || undefined) as
          | FinanceDocument["status"]
          | undefined,
      };
      let items: FinanceDocument[];
      if (fixedDirection === "receivable") {
        items = (await listReceivables(orgId, filter, 1, FETCH_SIZE)).items;
      } else if (fixedDirection === "payable") {
        items = (await listPayables(orgId, filter, 1, FETCH_SIZE)).items;
      } else {
        const [ar, ap] = await Promise.all([
          listReceivables(orgId, filter, 1, FETCH_SIZE),
          listPayables(orgId, filter, 1, FETCH_SIZE),
        ]);
        items = [...ar.items, ...ap.items];
      }
      setDocs([...items].sort((a, b) => b.createdAt - a.createdAt));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, fixedDirection, statusFilter]);
  useEffect(() => void load(), [load]);

  const { filtered, pageRows, page, setPage } = usePaged(docs, search, (d, q) =>
    `${nameOf(d.counterpartyId)} ${sourceLabel(d, en)} ${docRef(d) ?? ""} ${DOC_STATUS[d.status]?.[en ? 1 : 0] ?? ""}`
      .toLowerCase()
      .includes(q)
  );

  const openDetail = async (doc: FinanceDocument) => {
    setDetail(doc);
    setPayAmount(String(outstandingOf(doc) || ""));
    setPayError(null);
    try {
      const fresh = await getDocument(orgId, doc.id);
      setDetail(fresh);
      setPayAmount(String(outstandingOf(fresh) || ""));
    } catch (e) {
      setError(errText(e));
    }
  };

  const pay = async () => {
    if (!detail) return;
    const amount = Number(payAmount) || 0;
    if (amount <= 0 || amount > outstandingOf(detail)) {
      setPayError(
        L(
          `Số tiền phải lớn hơn 0 và không vượt quá còn nợ ${fmtVnd(outstandingOf(detail))}.`,
          `Amount must be positive and no more than the outstanding ${fmtVnd(outstandingOf(detail))}.`
        )
      );
      return;
    }
    setPayBusy(true);
    setPayError(null);
    try {
      await recordPayment(orgId, {
        direction: detail.direction === "receivable" ? "in" : "out",
        counterpartyId: detail.counterpartyId,
        method: payMethod,
        amount,
        allocations: [{ documentId: detail.id, amount }],
        reference: payReference || undefined,
      });
      notifySuccess(
        detail.direction === "receivable"
          ? L("Đã ghi nhận thu tiền.", "Payment received.")
          : L("Đã ghi nhận chi tiền.", "Payment made.")
      );
      await openDetail(detail);
      await load();
    } catch (e) {
      setPayError(errText(e));
    } finally {
      setPayBusy(false);
    }
  };

  const partyOptions = parties
    .filter(
      p =>
        p.kind === (createDirection === "receivable" ? "customer" : "supplier")
    )
    .map(p => ({ value: p.id, label: p.name }));

  const createFields: CrudField[] = [
    ...(!fixedDirection
      ? [
          {
            name: "direction",
            label: L("Chiều công nợ", "Direction"),
            type: "select" as const,
            col: 6,
            options: [
              { value: "receivable", label: L("Phải thu", "Receivable") },
              { value: "payable", label: L("Phải trả", "Payable") },
            ],
          },
        ]
      : []),
    {
      name: "counterpartyId",
      label:
        createDirection === "receivable"
          ? L("Khách hàng", "Customer")
          : L("Nhà cung cấp", "Supplier"),
      type: "select",
      required: true,
      col: 12,
      options: [
        {
          value: "",
          label:
            partyOptions.length > 0
              ? L("— Chọn đối tác —", "— Choose party —")
              : L(
                  "Chưa có đối tác — tạo khách hàng / nhà cung cấp trước",
                  "No parties yet — create a customer / supplier first"
                ),
        },
        ...partyOptions,
      ],
    },
    {
      name: "sourceId",
      label: L("Số chứng từ gốc", "Source document number"),
      required: true,
      col: 6,
      placeholder: L("Ví dụ: HD-2026-001", "E.g. INV-2026-001"),
    },
    {
      name: "subtotal",
      label: L("Tiền trước thuế (₫)", "Subtotal (₫)"),
      type: "number",
      required: true,
      min: 1,
      col: 6,
    },
    {
      name: "vatAmount",
      label: L("Thuế VAT (₫)", "VAT (₫)"),
      type: "number",
      min: 0,
      col: 6,
    },
    {
      name: "issueDate",
      label: L("Ngày phát sinh", "Issue date"),
      type: "date",
      col: 6,
    },
    {
      name: "dueDate",
      label: L("Hạn thanh toán", "Due date"),
      type: "date",
      required: true,
      col: 6,
      validate: (v, values) =>
        values.issueDate && v < String(values.issueDate)
          ? L(
              "Hạn thanh toán không trước ngày phát sinh.",
              "Due date cannot precede issue date."
            )
          : null,
    },
  ];

  const title = !fixedDirection
    ? L("Tất cả chứng từ công nợ", "All finance documents")
    : fixedDirection === "receivable"
      ? L("Phải thu khách hàng", "Receivables")
      : L("Phải trả nhà cung cấp", "Payables");

  const overdueBadge = (d: FinanceDocument) =>
    outstandingOf(d) > 0 && d.dueDate < Date.now() ? (
      <StatusBadge color="danger">{L("Quá hạn", "Overdue")}</StatusBadge>
    ) : null;

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<FinanceDocument>
        title={title}
        rows={pageRows}
        rowKey={d => d.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm đối tác / chứng từ gốc…",
          "Search party / source document…"
        )}
        onAdd={() => setCreateOpen(true)}
        addLabel={L("Tạo chứng từ", "Create document")}
        emptyTitle={L(
          "Chưa có chứng từ công nợ nào",
          "No finance documents yet"
        )}
        emptyHint={L(
          "Chứng từ tự động từ bán hàng, mua hàng sẽ hiện tại đây.",
          "Documents from sales and purchasing appear here automatically."
        )}
        onRowClick={d => void openDetail(d)}
        toolbar={
          <React.Fragment>
            {!fixedDirection && (
              <Input
                type="select"
                bsSize="sm"
                style={{ width: 190 }}
                value={formDirection}
                onChange={e => setFormDirection(e.target.value as DocDirection)}
                aria-label={L(
                  "Chiều chứng từ tạo mới",
                  "New document direction"
                )}
              >
                <option value="receivable">
                  {L("Tạo phải thu", "Create receivable")}
                </option>
                <option value="payable">
                  {L("Tạo phải trả", "Create payable")}
                </option>
              </Input>
            )}
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 200 }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label={L("Lọc theo trạng thái", "Filter by status")}
            >
              <option value="">{L("Tất cả trạng thái", "All statuses")}</option>
              {Object.entries(DOC_STATUS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label[en ? 1 : 0]}
                </option>
              ))}
            </Input>
          </React.Fragment>
        }
        columns={[
          {
            key: "party",
            header: L("Đối tác", "Party"),
            render: d => (
              <React.Fragment>
                <div className="fw-medium">
                  {nameOf(
                    d.counterpartyId,
                    d.direction === "receivable" ? "customer" : "supplier"
                  )}
                </div>
                <div className="text-muted fs-12">
                  {sourceLabel(d, en)}
                  {docRef(d) ? ` · ${docRef(d)}` : ""}
                  {!fixedDirection &&
                    ` · ${d.direction === "receivable" ? L("Phải thu", "Receivable") : L("Phải trả", "Payable")}`}
                </div>
              </React.Fragment>
            ),
          },
          {
            key: "issue",
            header: L("Phát sinh", "Issued"),
            render: d => fmtDate(d.issueDate, locale),
          },
          {
            key: "due",
            header: L("Đến hạn", "Due"),
            render: d => (
              <span className="d-inline-flex gap-1 align-items-center">
                {fmtDate(d.dueDate, locale)} {overdueBadge(d)}
              </span>
            ),
          },
          {
            key: "total",
            header: L("Tổng tiền", "Total"),
            className: "text-end",
            headerClassName: "text-end",
            render: d => fmtVnd(d.total),
          },
          {
            key: "paid",
            header: L("Đã thanh toán", "Paid"),
            className: "text-end",
            headerClassName: "text-end",
            render: d => fmtVnd(d.paidAmount),
          },
          {
            key: "outstanding",
            header: L("Còn nợ", "Outstanding"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: d => fmtVnd(outstandingOf(d)),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: d => (
              <StatusBadge color={DOC_STATUS[d.status]?.[2] ?? "secondary"}>
                {DOC_STATUS[d.status]?.[en ? 1 : 0] ?? d.status}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: d => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Xem chi tiết", "View detail"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(d),
                  },
                  {
                    label:
                      d.direction === "receivable"
                        ? L("Thu tiền", "Collect payment")
                        : L("Chi tiền", "Make payment"),
                    icon: "ri-hand-coin-fill",
                    hidden: outstandingOf(d) <= 0 || d.status === "void",
                    onClick: () => void openDetail(d),
                  },
                ]}
              />
            ),
          },
        ]}
      />

      <CrudFormModal
        isOpen={createOpen}
        title={L("Tạo chứng từ công nợ thủ công", "Create finance document")}
        fields={createFields}
        initialValues={{
          counterpartyId: "",
          sourceId: "",
          subtotal: "",
          vatAmount: "0",
          issueDate: new Date().toISOString().slice(0, 10),
          dueDate: "",
        }}
        submitLabel={L("Tạo chứng từ", "Create document")}
        size="lg"
        onClose={() => setCreateOpen(false)}
        onSubmit={async values => {
          const direction = createDirection;
          const body = {
            sourceType: "manual",
            sourceId: String(values.sourceId),
            counterpartyId: String(values.counterpartyId),
            issueDate: values.issueDate
              ? Date.parse(String(values.issueDate))
              : undefined,
            dueDate: Date.parse(String(values.dueDate)),
            subtotal: Number(values.subtotal) || 0,
            vatAmount: Number(values.vatAmount) || 0,
          };
          if (direction === "receivable") await createReceivable(orgId, body);
          else await createPayable(orgId, body);
          notifySuccess(
            L("Đã tạo chứng từ công nợ.", "Finance document created.")
          );
          await load();
        }}
      />

      <Modal
        isOpen={detail !== null}
        toggle={() => setDetail(null)}
        centered
        size="lg"
      >
        <ModalHeader toggle={() => setDetail(null)}>
          {detail &&
            `${detail.direction === "receivable" ? L("Phải thu", "Receivable") : L("Phải trả", "Payable")} · ${nameOf(detail.counterpartyId, detail.direction === "receivable" ? "customer" : "supplier")}`}
        </ModalHeader>
        <ModalBody>
          {detail && (
            <React.Fragment>
              <Row className="g-3 mb-3">
                {[
                  [L("Trước thuế", "Subtotal"), fmtVnd(detail.subtotal)],
                  [L("Thuế VAT", "VAT"), fmtVnd(detail.vatAmount)],
                  [L("Tổng tiền", "Total"), fmtVnd(detail.total)],
                  [L("Đã thanh toán", "Paid"), fmtVnd(detail.paidAmount)],
                  [L("Còn nợ", "Outstanding"), fmtVnd(outstandingOf(detail))],
                  [
                    L("Hạn thanh toán", "Due date"),
                    fmtDate(detail.dueDate, locale),
                  ],
                ].map(([label, value]) => (
                  <Col md={4} key={label}>
                    <div className="text-muted fs-13">{label}</div>
                    <div className="fw-semibold">{value}</div>
                  </Col>
                ))}
              </Row>
              <p className="text-muted fs-13">
                {sourceLabel(detail, en)}
                {docRef(detail) ? ` · ${docRef(detail)}` : ""} ·{" "}
                {L("Phát sinh", "Issued")} {fmtDate(detail.issueDate, locale)}
              </p>
              {outstandingOf(detail) > 0 && detail.status !== "void" && (
                <React.Fragment>
                  <hr />
                  <h6>
                    {detail.direction === "receivable"
                      ? L("Thu tiền", "Collect payment")
                      : L("Chi tiền", "Make payment")}
                  </h6>
                  {payError && (
                    <Alert color="danger" className="py-2">
                      {payError}
                    </Alert>
                  )}
                  <Row className="g-2 align-items-end">
                    <Col md={4}>
                      <Label>{L("Số tiền (₫)", "Amount (₫)")}</Label>
                      <Input
                        inputMode="numeric"
                        value={payAmount}
                        invalid={
                          payAmount !== "" &&
                          (Number(payAmount) <= 0 ||
                            Number(payAmount) > outstandingOf(detail))
                        }
                        onChange={e => setPayAmount(digitsOnly(e.target.value))}
                      />
                      {payAmount && (
                        <div className="text-muted fs-12 mt-1">
                          {fmtVnd(Number(payAmount))}
                        </div>
                      )}
                    </Col>
                    <Col md={3}>
                      <Label>{L("Hình thức", "Method")}</Label>
                      <Input
                        type="select"
                        value={payMethod}
                        onChange={e =>
                          setPayMethod(
                            e.target.value as "cash" | "bank-transfer"
                          )
                        }
                      >
                        <option value="bank-transfer">
                          {L("Chuyển khoản", "Bank transfer")}
                        </option>
                        <option value="cash">{L("Tiền mặt", "Cash")}</option>
                      </Input>
                    </Col>
                    <Col md={3}>
                      <Label>
                        {L("Mã tham chiếu sao kê", "Bank reference")}
                      </Label>
                      <Input
                        value={payReference}
                        onChange={e => setPayReference(e.target.value)}
                        placeholder="FT…"
                      />
                    </Col>
                    <Col md={2}>
                      <Button
                        color="primary"
                        className="w-100"
                        disabled={payBusy || !payAmount}
                        onClick={() => void pay()}
                      >
                        {payBusy ? (
                          <Spinner size="sm" />
                        ) : detail.direction === "receivable" ? (
                          L("Thu tiền", "Collect")
                        ) : (
                          L("Chi tiền", "Pay")
                        )}
                      </Button>
                    </Col>
                  </Row>
                </React.Fragment>
              )}
            </React.Fragment>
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

// ── Payments ────────────────────────────────────────────────────────────────

const PaymentsView = () => {
  const orgId = useOrgId(finOrgId);
  const { en, L, locale } = useLang();
  const { nameOf } = useParties(orgId);
  const [payments, setPayments] = useState<FinancePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [directionFilter, setDirectionFilter] = useState("");
  const [detail, setDetail] = useState<FinancePayment | null>(null);
  const [detailDocs, setDetailDocs] = useState<FinanceDocument[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await listPayments(
        orgId,
        {
          direction: (directionFilter || undefined) as "in" | "out" | undefined,
        },
        1,
        FETCH_SIZE
      );
      setPayments([...r.items].sort((a, b) => b.createdAt - a.createdAt));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, directionFilter]);
  useEffect(() => void load(), [load]);

  const { filtered, pageRows, page, setPage } = usePaged(
    payments,
    search,
    (p, q) =>
      `${nameOf(p.counterpartyId)} ${p.reference ?? ""}`
        .toLowerCase()
        .includes(q)
  );

  const openDetail = async (payment: FinancePayment) => {
    setDetail(payment);
    setDetailDocs([]);
    try {
      const fresh = await getPayment(orgId, payment.id);
      setDetail(fresh);
      const docs = await Promise.all(
        fresh.allocations.map(a =>
          getDocument(orgId, a.documentId).catch(() => null)
        )
      );
      setDetailDocs(docs.filter((d): d is FinanceDocument => d !== null));
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<FinancePayment>
        title={L("Phiếu thu / chi & phân bổ", "Payments & allocations")}
        rows={pageRows}
        rowKey={p => p.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm đối tác / mã tham chiếu…",
          "Search party / reference…"
        )}
        emptyTitle={L("Chưa có phiếu thu / chi nào", "No payments yet")}
        emptyHint={L(
          "Thu tiền từ chứng từ phải thu hoặc chi tiền cho chứng từ phải trả để tạo phiếu.",
          "Collect a receivable or pay a payable to create a payment."
        )}
        onRowClick={p => void openDetail(p)}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 170 }}
            value={directionFilter}
            onChange={e => setDirectionFilter(e.target.value)}
            aria-label={L("Lọc theo chiều", "Filter by direction")}
          >
            <option value="">{L("Thu và chi", "In and out")}</option>
            <option value="in">{L("Thu vào", "Money in")}</option>
            <option value="out">{L("Chi ra", "Money out")}</option>
          </Input>
        }
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
            render: p => fmtTime(p.createdAt),
          },
          {
            key: "direction",
            header: L("Chiều", "Direction"),
            render: p => (
              <StatusBadge color={p.direction === "in" ? "success" : "warning"}>
                {p.direction === "in" ? L("Thu vào", "In") : L("Chi ra", "Out")}
              </StatusBadge>
            ),
          },
          {
            key: "party",
            header: L("Đối tác", "Party"),
            render: p => (
              <span className="fw-medium">
                {nameOf(
                  p.counterpartyId,
                  p.direction === "in" ? "customer" : "supplier"
                )}
              </span>
            ),
          },
          {
            key: "method",
            header: L("Hình thức", "Method"),
            render: p =>
              p.method === "cash"
                ? L("Tiền mặt", "Cash")
                : L("Chuyển khoản", "Bank transfer"),
          },
          {
            key: "amount",
            header: L("Số tiền", "Amount"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: p => fmtVnd(p.amount),
          },
          {
            key: "allocations",
            header: L("Phân bổ", "Allocations"),
            render: p =>
              `${fmtNum(p.allocations.length)} ${L("chứng từ", "document(s)")}`,
          },
          {
            key: "reference",
            header: L("Tham chiếu", "Reference"),
            render: p => p.reference ?? "—",
          },
          {
            key: "actions",
            header: "",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Xem chi tiết", "View detail"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(p),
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
        <ModalHeader toggle={() => setDetail(null)}>
          {detail &&
            `${detail.direction === "in" ? L("Phiếu thu", "Receipt") : L("Phiếu chi", "Payment")} · ${fmtVnd(detail.amount)}`}
        </ModalHeader>
        <ModalBody>
          {detail && (
            <React.Fragment>
              <p className="text-muted mb-3">
                {nameOf(
                  detail.counterpartyId,
                  detail.direction === "in" ? "customer" : "supplier"
                )}{" "}
                ·{" "}
                {detail.method === "cash"
                  ? L("Tiền mặt", "Cash")
                  : L("Chuyển khoản", "Bank transfer")}{" "}
                · {fmtTime(detail.createdAt)}
                {detail.reference ? ` · ${detail.reference}` : ""}
              </p>
              <h6>{L("Phân bổ vào chứng từ", "Allocated to documents")}</h6>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead className="table-light text-muted">
                    <tr>
                      <th>{L("Chứng từ", "Document")}</th>
                      <th>{L("Hạn", "Due")}</th>
                      <th className="text-end">
                        {L("Số tiền phân bổ", "Allocated")}
                      </th>
                      <th className="text-end">
                        {L("Còn nợ sau phân bổ", "Outstanding after")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.allocations.map((a, i) => {
                      const doc = detailDocs.find(d => d.id === a.documentId);
                      return (
                        <tr key={i}>
                          <td>
                            {doc
                              ? `${sourceLabel(doc, en)}${docRef(doc) ? ` · ${docRef(doc)}` : ""}`
                              : L("Chứng từ công nợ", "Finance document")}
                          </td>
                          <td>{doc ? fmtDate(doc.dueDate, locale) : "—"}</td>
                          <td className="text-end">{fmtVnd(a.amount)}</td>
                          <td className="text-end">
                            {doc ? fmtVnd(outstandingOf(doc)) : "—"}
                          </td>
                        </tr>
                      );
                    })}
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
    </React.Fragment>
  );
};

// ── Aging report ────────────────────────────────────────────────────────────

const BUCKET_LABEL: Record<string, [string, string]> = {
  current: ["Chưa đến hạn", "Current"],
  "1-30": ["Quá hạn 1–30 ngày", "1–30 days overdue"],
  "31-60": ["Quá hạn 31–60 ngày", "31–60 days overdue"],
  "61-90": ["Quá hạn 61–90 ngày", "61–90 days overdue"],
  "90+": ["Quá hạn trên 90 ngày", "Over 90 days overdue"],
};

const AgingView = () => {
  const orgId = useOrgId(finOrgId);
  const { en, L, locale } = useLang();
  const { nameOf } = useParties(orgId);
  const [asOf, setAsOf] = useState("");
  const [report, setReport] = useState<AgingReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await getAging(orgId, asOf ? Date.parse(asOf) : undefined));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, asOf]);
  useEffect(() => void load(), [load]);

  const docs = useMemo(
    () =>
      [...(report?.documents ?? [])].sort(
        (a, b) => b.outstanding - a.outstanding
      ),
    [report]
  );
  const { filtered, pageRows, page, setPage } = usePaged(docs, search, (d, q) =>
    `${nameOf(d.counterpartyId)} ${BUCKET_LABEL[d.bucket]?.[en ? 1 : 0] ?? ""}`
      .toLowerCase()
      .includes(q)
  );

  const chart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        colors: ["#0ab39c", "#f06548"],
        xaxis: {
          categories: AGING_BUCKETS.map(b => BUCKET_LABEL[b][en ? 1 : 0]),
        },
        yaxis: {
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? `${(v / 1_000_000).toLocaleString(locale)} tr`
                : v.toLocaleString(locale),
          },
        },
        legend: { position: "bottom" as const },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        {
          name: L("Phải thu", "Receivables"),
          data: AGING_BUCKETS.map(b => report?.receivables[b] ?? 0),
        },
        {
          name: L("Phải trả", "Payables"),
          data: AGING_BUCKETS.map(b => report?.payables[b] ?? 0),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [report, en]
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        {[
          {
            label: L("Phải thu còn nợ", "Receivables outstanding"),
            value: report?.receivables.total,
            icon: "ri-hand-coin-line",
          },
          {
            label: L("Phải trả còn nợ", "Payables outstanding"),
            value: report?.payables.total,
            icon: "ri-wallet-3-line",
          },
          {
            label: L("Chứng từ còn nợ", "Open documents"),
            value: undefined,
            icon: "ri-file-list-3-line",
            text: fmtNum(docs.length),
          },
        ].map(kpi => (
          <Col xl={4} md={6} key={kpi.label}>
            <Card className="card-animate h-100 mb-0">
              <CardBody>
                <div className="d-flex align-items-center">
                  <div className="flex-grow-1">
                    <p className="text-uppercase fw-medium text-muted mb-0">
                      {kpi.label}
                    </p>
                  </div>
                  <span className="avatar-title bg-primary-subtle text-primary rounded fs-4">
                    <i className={kpi.icon}></i>
                  </span>
                </div>
                <h4 className="fs-22 fw-semibold ff-secondary mt-3 mb-0">
                  {loading ? (
                    <Spinner size="sm" />
                  ) : (
                    (kpi.text ?? fmtVnd(kpi.value))
                  )}
                </h4>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
      <Card>
        <CardBody>
          <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
            <h5 className="card-title mb-0 flex-grow-1">
              {L("Báo cáo tuổi nợ", "Aging report")}
            </h5>
            <Label className="mb-0">{L("Tại ngày", "As of")}</Label>
            <Input
              type="date"
              bsSize="sm"
              style={{ width: 170 }}
              value={asOf}
              onChange={e => setAsOf(e.target.value)}
            />
          </div>
          {loading ? (
            <div className="text-center py-4">
              <Spinner size="sm" />
            </div>
          ) : !report ||
            (report.receivables.total === 0 && report.payables.total === 0) ? (
            <div className="text-center py-4 text-muted">
              {L(
                "Không có công nợ mở tại ngày đã chọn.",
                "No open balances at this date."
              )}
            </div>
          ) : (
            <div dir="ltr">
              <ReactApexChart
                options={chart.options}
                series={chart.series}
                type="bar"
                height={300}
                className="apex-charts"
              />
            </div>
          )}
        </CardBody>
      </Card>
      <CrudDataTable
        title={L("Chi tiết chứng từ còn nợ", "Open document detail")}
        rows={pageRows}
        rowKey={d => d.documentId}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm đối tác / nhóm tuổi nợ…",
          "Search party / aging bucket…"
        )}
        emptyTitle={L("Không còn chứng từ nợ", "No outstanding documents")}
        columns={[
          {
            key: "party",
            header: L("Đối tác", "Party"),
            render: d => (
              <span className="fw-medium">
                {nameOf(
                  d.counterpartyId,
                  d.direction === "receivable" ? "customer" : "supplier"
                )}
              </span>
            ),
          },
          {
            key: "direction",
            header: L("Loại", "Type"),
            render: d => (
              <StatusBadge
                color={d.direction === "receivable" ? "success" : "warning"}
              >
                {d.direction === "receivable"
                  ? L("Phải thu", "Receivable")
                  : L("Phải trả", "Payable")}
              </StatusBadge>
            ),
          },
          {
            key: "due",
            header: L("Hạn thanh toán", "Due date"),
            render: d => fmtDate(d.dueDate, locale),
          },
          {
            key: "bucket",
            header: L("Nhóm tuổi nợ", "Aging bucket"),
            render: d => (
              <StatusBadge
                color={d.bucket === "current" ? "success" : "danger"}
              >
                {BUCKET_LABEL[d.bucket]?.[en ? 1 : 0] ?? d.bucket}
              </StatusBadge>
            ),
          },
          {
            key: "outstanding",
            header: L("Còn nợ", "Outstanding"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: d => fmtVnd(d.outstanding),
          },
        ]}
      />
    </React.Fragment>
  );
};

// ── Bank reconciliation ─────────────────────────────────────────────────────

interface StatementDraft {
  date: string;
  amount: string;
  reference: string;
  description: string;
}

const BankReconciliationView = () => {
  const orgId = useOrgId(finOrgId);
  const { L, locale } = useLang();
  const { nameOf } = useParties(orgId);
  const [lines, setLines] = useState<BankStatementLine[]>([]);
  const [payments, setPayments] = useState<FinancePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [drafts, setDrafts] = useState<StatementDraft[]>([
    {
      date: new Date().toISOString().slice(0, 10),
      amount: "",
      reference: "",
      description: "",
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [matchChoice, setMatchChoice] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, p] = await Promise.all([
        listStatementLines(
          orgId,
          {
            status: (statusFilter || undefined) as
              | BankStatementLine["status"]
              | undefined,
          },
          1,
          FETCH_SIZE
        ),
        listPayments(orgId, {}, 1, FETCH_SIZE).catch(() => null),
      ]);
      setLines(
        [...r.items].sort(
          (a, b) => b.date - a.date || b.createdAt - a.createdAt
        )
      );
      setPayments(p?.items ?? []);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter]);
  useEffect(() => void load(), [load]);

  const { filtered, pageRows, page, setPage } = usePaged(
    lines,
    search,
    (l, q) =>
      `${l.reference ?? ""} ${l.description ?? ""}`.toLowerCase().includes(q)
  );
  const unmatched = lines.filter(l => l.status === "unmatched").length;

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      notifySuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const draftValid = (d: StatementDraft) =>
    d.date !== "" && d.amount !== "" && Number(d.amount) !== 0;
  const importLines = async () => {
    if (!drafts.every(draftValid)) return;
    await act(
      () =>
        importStatementLines(
          orgId,
          drafts.map(d => ({
            date: Date.parse(d.date),
            amount: Number(d.amount),
            reference: d.reference || undefined,
            description: d.description || undefined,
          }))
        ),
      L("Đã nhập dòng sao kê.", "Statement lines imported.")
    );
    setImportOpen(false);
    setDrafts([
      {
        date: new Date().toISOString().slice(0, 10),
        amount: "",
        reference: "",
        description: "",
      },
    ]);
  };

  const paymentLabel = (p: FinancePayment) =>
    `${p.direction === "in" ? L("Thu", "In") : L("Chi", "Out")} ${fmtVnd(p.amount)} · ${nameOf(p.counterpartyId)} · ${fmtDate(p.createdAt, locale)}${p.reference ? ` · ${p.reference}` : ""}`;

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<BankStatementLine>
        title={`${L("Đối soát sao kê ngân hàng", "Bank reconciliation")}${unmatched ? ` · ${fmtNum(unmatched)} ${L("dòng chưa khớp", "unmatched")}` : ""}`}
        rows={pageRows}
        rowKey={l => l.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm tham chiếu / diễn giải…",
          "Search reference / description…"
        )}
        onAdd={() => setImportOpen(true)}
        addLabel={L("Nhập sao kê", "Import statement")}
        emptyTitle={L("Chưa có dòng sao kê nào", "No statement lines yet")}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 170 }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label={L("Lọc theo trạng thái", "Filter by status")}
            >
              <option value="">{L("Tất cả", "All")}</option>
              <option value="unmatched">{L("Chưa khớp", "Unmatched")}</option>
              <option value="matched">{L("Đã khớp", "Matched")}</option>
            </Input>
            <Button
              color="light"
              size="sm"
              disabled={busy || unmatched === 0}
              onClick={() =>
                void act(
                  () => autoMatchStatement(orgId),
                  L("Đã chạy khớp tự động.", "Auto-match completed.")
                )
              }
            >
              <i className="ri-magic-line align-bottom me-1"></i>
              {L("Khớp tự động", "Auto-match")}
            </Button>
          </React.Fragment>
        }
        columns={[
          {
            key: "date",
            header: L("Ngày", "Date"),
            render: l => fmtDate(l.date, locale),
          },
          {
            key: "amount",
            header: L("Số tiền", "Amount"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: l => (
              <span className={l.amount >= 0 ? "text-success" : "text-danger"}>
                {l.amount >= 0 ? "+" : ""}
                {fmtVnd(l.amount)}
              </span>
            ),
          },
          {
            key: "reference",
            header: L("Tham chiếu", "Reference"),
            render: l => l.reference ?? "—",
          },
          {
            key: "description",
            header: L("Diễn giải", "Description"),
            render: l => l.description ?? "—",
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: l => (
              <StatusBadge
                color={l.status === "matched" ? "success" : "warning"}
              >
                {l.status === "matched"
                  ? L("Đã khớp", "Matched")
                  : L("Chưa khớp", "Unmatched")}
              </StatusBadge>
            ),
          },
          {
            key: "match",
            header: L("Khớp với phiếu thu / chi", "Match to payment"),
            render: l =>
              l.status === "matched" ? (
                <span className="text-muted fs-13">
                  {L("Đã khớp phiếu thu / chi", "Matched to a payment")}
                </span>
              ) : (
                <div className="d-flex gap-1">
                  <Input
                    type="select"
                    bsSize="sm"
                    style={{ minWidth: 220 }}
                    value={matchChoice[l.id] ?? ""}
                    onChange={e =>
                      setMatchChoice(prev => ({
                        ...prev,
                        [l.id]: e.target.value,
                      }))
                    }
                  >
                    <option value="">
                      {L("— Chọn phiếu —", "— Choose payment —")}
                    </option>
                    {payments
                      .filter(p => Math.abs(p.amount) === Math.abs(l.amount))
                      .map(p => (
                        <option key={p.id} value={p.id}>
                          {paymentLabel(p)}
                        </option>
                      ))}
                  </Input>
                  <Button
                    color="primary"
                    size="sm"
                    disabled={busy || !matchChoice[l.id]}
                    onClick={() =>
                      void act(
                        () =>
                          matchStatementLine(orgId, l.id, matchChoice[l.id]),
                        L("Đã khớp dòng sao kê.", "Statement line matched.")
                      )
                    }
                  >
                    {L("Khớp", "Match")}
                  </Button>
                </div>
              ),
          },
        ]}
      />
      <Modal
        isOpen={importOpen}
        toggle={() => setImportOpen(false)}
        centered
        size="xl"
      >
        <ModalHeader toggle={() => setImportOpen(false)}>
          {L("Nhập dòng sao kê ngân hàng", "Import bank statement lines")}
        </ModalHeader>
        <ModalBody>
          <p className="text-muted">
            {L(
              "Số tiền dương là tiền vào, số tiền âm là tiền ra (gõ dấu trừ ở đầu).",
              "Positive amounts are money in; negative amounts are money out."
            )}
          </p>
          <div className="table-responsive">
            <Table className="align-middle mb-2">
              <thead className="table-light text-muted">
                <tr>
                  <th>{L("Ngày", "Date")}</th>
                  <th>{L("Số tiền (₫)", "Amount (₫)")}</th>
                  <th>{L("Tham chiếu", "Reference")}</th>
                  <th>{L("Diễn giải", "Description")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((d, idx) => (
                  <tr key={idx}>
                    <td>
                      <Input
                        type="date"
                        value={d.date}
                        onChange={e =>
                          setDrafts(
                            drafts.map((x, i) =>
                              i === idx ? { ...x, date: e.target.value } : x
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <Input
                        inputMode="numeric"
                        value={d.amount}
                        invalid={d.amount !== "" && Number(d.amount) === 0}
                        placeholder="20000000"
                        onChange={e =>
                          setDrafts(
                            drafts.map((x, i) =>
                              i === idx
                                ? { ...x, amount: signedDigits(e.target.value) }
                                : x
                            )
                          )
                        }
                      />
                      {d.amount && Number(d.amount) !== 0 && (
                        <div className="text-muted fs-12 mt-1">
                          {fmtVnd(Number(d.amount))}
                        </div>
                      )}
                    </td>
                    <td>
                      <Input
                        value={d.reference}
                        placeholder="FT…"
                        onChange={e =>
                          setDrafts(
                            drafts.map((x, i) =>
                              i === idx
                                ? { ...x, reference: e.target.value }
                                : x
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <Input
                        value={d.description}
                        onChange={e =>
                          setDrafts(
                            drafts.map((x, i) =>
                              i === idx
                                ? { ...x, description: e.target.value }
                                : x
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <Button
                        color="light"
                        size="sm"
                        disabled={drafts.length <= 1}
                        onClick={() =>
                          setDrafts(drafts.filter((_, i) => i !== idx))
                        }
                        aria-label={L("Xoá dòng", "Remove line")}
                      >
                        <i className="ri-delete-bin-line"></i>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          <Button
            color="light"
            size="sm"
            onClick={() =>
              setDrafts([
                ...drafts,
                {
                  date: new Date().toISOString().slice(0, 10),
                  amount: "",
                  reference: "",
                  description: "",
                },
              ])
            }
          >
            <i className="ri-add-line align-bottom me-1"></i>
            {L("Thêm dòng", "Add line")}
          </Button>
        </ModalBody>
        <ModalFooter>
          <Button
            color="light"
            onClick={() => setImportOpen(false)}
            disabled={busy}
          >
            {L("Hủy", "Cancel")}
          </Button>
          <Button
            color="primary"
            disabled={busy || !drafts.every(draftValid)}
            onClick={() => void importLines()}
          >
            {busy ? <Spinner size="sm" /> : L("Nhập sao kê", "Import")}
          </Button>
        </ModalFooter>
      </Modal>
    </React.Fragment>
  );
};

// ── Installments ────────────────────────────────────────────────────────────

const INSTALLMENT_STATUS: Record<string, [string, string, CrudBadgeColor]> = {
  "pending-approval": ["Chờ duyệt", "Pending approval", "warning"],
  active: ["Đang trả góp", "Active", "info"],
  completed: ["Đã hoàn tất", "Completed", "success"],
  defaulted: ["Quá hạn nghiêm trọng", "Defaulted", "danger"],
  cancelled: ["Đã huỷ", "Cancelled", "secondary"],
};
const PERIOD_STATUS: Record<string, [string, string, CrudBadgeColor]> = {
  scheduled: ["Đã lên lịch", "Scheduled", "secondary"],
  "receivable-generated": ["Đã tạo phải thu", "Receivable created", "info"],
  paid: ["Đã thanh toán", "Paid", "success"],
};
const INSTALLMENT_SOURCE: Record<string, [string, string]> = {
  "finance-company": ["Công ty tài chính", "Finance company"],
  "credit-card": ["Thẻ tín dụng", "Credit card"],
  bnpl: ["Mua trước trả sau", "Buy now, pay later"],
};

const InstallmentsView = () => {
  const orgId = useOrgId(finOrgId);
  const { en, L, locale } = useLang();
  const { parties, nameOf } = useParties(orgId);
  const [contracts, setContracts] = useState<InstallmentContract[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [detail, setDetail] = useState<InstallmentDetail | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{
    action: "approve" | "reject" | "cancel";
    contract: InstallmentContract;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await listInstallmentContracts(
        orgId,
        {
          status: (statusFilter || undefined) as
            | InstallmentContract["status"]
            | undefined,
        },
        1,
        FETCH_SIZE
      );
      setContracts([...r.items].sort((a, b) => b.createdAt - a.createdAt));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter]);
  useEffect(() => void load(), [load]);

  const { filtered, pageRows, page, setPage } = usePaged(
    contracts,
    search,
    (c, q) =>
      `${c.orderReference} ${c.provider} ${nameOf(c.customerId)}`
        .toLowerCase()
        .includes(q)
  );

  const openDetail = async (contract: InstallmentContract) => {
    try {
      setDetail(await getInstallmentContract(orgId, contract.id));
    } catch (e) {
      setError(errText(e));
    }
  };

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      notifySuccess(message);
      await load();
      if (detail) await openDetail(detail.contract);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const decide = async () => {
    if (!confirm) return;
    const { action, contract } = confirm;
    setConfirm(null);
    const fn =
      action === "approve"
        ? () => approveInstallmentContract(orgId, contract.id)
        : action === "reject"
          ? () => rejectInstallmentContract(orgId, contract.id)
          : () => cancelInstallmentContract(orgId, contract.id);
    await act(
      fn,
      action === "approve"
        ? L("Đã duyệt hồ sơ trả góp.", "Installment approved.")
        : action === "reject"
          ? L("Đã từ chối hồ sơ trả góp.", "Installment rejected.")
          : L("Đã huỷ hồ sơ trả góp.", "Installment cancelled.")
    );
  };

  const customerOptions = parties
    .filter(p => p.kind === "customer")
    .map(p => ({ value: p.id, label: p.name }));

  const createFields: CrudField[] = [
    {
      name: "source",
      label: L("Nguồn trả góp", "Installment source"),
      type: "select",
      col: 6,
      options: Object.entries(INSTALLMENT_SOURCE).map(([value, label]) => ({
        value,
        label: label[en ? 1 : 0],
      })),
    },
    {
      name: "provider",
      label: L("Đối tác tài chính", "Finance provider"),
      required: true,
      col: 6,
    },
    {
      name: "orderReference",
      label: L("Mã đơn hàng", "Order reference"),
      required: true,
      col: 6,
    },
    {
      name: "customerId",
      label: L("Khách hàng", "Customer"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: L("— Chọn khách hàng —", "— Choose customer —") },
        ...customerOptions,
      ],
    },
    {
      name: "goodsAmount",
      label: L("Giá trị hàng (₫)", "Goods amount (₫)"),
      type: "number",
      required: true,
      min: 1,
      col: 4,
    },
    {
      name: "downPayment",
      label: L("Trả trước (₫)", "Down payment (₫)"),
      type: "number",
      min: 0,
      col: 4,
      validate: (v, values) =>
        Number(v || 0) >= Number(values.goodsAmount || 0) && values.goodsAmount
          ? L(
              "Trả trước phải nhỏ hơn giá trị hàng.",
              "Down payment must be less than goods amount."
            )
          : null,
    },
    {
      name: "flatFeePercent",
      label: L("Phí phẳng (% số tiền tài trợ)", "Flat fee (% financed)"),
      type: "number",
      min: 0,
      max: 100,
      step: "0.1",
      col: 4,
    },
    {
      name: "termMonths",
      label: L("Số kỳ (tháng)", "Term (months)"),
      type: "number",
      required: true,
      min: 1,
      max: 60,
      col: 6,
    },
    {
      name: "firstDueDate",
      label: L("Hạn kỳ đầu", "First due date"),
      type: "date",
      col: 6,
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<InstallmentContract>
        title={L(
          "Trả góp qua đối tác tài chính",
          "Installments via finance partners"
        )}
        rows={pageRows}
        rowKey={c => c.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm đơn hàng / khách hàng / đối tác…",
          "Search order / customer / provider…"
        )}
        onAdd={() => setCreateOpen(true)}
        addLabel={L("Tạo hồ sơ trả góp", "New installment")}
        emptyTitle={L(
          "Chưa có hồ sơ trả góp nào",
          "No installment contracts yet"
        )}
        onRowClick={c => void openDetail(c)}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 190 }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label={L("Lọc theo trạng thái", "Filter by status")}
            >
              <option value="">{L("Tất cả trạng thái", "All statuses")}</option>
              {Object.entries(INSTALLMENT_STATUS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label[en ? 1 : 0]}
                </option>
              ))}
            </Input>
            <Button
              color="light"
              size="sm"
              disabled={busy}
              onClick={() =>
                void act(
                  () => generateDueInstallments(orgId),
                  L(
                    "Đã tạo phải thu cho các kỳ đến hạn.",
                    "Due installments generated."
                  )
                )
              }
            >
              {L("Tạo phải thu kỳ đến hạn", "Generate due receivables")}
            </Button>
            <Button
              color="light"
              size="sm"
              disabled={busy}
              onClick={() =>
                void act(
                  () => syncInstallmentStatuses(orgId),
                  L(
                    "Đã đồng bộ trạng thái trả góp.",
                    "Installment statuses synced."
                  )
                )
              }
            >
              {L("Đồng bộ trạng thái", "Sync statuses")}
            </Button>
          </React.Fragment>
        }
        columns={[
          {
            key: "order",
            header: L("Đơn hàng", "Order"),
            render: c => (
              <React.Fragment>
                <div className="fw-medium">{c.orderReference}</div>
                <div className="text-muted fs-12">
                  {INSTALLMENT_SOURCE[c.source]?.[en ? 1 : 0] ?? c.source} ·{" "}
                  {c.provider}
                </div>
              </React.Fragment>
            ),
          },
          {
            key: "customer",
            header: L("Khách hàng", "Customer"),
            render: c => nameOf(c.customerId),
          },
          {
            key: "financed",
            header: L("Số tiền tài trợ", "Financed"),
            className: "text-end",
            headerClassName: "text-end",
            render: c => fmtVnd(c.financedAmount),
          },
          {
            key: "total",
            header: L("Tổng phải trả", "Total payable"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: c => fmtVnd(c.totalPayable),
          },
          {
            key: "term",
            header: L("Kỳ hạn", "Term"),
            render: c => `${fmtNum(c.termMonths)} ${L("tháng", "months")}`,
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: c => (
              <StatusBadge
                color={INSTALLMENT_STATUS[c.status]?.[2] ?? "secondary"}
              >
                {INSTALLMENT_STATUS[c.status]?.[en ? 1 : 0] ?? c.status}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Xem lịch trả", "View schedule"),
                    icon: "ri-calendar-line",
                    onClick: () => void openDetail(c),
                  },
                  {
                    label: L("Duyệt hồ sơ", "Approve"),
                    icon: "ri-check-line",
                    color: "success",
                    hidden: c.status !== "pending-approval",
                    onClick: () =>
                      setConfirm({ action: "approve", contract: c }),
                  },
                  {
                    label: L("Từ chối", "Reject"),
                    icon: "ri-close-line",
                    color: "danger",
                    hidden: c.status !== "pending-approval",
                    onClick: () =>
                      setConfirm({ action: "reject", contract: c }),
                  },
                  {
                    label: L("Huỷ hồ sơ", "Cancel contract"),
                    icon: "ri-forbid-line",
                    color: "danger",
                    hidden: !["pending-approval", "active"].includes(c.status),
                    onClick: () =>
                      setConfirm({ action: "cancel", contract: c }),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={createOpen}
        title={L("Tạo hồ sơ trả góp", "Create installment contract")}
        fields={createFields}
        initialValues={{
          source: "finance-company",
          provider: "",
          orderReference: "",
          customerId: "",
          goodsAmount: "",
          downPayment: "0",
          flatFeePercent: "0",
          termMonths: "12",
          firstDueDate: "",
        }}
        submitLabel={L("Tạo hồ sơ", "Create contract")}
        size="lg"
        onClose={() => setCreateOpen(false)}
        onSubmit={async values => {
          await createInstallmentContract(orgId, {
            source: values.source as InstallmentContract["source"],
            provider: String(values.provider),
            flatFeePercent: Number(values.flatFeePercent) || 0,
            orderReference: String(values.orderReference),
            customerId: String(values.customerId),
            goodsAmount: Number(values.goodsAmount) || 0,
            downPayment: Number(values.downPayment) || 0,
            termMonths: Number(values.termMonths) || 12,
            firstDueDate: values.firstDueDate
              ? Date.parse(String(values.firstDueDate))
              : undefined,
          });
          notifySuccess(
            L("Đã tạo hồ sơ trả góp.", "Installment contract created.")
          );
          await load();
        }}
      />
      <Modal
        isOpen={detail !== null}
        toggle={() => setDetail(null)}
        centered
        size="lg"
      >
        <ModalHeader toggle={() => setDetail(null)}>
          {detail &&
            `${L("Lịch trả góp", "Installment schedule")} · ${detail.contract.orderReference}`}
        </ModalHeader>
        <ModalBody>
          {detail && (
            <React.Fragment>
              <Row className="g-3 mb-3">
                {[
                  [
                    L("Khách hàng", "Customer"),
                    nameOf(detail.contract.customerId),
                  ],
                  [L("Đối tác", "Provider"), detail.contract.provider],
                  [
                    L("Giá trị hàng", "Goods amount"),
                    fmtVnd(detail.contract.goodsAmount),
                  ],
                  [
                    L("Trả trước", "Down payment"),
                    fmtVnd(detail.contract.downPayment),
                  ],
                  [
                    L("Phí tài trợ", "Finance fee"),
                    fmtVnd(detail.contract.feeAmount),
                  ],
                  [
                    L("Tổng phải trả", "Total payable"),
                    fmtVnd(detail.contract.totalPayable),
                  ],
                ].map(([label, value]) => (
                  <Col md={4} key={label}>
                    <div className="text-muted fs-13">{label}</div>
                    <div className="fw-semibold">{value}</div>
                  </Col>
                ))}
              </Row>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead className="table-light text-muted">
                    <tr>
                      <th>{L("Kỳ", "Period")}</th>
                      <th>{L("Hạn trả", "Due date")}</th>
                      <th className="text-end">{L("Số tiền", "Amount")}</th>
                      <th>{L("Trạng thái", "Status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.periods.map(p => (
                      <tr key={p.id}>
                        <td>{fmtNum(p.periodIndex + 1)}</td>
                        <td>{fmtDate(p.dueDate, locale)}</td>
                        <td className="text-end">{fmtVnd(p.amount)}</td>
                        <td>
                          <StatusBadge
                            color={PERIOD_STATUS[p.status]?.[2] ?? "secondary"}
                          >
                            {PERIOD_STATUS[p.status]?.[en ? 1 : 0] ?? p.status}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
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
      <DeleteConfirmModal
        isOpen={confirm !== null}
        title={
          confirm?.action === "approve"
            ? L("Duyệt hồ sơ trả góp", "Approve installment")
            : confirm?.action === "reject"
              ? L("Từ chối hồ sơ trả góp", "Reject installment")
              : L("Huỷ hồ sơ trả góp", "Cancel installment")
        }
        message={
          confirm
            ? `${confirm.contract.orderReference} · ${nameOf(confirm.contract.customerId)} · ${fmtVnd(confirm.contract.totalPayable)}`
            : ""
        }
        confirmLabel={
          confirm?.action === "approve"
            ? L("Duyệt", "Approve")
            : confirm?.action === "reject"
              ? L("Từ chối", "Reject")
              : L("Huỷ hồ sơ", "Cancel contract")
        }
        onClose={() => setConfirm(null)}
        onConfirm={decide}
      />
    </React.Fragment>
  );
};

// ── Debt reminders ──────────────────────────────────────────────────────────

const TIER_LABEL: Record<string, [string, string]> = {
  "before-due": ["Trước hạn", "Before due"],
  due: ["Đến hạn", "Due"],
  overdue: ["Quá hạn", "Overdue"],
};
const CHANNEL_LABEL: Record<string, [string, string]> = {
  email: ["Email", "Email"],
  sms: ["SMS", "SMS"],
  zalo: ["Zalo", "Zalo"],
  internal: ["Nội bộ", "Internal task"],
};

const DebtRemindersView = () => {
  const orgId = useOrgId(finOrgId);
  const { en, L } = useLang();
  const { nameOf } = useParties(orgId);
  const [sessionRules, setSessionRules] = useState<DebtReminderRule[]>([]);
  const [log, setLog] = useState<DebtReminderLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [ruleSearch, setRuleSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [runAsOf, setRunAsOf] = useState("");
  const [busy, setBusy] = useState(false);

  const loadLog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await listReminderLog(orgId, {}, 1, FETCH_SIZE);
      setLog([...r.items].sort((a, b) => b.sentAt - a.sentAt));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => void loadLog(), [loadLog]);

  const logPaged = usePaged(log, search, (e, q) =>
    `${nameOf(e.counterpartyId)} ${TIER_LABEL[e.tier]?.[en ? 1 : 0] ?? ""} ${e.renderedMessage}`
      .toLowerCase()
      .includes(q)
  );
  const rulePaged = usePaged(sessionRules, ruleSearch, (r, q) =>
    `${TIER_LABEL[r.tier]?.[en ? 1 : 0] ?? ""} ${CHANNEL_LABEL[r.channel]?.[en ? 1 : 0] ?? ""} ${r.template}`
      .toLowerCase()
      .includes(q)
  );

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await runDebtReminders(orgId, {
        asOf: runAsOf ? Date.parse(runAsOf) : undefined,
      });
      notifySuccess(
        L("Đã chạy nhắc nợ theo bậc đã cấu hình.", "Debt reminders run.")
      );
      await loadLog();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const ruleFields: CrudField[] = [
    {
      name: "direction",
      label: L("Chiều công nợ", "Direction"),
      type: "select",
      col: 6,
      options: [
        { value: "receivable", label: L("Phải thu", "Receivable") },
        { value: "payable", label: L("Phải trả", "Payable") },
      ],
    },
    {
      name: "tier",
      label: L("Bậc nhắc", "Reminder tier"),
      type: "select",
      col: 6,
      options: Object.entries(TIER_LABEL).map(([value, label]) => ({
        value,
        label: label[en ? 1 : 0],
      })),
    },
    {
      name: "offsetDays",
      label: L("Lệch ngày so với hạn", "Offset days from due date"),
      type: "number",
      min: 0,
      max: 365,
      col: 6,
      helpText: L(
        "Bậc trước hạn: số ngày báo sớm; bậc quá hạn: số ngày sau hạn.",
        "Before-due: days early; overdue: days after due date."
      ),
    },
    {
      name: "channel",
      label: L("Kênh gửi", "Channel"),
      type: "select",
      col: 6,
      options: Object.entries(CHANNEL_LABEL).map(([value, label]) => ({
        value,
        label: label[en ? 1 : 0],
      })),
    },
    {
      name: "template",
      label: L("Mẫu nội dung", "Message template"),
      type: "textarea",
      required: true,
      placeholder: L(
        "Kính gửi quý khách, khoản công nợ sắp đến hạn…",
        "Dear customer, your balance is due soon…"
      ),
    },
    {
      name: "active",
      label: L("Đang bật bậc nhắc này", "Reminder tier active"),
      type: "checkbox",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="align-items-end g-3">
            <Col md={6}>
              <h5 className="card-title mb-1">
                {L("Chạy nhắc nợ", "Run debt reminders")}
              </h5>
              <p className="text-muted mb-0">
                {L(
                  "Gửi nhắc theo các bậc đã cấu hình cho chứng từ đến mốc nhắc.",
                  "Send reminders for documents reaching a configured tier."
                )}
              </p>
            </Col>
            <Col md={3}>
              <Label>
                {L("Tại ngày (trống = hôm nay)", "As of (blank = today)")}
              </Label>
              <Input
                type="date"
                value={runAsOf}
                onChange={e => setRunAsOf(e.target.value)}
              />
            </Col>
            <Col md={3}>
              <Button
                color="primary"
                className="w-100"
                disabled={busy}
                onClick={() => void run()}
              >
                {busy ? (
                  <Spinner size="sm" />
                ) : (
                  L("Chạy nhắc nợ", "Run reminders")
                )}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>
      <CrudDataTable<DebtReminderRule>
        title={L(
          "Bậc nhắc nợ đã lưu trong phiên",
          "Reminder tiers saved this session"
        )}
        rows={rulePaged.pageRows}
        rowKey={r => r.id}
        total={rulePaged.filtered.length}
        page={rulePaged.page}
        pageSize={PAGE_SIZE}
        onPageChange={rulePaged.setPage}
        searchValue={ruleSearch}
        onSearchChange={setRuleSearch}
        searchPlaceholder={L(
          "Tìm bậc / kênh / mẫu nội dung…",
          "Search tier / channel / template…"
        )}
        onAdd={() => setFormOpen(true)}
        addLabel={L("Thêm / cập nhật bậc nhắc", "Add / update tier")}
        emptyTitle={L(
          "Chưa lưu bậc nhắc nào trong phiên này",
          "No reminder tiers saved this session"
        )}
        columns={[
          {
            key: "direction",
            header: L("Chiều", "Direction"),
            render: r =>
              r.direction === "receivable"
                ? L("Phải thu", "Receivable")
                : L("Phải trả", "Payable"),
          },
          {
            key: "tier",
            header: L("Bậc nhắc", "Tier"),
            render: r => (
              <span className="fw-medium">
                {TIER_LABEL[r.tier]?.[en ? 1 : 0] ?? r.tier}
              </span>
            ),
          },
          {
            key: "offset",
            header: L("Lệch ngày", "Offset days"),
            render: r => fmtNum(r.offsetDays),
          },
          {
            key: "channel",
            header: L("Kênh", "Channel"),
            render: r => CHANNEL_LABEL[r.channel]?.[en ? 1 : 0] ?? r.channel,
          },
          {
            key: "template",
            header: L("Mẫu nội dung", "Template"),
            render: r => <span className="fs-13">{r.template}</span>,
          },
          {
            key: "active",
            header: L("Trạng thái", "Status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? L("Đang bật", "Active") : L("Đang tắt", "Off")}
              </StatusBadge>
            ),
          },
        ]}
      />
      <CrudDataTable<DebtReminderLog>
        title={L("Nhật ký nhắc nợ", "Reminder log")}
        rows={logPaged.pageRows}
        rowKey={e => e.id}
        loading={loading}
        total={logPaged.filtered.length}
        page={logPaged.page}
        pageSize={PAGE_SIZE}
        onPageChange={logPaged.setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm đối tác / nội dung đã gửi…",
          "Search party / sent message…"
        )}
        emptyTitle={L("Chưa có lần nhắc nợ nào", "No reminders sent yet")}
        columns={[
          {
            key: "sent",
            header: L("Thời gian gửi", "Sent at"),
            render: e => fmtTime(e.sentAt),
          },
          {
            key: "party",
            header: L("Đối tác", "Party"),
            render: e => (
              <span className="fw-medium">
                {nameOf(
                  e.counterpartyId,
                  e.direction === "receivable" ? "customer" : "supplier"
                )}
              </span>
            ),
          },
          {
            key: "tier",
            header: L("Bậc nhắc", "Tier"),
            render: e => TIER_LABEL[e.tier]?.[en ? 1 : 0] ?? e.tier,
          },
          {
            key: "channel",
            header: L("Kênh", "Channel"),
            render: e => CHANNEL_LABEL[e.channel]?.[en ? 1 : 0] ?? e.channel,
          },
          {
            key: "outstanding",
            header: L("Còn nợ khi nhắc", "Outstanding"),
            className: "text-end",
            headerClassName: "text-end",
            render: e => fmtVnd(e.outstanding),
          },
          {
            key: "message",
            header: L("Nội dung", "Message"),
            render: e => <span className="fs-13">{e.renderedMessage}</span>,
          },
          {
            key: "status",
            header: L("Kết quả", "Result"),
            render: e => (
              <StatusBadge color={e.status === "sent" ? "success" : "danger"}>
                {e.status === "sent"
                  ? L("Đã gửi", "Sent")
                  : L("Gửi thất bại", "Failed")}
              </StatusBadge>
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={L("Thêm / cập nhật bậc nhắc nợ", "Add / update reminder tier")}
        fields={ruleFields}
        initialValues={{
          direction: "receivable",
          tier: "before-due",
          offsetDays: "3",
          channel: "zalo",
          template: "",
          active: true,
        }}
        submitLabel={L("Lưu bậc nhắc", "Save tier")}
        size="lg"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const saved = await upsertReminderRule(orgId, {
            direction: values.direction as DocDirection,
            tier: values.tier as DebtReminderRule["tier"],
            offsetDays: Number(values.offsetDays) || 0,
            channel: values.channel as DebtReminderRule["channel"],
            template: String(values.template),
            active: values.active === true,
          });
          setSessionRules(prev => [
            saved,
            ...prev.filter(r => r.id !== saved.id),
          ]);
          notifySuccess(L("Đã lưu bậc nhắc nợ.", "Reminder tier saved."));
        }}
      />
    </React.Fragment>
  );
};

// ── Agency bill collection ──────────────────────────────────────────────────

const AgencyPartnersView = () => {
  const orgId = useOrgId(finOrgId);
  const { L } = useLang();
  const [partners, setPartners] = useState<AgencyPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AgencyPartner | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await listAgencyPartners(orgId);
      setPartners([...r].sort((a, b) => b.createdAt - a.createdAt));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => void load(), [load]);

  const { filtered, pageRows, page, setPage } = usePaged(
    partners,
    search,
    (p, q) => `${p.code} ${p.name}`.toLowerCase().includes(q)
  );

  const fields: CrudField[] = [
    {
      name: "code",
      label: L("Mã đối tác", "Partner code"),
      required: true,
      col: 4,
      disabled: editing !== null,
      pattern: /^[A-Za-z0-9_-]{2,30}$/,
      patternMessage: L(
        "Mã gồm chữ, số, gạch ngang/gạch dưới (2–30 ký tự).",
        "Code uses letters, digits, dash/underscore (2–30 chars)."
      ),
      validate: v =>
        !editing && partners.some(p => p.code.toLowerCase() === v.toLowerCase())
          ? L("Mã đối tác này đã tồn tại.", "This partner code already exists.")
          : null,
    },
    {
      name: "name",
      label: L("Tên đối tác", "Partner name"),
      required: true,
      col: 8,
    },
    {
      name: "commissionPercent",
      label: L("Hoa hồng (% trên số thu)", "Commission (% collected)"),
      type: "number",
      required: true,
      min: 0,
      max: 100,
      step: "0.1",
      col: 6,
    },
    ...(editing
      ? [
          {
            name: "status",
            label: L("Trạng thái hợp tác", "Partnership status"),
            type: "select" as const,
            col: 6,
            options: [
              { value: "active", label: L("Đang hợp tác", "Active") },
              { value: "inactive", label: L("Ngừng hợp tác", "Inactive") },
            ],
          },
        ]
      : []),
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<AgencyPartner>
        title={L("Đối tác thu hộ", "Agency collection partners")}
        rows={pageRows}
        rowKey={p => p.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm mã / tên đối tác…",
          "Search code / partner name…"
        )}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={L("Thêm đối tác thu hộ", "Add partner")}
        emptyTitle={L("Chưa có đối tác thu hộ nào", "No agency partners yet")}
        onRowClick={p => {
          setEditing(p);
          setFormOpen(true);
        }}
        columns={[
          {
            key: "code",
            header: L("Mã đối tác", "Code"),
            render: p => (
              <span className="fw-medium font-monospace">{p.code}</span>
            ),
          },
          {
            key: "name",
            header: L("Tên đối tác", "Partner name"),
            render: p => p.name,
          },
          {
            key: "commission",
            header: L("Hoa hồng", "Commission"),
            className: "text-end",
            headerClassName: "text-end",
            render: p => `${p.commissionPercent.toLocaleString()}%`,
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: p => (
              <StatusBadge
                color={p.status === "active" ? "success" : "secondary"}
              >
                {p.status === "active"
                  ? L("Đang hợp tác", "Active")
                  : L("Ngừng hợp tác", "Inactive")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: L("Sửa đối tác", "Edit partner"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(p);
                      setFormOpen(true);
                    },
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing
            ? L(`Sửa đối tác ${editing.code}`, `Edit partner ${editing.code}`)
            : L("Thêm đối tác thu hộ", "Add agency partner")
        }
        fields={fields}
        initialValues={
          editing
            ? {
                code: editing.code,
                name: editing.name,
                commissionPercent: String(editing.commissionPercent),
                status: editing.status,
              }
            : { code: "", name: "", commissionPercent: "1.5", status: "active" }
        }
        submitLabel={
          editing
            ? L("Lưu thay đổi", "Save changes")
            : L("Thêm đối tác", "Add partner")
        }
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateAgencyPartner(orgId, editing.id, {
              name: String(values.name),
              commissionPercent: Number(values.commissionPercent) || 0,
              status: values.status as "active" | "inactive",
            });
            notifySuccess(L("Đã cập nhật đối tác thu hộ.", "Partner updated."));
          } else {
            await createAgencyPartner(orgId, {
              code: String(values.code).toUpperCase(),
              name: String(values.name),
              commissionPercent: Number(values.commissionPercent) || 0,
            });
            notifySuccess(L("Đã thêm đối tác thu hộ.", "Partner added."));
          }
          await load();
        }}
      />
    </React.Fragment>
  );
};

const AgencyCollectionsView = () => {
  const orgId = useOrgId(finOrgId);
  const { L } = useLang();
  const [collections, setCollections] = useState<AgencyCollection[]>([]);
  const [partners, setPartners] = useState<AgencyPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [partnerFilter, setPartnerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, p] = await Promise.all([
        listAgencyCollections(
          orgId,
          {
            partnerId: partnerFilter || undefined,
            status: (statusFilter || undefined) as
              | AgencyCollection["status"]
              | undefined,
          },
          1,
          FETCH_SIZE
        ),
        listAgencyPartners(orgId).catch(() => []),
      ]);
      setCollections([...r.items].sort((a, b) => b.createdAt - a.createdAt));
      setPartners(p);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, partnerFilter, statusFilter]);
  useEffect(() => void load(), [load]);

  const partnerName = (id: string) =>
    partners.find(p => p.id === id)?.name ??
    L("Đối tác thu hộ", "Agency partner");
  const { filtered, pageRows, page, setPage } = usePaged(
    collections,
    search,
    (c, q) =>
      `${partnerName(c.partnerId)} ${c.externalReference} ${c.customerReference ?? ""}`
        .toLowerCase()
        .includes(q)
  );

  const fields: CrudField[] = [
    {
      name: "partnerId",
      label: L("Đối tác thu hộ", "Agency partner"),
      type: "select",
      required: true,
      col: 12,
      options: [
        { value: "", label: L("— Chọn đối tác —", "— Choose partner —") },
        ...partners
          .filter(p => p.status === "active")
          .map(p => ({ value: p.id, label: `${p.code} · ${p.name}` })),
      ],
    },
    {
      name: "externalReference",
      label: L("Mã hoá đơn bên ngoài", "External bill reference"),
      required: true,
      col: 6,
    },
    {
      name: "customerReference",
      label: L("Mã khách hàng trên hoá đơn", "Customer reference on bill"),
      col: 6,
    },
    {
      name: "amount",
      label: L("Số tiền thu (₫)", "Collected amount (₫)"),
      type: "number",
      required: true,
      min: 1,
      col: 6,
    },
    {
      name: "method",
      label: L("Hình thức thu", "Collection method"),
      type: "select",
      col: 6,
      options: [
        { value: "cash", label: L("Tiền mặt", "Cash") },
        { value: "bank-transfer", label: L("Chuyển khoản", "Bank transfer") },
      ],
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<AgencyCollection>
        title={L("Khoản thu hộ tại điểm đại lý", "Agency collections")}
        rows={pageRows}
        rowKey={c => c.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(
          "Tìm đối tác / mã hoá đơn…",
          "Search partner / bill reference…"
        )}
        onAdd={() => setFormOpen(true)}
        addLabel={L("Ghi nhận thu hộ", "Record collection")}
        emptyTitle={L("Chưa có khoản thu hộ nào", "No collections yet")}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 200 }}
              value={partnerFilter}
              onChange={e => setPartnerFilter(e.target.value)}
              aria-label={L("Lọc theo đối tác", "Filter by partner")}
            >
              <option value="">{L("Tất cả đối tác", "All partners")}</option>
              {partners.map(p => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </Input>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 210 }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label={L("Lọc theo trạng thái", "Filter by status")}
            >
              <option value="">{L("Tất cả trạng thái", "All statuses")}</option>
              <option value="collected">
                {L("Đã thu, chờ quyết toán", "Collected, pending settlement")}
              </option>
              <option value="settled">{L("Đã quyết toán", "Settled")}</option>
            </Input>
          </React.Fragment>
        }
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
            render: c => fmtTime(c.createdAt),
          },
          {
            key: "partner",
            header: L("Đối tác", "Partner"),
            render: c => (
              <span className="fw-medium">{partnerName(c.partnerId)}</span>
            ),
          },
          {
            key: "bill",
            header: L("Mã hoá đơn bên ngoài", "External bill"),
            render: c => c.externalReference,
          },
          {
            key: "customer",
            header: L("Khách hàng", "Customer"),
            render: c => c.customerReference ?? "—",
          },
          {
            key: "amount",
            header: L("Số tiền thu", "Collected"),
            className: "text-end",
            headerClassName: "text-end",
            render: c => fmtVnd(c.amount),
          },
          {
            key: "commission",
            header: L("Hoa hồng", "Commission"),
            className: "text-end",
            headerClassName: "text-end",
            render: c => fmtVnd(c.commissionAmount),
          },
          {
            key: "payable",
            header: L("Phải trả đối tác phát hành", "Payable to issuer"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: c => fmtVnd(c.payableAmount),
          },
          {
            key: "status",
            header: L("Trạng thái", "Status"),
            render: c => (
              <StatusBadge
                color={c.status === "settled" ? "success" : "warning"}
              >
                {c.status === "settled"
                  ? L("Đã quyết toán", "Settled")
                  : L("Chờ quyết toán", "Pending settlement")}
              </StatusBadge>
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={L("Ghi nhận khoản thu hộ", "Record agency collection")}
        fields={fields}
        initialValues={{
          partnerId: "",
          externalReference: "",
          customerReference: "",
          amount: "",
          method: "cash",
        }}
        submitLabel={L("Ghi nhận thu hộ", "Record collection")}
        size="lg"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const created = await recordAgencyCollection(orgId, {
            partnerId: String(values.partnerId),
            externalReference: String(values.externalReference),
            customerReference: String(values.customerReference) || undefined,
            amount: Number(values.amount) || 0,
            method: values.method as "cash" | "bank-transfer",
          });
          notifySuccess(
            L(
              `Đã ghi nhận thu hộ: hoa hồng ${fmtVnd(created.commissionAmount)}, phải trả ${fmtVnd(created.payableAmount)}.`,
              `Collection recorded: commission ${fmtVnd(created.commissionAmount)}, payable ${fmtVnd(created.payableAmount)}.`
            )
          );
          await load();
        }}
      />
    </React.Fragment>
  );
};

const AgencySettlementsView = () => {
  const orgId = useOrgId(finOrgId);
  const { L } = useLang();
  const [runs, setRuns] = useState<AgencySettlementRun[]>([]);
  const [partners, setPartners] = useState<AgencyPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [partnerFilter, setPartnerFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, p] = await Promise.all([
        listAgencySettlementRuns(orgId, partnerFilter || undefined),
        listAgencyPartners(orgId).catch(() => []),
      ]);
      setRuns([...r].sort((a, b) => b.createdAt - a.createdAt));
      setPartners(p);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, partnerFilter]);
  useEffect(() => void load(), [load]);

  const partnerName = (id: string) =>
    partners.find(p => p.id === id)?.name ??
    L("Đối tác thu hộ", "Agency partner");
  const { filtered, pageRows, page, setPage } = usePaged(runs, search, (r, q) =>
    partnerName(r.partnerId).toLowerCase().includes(q)
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<AgencySettlementRun>
        title={L("Các đợt quyết toán thu hộ", "Agency settlement runs")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L("Tìm đối tác…", "Search partner…")}
        onAdd={() => setFormOpen(true)}
        addLabel={L("Chạy quyết toán", "Run settlement")}
        emptyTitle={L("Chưa có đợt quyết toán nào", "No settlement runs yet")}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 200 }}
            value={partnerFilter}
            onChange={e => setPartnerFilter(e.target.value)}
            aria-label={L("Lọc theo đối tác", "Filter by partner")}
          >
            <option value="">{L("Tất cả đối tác", "All partners")}</option>
            {partners.map(p => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "time",
            header: L("Thời gian", "Time"),
            render: r => fmtTime(r.createdAt),
          },
          {
            key: "partner",
            header: L("Đối tác", "Partner"),
            render: r => (
              <span className="fw-medium">{partnerName(r.partnerId)}</span>
            ),
          },
          {
            key: "count",
            header: L("Số khoản thu", "Collections"),
            render: r => fmtNum(r.collectionCount),
          },
          {
            key: "collected",
            header: L("Tổng thu hộ", "Total collected"),
            className: "text-end",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalCollected),
          },
          {
            key: "commission",
            header: L("Tổng hoa hồng", "Total commission"),
            className: "text-end",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalCommission),
          },
          {
            key: "payable",
            header: L("Tổng phải trả", "Total payable"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalPayable),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={L("Chạy quyết toán thu hộ", "Run agency settlement")}
        fields={[
          {
            name: "partnerId",
            label: L("Đối tác thu hộ", "Agency partner"),
            type: "select",
            required: true,
            options: [
              { value: "", label: L("— Chọn đối tác —", "— Choose partner —") },
              ...partners.map(p => ({
                value: p.id,
                label: `${p.code} · ${p.name}`,
              })),
            ],
            helpText: L(
              "Quyết toán gom mọi khoản đã thu chưa quyết toán của đối tác.",
              "Settlement bundles all unsettled collections for the partner."
            ),
          },
        ]}
        initialValues={{ partnerId: partnerFilter }}
        submitLabel={L("Chạy quyết toán", "Run settlement")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const run = await runAgencySettlement(
            orgId,
            String(values.partnerId)
          );
          notifySuccess(
            L(
              `Đã quyết toán ${fmtNum(run.collectionCount)} khoản, tổng phải trả ${fmtVnd(run.totalPayable)}.`,
              `Settled ${fmtNum(run.collectionCount)} collection(s), total payable ${fmtVnd(run.totalPayable)}.`
            )
          );
          await load();
        }}
      />
    </React.Fragment>
  );
};

const FinanceSection = ({ section }: { section: string }) => {
  const orgId = useOrgId(finOrgId);
  const { L } = useLang();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={L("Công nợ & Tài chính", "Receivables & Finance")}
          pageTitle={L("Tài chính", "Finance")}
        />
        <CrudToastContainer />
        {section === "receivables" && (
          <React.Fragment>
            <FinanceDashboard orgId={orgId} />
            <DocumentsView direction="receivable" />
          </React.Fragment>
        )}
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
  );
};

export default FinanceSection;
