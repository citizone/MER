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
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { matchesSearch, normalizeSearchText } from "@/lib/mer/text";
import FinanceDashboard from "./FinanceDashboard";
import { settlePanelLoads } from "@/lib/mer/panelLoad";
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
import { formatDecimalTrim } from "@/lib/mer/money";
import {
  ErrorNotice,
  PanelErrorNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
  RelatedActions,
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
    const q = normalizeSearchText(search);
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
  const { t } = useLang();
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
          ? t("mer.finance.supplier")
          : t("mer.finance.customer");
      return id;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parties]
  );
  return { parties, nameOf };
}

const DOC_STATUS: Record<string, [string, CrudBadgeColor]> = {
  open: ["mer.finance.open", "warning"],
  "partially-paid": ["mer.finance.partiallyPaid", "info"],
  paid: ["mer.finance.paid", "success"],
  void: ["mer.finance.void", "danger"],
};

const SOURCE_LABEL: Record<string, string> = {
  manual: "mer.finance.manualEntry",
  "goods-receipt": "mer.finance.goodsReceipt",
  "b2b-invoice": "mer.finance.b2bInvoice",
  "logistics-cod-reconciliation": "mer.finance.codReconciliation",
  "pos-order": "mer.finance.posOrder",
  installment: "mer.finance.installment",
  "agency-collection": "mer.finance.agencyCollection",
};

const sourceLabel = (
  doc: FinanceDocument,
  t: (key: string) => string
) =>
  SOURCE_LABEL[doc.sourceType]
    ? t(SOURCE_LABEL[doc.sourceType])
    : t("mer.finance.businessDocument");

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
  const { en, t, locale } = useLang();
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
    matchesSearch(q, `${nameOf(d.counterpartyId)} ${sourceLabel(d, t)} ${docRef(d) ?? ""} ${DOC_STATUS[d.status] ? t(DOC_STATUS[d.status][0]) : ""}`)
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
        t("mer.finance.amountMustBePositiveAndNoMoreThan", { v0: fmtVnd(outstandingOf(detail)) })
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
          ? t("mer.finance.paymentReceived")
          : t("mer.finance.paymentMade")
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
            label: t("mer.finance.direction"),
            type: "select" as const,
            col: 6,
            options: [
              { value: "receivable", label: t("mer.finance.receivable") },
              { value: "payable", label: t("mer.finance.payable") },
            ],
          },
        ]
      : []),
    {
      name: "counterpartyId",
      label:
        createDirection === "receivable"
          ? t("mer.finance.customer")
          : t("mer.finance.supplier"),
      type: "select",
      required: true,
      col: 12,
      options: [
        {
          value: "",
          label:
            partyOptions.length > 0
              ? t("mer.finance.chooseParty")
              : t("mer.finance.noPartiesYetCreateACustomerSupplierFirst"),
        },
        ...partyOptions,
      ],
    },
    {
      name: "sourceId",
      label: t("mer.finance.sourceDocumentNumber"),
      required: true,
      col: 6,
      placeholder: t("mer.finance.eGINV2026001"),
    },
    {
      name: "subtotal",
      label: t("mer.finance.subtotal"),
      type: "number",
      required: true,
      min: 1,
      col: 6,
    },
    {
      name: "vatAmount",
      label: t("mer.finance.vat"),
      type: "number",
      min: 0,
      col: 6,
    },
    {
      name: "issueDate",
      label: t("mer.finance.issueDate"),
      type: "date",
      col: 6,
    },
    {
      name: "dueDate",
      label: t("mer.finance.dueDate"),
      type: "date",
      required: true,
      col: 6,
      validate: (v, values) =>
        values.issueDate && v < String(values.issueDate)
          ? t("mer.finance.dueDateCannotPrecedeIssueDate")
          : null,
    },
  ];

  const title = !fixedDirection
    ? t("mer.finance.allFinanceDocuments")
    : fixedDirection === "receivable"
      ? t("mer.finance.receivables2")
      : t("mer.finance.payables2");

  const overdueBadge = (d: FinanceDocument) =>
    outstandingOf(d) > 0 && d.dueDate < Date.now() ? (
      <StatusBadge color="danger">{t("mer.finance.overdue")}</StatusBadge>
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
        searchPlaceholder={t("mer.finance.searchPartySourceDocument")}
        onAdd={() => setCreateOpen(true)}
        addLabel={t("mer.finance.createDocument")}
        emptyTitle={t("mer.finance.noFinanceDocumentsYet")}
        emptyHint={t("mer.finance.documentsFromSalesAndPurchasingAppearHereAutomatically")}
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
                aria-label={t("mer.finance.newDocumentDirection")}
              >
                <option value="receivable">
                  {t("mer.finance.createReceivable")}
                </option>
                <option value="payable">
                  {t("mer.finance.createPayable")}
                </option>
              </Input>
            )}
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 200 }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label={t("mer.finance.filterByStatus")}
            >
              <option value="">{t("mer.finance.allStatuses")}</option>
              {Object.entries(DOC_STATUS).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </Input>
          </React.Fragment>
        }
        columns={[
          {
            key: "party",
            header: t("mer.finance.party"),
            render: d => (
              <React.Fragment>
                <div className="fw-medium">
                  {nameOf(
                    d.counterpartyId,
                    d.direction === "receivable" ? "customer" : "supplier"
                  )}
                </div>
                <div className="text-muted fs-12">
                  {sourceLabel(d, t)}
                  {docRef(d) ? ` · ${docRef(d)}` : ""}
                  {!fixedDirection &&
                    ` · ${d.direction === "receivable" ? t("mer.finance.receivable") : t("mer.finance.payable")}`}
                </div>
              </React.Fragment>
            ),
          },
          {
            key: "issue",
            header: t("mer.finance.issued"),
            render: d => fmtDate(d.issueDate, locale),
          },
          {
            key: "due",
            header: t("mer.finance.due"),
            render: d => (
              <span className="d-inline-flex gap-1 align-items-center">
                {fmtDate(d.dueDate, locale)} {overdueBadge(d)}
              </span>
            ),
          },
          {
            key: "total",
            header: t("mer.finance.total"),
            className: "text-end",
            headerClassName: "text-end",
            render: d => fmtVnd(d.total),
          },
          {
            key: "paid",
            header: t("mer.finance.paid"),
            className: "text-end",
            headerClassName: "text-end",
            render: d => fmtVnd(d.paidAmount),
          },
          {
            key: "outstanding",
            header: t("mer.finance.outstanding"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: d => fmtVnd(outstandingOf(d)),
          },
          {
            key: "status",
            header: t("mer.finance.status"),
            render: d => (
              <StatusBadge color={DOC_STATUS[d.status]?.[1] ?? "secondary"}>
                {DOC_STATUS[d.status] ? t(DOC_STATUS[d.status][0]) : enumLabel(t, d.status)}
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
                    label: t("mer.finance.viewDetail"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(d),
                  },
                  {
                    label:
                      d.direction === "receivable"
                        ? t("mer.finance.collectPayment")
                        : t("mer.finance.makePayment"),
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
        title={t("mer.finance.createFinanceDocument")}
        fields={createFields}
        initialValues={{
          counterpartyId: "",
          sourceId: "",
          subtotal: "",
          vatAmount: "0",
          issueDate: new Date().toISOString().slice(0, 10),
          dueDate: "",
        }}
        submitLabel={t("mer.finance.createDocument")}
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
            t("mer.finance.financeDocumentCreated")
          );
          await load();
        }}
      />

      <EntityPage isOpen={detail !== null} title={<>{detail &&
            `${detail.direction === "receivable" ? t("mer.finance.receivable") : t("mer.finance.payable")} · ${nameOf(detail.counterpartyId, detail.direction === "receivable" ? "customer" : "supplier")}`}</>} mode="view" entityId={detail?.id} onClose={() => setDetail(null)} footer={<>
          <Button color="light" onClick={() => setDetail(null)}>
            {t("mer.finance.close")}
          </Button>

      </>}>
          {detail && (
            <React.Fragment>
              <Row className="g-3 mb-3">
                {[
                  [t("mer.finance.subtotal2"), fmtVnd(detail.subtotal)],
                  [t("mer.finance.vat2"), fmtVnd(detail.vatAmount)],
                  [t("mer.finance.total"), fmtVnd(detail.total)],
                  [t("mer.finance.paid"), fmtVnd(detail.paidAmount)],
                  [t("mer.finance.outstanding"), fmtVnd(outstandingOf(detail))],
                  [
                    t("mer.finance.dueDate"),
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
                {sourceLabel(detail, t)}
                {docRef(detail) ? ` · ${docRef(detail)}` : ""} ·{" "}
                {t("mer.finance.issued")} {fmtDate(detail.issueDate, locale)}
              </p>
              {outstandingOf(detail) > 0 && detail.status !== "void" && (
                <React.Fragment>
                  <hr />
                  <h6>
                    {detail.direction === "receivable"
                      ? t("mer.finance.collectPayment")
                      : t("mer.finance.makePayment")}
                  </h6>
                  {payError && (
                    <Alert color="danger" className="py-2">
                      {payError}
                    </Alert>
                  )}
                  <Row className="g-2 align-items-end">
                    <Col md={4}>
                      <Label>{t("mer.finance.amount")}</Label>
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
                      <Label>{t("mer.finance.method")}</Label>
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
                          {t("mer.finance.bankTransfer")}
                        </option>
                        <option value="cash">{t("mer.finance.cash")}</option>
                      </Input>
                    </Col>
                    <Col md={3}>
                      <Label>
                        {t("mer.finance.bankReference")}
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
                          t("mer.finance.collect")
                        ) : (
                          t("mer.finance.pay")
                        )}
                      </Button>
                    </Col>
                  </Row>
                </React.Fragment>
              )}
            </React.Fragment>
          )}

      </EntityPage>
    </React.Fragment>
  );
};

// ── Payments ────────────────────────────────────────────────────────────────

const PaymentsView = () => {
  const orgId = useOrgId(finOrgId);
  const { en, t, locale } = useLang();
  const { nameOf } = useParties(orgId);
  const [payments, setPayments] = useState<FinancePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [directionFilter, setDirectionFilter] = useState("");
  const [detail, setDetail] = useState<FinancePayment | null>(null);
  const [detailDocs, setDetailDocs] = useState<FinanceDocument[]>([]);
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});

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
      matchesSearch(q, `${nameOf(p.counterpartyId)} ${p.reference ?? ""}`)
  );

  const openDetail = async (payment: FinancePayment) => {
    setError(null);
    setDetail(payment);
    setDetailDocs([]);
    setPanelErrors({});
    let fresh: FinancePayment;
    try {
      // The payment is the primary record: its reload failure keeps
      // the page-wide error.
      fresh = await getPayment(orgId, payment.id);
      setDetail(fresh);
    } catch (e) {
      setError(errText(e));
      return;
    }
    // Allocated documents are a related panel: one failing document
    // must not hide the payment or silently drop its row details.
    const docs: FinanceDocument[] = [];
    const { errors } = await settlePanelLoads(
      fresh.allocations.map((a, i) => ({
        key: `document-${i}`,
        load: () => getDocument(orgId, a.documentId),
        apply: (doc: FinanceDocument) => docs.push(doc),
      }))
    );
    setDetailDocs(docs);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      setPanelErrors({ documents: errText(firstError) });
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<FinancePayment>
        title={t("mer.finance.paymentsAllocations")}
        rows={pageRows}
        rowKey={p => p.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.finance.searchPartyReference")}
        emptyTitle={t("mer.finance.noPaymentsYet")}
        emptyHint={t("mer.finance.collectAReceivableOrPayAPayableTo")}
        onRowClick={p => void openDetail(p)}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 170 }}
            value={directionFilter}
            onChange={e => setDirectionFilter(e.target.value)}
            aria-label={t("mer.finance.filterByDirection")}
          >
            <option value="">{t("mer.finance.inAndOut")}</option>
            <option value="in">{t("mer.finance.moneyIn")}</option>
            <option value="out">{t("mer.finance.moneyOut")}</option>
          </Input>
        }
        columns={[
          {
            key: "time",
            header: t("mer.finance.time"),
            render: p => fmtTime(p.createdAt),
          },
          {
            key: "direction",
            header: t("mer.finance.direction2"),
            render: p => (
              <StatusBadge color={p.direction === "in" ? "success" : "warning"}>
                {p.direction === "in" ? t("mer.finance.in") : t("mer.finance.out")}
              </StatusBadge>
            ),
          },
          {
            key: "party",
            header: t("mer.finance.party"),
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
            header: t("mer.finance.method"),
            render: p =>
              p.method === "cash"
                ? t("mer.finance.cash")
                : t("mer.finance.bankTransfer"),
          },
          {
            key: "amount",
            header: t("mer.finance.amount2"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: p => fmtVnd(p.amount),
          },
          {
            key: "allocations",
            header: t("mer.finance.allocations"),
            render: p =>
              `${fmtNum(p.allocations.length)} ${t("mer.finance.documentS")}`,
          },
          {
            key: "reference",
            header: t("mer.finance.reference"),
            render: p => p.reference ?? "—",
          },
          {
            key: "actions",
            header: "",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.finance.viewDetail"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(p),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <EntityPage isOpen={detail !== null} title={<>{detail &&
            `${detail.direction === "in" ? t("mer.finance.receipt") : t("mer.finance.payment")} · ${fmtVnd(detail.amount)}`}</>} mode="view" entityId={detail?.id} onClose={() => setDetail(null)} footer={<>
          <Button color="light" onClick={() => setDetail(null)}>
            {t("mer.finance.close")}
          </Button>

      </>}>
          {detail && (
            <React.Fragment>
              <p className="text-muted mb-3">
                {nameOf(
                  detail.counterpartyId,
                  detail.direction === "in" ? "customer" : "supplier"
                )}{" "}
                ·{" "}
                {detail.method === "cash"
                  ? t("mer.finance.cash")
                  : t("mer.finance.bankTransfer")}{" "}
                · {fmtTime(detail.createdAt)}
                {detail.reference ? ` · ${detail.reference}` : ""}
              </p>
              <h6>{t("mer.finance.allocatedToDocuments")}</h6>
              <PanelErrorNotice
                error={panelErrors.documents ?? null}
                onRetry={() => void openDetail(detail)}
              />
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead className="table-light text-muted">
                    <tr>
                      <th>{t("mer.finance.document")}</th>
                      <th>{t("mer.finance.due2")}</th>
                      <th className="text-end">
                        {t("mer.finance.allocated")}
                      </th>
                      <th className="text-end">
                        {t("mer.finance.outstandingAfter")}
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
                              ? `${sourceLabel(doc, t)}${docRef(doc) ? ` · ${docRef(doc)}` : ""}`
                              : t("mer.finance.financeDocument")}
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

      </EntityPage>
    </React.Fragment>
  );
};

// ── Aging report ────────────────────────────────────────────────────────────

const BUCKET_LABEL: Record<string, string> = {
  current: "mer.finance.current",
  "1-30": "mer.finance.130DaysOverdue",
  "31-60": "mer.finance.3160DaysOverdue",
  "61-90": "mer.finance.6190DaysOverdue",
  "90+": "mer.finance.over90DaysOverdue",
};

const AgingView = () => {
  const orgId = useOrgId(finOrgId);
  const { en, t, locale } = useLang();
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
    matchesSearch(q, `${nameOf(d.counterpartyId)} ${BUCKET_LABEL[d.bucket] ? t(BUCKET_LABEL[d.bucket]) : ""}`)
  );

  const chart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        colors: ["#2e7d4f", "#c2410c"],
        xaxis: {
          categories: AGING_BUCKETS.map(b => t(BUCKET_LABEL[b])),
        },
        yaxis: {
          labels: {
            formatter: (v: number) =>
              Math.abs(v) >= 1_000_000
                ? `${formatDecimalTrim((v / 1_000_000), locale)} ${t("mer.finance.millionSuffix")}`
                : formatDecimalTrim(v, locale),
          },
        },
        legend: { position: "bottom" as const },
        grid: { strokeDashArray: 3 },
        tooltip: { y: { formatter: (v: number) => fmtVnd(v) } },
      },
      series: [
        {
          name: t("mer.finance.receivables"),
          data: AGING_BUCKETS.map(b => report?.receivables[b] ?? 0),
        },
        {
          name: t("mer.finance.payables"),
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
            label: t("mer.finance.receivablesOutstanding"),
            value: report?.receivables.total,
            icon: "ri-hand-coin-line",
          },
          {
            label: t("mer.finance.payablesOutstanding"),
            value: report?.payables.total,
            icon: "ri-wallet-3-line",
          },
          {
            label: t("mer.finance.openDocuments"),
            value: undefined,
            icon: "ri-file-list-3-line",
            text: fmtNum(docs.length),
          },
        ].map(kpi => (
          <Col xl={4} md={6} sm={6} key={kpi.label} className="d-flex">
            <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
              <CardBody>
                <div className="d-flex align-items-center">
                  <div className="flex-grow-1">
                    <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={kpi.label}>
                      {kpi.label}
                    </p>
                  </div>
                  <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
                    <span className="avatar-title bg-primary-subtle text-primary rounded fs-4">
                      <i className={kpi.icon}></i>
                    </span>
                  </div>
                </div>
                <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                  {loading ? (
                    <Spinner size="sm" />
                  ) : (
                    (kpi.text ?? fmtVnd(kpi.value))
                  )}
                </h4>
                <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
      <Card>
        <CardBody>
          <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
            <h5 className="card-title mb-0 flex-grow-1">
              {t("mer.finance.agingReport")}
            </h5>
            <Label className="mb-0">{t("mer.finance.asOf")}</Label>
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
              {t("mer.finance.noOpenBalancesAtThisDate")}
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
        title={t("mer.finance.openDocumentDetail")}
        rows={pageRows}
        rowKey={d => d.documentId}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.finance.searchPartyAgingBucket")}
        emptyTitle={t("mer.finance.noOutstandingDocuments")}
        columns={[
          {
            key: "party",
            header: t("mer.finance.party"),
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
            header: t("mer.finance.type"),
            render: d => (
              <StatusBadge
                color={d.direction === "receivable" ? "success" : "warning"}
              >
                {d.direction === "receivable"
                  ? t("mer.finance.receivable")
                  : t("mer.finance.payable")}
              </StatusBadge>
            ),
          },
          {
            key: "due",
            header: t("mer.finance.dueDate"),
            render: d => fmtDate(d.dueDate, locale),
          },
          {
            key: "bucket",
            header: t("mer.finance.agingBucket"),
            render: d => (
              <StatusBadge
                color={d.bucket === "current" ? "success" : "danger"}
              >
                {BUCKET_LABEL[d.bucket] ? t(BUCKET_LABEL[d.bucket]) : enumLabel(t, d.bucket)}
              </StatusBadge>
            ),
          },
          {
            key: "outstanding",
            header: t("mer.finance.outstanding"),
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
  const { t, locale } = useLang();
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
      matchesSearch(q, `${l.reference ?? ""} ${l.description ?? ""}`)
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
      t("mer.finance.statementLinesImported")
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
    `${p.direction === "in" ? t("mer.finance.in2") : t("mer.finance.out2")} ${fmtVnd(p.amount)} · ${nameOf(p.counterpartyId)} · ${fmtDate(p.createdAt, locale)}${p.reference ? ` · ${p.reference}` : ""}`;

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<BankStatementLine>
        title={`${t("mer.finance.bankReconciliation")}${unmatched ? ` · ${fmtNum(unmatched)} ${t("mer.finance.unmatched")}` : ""}`}
        rows={pageRows}
        rowKey={l => l.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.finance.searchReferenceDescription")}
        onAdd={() => setImportOpen(true)}
        addLabel={t("mer.finance.importStatement")}
        emptyTitle={t("mer.finance.noStatementLinesYet")}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 170 }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label={t("mer.finance.filterByStatus")}
            >
              <option value="">{t("mer.finance.all")}</option>
              <option value="unmatched">{t("mer.finance.unmatched2")}</option>
              <option value="matched">{t("mer.finance.matched")}</option>
            </Input>
            <Button
              color="light"
              size="sm"
              disabled={busy || unmatched === 0}
              onClick={() =>
                void act(
                  () => autoMatchStatement(orgId),
                  t("mer.finance.autoMatchCompleted")
                )
              }
            >
              <i className="ri-magic-line align-bottom me-1"></i>
              {t("mer.finance.autoMatch")}
            </Button>
          </React.Fragment>
        }
        columns={[
          {
            key: "date",
            header: t("mer.finance.date"),
            render: l => fmtDate(l.date, locale),
          },
          {
            key: "amount",
            header: t("mer.finance.amount2"),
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
            header: t("mer.finance.reference"),
            render: l => l.reference ?? "—",
          },
          {
            key: "description",
            header: t("mer.finance.description"),
            render: l => l.description ?? "—",
          },
          {
            key: "status",
            header: t("mer.finance.status"),
            render: l => (
              <StatusBadge
                color={l.status === "matched" ? "success" : "warning"}
              >
                {l.status === "matched"
                  ? t("mer.finance.matched")
                  : t("mer.finance.unmatched2")}
              </StatusBadge>
            ),
          },
          {
            key: "match",
            header: t("mer.finance.matchToPayment"),
            render: l =>
              l.status === "matched" ? (
                <span className="text-muted fs-13">
                  {t("mer.finance.matchedToAPayment")}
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
                      {t("mer.finance.choosePayment")}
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
                        t("mer.finance.statementLineMatched")
                      )
                    }
                  >
                    {t("mer.finance.match")}
                  </Button>
                </div>
              ),
          },
        ]}
      />
      <EntityPage isOpen={importOpen} title={<>{t("mer.finance.importBankStatementLines")}</>} mode="new" onClose={() => setImportOpen(false)} footer={<>
          <Button
            color="light"
            onClick={() => setImportOpen(false)}
            disabled={busy}
          >
            {t("mer.finance.cancel")}
          </Button>
          <Button
            color="primary"
            disabled={busy || !drafts.every(draftValid)}
            onClick={() => void importLines()}
          >
            {busy ? <Spinner size="sm" /> : t("mer.finance.import")}
          </Button>

      </>}>
          <p className="text-muted">
            {t("mer.finance.positiveAmountsAreMoneyInNegativeAmountsAre")}
          </p>
          <div className="table-responsive">
            <Table className="align-middle mb-2">
              <thead className="table-light text-muted">
                <tr>
                  <th>{t("mer.finance.date")}</th>
                  <th>{t("mer.finance.amount")}</th>
                  <th>{t("mer.finance.reference")}</th>
                  <th>{t("mer.finance.description")}</th>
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
                        aria-label={t("mer.finance.removeLine")}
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
            {t("mer.finance.addLine")}
          </Button>

      </EntityPage>
    </React.Fragment>
  );
};

// ── Installments ────────────────────────────────────────────────────────────

const INSTALLMENT_STATUS: Record<string, [string, CrudBadgeColor]> = {
  "pending-approval": ["mer.finance.pendingApproval", "warning"],
  active: ["mer.finance.active3", "info"],
  completed: ["mer.finance.completed", "success"],
  defaulted: ["mer.finance.defaulted", "danger"],
  cancelled: ["mer.finance.cancelled", "secondary"],
};
const PERIOD_STATUS: Record<string, [string, CrudBadgeColor]> = {
  scheduled: ["mer.finance.scheduled", "secondary"],
  "receivable-generated": ["mer.finance.receivableCreated", "info"],
  paid: ["mer.finance.paid", "success"],
};
const INSTALLMENT_SOURCE: Record<string, string> = {
  "finance-company": "mer.finance.financeCompany",
  "credit-card": "mer.finance.creditCard",
  bnpl: "mer.finance.buyNowPayLater",
};

const InstallmentsView = () => {
  const orgId = useOrgId(finOrgId);
  const { en, t, locale } = useLang();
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
      matchesSearch(q, `${c.orderReference} ${c.provider} ${nameOf(c.customerId)}`)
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
        ? t("mer.finance.installmentApproved")
        : action === "reject"
          ? t("mer.finance.installmentRejected")
          : t("mer.finance.installmentCancelled")
    );
  };

  const customerOptions = parties
    .filter(p => p.kind === "customer")
    .map(p => ({ value: p.id, label: p.name }));

  const createFields: CrudField[] = [
    {
      name: "source",
      label: t("mer.finance.installmentSource"),
      type: "select",
      col: 6,
      options: Object.entries(INSTALLMENT_SOURCE).map(([value, label]) => ({
        value,
        label: t(label),
      })),
    },
    {
      name: "provider",
      label: t("mer.finance.financeProvider"),
      required: true,
      col: 6,
    },
    {
      name: "orderReference",
      label: t("mer.finance.orderReference"),
      required: true,
      col: 6,
    },
    {
      name: "customerId",
      label: t("mer.finance.customer"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "", label: t("mer.finance.chooseCustomer") },
        ...customerOptions,
      ],
    },
    {
      name: "goodsAmount",
      label: t("mer.finance.goodsAmount"),
      type: "number",
      required: true,
      min: 1,
      col: 4,
    },
    {
      name: "downPayment",
      label: t("mer.finance.downPayment"),
      type: "number",
      min: 0,
      col: 4,
      validate: (v, values) =>
        Number(v || 0) >= Number(values.goodsAmount || 0) && values.goodsAmount
          ? t("mer.finance.downPaymentMustBeLessThanGoodsAmount")
          : null,
    },
    {
      name: "flatFeePercent",
      label: t("mer.finance.flatFeeFinanced"),
      type: "number",
      min: 0,
      max: 100,
      step: "0.1",
      col: 4,
    },
    {
      name: "termMonths",
      label: t("mer.finance.termMonths"),
      type: "number",
      required: true,
      min: 1,
      max: 60,
      col: 6,
    },
    {
      name: "firstDueDate",
      label: t("mer.finance.firstDueDate"),
      type: "date",
      col: 6,
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<InstallmentContract>
        title={t("mer.finance.installmentsViaFinancePartners")}
        rows={pageRows}
        rowKey={c => c.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.finance.searchOrderCustomerProvider")}
        onAdd={() => setCreateOpen(true)}
        addLabel={t("mer.finance.newInstallment")}
        emptyTitle={t("mer.finance.noInstallmentContractsYet")}
        onRowClick={c => void openDetail(c)}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 190 }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label={t("mer.finance.filterByStatus")}
            >
              <option value="">{t("mer.finance.allStatuses")}</option>
              {Object.entries(INSTALLMENT_STATUS).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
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
                  t("mer.finance.dueInstallmentsGenerated")
                )
              }
            >
              {t("mer.finance.generateDueReceivables")}
            </Button>
            <Button
              color="light"
              size="sm"
              disabled={busy}
              onClick={() =>
                void act(
                  () => syncInstallmentStatuses(orgId),
                  t("mer.finance.installmentStatusesSynced")
                )
              }
            >
              {t("mer.finance.syncStatuses")}
            </Button>
          </React.Fragment>
        }
        columns={[
          {
            key: "order",
            header: t("mer.finance.order"),
            render: c => (
              <React.Fragment>
                <div className="fw-medium">{c.orderReference}</div>
                <div className="text-muted fs-12">
                  {INSTALLMENT_SOURCE[c.source] ? t(INSTALLMENT_SOURCE[c.source]) : enumLabel(t, c.source)} ·{" "}
                  {enumLabel(t, c.provider)}
                </div>
              </React.Fragment>
            ),
          },
          {
            key: "customer",
            header: t("mer.finance.customer"),
            render: c => nameOf(c.customerId),
          },
          {
            key: "financed",
            header: t("mer.finance.financed"),
            className: "text-end",
            headerClassName: "text-end",
            render: c => fmtVnd(c.financedAmount),
          },
          {
            key: "total",
            header: t("mer.finance.totalPayable"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: c => fmtVnd(c.totalPayable),
          },
          {
            key: "term",
            header: t("mer.finance.term"),
            render: c => `${fmtNum(c.termMonths)} ${t("mer.finance.months")}`,
          },
          {
            key: "status",
            header: t("mer.finance.status"),
            render: c => (
              <StatusBadge
                color={INSTALLMENT_STATUS[c.status]?.[1] ?? "secondary"}
              >
                {INSTALLMENT_STATUS[c.status] ? t(INSTALLMENT_STATUS[c.status][0]) : enumLabel(t, c.status)}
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
                    label: t("mer.finance.viewSchedule"),
                    icon: "ri-calendar-line",
                    onClick: () => void openDetail(c),
                  },
                  {
                    label: t("mer.finance.approve"),
                    icon: "ri-check-line",
                    color: "success",
                    hidden: c.status !== "pending-approval",
                    onClick: () =>
                      setConfirm({ action: "approve", contract: c }),
                  },
                  {
                    label: t("mer.finance.reject"),
                    icon: "ri-close-line",
                    color: "danger",
                    hidden: c.status !== "pending-approval",
                    onClick: () =>
                      setConfirm({ action: "reject", contract: c }),
                  },
                  {
                    label: t("mer.finance.cancelContract"),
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
        title={t("mer.finance.createInstallmentContract")}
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
        submitLabel={t("mer.finance.createContract")}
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
            t("mer.finance.installmentContractCreated")
          );
          await load();
        }}
      />
      <EntityPage isOpen={detail !== null} title={<>{detail &&
            `${t("mer.finance.installmentSchedule")} · ${detail.contract.orderReference}`}</>} mode="view" entityId={detail?.contract.id} onClose={() => setDetail(null)} footer={<>
          <Button color="light" onClick={() => setDetail(null)}>
            {t("mer.finance.close")}
          </Button>

      </>}>
          {detail && (
            <React.Fragment>
              <Row className="g-3 mb-3">
                {[
                  [
                    t("mer.finance.customer"),
                    nameOf(detail.contract.customerId),
                  ],
                  [t("mer.finance.provider"), detail.contract.provider],
                  [
                    t("mer.finance.goodsAmount2"),
                    fmtVnd(detail.contract.goodsAmount),
                  ],
                  [
                    t("mer.finance.downPayment2"),
                    fmtVnd(detail.contract.downPayment),
                  ],
                  [
                    t("mer.finance.financeFee"),
                    fmtVnd(detail.contract.feeAmount),
                  ],
                  [
                    t("mer.finance.totalPayable"),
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
                      <th>{t("mer.finance.period")}</th>
                      <th>{t("mer.finance.dueDate2")}</th>
                      <th className="text-end">{t("mer.finance.amount2")}</th>
                      <th>{t("mer.finance.status")}</th>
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
                            color={PERIOD_STATUS[p.status]?.[1] ?? "secondary"}
                          >
                            {PERIOD_STATUS[p.status] ? t(PERIOD_STATUS[p.status][0]) : enumLabel(t, p.status)}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </React.Fragment>
          )}

      </EntityPage>
      <DeleteConfirmModal
        isOpen={confirm !== null}
        title={
          confirm?.action === "approve"
            ? t("mer.finance.approveInstallment")
            : confirm?.action === "reject"
              ? t("mer.finance.rejectInstallment")
              : t("mer.finance.cancelInstallment")
        }
        message={
          confirm
            ? `${confirm.contract.orderReference} · ${nameOf(confirm.contract.customerId)} · ${fmtVnd(confirm.contract.totalPayable)}`
            : ""
        }
        confirmLabel={
          confirm?.action === "approve"
            ? t("mer.finance.approve2")
            : confirm?.action === "reject"
              ? t("mer.finance.reject")
              : t("mer.finance.cancelContract")
        }
        onClose={() => setConfirm(null)}
        onConfirm={decide}
      />
    </React.Fragment>
  );
};

// ── Debt reminders ──────────────────────────────────────────────────────────

const TIER_LABEL: Record<string, string> = {
  "before-due": "mer.finance.beforeDue",
  due: "mer.finance.due",
  overdue: "mer.finance.overdue",
};
const CHANNEL_LABEL: Record<string, string> = {
  email: "mer.finance.email",
  sms: "mer.finance.sms",
  zalo: "mer.finance.zalo",
  internal: "mer.finance.internalTask",
};

const DebtRemindersView = () => {
  const orgId = useOrgId(finOrgId);
  const { en, t } = useLang();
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
    matchesSearch(q, `${nameOf(e.counterpartyId)} ${TIER_LABEL[e.tier] ? t(TIER_LABEL[e.tier]) : ""} ${e.renderedMessage}`)
  );
  const rulePaged = usePaged(sessionRules, ruleSearch, (r, q) =>
    matchesSearch(q, `${TIER_LABEL[r.tier] ? t(TIER_LABEL[r.tier]) : ""} ${CHANNEL_LABEL[r.channel] ? t(CHANNEL_LABEL[r.channel]) : ""} ${r.template}`)
  );

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await runDebtReminders(orgId, {
        asOf: runAsOf ? Date.parse(runAsOf) : undefined,
      });
      notifySuccess(
        t("mer.finance.debtRemindersRun")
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
      label: t("mer.finance.direction"),
      type: "select",
      col: 6,
      options: [
        { value: "receivable", label: t("mer.finance.receivable") },
        { value: "payable", label: t("mer.finance.payable") },
      ],
    },
    {
      name: "tier",
      label: t("mer.finance.reminderTier"),
      type: "select",
      col: 6,
      options: Object.entries(TIER_LABEL).map(([value, label]) => ({
        value,
        label: t(label),
      })),
    },
    {
      name: "offsetDays",
      label: t("mer.finance.offsetDaysFromDueDate"),
      type: "number",
      min: 0,
      max: 365,
      col: 6,
      helpText: t("mer.finance.beforeDueDaysEarlyOverdueDaysAfterDue"),
    },
    {
      name: "channel",
      label: t("mer.finance.channel"),
      type: "select",
      col: 6,
      options: Object.entries(CHANNEL_LABEL).map(([value, label]) => ({
        value,
        label: t(label),
      })),
    },
    {
      name: "template",
      label: t("mer.finance.messageTemplate"),
      type: "textarea",
      required: true,
      placeholder: t("mer.finance.dearCustomerYourBalanceIsDueSoon"),
    },
    {
      name: "active",
      label: t("mer.finance.reminderTierActive"),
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
                {t("mer.finance.runDebtReminders")}
              </h5>
              <p className="text-muted mb-0">
                {t("mer.finance.sendRemindersForDocumentsReachingAConfiguredTier")}
              </p>
            </Col>
            <Col md={3}>
              <Label>
                {t("mer.finance.asOfBlankToday")}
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
                  t("mer.finance.runReminders")
                )}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>
      <CrudDataTable<DebtReminderRule>
        title={t("mer.finance.reminderTiersSavedThisSession")}
        rows={rulePaged.pageRows}
        rowKey={r => r.id}
        total={rulePaged.filtered.length}
        page={rulePaged.page}
        pageSize={PAGE_SIZE}
        onPageChange={rulePaged.setPage}
        searchValue={ruleSearch}
        onSearchChange={setRuleSearch}
        searchPlaceholder={t("mer.finance.searchTierChannelTemplate")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.finance.addUpdateTier")}
        emptyTitle={t("mer.finance.noReminderTiersSavedThisSession")}
        columns={[
          {
            key: "direction",
            header: t("mer.finance.direction2"),
            render: r =>
              r.direction === "receivable"
                ? t("mer.finance.receivable")
                : t("mer.finance.payable"),
          },
          {
            key: "tier",
            header: t("mer.finance.tier"),
            render: r => (
              <span className="fw-medium">
                {TIER_LABEL[r.tier] ? t(TIER_LABEL[r.tier]) : enumLabel(t, r.tier)}
              </span>
            ),
          },
          {
            key: "offset",
            header: t("mer.finance.offsetDays"),
            render: r => fmtNum(r.offsetDays),
          },
          {
            key: "channel",
            header: t("mer.finance.channel2"),
            render: r => CHANNEL_LABEL[r.channel] ? t(CHANNEL_LABEL[r.channel]) : enumLabel(t, r.channel),
          },
          {
            key: "template",
            header: t("mer.finance.template"),
            render: r => <span className="fs-13">{r.template}</span>,
          },
          {
            key: "active",
            header: t("mer.finance.status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? t("mer.finance.active") : t("mer.finance.off")}
              </StatusBadge>
            ),
          },
        ]}
      />
      <CrudDataTable<DebtReminderLog>
        title={t("mer.finance.reminderLog")}
        rows={logPaged.pageRows}
        rowKey={e => e.id}
        loading={loading}
        total={logPaged.filtered.length}
        page={logPaged.page}
        pageSize={PAGE_SIZE}
        onPageChange={logPaged.setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.finance.searchPartySentMessage")}
        emptyTitle={t("mer.finance.noRemindersSentYet")}
        columns={[
          {
            key: "sent",
            header: t("mer.finance.sentAt"),
            render: e => fmtTime(e.sentAt),
          },
          {
            key: "party",
            header: t("mer.finance.party"),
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
            header: t("mer.finance.tier"),
            render: e => TIER_LABEL[e.tier] ? t(TIER_LABEL[e.tier]) : enumLabel(t, e.tier),
          },
          {
            key: "channel",
            header: t("mer.finance.channel2"),
            render: e => CHANNEL_LABEL[e.channel] ? t(CHANNEL_LABEL[e.channel]) : enumLabel(t, e.channel),
          },
          {
            key: "outstanding",
            header: t("mer.finance.outstanding2"),
            className: "text-end",
            headerClassName: "text-end",
            render: e => fmtVnd(e.outstanding),
          },
          {
            key: "message",
            header: t("mer.finance.message"),
            render: e => <span className="fs-13">{e.renderedMessage}</span>,
          },
          {
            key: "status",
            header: t("mer.finance.result"),
            render: e => (
              <StatusBadge color={e.status === "sent" ? "success" : "danger"}>
                {e.status === "sent"
                  ? t("mer.finance.sent")
                  : t("mer.finance.failed")}
              </StatusBadge>
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.finance.addUpdateReminderTier")}
        fields={ruleFields}
        initialValues={{
          direction: "receivable",
          tier: "before-due",
          offsetDays: "3",
          channel: "zalo",
          template: "",
          active: true,
        }}
        submitLabel={t("mer.finance.saveTier")}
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
          notifySuccess(t("mer.finance.reminderTierSaved"));
        }}
      />
    </React.Fragment>
  );
};

// ── Agency bill collection ──────────────────────────────────────────────────

const AgencyPartnersView = () => {
  const orgId = useOrgId(finOrgId);
  const { t, locale } = useLang();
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
    (p, q) => matchesSearch(q, `${p.code} ${p.name}`)
  );

  const fields: CrudField[] = [
    {
      name: "code",
      label: t("mer.finance.partnerCode"),
      required: true,
      col: 4,
      disabled: editing !== null,
      pattern: /^[A-Za-z0-9_-]{2,30}$/,
      patternMessage: t("mer.finance.codeUsesLettersDigitsDashUnderscore230"),
      validate: v =>
        !editing && partners.some(p => p.code.toLowerCase() === v.toLowerCase())
          ? t("mer.finance.thisPartnerCodeAlreadyExists")
          : null,
    },
    {
      name: "name",
      label: t("mer.finance.partnerName"),
      required: true,
      col: 8,
    },
    {
      name: "commissionPercent",
      label: t("mer.finance.commissionCollected"),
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
            label: t("mer.finance.partnershipStatus"),
            type: "select" as const,
            col: 6,
            options: [
              { value: "active", label: t("mer.finance.active2") },
              { value: "inactive", label: t("mer.finance.inactive") },
            ],
          },
        ]
      : []),
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<AgencyPartner>
        title={t("mer.finance.agencyCollectionPartners")}
        rows={pageRows}
        rowKey={p => p.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.finance.searchCodePartnerName")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.finance.addPartner")}
        emptyTitle={t("mer.finance.noAgencyPartnersYet")}
        onRowClick={p => {
          setEditing(p);
          setFormOpen(true);
        }}
        columns={[
          {
            key: "code",
            header: t("mer.finance.code"),
            render: p => (
              <span className="fw-medium font-monospace">{p.code}</span>
            ),
          },
          {
            key: "name",
            header: t("mer.finance.partnerName"),
            render: p => p.name,
          },
          {
            key: "commission",
            header: t("mer.finance.commission"),
            className: "text-end",
            headerClassName: "text-end",
            render: p => `${formatDecimalTrim(p.commissionPercent, locale)}%`,
          },
          {
            key: "status",
            header: t("mer.finance.status"),
            render: p => (
              <StatusBadge
                color={p.status === "active" ? "success" : "secondary"}
              >
                {p.status === "active"
                  ? t("mer.finance.active2")
                  : t("mer.finance.inactive")}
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
                    label: t("mer.finance.editPartner"),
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
            ? t("mer.finance.editPartner2", { v0: editing.code })
            : t("mer.finance.addAgencyPartner")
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
            ? t("mer.finance.saveChanges")
            : t("mer.finance.addPartner2")
        }
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          if (editing) {
            await updateAgencyPartner(orgId, editing.id, {
              name: String(values.name),
              commissionPercent: Number(values.commissionPercent) || 0,
              status: values.status as "active" | "inactive",
            });
            notifySuccess(t("mer.finance.partnerUpdated"));
          } else {
            await createAgencyPartner(orgId, {
              code: String(values.code).toUpperCase(),
              name: String(values.name),
              commissionPercent: Number(values.commissionPercent) || 0,
            });
            notifySuccess(t("mer.finance.partnerAdded"));
          }
          await load();
        }}
      />
    </React.Fragment>
  );
};

const AgencyCollectionsView = () => {
  const orgId = useOrgId(finOrgId);
  const { t } = useLang();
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
    t("mer.finance.agencyPartner");
  const { filtered, pageRows, page, setPage } = usePaged(
    collections,
    search,
    (c, q) =>
      matchesSearch(q, `${partnerName(c.partnerId)} ${c.externalReference} ${c.customerReference ?? ""}`)
  );

  const fields: CrudField[] = [
    {
      name: "partnerId",
      label: t("mer.finance.agencyPartner"),
      type: "select",
      required: true,
      col: 12,
      options: [
        { value: "", label: t("mer.finance.choosePartner") },
        ...partners
          .filter(p => p.status === "active")
          .map(p => ({ value: p.id, label: `${p.code} · ${p.name}` })),
      ],
    },
    {
      name: "externalReference",
      label: t("mer.finance.externalBillReference"),
      required: true,
      col: 6,
    },
    {
      name: "customerReference",
      label: t("mer.finance.customerReferenceOnBill"),
      col: 6,
    },
    {
      name: "amount",
      label: t("mer.finance.collectedAmount"),
      type: "number",
      required: true,
      min: 1,
      col: 6,
    },
    {
      name: "method",
      label: t("mer.finance.collectionMethod"),
      type: "select",
      col: 6,
      options: [
        { value: "cash", label: t("mer.finance.cash") },
        { value: "bank-transfer", label: t("mer.finance.bankTransfer") },
      ],
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<AgencyCollection>
        title={t("mer.finance.agencyCollections")}
        rows={pageRows}
        rowKey={c => c.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.finance.searchPartnerBillReference")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.finance.recordCollection")}
        emptyTitle={t("mer.finance.noCollectionsYet")}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 200 }}
              value={partnerFilter}
              onChange={e => setPartnerFilter(e.target.value)}
              aria-label={t("mer.finance.filterByPartner")}
            >
              <option value="">{t("mer.finance.allPartners")}</option>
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
              aria-label={t("mer.finance.filterByStatus")}
            >
              <option value="">{t("mer.finance.allStatuses")}</option>
              <option value="collected">
                {t("mer.finance.collectedPendingSettlement")}
              </option>
              <option value="settled">{t("mer.finance.settled")}</option>
            </Input>
          </React.Fragment>
        }
        columns={[
          {
            key: "time",
            header: t("mer.finance.time"),
            render: c => fmtTime(c.createdAt),
          },
          {
            key: "partner",
            header: t("mer.finance.partner"),
            render: c => (
              <span className="fw-medium">{partnerName(c.partnerId)}</span>
            ),
          },
          {
            key: "bill",
            header: t("mer.finance.externalBill"),
            render: c => c.externalReference,
          },
          {
            key: "customer",
            header: t("mer.finance.customer"),
            render: c => c.customerReference ?? "—",
          },
          {
            key: "amount",
            header: t("mer.finance.collected"),
            className: "text-end",
            headerClassName: "text-end",
            render: c => fmtVnd(c.amount),
          },
          {
            key: "commission",
            header: t("mer.finance.commission"),
            className: "text-end",
            headerClassName: "text-end",
            render: c => fmtVnd(c.commissionAmount),
          },
          {
            key: "payable",
            header: t("mer.finance.payableToIssuer"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: c => fmtVnd(c.payableAmount),
          },
          {
            key: "status",
            header: t("mer.finance.status"),
            render: c => (
              <StatusBadge
                color={c.status === "settled" ? "success" : "warning"}
              >
                {c.status === "settled"
                  ? t("mer.finance.settled")
                  : t("mer.finance.pendingSettlement")}
              </StatusBadge>
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.finance.recordAgencyCollection")}
        fields={fields}
        initialValues={{
          partnerId: "",
          externalReference: "",
          customerReference: "",
          amount: "",
          method: "cash",
        }}
        submitLabel={t("mer.finance.recordCollection")}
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
            t("mer.finance.collectionRecordedCommissionPayable", { v0: fmtVnd(created.commissionAmount), v1: fmtVnd(created.payableAmount) })
          );
          await load();
        }}
      />
    </React.Fragment>
  );
};

const AgencySettlementsView = () => {
  const orgId = useOrgId(finOrgId);
  const { t } = useLang();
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
    t("mer.finance.agencyPartner");
  const { filtered, pageRows, page, setPage } = usePaged(runs, search, (r, q) =>
    matchesSearch(q, partnerName(r.partnerId))
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable<AgencySettlementRun>
        title={t("mer.finance.agencySettlementRuns")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.finance.searchPartner")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.finance.runSettlement")}
        emptyTitle={t("mer.finance.noSettlementRunsYet")}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 200 }}
            value={partnerFilter}
            onChange={e => setPartnerFilter(e.target.value)}
            aria-label={t("mer.finance.filterByPartner")}
          >
            <option value="">{t("mer.finance.allPartners")}</option>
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
            header: t("mer.finance.time"),
            render: r => fmtTime(r.createdAt),
          },
          {
            key: "partner",
            header: t("mer.finance.partner"),
            render: r => (
              <span className="fw-medium">{partnerName(r.partnerId)}</span>
            ),
          },
          {
            key: "count",
            header: t("mer.finance.collections"),
            render: r => fmtNum(r.collectionCount),
          },
          {
            key: "collected",
            header: t("mer.finance.totalCollected"),
            className: "text-end",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalCollected),
          },
          {
            key: "commission",
            header: t("mer.finance.totalCommission"),
            className: "text-end",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalCommission),
          },
          {
            key: "payable",
            header: t("mer.finance.totalPayable"),
            className: "text-end fw-medium",
            headerClassName: "text-end",
            render: r => fmtVnd(r.totalPayable),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("mer.finance.runAgencySettlement")}
        fields={[
          {
            name: "partnerId",
            label: t("mer.finance.agencyPartner"),
            type: "select",
            required: true,
            options: [
              { value: "", label: t("mer.finance.choosePartner") },
              ...partners.map(p => ({
                value: p.id,
                label: `${p.code} · ${p.name}`,
              })),
            ],
            helpText: t("mer.finance.settlementBundlesAllUnsettledCollectionsForThePartner"),
          },
        ]}
        initialValues={{ partnerId: partnerFilter }}
        submitLabel={t("mer.finance.runSettlement")}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const run = await runAgencySettlement(
            orgId,
            String(values.partnerId)
          );
          notifySuccess(
            t("mer.finance.settledCollectionSTotalPayable", { v0: fmtNum(run.collectionCount), v1: fmtVnd(run.totalPayable) })
          );
          await load();
        }}
      />
    </React.Fragment>
  );
};

const FinanceSection = ({ section }: { section: string }) => {
  const orgId = useOrgId(finOrgId);
  const { t } = useLang();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={t("mer.finance.receivablesFinance")}
          pageTitle={t("mer.finance.finance")}
          pageTitleHref="/modules/finance-receivables/receivables"
        />
        <RelatedActions
          actions={[
            { label: t("mer.shared.crmCustomers"), href: "/modules/customer-crm/customers", icon: "ri-user-line" },
            { label: t("mer.shared.orders"), href: "/modules/commerce-orders/orders", icon: "ri-shopping-bag-line" },
            { label: t("mer.shared.inbox"), href: "/modules/mer-platform/inbox", icon: "ri-inbox-line" },
          ]}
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
