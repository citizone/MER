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
  confirmPurchaseOrder,
  createAccount,
  createAsn,
  deactivateAccount,
  getOwnPayables,
  listAccounts,
  listDocuments,
  listOwnAsns,
  listOwnConfirmations,
  listOwnNotifications,
  listOwnPurchaseOrders,
  supplierPortalOrgId,
  updateDocumentStatus,
  uploadDocument,
  type AsnNotice,
  type PayableStatement,
  type PoConfirmation,
  type SupplierAccount,
  type SupplierDocument,
  type SupplierNotification,
} from "@/lib/mer/supplierPortal";
import type { PurchaseOrder } from "@/lib/mer/purchasing";
import {
  ErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
  numberLocale,
} from "@/components/mer/shared";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString(numberLocale()) : "—";

const STATUS_LABEL_KEYS: Record<string, string> = {
  draft: "mer.supplierPortal.draft",
  pending: "mer.supplierPortal.pendingReview",
  approved: "mer.supplierPortal.approved",
  partially_received: "mer.supplierPortal.partiallyReceived",
  received: "mer.supplierPortal.fullyReceived",
  cancelled: "mer.supplierPortal.cancelled",
  uploaded: "mer.supplierPortal.newlyUploaded",
  verified: "mer.supplierPortal.verified",
  rejected: "mer.supplierPortal.rejected",
  announced: "mer.supplierPortal.notified",
  full: "mer.supplierPortal.confirmFullQuantity",
  partial: "mer.supplierPortal.confirmPartialQuantity",
  reschedule: "mer.supplierPortal.requestDeliveryReschedule",
  open: "mer.supplierPortal.open",
  partial_doc: "mer.supplierPortal.partiallyPaid",
  paid: "mer.supplierPortal.paid",
};

const statusColor = (status: string): string => {
  switch (status) {
    case "verified":
    case "received":
    case "paid":
      return "success";
    case "rejected":
    case "cancelled":
      return "danger";
    case "approved":
    case "announced":
      return "info";
    default:
      return "warning";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Supplier portal — ADMIN side. The portal is a restricted
// self-service surface: every supplier-facing read or write is scoped
// by the portal account link (user → supplier), never by a
// client-supplied supplier id (SUP-01 isolation). These screens
// therefore ask for the portal user's id exactly where the API does,
// and keep tenant-admin operations (accounts, document verification)
// separate from supplier-scoped previews.
// ─────────────────────────────────────────────────────────────────────────────

const PortalUserBar = ({
  userId,
  setUserId,
}: {
  userId: string;
  setUserId: (value: string) => void;
}) => {
  const { t } = useTranslation();
  return (
  <FormGroup style={{ maxWidth: 420 }}>
    <Label>{t("mer.supplierPortal.supplierPortalAccounts")}</Label>
    <Input
      value={userId}
      onChange={e => setUserId(e.target.value)}
      placeholder={t("mer.supplierPortal.enterASupplierPortalAccountToView")}
    />
  </FormGroup>
  );
};

const AccountsView = () => {
  const { t } = useTranslation();
  const orgId = supplierPortalOrgId();
  const [accounts, setAccounts] = useState<SupplierAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [supplierFilter, setSupplierFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [userId, setUserId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listAccounts(
        orgId,
        { supplierId: supplierFilter || undefined },
        page,
        pageSize
      );
      setAccounts(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, supplierFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createAccount(orgId, {
        userId,
        supplierId,
        displayName: displayName || undefined,
        email: email || undefined,
      });
      setUserId("");
      setNotice(
        t("mer.supplierPortal.portalAccountLinkedThisUserWillNow")
      );
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const deactivate = async (account: SupplierAccount) => {
    setError(null);
    setNotice(null);
    try {
      await deactivateAccount(orgId, account.id);
      setNotice(t("mer.supplierPortal.portalAccountDisabled"));
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">{t("mer.supplierPortal.supplierPortalAccounts")}</h5>
                <Input
                  bsSize="sm"
                  style={{ width: 240 }}
                  value={supplierFilter}
                  onChange={e => {
                    setSupplierFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder={t("mer.supplierPortal.filterBySupplierCode")}
                />
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.supplierPortal.displayName")}</th>
                      <th>Email</th>
                      <th>{t("mer.supplierPortal.status")}</th>
                      <th style={{ width: 120 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map(a => (
                      <tr key={a.id}>
                        <td>{a.displayName ?? "—"}</td>
                        <td>{a.email ?? "—"}</td>
                        <td>
                          <Badge color={a.active ? "success" : "secondary"}>
                            {a.active ? t("mer.supplierPortal.active") : t("mer.supplierPortal.disabled")}
                          </Badge>
                        </td>
                        <td>
                          {a.active && (
                            <Button
                              size="sm"
                              color="danger"
                              outline
                              onClick={() => void deactivate(a)}
                            >
                              
                              {t("mer.supplierPortal.disable")}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {accounts.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          
                          {t("mer.supplierPortal.noPortalAccountsYet")}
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
              <h5 className="card-title">{t("mer.supplierPortal.linkPortalAccount")}</h5>
              <p className="text-muted">
                
                {t("mer.supplierPortal.aSignInAccountLinksToExactly")}
              </p>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.userCodeUserid")}</Label>
                  <Input
                    required
                    value={userId}
                    onChange={e => setUserId(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.supplierCodePurchasingSupplierid")}</Label>
                  <Input
                    required
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.displayName")}</Label>
                  <Input
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.contactEmail")}</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  
                  {t("mer.supplierPortal.linkAccount")}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const PurchaseOrdersView = () => {
  const { t } = useTranslation();
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [confirmOrderId, setConfirmOrderId] = useState("");
  const [mode, setMode] = useState("full");
  const [newDate, setNewDate] = useState("");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    if (!userId) {
      setOrders([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listOwnPurchaseOrders(
        orgId,
        userId,
        { status: statusFilter || undefined },
        page,
        pageSize
      );
      setOrders(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirm = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await confirmPurchaseOrder(orgId, confirmOrderId, {
        userId,
        mode: mode as "full" | "partial" | "reschedule",
        newExpectedDate: newDate
          ? (Date.parse(newDate) || undefined)
          : undefined,
        reason: reason || undefined,
      });
      setNotice(t("mer.supplierPortal.supplierConfirmationRecordedForThePurchaseOrder"));
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.supplierPortal.supplierPurchaseOrdersPortalView")}</h5>
          <PortalUserBar userId={userId} setUserId={setUserId} />
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>{t("mer.supplierPortal.status")}</Label>
              <Input
                type="select"
                bsSize="sm"
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("mer.supplierPortal.all")}</option>
                {["draft", "pending", "approved", "partially_received", "received", "cancelled"].map(s => (
                  <option key={s} value={s}>
                    {t(STATUS_LABEL_KEYS[s])}
                  </option>
                ))}
              </Input>
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.supplierPortal.poNumber")}</th>
                  <th>{t("mer.supplierPortal.expectedDate")}</th>
                  <th>{t("mer.supplierPortal.lineItems")}</th>
                  <th className="text-end">{t("mer.supplierPortal.totalAmount")}</th>
                  <th>{t("mer.supplierPortal.status")}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(o => (
                  <tr
                    key={o.id}
                    onClick={() => setConfirmOrderId(o.id)}
                    style={{ cursor: "pointer" }}
                  >
                    <td className="fw-medium">{o.number}</td>
                    <td>{fmtDate(o.expectedDate)}</td>
                    <td>
                      {o.lines
                        .map(l => `${l.sku} × ${l.quantity}`)
                        .join(", ")}
                    </td>
                    <td className="text-end">{fmtVnd(o.total)}</td>
                    <td>
                      <Badge color={statusColor(o.status)}>
                        {STATUS_LABEL_KEYS[o.status] ? t(STATUS_LABEL_KEYS[o.status]) : enumLabel(t, o.status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      {userId
                        ? t("mer.supplierPortal.thisSupplierHasNoPurchaseOrdersMatching")
                        : t("mer.supplierPortal.enterThePortalAccountUseridToView")}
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

      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.supplierPortal.recordConfirmationOnBehalfOfTheSupplier")}</h5>
          <p className="text-muted">
            
            {t("mer.supplierPortal.suppliersCanOnlyConfirmTheirOwnOrders")}
          </p>
          <Form onSubmit={confirm}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.purchaseOrderCodeClickARowIn")}</Label>
                  <Input
                    required
                    value={confirmOrderId}
                    onChange={e => setConfirmOrderId(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.confirmationType")}</Label>
                  <Input
                    type="select"
                    value={mode}
                    onChange={e => setMode(e.target.value)}
                  >
                    <option value="full">{t("mer.supplierPortal.fullQuantityOnTime")}</option>
                    <option value="partial">{t("mer.supplierPortal.partialDeliveryOnly")}</option>
                    <option value="reschedule">{t("mer.supplierPortal.requestDeliveryReschedule")}</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.newDeliveryDate")}</Label>
                  <Input
                    type="date"
                    value={newDate}
                    onChange={e => setNewDate(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.reason")}</Label>
                  <Input
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            <Button color="primary" type="submit">
              
              {t("mer.supplierPortal.recordConfirmation")}
            </Button>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AsnView = () => {
  const { t } = useTranslation();
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [asns, setAsns] = useState<AsnNotice[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [orderId, setOrderId] = useState("");
  const [packageCount, setPackageCount] = useState("1");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [lot, setLot] = useState("");
  const [arrival, setArrival] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    if (!userId) {
      setAsns([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listOwnAsns(orgId, userId, {}, page, pageSize);
      setAsns(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createAsn(orgId, {
        userId,
        purchaseOrderId: orderId,
        packageCount: Number(packageCount) || 0,
        lines: [
          {
            sku,
            quantity: Number(quantity) || 0,
            lot: lot || undefined,
          },
        ],
        expectedArrivalDate: arrival
          ? Date.parse(arrival) || undefined
          : undefined,
        note: note || undefined,
      });
      setNotice(
        t("mer.supplierPortal.asnSentPurchasingReceivedTheCorrespondingDraft")
      );
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title">{t("mer.supplierPortal.advanceShippingNoticesAsn")}</h5>
              <PortalUserBar userId={userId} setUserId={setUserId} />
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.supplierPortal.asnNumber")}</th>
                      <th>{t("mer.supplierPortal.packageCount")}</th>
                      <th>{t("mer.supplierPortal.lineItems")}</th>
                      <th>{t("mer.supplierPortal.expectedArrival")}</th>
                      <th>{t("mer.supplierPortal.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asns.map(a => (
                      <tr key={a.id}>
                        <td className="fw-medium">{a.number}</td>
                        <td>{a.packageCount}</td>
                        <td>
                          {a.lines
                            .map(l => `${l.sku} × ${l.quantity}${l.lot ? t("mer.supplierPortal.lotValue", { v0: l.lot }) : ""}`)
                            .join(", ")}
                        </td>
                        <td>{fmtDate(a.expectedArrivalDate)}</td>
                        <td>
                          <Badge color={statusColor(a.status)}>
                            {STATUS_LABEL_KEYS[a.status] ? t(STATUS_LABEL_KEYS[a.status]) : enumLabel(t, a.status)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {asns.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          {userId
                            ? t("mer.supplierPortal.noAsnsYet")
                            : t("mer.supplierPortal.enterAUseridToViewTheSupplier")}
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
              <h5 className="card-title">{t("mer.supplierPortal.createAsnOnBehalfOfTheSupplier")}</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.purchaseOrderCode")}</Label>
                  <Input
                    required
                    value={orderId}
                    onChange={e => setOrderId(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.packageCountce5c")}</Label>
                  <Input
                    type="number"
                    min={1}
                    value={packageCount}
                    onChange={e => setPackageCount(e.target.value)}
                  />
                </FormGroup>
                <Row>
                  <Col md={7}>
                    <FormGroup>
                      <Label>SKU</Label>
                      <Input
                        required
                        value={sku}
                        onChange={e => setSku(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={5}>
                    <FormGroup>
                      <Label>{t("mer.supplierPortal.quantity")}</Label>
                      <Input
                        type="number"
                        min={0}
                        value={quantity}
                        onChange={e => setQuantity(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.lot")}</Label>
                  <Input value={lot} onChange={e => setLot(e.target.value)} />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.expectedWarehouseArrival")}</Label>
                  <Input
                    type="date"
                    value={arrival}
                    onChange={e => setArrival(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.note")}</Label>
                  <Input value={note} onChange={e => setNote(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit">
                  
                  {t("mer.supplierPortal.sendAsn")}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const DocumentsView = () => {
  const { t } = useTranslation();
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [documents, setDocuments] = useState<SupplierDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<Record<string, string>>({});

  const [kind, setKind] = useState("invoice");
  const [fileName, setFileName] = useState("");
  const [contentType, setContentType] = useState("application/pdf");
  const [sizeBytes, setSizeBytes] = useState("");
  const [docOrderId, setDocOrderId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listDocuments(
        orgId,
        {
          userId: userId || undefined,
          status: statusFilter || undefined,
        },
        page,
        pageSize
      );
      setDocuments(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await uploadDocument(orgId, {
        userId,
        kind: kind as SupplierDocument["kind"],
        fileName,
        contentType,
        sizeBytes: Number(sizeBytes) || 0,
        purchaseOrderId: docOrderId || undefined,
      });
      setFileName("");
      setNotice(t("mer.supplierPortal.supplierDocumentRecordedMetadata"));
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const setStatus = async (
    doc: SupplierDocument,
    status: "verified" | "rejected"
  ) => {
    setError(null);
    setNotice(null);
    try {
      await updateDocumentStatus(orgId, doc.id, {
        status,
        note: statusNote[doc.id] || undefined,
      });
      setNotice(
        status === "verified"
          ? t("mer.supplierPortal.documentVerifiedTheSupplierWasNotified")
          : t("mer.supplierPortal.documentRejectedTheSupplierWasNotifiedWith")
      );
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.supplierPortal.supplierDocuments")}</h5>
          <p className="text-muted">
            
            {t("mer.supplierPortal.thePortalStoresDocumentMetadataFileName")}
          </p>
          <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
            <PortalUserBar userId={userId} setUserId={setUserId} />
            <FormGroup>
              <Label>{t("mer.supplierPortal.status")}</Label>
              <Input
                type="select"
                bsSize="sm"
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("mer.supplierPortal.all")}</option>
                <option value="uploaded">{t("mer.supplierPortal.newlyUploaded")}</option>
                <option value="verified">{t("mer.supplierPortal.verified")}</option>
                <option value="rejected">{t("mer.supplierPortal.rejected")}</option>
              </Input>
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.supplierPortal.fileName")}</th>
                  <th>{t("mer.supplierPortal.type")}</th>
                  <th>{t("mer.supplierPortal.supplier")}</th>
                  <th>{t("mer.supplierPortal.purchaseOrder")}</th>
                  <th className="text-end">{t("mer.supplierPortal.size")}</th>
                  <th>{t("mer.supplierPortal.status")}</th>
                  <th style={{ width: 280 }}>{t("mer.supplierPortal.verifyTenantSide")}</th>
                </tr>
              </thead>
              <tbody>
                {documents.map(d => (
                  <tr key={d.id}>
                    <td className="fw-medium">{d.fileName}</td>
                    <td>{enumLabel(t, d.kind)}</td>
                    <td>{t("mer.supplierPortal.supplier")}</td>
                    <td>{d.purchaseOrderId ? t("mer.supplierPortal.purchaseOrder02e8") : "—"}</td>
                    <td className="text-end">
                      {(d.sizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td>
                      <Badge color={statusColor(d.status)}>
                        {STATUS_LABEL_KEYS[d.status] ? t(STATUS_LABEL_KEYS[d.status]) : enumLabel(t, d.status)}
                      </Badge>
                      {d.statusNote ? (
                        <div className="text-muted small">{d.statusNote}</div>
                      ) : null}
                    </td>
                    <td>
                      {d.status === "uploaded" && (
                        <div className="d-flex gap-1">
                          <Input
                            bsSize="sm"
                            placeholder={t("mer.supplierPortal.note4b70")}
                            value={statusNote[d.id] ?? ""}
                            onChange={e =>
                              setStatusNote({
                                ...statusNote,
                                [d.id]: e.target.value,
                              })
                            }
                          />
                          <Button
                            size="sm"
                            color="success"
                            onClick={() => void setStatus(d, "verified")}
                          >
                            
                            {t("mer.supplierPortal.passed")}
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() => void setStatus(d, "rejected")}
                          >
                            
                            {t("mer.supplierPortal.reject")}
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {documents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      
                      {t("mer.supplierPortal.noDocumentsMatchTheFilter")}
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

      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.supplierPortal.recordADocumentOnBehalfOfThe")}</h5>
          <Form onSubmit={upload}>
            <Row>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.documentType")}</Label>
                  <Input
                    type="select"
                    value={kind}
                    onChange={e => setKind(e.target.value)}
                  >
                    <option value="invoice">{t("mer.supplierPortal.invoice")}</option>
                    <option value="delivery-note">{t("mer.supplierPortal.deliveryNote")}</option>
                    <option value="quality-certificate">{t("mer.supplierPortal.qualityCertificate")}</option>
                    <option value="other">{t("mer.supplierPortal.other")}</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.fileName")}</Label>
                  <Input
                    required
                    value={fileName}
                    onChange={e => setFileName(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.format")}</Label>
                  <Input
                    value={contentType}
                    onChange={e => setContentType(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.sizeBytes")}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={sizeBytes}
                    onChange={e => setSizeBytes(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t("mer.supplierPortal.relatedPurchaseOrderCode")}</Label>
                  <Input
                    value={docOrderId}
                    onChange={e => setDocOrderId(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            <Button color="primary" type="submit">
              
              {t("mer.supplierPortal.recordDocument")}
            </Button>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PayablesView = () => {
  const { t } = useTranslation();
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [statement, setStatement] = useState<PayableStatement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      setStatement(await getOwnPayables(orgId, userId));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.supplierPortal.supplierPayableStatement")}</h5>
          <p className="text-muted">
            
            {t("mer.supplierPortal.theStatementIsReadDirectlyFromThe")}
          </p>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <PortalUserBar userId={userId} setUserId={setUserId} />
            <Button color="primary" className="mb-3" onClick={() => void run()}>
              
              {t("mer.supplierPortal.viewStatement")}
            </Button>
          </div>
          {loading && <Spinner size="sm" />}
          {statement && (
            <React.Fragment>
              <Row className="mb-3">
                <Col md={4}>
                  <Card className="bg-warning text-white">
                    <CardBody>
                      <p className="mb-1">{t("mer.supplierPortal.totalStillPayableToSupplier")}</p>
                      <h5 className="mb-0">{fmtVnd(statement.totalOutstanding)}</h5>
                    </CardBody>
                  </Card>
                </Col>
                <Col md={4}>
                  <Card className="bg-light">
                    <CardBody>
                      <p className="text-muted mb-1">{t("mer.supplierPortal.totalPaid")}</p>
                      <h5 className="mb-0">{fmtVnd(statement.totalPaid)}</h5>
                    </CardBody>
                  </Card>
                </Col>
              </Row>
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.supplierPortal.document")}</th>
                    <th>{t("mer.supplierPortal.source")}</th>
                    <th>{t("mer.supplierPortal.issuedDate")}</th>
                    <th>{t("mer.supplierPortal.paymentDueDate")}</th>
                    <th className="text-end">{t("mer.supplierPortal.total")}</th>
                    <th className="text-end">{t("mer.supplierPortal.paidcd8b")}</th>
                    <th className="text-end">{t("mer.supplierPortal.outstanding")}</th>
                    <th>{t("mer.supplierPortal.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {statement.documents.map(d => (
                    <tr key={d.documentId}>
                      <td>{d.documentId}</td>
                      <td>
                        {d.sourceType} · {d.sourceId}
                      </td>
                      <td>{fmtDate(d.issueDate)}</td>
                      <td>{fmtDate(d.expectedPaymentDate)}</td>
                      <td className="text-end">{fmtVnd(d.total)}</td>
                      <td className="text-end">{fmtVnd(d.paidAmount)}</td>
                      <td className="text-end">{fmtVnd(d.outstanding)}</td>
                      <td>
                        <Badge color={statusColor(d.status)}>
                          {STATUS_LABEL_KEYS[d.status] ? t(STATUS_LABEL_KEYS[d.status]) : enumLabel(t, d.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {statement.documents.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-muted">
                        
                        {t("mer.supplierPortal.thisSupplierHasNoPayableDocumentsYet")}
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

const ConfirmationsView = () => {
  const { t } = useTranslation();
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [confirmations, setConfirmations] = useState<PoConfirmation[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setConfirmations([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listOwnConfirmations(orgId, userId, {}, page, pageSize);
      setConfirmations(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.supplierPortal.purchaseOrderConfirmationLog")}</h5>
          <PortalUserBar userId={userId} setUserId={setUserId} />
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.supplierPortal.time")}</th>
                  <th>{t("mer.supplierPortal.purchaseOrder")}</th>
                  <th>{t("mer.supplierPortal.listingType")}</th>
                  <th>{t("mer.supplierPortal.confirmationLine")}</th>
                  <th>{t("mer.supplierPortal.newDeliveryDate")}</th>
                  <th>{t("mer.supplierPortal.reason")}</th>
                </tr>
              </thead>
              <tbody>
                {confirmations.map(c => (
                  <tr key={c.id}>
                    <td>{fmtTime(c.createdAt)}</td>
                    <td>{c.purchaseOrderId}</td>
                    <td>
                      <Badge color="info">
                        {STATUS_LABEL_KEYS[c.mode] ? t(STATUS_LABEL_KEYS[c.mode]) : c.mode}
                      </Badge>
                    </td>
                    <td>
                      {c.lines.map(l => `${l.sku} × ${l.quantity}`).join(", ") || "—"}
                    </td>
                    <td>{fmtDate(c.newExpectedDate)}</td>
                    <td>{c.reason ?? "—"}</td>
                  </tr>
                ))}
                {confirmations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      {userId
                        ? t("mer.supplierPortal.noConfirmationsYet")
                        : t("mer.supplierPortal.enterAUseridToViewTheConfirmation")}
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
    </React.Fragment>
  );
};

const NotificationsView = () => {
  const { t } = useTranslation();
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [notifications, setNotifications] = useState<SupplierNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const KIND_LABEL: Record<string, string> = {
    "order-issued": t("mer.supplierPortal.purchaseOrderIssued"),
    "goods-received": t("mer.supplierPortal.goodsReceived"),
    "document-status": t("mer.supplierPortal.documentStatus"),
    "payment-made": t("mer.supplierPortal.paid"),
  };

  const load = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listOwnNotifications(orgId, userId, page, pageSize);
      setNotifications(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">{t("mer.supplierPortal.supplierNotifications")}</h5>
          <p className="text-muted">
            
            {t("mer.supplierPortal.notificationsAreCreatedFromRealBackboneEvents")}
          </p>
          <PortalUserBar userId={userId} setUserId={setUserId} />
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.supplierPortal.time")}</th>
                  <th>{t("mer.supplierPortal.type")}</th>
                  <th>{t("mer.supplierPortal.reference")}</th>
                  <th>{t("mer.supplierPortal.content")}</th>
                </tr>
              </thead>
              <tbody>
                {notifications.map(n => (
                  <tr key={n.id}>
                    <td>{fmtTime(n.createdAt)}</td>
                    <td>
                      <Badge color="primary">
                        {KIND_LABEL[n.kind] ?? enumLabel(t, n.kind)}
                      </Badge>
                    </td>
                    <td>{n.referenceId ? t("mer.supplierPortal.purchaseOrder02e8") : "—"}</td>
                    <td>{n.message}</td>
                  </tr>
                ))}
                {notifications.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      {userId
                        ? t("mer.supplierPortal.noNotificationsYet")
                        : t("mer.supplierPortal.enterAUseridToViewTheSupplier42c2")}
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
    </React.Fragment>
  );
};

const SupplierPortalSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title={t("mer.supplierPortal.supplierPortalAdmin")} pageTitle={t("mer.supplierPortal.supplyChain")} />
          {section === "accounts" && <AccountsView />}
          {section === "purchase-orders" && <PurchaseOrdersView />}
          {section === "asn" && <AsnView />}
          {section === "documents" && <DocumentsView />}
          {section === "payables" && <PayablesView />}
          {section === "confirmations" && <ConfirmationsView />}
          {section === "notifications" && <NotificationsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default SupplierPortalSection;
