"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import type { TFunction } from "i18next";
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
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import TimeSeriesChartCard from "@/components/mer/shared/chart/TimeSeriesChartCard";
import BreakdownChartCard from "@/components/mer/shared/chart/BreakdownChartCard";
import { BulkActionPage } from "@/components/mer/shared/BulkActionPage";
import {
  ExportPage,
  ImportPage,
} from "@/components/mer/shared/ImportExportPage";
import { EntityHistory } from "@/components/mer/shared/EntityHistory";
import {
  CrudToastContainer,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import type { PageResult } from "@/lib/mer/api";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";
import {
  adjustPoints,
  assignSegment,
  configureChain,
  createCustomer,
  deleteCustomer,
  createSegment,
  createWinbackCampaign,
  crmOrgId,
  getBenefits,
  getChain,
  getChainSettlement,
  getClv,
  getLeadBreakdown,
  getLeadTimeSeries,
  getCustomer,
  getPointsBalance,
  listChainTransfers,
  listCrmLeads,
  listCustomers,
  listPointTransactions,
  listPurchases,
  listSegments,
  listWinbackCampaigns,
  listWinbackOutreaches,
  mergeCustomers,
  runWinbackCampaign,
  updateCrmLead,
  updateCustomer,
  type ChainConfig,
  type ChainSettlement,
  type ChainTransfer,
  type CrmLead,
  type CrmLeadStatus,
  type Customer,
  type CustomerBenefits,
  type CustomerClv,
  type CustomerSegment,
  type MembershipTier,
  type PointTransaction,
  type PointsBalance,
  type PurchaseRecord,
  type WinbackCampaign,
  type WinbackChannel,
  type WinbackOutreach,
} from "@/lib/mer/crm";
import {
  ErrorNotice,
  PanelErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
  RelatedActions,
  WriteButton,
} from "@/components/mer/shared";

// ─────────────────────────────────────────────────────────────────────────────
// customer-crm screens (frontend Phase 2, FE-08). One dispatcher per
// module, one component per submenu — the catalog-inventory pattern.
// The customer detail is the module's workbench: master record, points
// ledger (lots + transactions, GAP-06), tiers & benefits (GAP-05),
// purchase history and CLV (CRM-CLV-01) in one place.
// ─────────────────────────────────────────────────────────────────────────────

const tierLabels = (t: TFunction): Record<MembershipTier, string> => ({
  standard: t("mer.crm.standard"),
  silver: t("mer.crm.silver"),
  gold: t("mer.crm.gold"),
  platinum: t("mer.crm.platinum"),
});

const TIER_COLORS: Record<MembershipTier, string> = {
  standard: "secondary",
  silver: "info",
  gold: "warning",
  platinum: "dark",
};

function TierBadge({ tier }: { tier: MembershipTier }) {
  const { t } = useTranslation();
  return <Badge color={TIER_COLORS[tier]}>{tierLabels(t)[tier]}</Badge>;
}

const txLabels = (t: TFunction): Record<string, string> => ({
  earn: t("mer.crm.earn"),
  spend: t("mer.crm.spend"),
  expire: t("mer.crm.expire"),
  adjust: t("mer.crm.adjust"),
});

// ── Customer detail (loaded when a row is selected) ────────────────────────
function CustomerDetail({ customerId }: { customerId: string }) {
  const { t } = useTranslation();
  const orgId = useOrgId(crmOrgId);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [benefits, setBenefits] = useState<CustomerBenefits | null>(null);
  const [clv, setClv] = useState<CustomerClv | null>(null);
  const [points, setPoints] = useState<PointsBalance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txPage, setTxPage] = useState(1);
  const [txs, setTxs] = useState<PageResult<PointTransaction> | null>(null);
  const [purPage, setPurPage] = useState(1);
  const [purchases, setPurchases] = useState<PageResult<PurchaseRecord> | null>(
    null
  );
  const [adjPoints, setAdjPoints] = useState("");
  const [adjRef, setAdjRef] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [panelErrors, setPanelErrors] = useState<Record<string,string>>({});

  const loadCore = useCallback(() => {
    setError(null);
    void settlePanelLoads([
      { key: "customer", load: () => getCustomer(orgId, customerId), apply: setCustomer },
      { key: "benefits", load: () => getBenefits(orgId, customerId), apply: setBenefits },
      { key: "clv", load: () => getClv(orgId, customerId), apply: setClv },
      { key: "points", load: () => getPointsBalance(orgId, customerId), apply: setPoints },
    ]).then(({errors}) => {
      const texts = panelErrorTexts(errors, e => errText(e, t("mer.crm.couldNotLoadCustomerDetails")));
      if (texts.customer) setError(texts.customer);
      const {customer: _c, ...rest} = texts; setPanelErrors(rest);
    });
  }, [orgId, customerId, t]);

  useEffect(loadCore, [loadCore]);

  useEffect(() => {
    listPointTransactions(orgId, customerId, txPage, 10)
      .then(setTxs)
      .catch(() => setTxs(null));
  }, [orgId, customerId, txPage]);

  useEffect(() => {
    listPurchases(orgId, customerId, purPage, 10)
      .then(setPurchases)
      .catch(() => setPurchases(null));
  }, [orgId, customerId, purPage]);

  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adjustPoints(orgId, customerId, {
        points: Number(adjPoints),
        reference: adjRef,
        reason: adjReason || undefined,
      });
      setNotice(t("mer.crm.pointAdjustmentRecordedInTheLedgerGap"));
      setAdjPoints("");
      setAdjRef("");
      setAdjReason("");
      loadCore();
      setTxPage(1);
      listPointTransactions(orgId, customerId, 1, 10).then(setTxs);
    } catch (err) {
      setError(errText(err, t("mer.crm.couldNotAdjustPoints")));
    } finally {
      setBusy(false);
    }
  };

  if (!customer) {
    return (
      <Card>
        <CardBody>
          <ErrorNotice error={error} />
          <span className="text-muted">
            {t("mer.crm.loadingCustomerDetails")}
          </span>
        </CardBody>
      </Card>
    );
  }

  return (
    <React.Fragment>
      <SuccessNotice message={notice} />
      <ErrorNotice error={error} />
      {Object.entries(panelErrors).map(([key,message]) => <PanelErrorNotice key={key} error={message} onRetry={loadCore} />)}
      <Row className="g-3 mb-3">
        <Col lg={4} className="d-flex">
          <Card className="h-100 w-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">{customer.name}</h5>
              <Table responsive className="table-sm mb-0">
                <tbody>
                  <tr>
                    <td className="text-muted">{t("mer.crm.type")}</td>
                    <td>
                      {customer.type === "business"
                        ? t("mer.crm.business")
                        : t("mer.crm.individual")}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-muted">{t("mer.crm.phone")}</td>
                    <td>{customer.phone || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">Email</td>
                    <td>{customer.email || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">{t("mer.crm.taxCode")}</td>
                    <td>{customer.taxCode || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">{t("mer.crm.address")}</td>
                    <td>{customer.address || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">{t("mer.crm.dateOfBirth")}</td>
                    <td>{customer.birthDate || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">{t("mer.crm.status")}</td>
                    <td>
                      <Badge
                        color={
                          customer.status === "active" ? "success" : "secondary"
                        }
                      >
                        {customer.status === "active"
                          ? t("mer.crm.active")
                          : t("mer.crm.merged")}
                      </Badge>
                    </td>
                  </tr>
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col lg={4} className="d-flex">
          <Card className="h-100 w-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.crm.tierBenefitsGap05")}
              </h5>
              {benefits ? (
                <Table responsive className="table-sm mb-0">
                  <tbody>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.tierByPoints")}
                      </td>
                      <td>
                        <TierBadge tier={benefits.pointsTier} />
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">{t("mer.crm.tierBySpend")}</td>
                      <td>
                        <TierBadge tier={benefits.spendTier} />
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.effectiveTier")}
                      </td>
                      <td>
                        <TierBadge tier={benefits.effectiveTier} />
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.spendThisYear")}
                      </td>
                      <td>{fmtVnd(benefits.spendCurrentYear)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.spendLastYear")}
                      </td>
                      <td>{fmtVnd(benefits.spendPreviousYear)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.categoryDiscount")}
                      </td>
                      <td>
                        {Object.entries(benefits.discountPercentByCategory)
                          .map(([cat, pct]) => `${cat}: ${pct}%`)
                          .join(" · ")}
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.birthdayVoucher")}
                      </td>
                      <td>
                        {benefits.birthdayVoucherEligible
                          ? benefits.birthdayVoucherClaimedThisYear
                            ? t("mer.crm.receivedThisYear")
                            : t("mer.crm.eligible")
                          : t("mer.crm.notEligible")}
                      </td>
                    </tr>
                  </tbody>
                </Table>
              ) : (
                <span className="text-muted">—</span>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg={4} className="d-flex">
          <Card className="h-100 w-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.crm.customerLifetimeValueClv")}
              </h5>
              {clv ? (
                <Table responsive className="table-sm mb-0">
                  <tbody>
                    <tr>
                      <td className="text-muted">CLV</td>
                      <td className="fw-semibold">{fmtVnd(clv.clv)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">{t("mer.crm.netSpent")}</td>
                      <td>{fmtVnd(clv.historicalValue)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.ordersReturns")}
                      </td>
                      <td>
                        {clv.orderCount} / {clv.returnCount}
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.avgOrderValue")}
                      </td>
                      <td>{fmtVnd(clv.averageOrderValue)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.n12MonthProjection")}
                      </td>
                      <td>{fmtVnd(clv.projectedNext12MonthsValue)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">
                        {t("mer.crm.retentionFactor")}
                      </td>
                      <td>{clv.retentionFactor}</td>
                    </tr>
                  </tbody>
                </Table>
              ) : (
                <span className="text-muted">—</span>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.crm.pointsLedgerGap06")}</h5>
          {points && (
            <p className="mb-3">
              {t("mer.crm.pointsBalance", {
                v1: fmtNum(points.balance),
                v2: fmtNum(points.spendable),
                v3: fmtNum(points.expiredPending),
                v4: points.pointsToVnd,
              })}
            </p>
          )}
          <Row>
            <Col lg={7}>
              <h6>{t("mer.crm.pointLots")}</h6>
              <Table responsive className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.crm.reference")}</th>
                    <th className="text-end">{t("mer.crm.granted")}</th>
                    <th className="text-end">{t("mer.crm.remaining")}</th>
                    <th>{t("mer.crm.expire")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(points?.lots ?? []).map(lot => (
                    <tr key={lot.id}>
                      <td>
                        <code>{lot.reference}</code>
                      </td>
                      <td className="text-end">{fmtNum(lot.pointsGranted)}</td>
                      <td className="text-end">
                        {fmtNum(lot.pointsRemaining)}
                      </td>
                      <td>{fmtTime(lot.expiresAt)}</td>
                    </tr>
                  ))}
                  {(points?.lots ?? []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-muted">
                        {t("mer.crm.noPointLotsYet")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Col>
            <Col lg={5}>
              <h6>{t("mer.crm.manualPointAdjustment")}</h6>
              <Form onSubmit={submitAdjust}>
                <Row>
                  <Col md={4}>
                    <FormGroup>
                      <Label>{t("mer.crm.points")}</Label>
                      <Input
                        type="number"
                        value={adjPoints}
                        onChange={e => setAdjPoints(e.target.value)}
                        required
                      />
                    </FormGroup>
                  </Col>
                  <Col md={8}>
                    <FormGroup>
                      <Label>{t("mer.crm.referenceIdempotency")}</Label>
                      <Input
                        value={adjRef}
                        onChange={e => setAdjRef(e.target.value)}
                        placeholder="VD: CSKH-2025-001"
                        required
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>{t("mer.crm.reason")}</Label>
                  <Input
                    value={adjReason}
                    onChange={e => setAdjReason(e.target.value)}
                  />
                </FormGroup>
                <WriteButton color="primary" type="submit" disabled={busy} size="sm">
                  {busy ? <Spinner size="sm" /> : t("mer.crm.recordAdjustment")}
                </WriteButton>
              </Form>
            </Col>
          </Row>
          <h6 className="mt-4">{t("mer.crm.pointTransactions")}</h6>
          <Table responsive className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.crm.time")}</th>
                <th>{t("mer.crm.type")}</th>
                <th className="text-end">{t("mer.crm.points2")}</th>
                <th>{t("mer.crm.reference")}</th>
                <th>{t("mer.crm.reason")}</th>
              </tr>
            </thead>
            <tbody>
              {(txs?.items ?? []).map(tx => (
                <tr key={tx.id}>
                  <td>{fmtTime(tx.createdAt)}</td>
                  <td>{txLabels(t)[tx.type] || tx.type}</td>
                  <td className="text-end">
                    {tx.points > 0 ? `+${tx.points}` : tx.points}
                  </td>
                  <td>
                    <code>{tx.reference}</code>
                  </td>
                  <td>{tx.reason || "—"}</td>
                </tr>
              ))}
              {(txs?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted">
                    {t("mer.crm.noPointTransactionsYet")}
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={txs} onChange={setTxPage} />
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.crm.purchaseHistory")}</h5>
          <Table responsive className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.crm.time")}</th>
                <th>{t("mer.crm.order")}</th>
                <th className="text-end">{t("mer.crm.total")}</th>
                <th className="text-end">{t("mer.crm.pointsEarned")}</th>
              </tr>
            </thead>
            <tbody>
              {(purchases?.items ?? []).map(p => (
                <tr key={p.id}>
                  <td>{fmtTime(p.occurredAt)}</td>
                  <td>
                    <code>{p.orderId}</code>
                  </td>
                  <td className="text-end">{fmtVnd(p.total)}</td>
                  <td className="text-end">{p.pointsEarned}</td>
                </tr>
              ))}
              {(purchases?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted">
                    {t("mer.crm.noPurchaseHistoryYet")}
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={purchases} onChange={setPurPage} />
        </CardBody>
      </Card>

      <EntityHistory orgId={orgId} objectId={customerId} />
    </React.Fragment>
  );
}

// ── Customers (functions) ──────────────────────────────────────────────────
// ── Customers (WS-D: full CRUD via shared Velzon components) ───────────────
const customerFields = (t: TFunction): CrudField[] => [
  {
    name: "type",
    label: t("mer.crm.customerType"),
    type: "select",
    col: 6,
    options: [
      { value: "individual", label: t("mer.crm.individual") },
      { value: "business", label: t("mer.crm.business") },
    ],
  },
  { name: "name", label: t("mer.crm.customerName"), required: true, col: 6 },
  {
    name: "phone",
    label: t("mer.crm.phone"),
    type: "tel",
    col: 6,
    placeholder: "0901 234 567",
    pattern: /^[0-9+\s.()-]{8,15}$/,
    patternMessage: t("mer.crm.phoneNumberFormatIsInvalid"),
  },
  { name: "email", label: "Email", type: "email", col: 6 },
  { name: "taxCode", label: t("mer.crm.taxCode"), col: 6 },
  { name: "birthDate", label: t("mer.crm.dateOfBirth"), type: "date", col: 6 },
  { name: "address", label: t("mer.crm.address"), type: "textarea" },
];

function CustomersSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(crmOrgId);
  const [search, setSearch] = useState("");
  const [segmentId, setSegmentId] = useState("");
  const [segments, setSegments] = useState<CustomerSegment[]>([]);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<Customer> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkSegmentId, setBulkSegmentId] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    listSegments(orgId)
      .then(setSegments)
      .catch(() => setSegments([]));
  }, [orgId]);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listCustomers(
      orgId,
      {
        search: search.trim().replace(/\s+/g, " ") || undefined,
        segmentId: segmentId || undefined,
      },
      page,
      20
    )
      .then(setResult)
      .catch(e =>
        setError(errText(e, t("mer.crm.couldNotLoadTheCustomerList")))
      )
      .finally(() => setLoading(false));
  }, [orgId, search, segmentId, page]);

  useEffect(load, [load]);

  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb
        title={t("mer.crm.customers")}
        pageTitle={t("mer.crm.crmCustomers")}
        pageTitleHref="/modules/customer-crm/customers"
      />
      <RelatedActions
        actions={[
          { label: t("mer.shared.crmLeads"), href: "/modules/customer-crm/leads", icon: "ri-user-search-line" },
          { label: t("mer.shared.inbox"), href: "/modules/mer-platform/inbox", icon: "ri-inbox-line" },
          { label: t("mer.shared.orders"), href: "/modules/commerce-orders/orders", icon: "ri-shopping-bag-line" },
          { label: t("mer.shared.finance"), href: "/modules/finance-receivables/receivables", icon: "ri-money-dollar-circle-line" },
        ]}
      />
      <ErrorNotice error={error} />
      <CrudDataTable<Customer>
        title={t("mer.crm.customerList")}
        rows={result?.items ?? []}
        rowKey={c => c.id}
        loading={loading}
        total={result?.total ?? 0}
        page={page}
        pageSize={20}
        onPageChange={next => {
          setPage(next);
          setSelectedKeys([]);
        }}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
          setSelectedKeys([]);
        }}
        searchPlaceholder={t("mer.crm.searchByNamePhoneEmail")}
        selectable
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        bulkBar={
          <Button
            size="sm"
            color="soft-primary"
            onClick={() => setBulkOpen(true)}
          >
            <i className="ri-stack-line align-bottom me-1"></i>
            {t("mer.adminOps.bulkOpen")}
          </Button>
        }
        toolbar={
          <React.Fragment>
          <Button color="light" onClick={() => setImportOpen(true)}>
            <i className="ri-upload-2-line align-bottom me-1"></i>
            {t("mer.adminOps.importOpen")}
          </Button>
          <Button color="light" onClick={() => setExportOpen(true)}>
            <i className="ri-download-2-line align-bottom me-1"></i>
            {t("mer.adminOps.exportOpen")}
          </Button>
          <Input
            type="select"
            style={{ width: 200 }}
            value={segmentId}
            onChange={e => {
              setSegmentId(e.target.value);
              setPage(1);
            }}
            aria-label={t("mer.crm.filterBySegment")}
          >
            <option value="">{t("mer.crm.allSegments")}</option>
            {segments.map(seg => (
              <option key={seg.id} value={seg.id}>
                {seg.name}
              </option>
            ))}
          </Input>
          </React.Fragment>
        }
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.crm.addCustomer")}
        emptyTitle={t("mer.crm.noCustomersYet")}
        emptyHint={t("mer.crm.addTheFirstCustomerOrChangeThe")}
        selectedKey={selectedId}
        onRowClick={c => setSelectedId(c.id)}
        columns={[
          {
            key: "name",
            header: t("mer.crm.customers"),
            render: c => (
              <React.Fragment>
                <div className="fw-medium">
                  {c.name}
                  {c.isWalkIn && (
                    <Badge color="light" className="text-muted ms-2">
                      {t("mer.crm.retailCustomers")}
                    </Badge>
                  )}
                </div>
                <div className="text-muted fs-12">
                  {c.type === "business"
                    ? t("mer.crm.business")
                    : t("mer.crm.individual")}
                  {c.email ? ` · ${c.email}` : ""}
                </div>
              </React.Fragment>
            ),
          },
          {
            key: "phone",
            header: t("mer.crm.phone"),
            render: c => c.phone || "—",
          },
          {
            key: "tier",
            header: t("mer.crm.tier"),
            render: c => <TierBadge tier={c.tier} />,
          },
          {
            key: "points",
            header: t("mer.crm.points2"),
            headerClassName: "text-end",
            className: "text-end",
            render: c => fmtNum(c.loyaltyPoints),
          },
          {
            key: "spend",
            header: t("mer.crm.n2YearSpend"),
            headerClassName: "text-end",
            className: "text-end",
            render: c => fmtVnd(c.spendCurrentYear + c.spendPreviousYear),
          },
          {
            key: "status",
            header: t("mer.crm.status"),
            render: c => (
              <StatusBadge
                color={c.status === "active" ? "success" : "secondary"}
              >
                {c.status === "active"
                  ? t("mer.crm.active")
                  : c.status === "merged"
                    ? t("mer.crm.merged")
                    : t("mer.crm.archived")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: t("mer.crm.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.crm.details"),
                    icon: "ri-eye-line",
                    onClick: () => setSelectedId(c.id),
                  },
                  {
                    label: t("mer.crm.edit"),
                    icon: "ri-pencil-fill",
                    disabled: c.status !== "active",
                    onClick: () => {
                      setEditing(c);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.crm.delete"),
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    disabled: c.isWalkIn || c.status !== "active",
                    onClick: () => setDeleting(c),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <EntityPage
        isOpen={selectedId !== null}
        title={
          result?.items.find(c => c.id === selectedId)?.name ??
          t("mer.crm.details")
        }
        mode="view"
        entityId={selectedId ?? undefined}
        onClose={() => setSelectedId(null)}
      >
        {selectedId && (
          <CustomerDetail key={selectedId} customerId={selectedId} />
        )}
      </EntityPage>

      <BulkActionPage
        isOpen={bulkOpen}
        title={`${t("mer.adminOps.bulkTitle")} — ${t("mer.crm.customers")}`}
        items={(result?.items ?? [])
          .filter(c => selectedKeys.includes(c.id))
          .map(c => ({
            id: c.id,
            label: c.name,
            hint: [c.phone, c.email].filter(Boolean).join(" · "),
          }))}
        actions={[
          {
            key: "assign-segment",
            label: t("mer.crm.filterBySegment"),
            icon: "ri-price-tag-3-line",
            extra: (
              <Input
                type="select"
                value={bulkSegmentId}
                aria-label={t("mer.crm.filterBySegment")}
                onChange={event => setBulkSegmentId(event.target.value)}
              >
                <option value="">{t("mer.crm.allSegments")}</option>
                {segments.map(seg => (
                  <option key={seg.id} value={seg.id}>
                    {seg.name}
                  </option>
                ))}
              </Input>
            ),
            run: async item => {
              if (!bulkSegmentId)
                throw new Error(t("mer.crm.filterBySegment"));
              await assignSegment(orgId, item.id, bulkSegmentId);
            },
          },
          {
            key: "delete",
            label: t("mer.crm.delete"),
            icon: "ri-delete-bin-line",
            color: "danger" as const,
            danger: true,
            run: async item => {
              const customer = result?.items.find(c => c.id === item.id);
              if (!customer || customer.isWalkIn || customer.status !== "active")
                throw new Error(t("mer.adminOps.bulkItemFailed"));
              await deleteCustomer(orgId, item.id);
            },
          },
        ]}
        onClose={() => setBulkOpen(false)}
        onDone={() => {
          setSelectedKeys([]);
          load();
        }}
      />

      <ImportPage
        isOpen={importOpen}
        title={`${t("mer.adminOps.importTitle")} — ${t("mer.crm.customers")}`}
        templateFilename="mer-customers-template.csv"
        columns={[
          { key: "type", label: t("mer.crm.customerType"), example: "individual" },
          { key: "name", label: t("mer.crm.customerName"), required: true, example: "Nguyen Van A" },
          { key: "phone", label: t("mer.crm.phone"), example: "0901234567" },
          { key: "email", label: "Email", example: "a@example.com" },
          { key: "taxCode", label: t("mer.crm.taxCode") },
          { key: "birthDate", label: t("mer.crm.dateOfBirth"), example: "1990-01-01" },
          { key: "address", label: t("mer.crm.address") },
        ]}
        validateRow={row => {
          const errors: string[] = [];
          if (row.type && row.type !== "individual" && row.type !== "business")
            errors.push(t("mer.crm.customerType"));
          if (row.phone && !/^[0-9+\s.()-]{8,15}$/.test(row.phone))
            errors.push(t("mer.crm.phoneNumberFormatIsInvalid"));
          if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email))
            errors.push("Email");
          return errors;
        }}
        onImportRow={async row => {
          await createCustomer(orgId, {
            type: row.type === "business" ? "business" : "individual",
            name: row.name ?? "",
            phone: row.phone || undefined,
            email: row.email || undefined,
            taxCode: row.taxCode || undefined,
            birthDate: row.birthDate || undefined,
            address: row.address || undefined,
          });
        }}
        onClose={() => setImportOpen(false)}
        onDone={() => load()}
      />

      <ExportPage
        isOpen={exportOpen}
        title={`${t("mer.adminOps.exportTitle")} — ${t("mer.crm.customers")}`}
        filename="mer-customers.csv"
        columns={[
          { key: "name", label: t("mer.crm.customerName"), value: (c: Customer) => c.name },
          { key: "type", label: t("mer.crm.customerType"), value: (c: Customer) => c.type },
          { key: "phone", label: t("mer.crm.phone"), value: (c: Customer) => c.phone ?? "" },
          { key: "email", label: "Email", value: (c: Customer) => c.email ?? "" },
          { key: "taxCode", label: t("mer.crm.taxCode"), value: (c: Customer) => c.taxCode ?? "" },
          { key: "address", label: t("mer.crm.address"), value: (c: Customer) => c.address ?? "" },
          { key: "tier", label: t("mer.crm.tier"), value: (c: Customer) => c.tier },
          { key: "points", label: t("mer.crm.points2"), value: (c: Customer) => c.loyaltyPoints },
          { key: "status", label: t("mer.crm.status"), value: (c: Customer) => c.status },
        ]}
        fetchRows={async () => {
          const all: Customer[] = [];
          for (let p = 1; p <= 50; p++) {
            const chunk = await listCustomers(
              orgId,
              {
                search: search.trim().replace(/\s+/g, " ") || undefined,
                segmentId: segmentId || undefined,
              },
              p,
              100
            );
            all.push(...chunk.items);
            if (all.length >= chunk.total || chunk.items.length === 0)
              break;
          }
          return all;
        }}
        onClose={() => setExportOpen(false)}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing ? t("mer.crm.editCustomer") : t("mer.crm.addNewCustomer")
        }
        fields={
          editing
            ? customerFields(t).map(f =>
                f.name === "type"
                  ? {
                      ...f,
                      disabled: true,
                      helpText: t("mer.crm.customerTypeCannotBeChanged"),
                    }
                  : f
              )
            : customerFields(t)
        }
        initialValues={
          editing
            ? {
                type: editing.type,
                name: editing.name,
                phone: editing.phone ?? "",
                email: editing.email ?? "",
                taxCode: editing.taxCode ?? "",
                birthDate: editing.birthDate ?? "",
                address: editing.address ?? "",
              }
            : {
                type: "individual",
                name: "",
                phone: "",
                email: "",
                taxCode: "",
                birthDate: "",
                address: "",
              }
        }
        submitLabel={
          editing ? t("mer.crm.saveChanges") : t("mer.crm.createCustomer")
        }
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            name: String(values.name),
            phone: String(values.phone) || undefined,
            email: String(values.email) || undefined,
            taxCode: String(values.taxCode) || undefined,
            birthDate: String(values.birthDate) || undefined,
            address: String(values.address) || undefined,
          };
          if (editing) {
            await updateCustomer(orgId, editing.id, body);
            notifySuccess(t("mer.crm.customerUpdated"));
          } else {
            await createCustomer(orgId, {
              type: values.type === "business" ? "business" : "individual",
              ...body,
            });
            notifySuccess(t("mer.crm.customerCreated"));
          }
          load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.crm.deleteCustomer")}
        message={
          deleting
            ? t("mer.crm.deleteCustomerMessage", { v1: deleting.name })
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteCustomer(orgId, deleting.id);
          notifySuccess(t("mer.crm.customerDeleted"));
          if (selectedId === deleting.id) setSelectedId(null);
          load();
        }}
      />
    </React.Fragment>
  );
}

// ── Segments (configuration) ───────────────────────────────────────────────
function SegmentsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(crmOrgId);
  const [segments, setSegments] = useState<CustomerSegment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [assignCustomerId, setAssignCustomerId] = useState("");
  const [assignSegmentId, setAssignSegmentId] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listSegments(orgId)
      .then(setSegments)
      .catch(e => setError(errText(e, t("mer.crm.couldNotLoadSegments"))));
  }, [orgId]);

  useEffect(load, [load]);

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createSegment(orgId, {
        name,
        description: description || undefined,
      });
      setNotice(t("mer.crm.segmentCreated"));
      setName("");
      setDescription("");
      load();
    } catch (err) {
      setError(errText(err, t("mer.crm.couldNotCreateSegment")));
    } finally {
      setBusy(false);
    }
  };

  const submitAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await assignSegment(orgId, assignCustomerId, assignSegmentId);
      setNotice(t("mer.crm.customerAssignedToSegment"));
    } catch (err) {
      setError(errText(err, t("mer.crm.couldNotAssignSegment")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb
        title={t("mer.crm.customerSegments")}
        pageTitle={t("mer.crm.crmCustomers")}
      />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.crm.segmentList")}</h5>
              <Table responsive className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.crm.name")}</th>
                    <th>{t("mer.crm.description")}</th>
                    <th>{t("mer.crm.created")}</th>
                  </tr>
                </thead>
                <tbody>
                  {segments.map(s => (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{s.description || "—"}</td>
                      <td>{fmtTime(s.createdAt)}</td>
                    </tr>
                  ))}
                  {segments.length === 0 && (
                    <tr>
                      <td colSpan={3} className="text-center text-muted">
                        {t("mer.crm.noSegmentsYet")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col lg={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.crm.createSegment")}</h5>
              <Form onSubmit={submitCreate}>
                <FormGroup>
                  <Label>{t("mer.crm.segmentName")}</Label>
                  <Input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.crm.description")}</Label>
                  <Input
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : t("mer.crm.createSegment")}
                </Button>
              </Form>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.crm.assignCustomerToSegment")}
              </h5>
              <Form onSubmit={submitAssign}>
                <FormGroup>
                  <Label>{t("mer.crm.customerIdCustomerid")}</Label>
                  <Input
                    value={assignCustomerId}
                    onChange={e => setAssignCustomerId(e.target.value)}
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.crm.segment")}</Label>
                  <Input
                    type="select"
                    value={assignSegmentId}
                    onChange={e => setAssignSegmentId(e.target.value)}
                    required
                  >
                    <option value="">{t("mer.crm.selectSegment")}</option>
                    {segments.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : t("mer.crm.assignSegment")}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Merge (functions) ──────────────────────────────────────────────────────
function MergeSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(crmOrgId);
  const [primaryId, setPrimaryId] = useState("");
  const [duplicateId, setDuplicateId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await mergeCustomers(orgId, { primaryId, duplicateId });
      setNotice(t("mer.crm.mergedTheDuplicateProfileIsNowMerged"));
      setDuplicateId("");
    } catch (err) {
      setError(errText(err, t("mer.crm.couldNotMergeCustomers")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb
        title={t("mer.crm.mergeDuplicateCustomers")}
        pageTitle={t("mer.crm.crmCustomers")}
      />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <p className="text-muted">
            {t("mer.crm.mergeExplanation", { v1: "merged" })}
          </p>
          <Form onSubmit={submit}>
            <Row>
              <Col md={5}>
                <FormGroup>
                  <Label>{t("mer.crm.primaryProfilePrimaryid")}</Label>
                  <Input
                    value={primaryId}
                    onChange={e => setPrimaryId(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={5}>
                <FormGroup>
                  <Label>{t("mer.crm.duplicateProfileDuplicateid")}</Label>
                  <Input
                    value={duplicateId}
                    onChange={e => setDuplicateId(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <FormGroup className="w-100">
                  <Button color="warning" type="submit" disabled={busy} block>
                    {busy ? <Spinner size="sm" /> : t("mer.crm.mergeProfiles")}
                  </Button>
                </FormGroup>
              </Col>
            </Row>
          </Form>
          <p className="text-muted mb-0 fs-13">
            {t("mer.crm.mergePermissionNote", { v1: "customer-crm.manage" })}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Winback campaigns (functions, CRM-WINBACK-01) ──────────────────────────
function WinbackSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(crmOrgId);
  const [campaigns, setCampaigns] = useState<WinbackCampaign[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [inactiveDays, setInactiveDays] = useState("90");
  const [channel, setChannel] = useState<WinbackChannel>("sms");
  const [template, setTemplate] = useState("");
  const [busy, setBusy] = useState(false);
  const [outreachCampaign, setOutreachCampaign] = useState<string | null>(null);
  const [outPage, setOutPage] = useState(1);
  const [outreaches, setOutreaches] =
    useState<PageResult<WinbackOutreach> | null>(null);

  const load = useCallback(() => {
    listWinbackCampaigns(orgId)
      .then(setCampaigns)
      .catch(e =>
        setError(errText(e, t("mer.crm.couldNotLoadWinbackCampaigns")))
      );
  }, [orgId]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!outreachCampaign) return;
    listWinbackOutreaches(orgId, outreachCampaign, outPage, 10)
      .then(setOutreaches)
      .catch(() => setOutreaches(null));
  }, [orgId, outreachCampaign, outPage]);

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createWinbackCampaign(orgId, {
        name,
        inactiveDays: Number(inactiveDays),
        channel,
        messageTemplate: template,
      });
      setNotice(t("mer.crm.winbackCampaignCreated"));
      setName("");
      setTemplate("");
      load();
    } catch (err) {
      setError(errText(err, t("mer.crm.couldNotCreateCampaign")));
    } finally {
      setBusy(false);
    }
  };

  const run = async (campaign: WinbackCampaign) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await runWinbackCampaign(orgId, campaign.id);
      setNotice(
        t("mer.crm.campaignRunResult", { v1: campaign.name, v2: result.sent })
      );
      setOutreachCampaign(campaign.id);
      setOutPage(1);
    } catch (err) {
      setError(errText(err, t("mer.crm.couldNotRunCampaign")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb
        title={t("mer.crm.winbackCampaigns")}
        pageTitle={t("mer.crm.crmCustomers")}
      />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={8}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.crm.winbackCampaign")}
              </h5>
              <Table responsive className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.crm.name")}</th>
                    <th className="text-end">
                      {t("mer.crm.silenceThresholdDays")}
                    </th>
                    <th>{t("mer.crm.channel")}</th>
                    <th>{t("mer.crm.status")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map(c => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td className="text-end">{c.inactiveDays}</td>
                      <td>{enumLabel(t, c.channel)}</td>
                      <td>
                        <Badge color={c.active ? "success" : "secondary"}>
                          {c.active ? t("mer.crm.on") : t("mer.crm.off")}
                        </Badge>
                      </td>
                      <td className="text-end">
                        <div className="d-flex gap-2 justify-content-end">
                          <Button
                            size="sm"
                            color="light"
                            onClick={() => {
                              setOutreachCampaign(c.id);
                              setOutPage(1);
                            }}
                          >
                            {t("mer.crm.sends")}
                          </Button>
                          <Button
                            size="sm"
                            color="primary"
                            disabled={busy}
                            onClick={() => run(c)}
                          >
                            {t("mer.crm.runNow")}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {campaigns.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted">
                        {t("mer.crm.noCampaignsYet")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <p className="text-muted mt-3 mb-0 fs-13">
                {t("mer.crm.eachCustomerIsContactedOnlyOnceUntil")}
              </p>
            </CardBody>
          </Card>
          {outreachCampaign && (
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">
                  {t("mer.crm.campaignOutreach")}
                </h5>
                <Table responsive className="table-striped align-middle mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.crm.sentAt")}</th>
                      <th>{t("mer.crm.customers")}</th>
                      <th className="text-end">
                        {t("mer.crm.daysSincePurchase")}
                      </th>
                      <th>{t("mer.crm.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(outreaches?.items ?? []).map(o => (
                      <tr key={o.id}>
                        <td>{fmtTime(o.sentAt)}</td>
                        <td>
                          <code title={o.customerId}>{o.customerId.slice(0, 8)}…</code>
                        </td>
                        <td className="text-end">{o.daysSinceLastPurchase}</td>
                        <td>
                          <Badge
                            color={
                              o.status === "reactivated" ? "success" : "info"
                            }
                          >
                            {o.status === "reactivated"
                              ? t("mer.crm.returnedToBuy")
                              : t("mer.crm.sent")}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {(outreaches?.items ?? []).length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center text-muted">
                          {t("mer.crm.noOutreachYet")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
                <Pager page={outreaches} onChange={setOutPage} />
              </CardBody>
            </Card>
          )}
        </Col>
        <Col lg={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.crm.createCampaign")}</h5>
              <Form onSubmit={submitCreate}>
                <FormGroup>
                  <Label>{t("mer.crm.campaignName")}</Label>
                  <Input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label>
                    {t("mer.crm.daysWithoutPurchaseBeforeTargeting")}
                  </Label>
                  <Input
                    type="number"
                    min={8}
                    value={inactiveDays}
                    onChange={e => setInactiveDays(e.target.value)}
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.crm.sendChannel")}</Label>
                  <Input
                    type="select"
                    value={channel}
                    onChange={e => setChannel(e.target.value as WinbackChannel)}
                  >
                    <option value="sms">SMS</option>
                    <option value="email">Email</option>
                    <option value="zalo">Zalo</option>
                    <option value="in-app">{t("mer.crm.inApp")}</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>
                    {t("mer.crm.messageTemplateLabel", {
                      v1: "{name}",
                      v2: "{days}",
                    })}
                  </Label>
                  <Input
                    type="textarea"
                    rows={3}
                    value={template}
                    onChange={e => setTemplate(e.target.value)}
                    required
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : t("mer.crm.createCampaign")}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Chains (functions, GAP-17) ─────────────────────────────────────────────
function ChainsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(crmOrgId);
  const [chainId, setChainId] = useState("");
  const [members, setMembers] = useState("");
  const [pointsToVnd, setPointsToVnd] = useState("1");
  const [config, setConfig] = useState<ChainConfig | null>(null);
  const [settlement, setSettlement] = useState<ChainSettlement | null>(null);
  const [transfers, setTransfers] = useState<PageResult<ChainTransfer> | null>(
    null
  );
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [panelErrors, setPanelErrors] = useState<Record<string,string>>({});

  const lookup = useCallback(() => {
    if (!chainId) return;
    setError(null);
    void settlePanelLoads([
      { key: "chain", load: () => getChain(orgId, chainId), apply: setConfig },
      { key: "settlement", load: () => getChainSettlement(orgId, chainId), apply: setSettlement },
      { key: "transfers", load: () => listChainTransfers(orgId, chainId, page, 10), apply: setTransfers },
    ]).then(({errors}) => {
      const texts = panelErrorTexts(errors, e => errText(e, t("mer.crm.chainNotFoundOrTheOrganisationIs")));
      if (texts.chain) setError(texts.chain);
      const {chain: _c, ...rest} = texts; setPanelErrors(rest);
    });
  }, [orgId, chainId, page, t]);

  useEffect(() => {
    if (config) lookup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const submitConfigure = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await configureChain(orgId, {
        chainId,
        memberTenantIds: members
          .split(",")
          .map(s => s.trim())
          .filter(Boolean),
        pointsToVnd: Number(pointsToVnd),
        enabled: true,
      });
      setConfig(saved);
      setNotice(t("mer.crm.chainConfigurationSaved"));
      setPage(1);
      lookup();
    } catch (err) {
      setError(errText(err, t("mer.crm.couldNotSaveChainConfiguration")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb
        title={t("mer.crm.storeChainSharedPoints")}
        pageTitle={t("mer.crm.crmCustomers")}
      />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.crm.chainConfigurationLookupGap17")}
          </h5>
          <Form onSubmit={submitConfigure}>
            <Row>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.crm.chainIdChainid")}</Label>
                  <Input
                    value={chainId}
                    onChange={e => setChainId(e.target.value)}
                    placeholder="MER-CHAIN"
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={5}>
                <FormGroup>
                  <Label>{t("mer.crm.memberTenantsCommaSeparated")}</Label>
                  <Input
                    value={members}
                    onChange={e => setMembers(e.target.value)}
                    placeholder="tenant-hcm, tenant-hn"
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.crm.n1PointVndSettlement")}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={pointsToVnd}
                    onChange={e => setPointsToVnd(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end gap-2">
                <FormGroup className="w-100">
                  <div className="d-flex gap-2">
                    <Button
                      color="light"
                      type="button"
                      onClick={() => {
                        setPage(1);
                        lookup();
                      }}
                    >
                      {t("mer.crm.lookUp")}
                    </Button>
                    <Button color="primary" type="submit" disabled={busy}>
                      {busy ? (
                        <Spinner size="sm" />
                      ) : (
                        t("mer.crm.saveConfiguration")
                      )}
                    </Button>
                  </div>
                </FormGroup>
              </Col>
            </Row>
          </Form>
          {config && (
            <p className="text-muted mb-0 fs-13">
              {t("mer.crm.chainSummary", {
                v1: config.chainId,
                v2: config.ownerTenantId,
                v3: config.memberTenantIds.join(", "),
                v4: config.enabled
                  ? t("mer.crm.enabled")
                  : t("mer.crm.disabled"),
                v5: config.pointsToVnd,
              })}
            </p>
          )}
        </CardBody>
      </Card>
      {settlement && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {t("mer.crm.crossStoreSettlement")}
            </h5>
            <Table responsive className="table-striped align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.crm.storeTenant")}</th>
                  <th className="text-end">{t("mer.crm.pointsIn")}</th>
                  <th className="text-end">{t("mer.crm.pointsOut")}</th>
                  <th className="text-end">{t("mer.crm.netPoints")}</th>
                  <th className="text-end">{t("mer.crm.vouchersIssued")}</th>
                  <th className="text-end">{t("mer.crm.vouchersRedeemed")}</th>
                  <th className="text-end">{t("mer.crm.netSettlement")}</th>
                </tr>
              </thead>
              <tbody>
                {settlement.stores.map(s => (
                  <tr key={s.tenantId}>
                    <td>
                      <span>{enumLabel(t, "tenant")}</span>
                    </td>
                    <td className="text-end">{fmtNum(s.pointsIn)}</td>
                    <td className="text-end">{fmtNum(s.pointsOut)}</td>
                    <td className="text-end">{fmtNum(s.netPoints)}</td>
                    <td className="text-end">
                      {fmtVnd(s.vouchersIssuedValue)}
                    </td>
                    <td className="text-end">
                      {fmtVnd(s.vouchersRedeemedValue)}
                    </td>
                    <td className="text-end">{fmtVnd(s.netSettlementVnd)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}
      {transfers && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              {t("mer.crm.interStorePointTransferLedger")}
            </h5>
            <Table responsive className="table-striped align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.crm.time")}</th>
                  <th>{t("mer.crm.fromTenant")}</th>
                  <th>{t("mer.crm.toTenant")}</th>
                  <th>{t("mer.crm.customerPhoneKey")}</th>
                  <th className="text-end">{t("mer.crm.points2")}</th>
                  <th>{t("mer.crm.reference")}</th>
                </tr>
              </thead>
              <tbody>
                {transfers.items.map(t => (
                  <tr key={t.id}>
                    <td>{fmtTime(t.createdAt)}</td>
                    <td>
                      <code>{t.fromTenantId}</code>
                    </td>
                    <td>
                      <code>{t.toTenantId}</code>
                    </td>
                    <td>
                      <code>{t.chainCustomerKey}</code>
                    </td>
                    <td className="text-end">{fmtNum(t.points)}</td>
                    <td>
                      <code>{t.reference}</code>
                    </td>
                  </tr>
                ))}
                {transfers.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-muted">
                      {t("mer.crm.noPointTransfersYet")}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
            <Pager page={transfers} onChange={setPage} />
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
}


// ── Leads (P0-3MANG) ───────────────────────────────────────────────────────
const LEAD_STATUSES: CrmLeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "closed",
  "cancelled",
];
const LEAD_TRANSITIONS: Record<CrmLeadStatus, CrmLeadStatus[]> = {
  new: ["contacted", "qualified", "closed", "cancelled"],
  contacted: ["qualified", "closed", "cancelled", "new"],
  qualified: ["closed", "cancelled", "contacted"],
  closed: ["contacted"],
  cancelled: ["new"],
};

function LeadsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(crmOrgId);
  const [page, setPage] = useState<PageResult<CrmLead> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [pillar, setPillar] = useState("");
  const [pageNo, setPageNo] = useState(1);
  const [selected, setSelected] = useState<CrmLead | null>(null);
  const [editStatus, setEditStatus] = useState<CrmLeadStatus>("new");
  const [editNote, setEditNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listCrmLeads(
      orgId,
      {
        search: search || undefined,
        status: status || undefined,
        pillar: pillar || undefined,
      },
      pageNo,
      20
    )
      .then(setPage)
      .catch(e => setError(errText(e, t("mer.crm.leadLoadFailed"))));
  }, [orgId, search, status, pillar, pageNo, t]);

  useEffect(load, [load]);

  const pillarLabel = (value: string) =>
    value === "tech"
      ? t("mer.crm.pillarTech")
      : value === "market"
        ? t("mer.crm.pillarMarket")
        : t("mer.crm.pillarPlatform");
  const statusLabel = (value: string) =>
    t(
      `mer.crm.leadStatus${value.charAt(0).toUpperCase()}${value.slice(1)}`
    );

  const openLead = (lead: CrmLead) => {
    setSelected(lead);
    setEditStatus(lead.status);
    setEditNote(lead.note || "");
    setNotice(null);
    setError(null);
  };

  const saveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await updateCrmLead(orgId, selected.id, {
        status: editStatus !== selected.status ? editStatus : undefined,
        note: editNote,
      });
      setSelected(updated);
      setNotice(t("mer.crm.leadSaved"));
      load();
    } catch (err) {
      setError(errText(err, t("mer.crm.leadSaveFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb
        title={t("mer.crm.leadsTitle")}
        pageTitle={t("mer.crm.crmCustomers")}
      />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <TimeSeriesChartCard
        title={t("mer.crm.leadsTitle")}
        reloadKey={`${orgId}|${pillar}|${status}`}
        load={granularity =>
          getLeadTimeSeries(orgId, {
            granularity,
            pillar: pillar || undefined,
            status: status || undefined,
          })
        }
        labelKeys={{
          leads: "mer.chart.leads",
          platform: "mer.crm.pillarPlatform",
          tech: "mer.crm.pillarTech",
          market: "mer.crm.pillarMarket",
        }}
      />
      <BreakdownChartCard
        title={t("mer.chart.leadBreakdown")}
        reloadKey={`${orgId}|${pillar}`}
        load={groupBy =>
          getLeadBreakdown(orgId, {
            groupBy: groupBy as "status" | "pillar" | "kind" | "channel",
            pillar: pillar || undefined,
          })
        }
        groupOptions={[
          { value: "status", labelKey: "mer.chart.groupBy.status" },
          { value: "pillar", labelKey: "mer.chart.groupBy.pillar" },
          { value: "kind", labelKey: "mer.chart.groupBy.kind" },
          { value: "channel", labelKey: "mer.chart.groupBy.channel" },
        ]}
        labelKeys={{
          platform: "mer.crm.pillarPlatform",
          tech: "mer.crm.pillarTech",
          market: "mer.crm.pillarMarket",
        }}
      />
      <Row>
        <Col lg={selected ? 7 : 12}>
          <Card>
            <CardBody>
              <p className="text-muted">{t("mer.crm.leadsLead")}</p>
              <Row className="g-2 mb-3">
                <Col md={5}>
                  <Input
                    value={search}
                    onChange={e => {
                      setSearch(e.target.value);
                      setPageNo(1);
                    }}
                    placeholder={t("mer.crm.leadSearch")}
                  />
                </Col>
                <Col md={3}>
                  <Input
                    type="select"
                    value={pillar}
                    onChange={e => {
                      setPillar(e.target.value);
                      setPageNo(1);
                    }}
                  >
                    <option value="">{t("mer.crm.leadAllPillars")}</option>
                    <option value="platform">{t("mer.crm.pillarPlatform")}</option>
                    <option value="tech">{t("mer.crm.pillarTech")}</option>
                    <option value="market">{t("mer.crm.pillarMarket")}</option>
                  </Input>
                </Col>
                <Col md={4}>
                  <Input
                    type="select"
                    value={status}
                    onChange={e => {
                      setStatus(e.target.value);
                      setPageNo(1);
                    }}
                  >
                    <option value="">{t("mer.crm.leadAllStatuses")}</option>
                    {LEAD_STATUSES.map(value => (
                      <option key={value} value={value}>
                        {statusLabel(value)}
                      </option>
                    ))}
                  </Input>
                </Col>
              </Row>
              <Table responsive className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.crm.leadCreated")}</th>
                    <th>{t("mer.crm.leadCustomer")}</th>
                    <th>{t("mer.crm.leadPillar")}</th>
                    <th>{t("mer.crm.leadKind")}</th>
                    <th>{t("mer.crm.leadSubject")}</th>
                    <th>{t("mer.crm.leadStatus")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(page?.items ?? []).map(lead => (
                    <tr
                      key={lead.id}
                      onClick={() => openLead(lead)}
                      style={{ cursor: "pointer" }}
                    >
                      <td>{fmtTime(lead.createdAt)}</td>
                      <td>
                        {lead.name}
                        <br />
                        <small className="text-muted">{lead.phone}</small>
                      </td>
                      <td>
                        <Badge color="info">{pillarLabel(lead.pillar)}</Badge>
                      </td>
                      <td>{lead.kind}</td>
                      <td>{lead.subject || "—"}</td>
                      <td>
                        <Badge color={lead.status === "new" ? "warning" : "secondary"}>
                          {statusLabel(lead.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {page && page.items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted">
                        {t("mer.crm.leadEmpty")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              {page ? <Pager page={page} onChange={setPageNo} /> : null}
            </CardBody>
          </Card>
        </Col>
        {selected ? (
          <Col lg={5}>
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">{t("mer.crm.leadDetail")}</h5>
                <p>
                  <strong>{selected.name}</strong> ·{" "}
                  <a href={`tel:${selected.phone}`}>{selected.phone}</a>
                  {selected.email ? ` · ${selected.email}` : ""}
                </p>
                <p className="text-muted">
                  {pillarLabel(selected.pillar)} · {selected.kind} ·{" "}
                  {selected.sourcePath || "—"} · {fmtTime(selected.createdAt)}
                </p>
                <p>
                  <strong>{t("mer.crm.leadSubject")}:</strong>{" "}
                  {selected.subject || "—"}
                </p>
                <p style={{ whiteSpace: "pre-wrap" }}>
                  <strong>{t("mer.crm.leadMessage")}:</strong>
                  {"\n"}
                  {selected.message || "—"}
                </p>
                <Form onSubmit={saveLead}>
                  <FormGroup>
                    <Label>{t("mer.crm.leadStatus")}</Label>
                    <Input
                      type="select"
                      value={editStatus}
                      onChange={e =>
                        setEditStatus(e.target.value as CrmLeadStatus)
                      }
                    >
                      <option value={selected.status}>
                        {statusLabel(selected.status)}
                      </option>
                      {LEAD_TRANSITIONS[selected.status].map(value => (
                        <option key={value} value={value}>
                          {statusLabel(value)}
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                  <FormGroup>
                    <Label>{t("mer.crm.leadNote")}</Label>
                    <Input
                      type="textarea"
                      rows={3}
                      value={editNote}
                      onChange={e => setEditNote(e.target.value)}
                    />
                  </FormGroup>
                  <Button color="primary" type="submit" disabled={busy}>
                    {busy ? <Spinner size="sm" /> : t("mer.crm.leadSave")}
                  </Button>{" "}
                  <Button
                    color="success"
                    tag="a"
                    href={`https://zalo.me/${selected.phone.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Zalo
                  </Button>
                </Form>
                {selected.history.length > 0 ? (
                  <div className="mt-3">
                    <h6>{t("mer.crm.leadHistory")}</h6>
                    <ul className="mb-0">
                      {selected.history.map((entry, index) => (
                        <li key={index}>
                          {fmtTime(entry.at)} — {entry.action}
                          {entry.note ? `: ${entry.note}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardBody>
            </Card>
          </Col>
        ) : null}
      </Row>
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function CrmSection({ section }: { section: string }) {
  switch (section) {
    case "customers":
      return <CustomersSection />;
    case "leads":
      return <LeadsSection />;
    case "segments":
      return <SegmentsSection />;
    case "merge":
      return <MergeSection />;
    case "winback-campaigns":
      return <WinbackSection />;
    case "chains":
      return <ChainsSection />;
    default:
      return <CustomersSection />;
  }
}
