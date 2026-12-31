"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Label,
  Row,
  Table,
} from "reactstrap";
import {
  ErrorNotice,
  errText,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import { notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { matchesSearch } from "@/lib/mer/text";
import {
  resolveMvDispute as resolveDispute,
  decideMvKyc,
  decideMvPayout,
  decideMvReturn,
  decideMvSellerProduct,
  decideMvSettlement,
  generateMvSettlements,
  listMvCommissionRules,
  listMvDisputes,
  listMvPayouts,
  listMvReturns,
  listMvSellerProducts,
  listMvSellers,
  listMvSettlements,
  listMvSubOrders,
  multivendorOrgId,
  mvReport,
  registerMvSeller,
  setMvCommissionRule,
  submitMvSellerProduct,
  transitionMvSubOrder,
  type MvDispute,
  type MvPayout,
  type MvReport,
  type MvReturn,
  type MvSeller,
  type MvSellerProduct,
  type MvSettlement,
  type MvSubOrder,
} from "@/lib/mer/multivendor";

/**
 * Multivendor marketplace admin (module 03), Velzon/template_admin
 * components wired to the real mv_* APIs: seller KYC, listing
 * approval, per-seller sub-orders, returns, disputes, payouts,
 * settlements, commission rules and the marketplace report.
 * Actions are inline page controls (no popup), search is
 * diacritic-insensitive, text is vi/en via mer.multivendor.* keys.
 */

const STATUS_COLOR: Record<string, string> = {
  approved: "success",
  pending: "warning",
  rejected: "danger",
  suspended: "dark",
  confirmed: "info",
  packed: "info",
  shipped: "primary",
  delivered: "success",
  cancelled: "danger",
  returned: "warning",
  requested: "warning",
  received: "info",
  refunded: "success",
  open: "danger",
  seller_responded: "warning",
  resolved_buyer: "info",
  resolved_seller: "success",
  closed: "dark",
  paid: "success",
  draft: "secondary",
  finalized: "info",
};

function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  return (
    <Badge color={STATUS_COLOR[status] ?? "secondary"}>
      {t(`mer.multivendor.status.${status}`, status)}
    </Badge>
  );
}

function useLoader<T>(load: (orgId: string) => Promise<T>, empty: T) {
  const orgId = useOrgId(multivendorOrgId);
  const [data, setData] = useState<T>(empty);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!orgId) return;
    try {
      setData(await load(orgId));
      setError("");
    } catch (e) {
      setError(errText(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { orgId, data, error, reload };
}

function SearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Input
      type="search"
      value={value}
      placeholder={t("mer.multivendor.search")}
      onChange={e => onChange(e.target.value)}
      className="mb-3"
    />
  );
}

async function act(
  fn: () => Promise<unknown>,
  success: string,
  reload: () => Promise<void>
) {
  try {
    await fn();
    notifySuccess(success);
    await reload();
  } catch (e) {
    notifyError(errText(e));
  }
}

function SellersSection() {
  const { t } = useTranslation();
  const { orgId, data, error, reload } = useLoader<MvSeller[]>(
    listMvSellers,
    []
  );
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    code: "",
    shopName: "",
    slug: "",
    phone: "",
    email: "",
    commissionPercent: "",
    shippingFeeVnd: "",
  });
  const rows = data.filter(s =>
    matchesSearch(search, s.code, s.shop_name, s.slug)
  );
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.multivendor.sellers")}
              </h5>
              <SearchBox value={search} onChange={setSearch} />
              <div className="table-responsive">
                <Table className="align-middle table-nowrap mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.multivendor.shop")}</th>
                      <th>{t("mer.multivendor.kyc")}</th>
                      <th>{t("mer.multivendor.commission")}</th>
                      <th>{t("mer.multivendor.balance")}</th>
                      <th>{t("mer.multivendor.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(s => (
                      <tr key={s.code}>
                        <td>
                          <div className="fw-medium">{s.shop_name}</div>
                          <div className="text-muted">
                            {s.code}
                            {s.slug ? ` · /${s.slug}` : ""}
                          </div>
                        </td>
                        <td>
                          <StatusBadge status={s.kyc_status} />
                        </td>
                        <td>{s.commission_percent}%</td>
                        <td>{fmtVnd(Number(s.balance_vnd))}</td>
                        <td>
                          {s.kyc_status !== "approved" && (
                            <Button
                              size="sm"
                              color="success"
                              className="me-1"
                              onClick={() =>
                                void act(
                                  () => decideMvKyc(orgId, s.code, "approved"),
                                  t("mer.multivendor.saved"),
                                  reload
                                )
                              }
                            >
                              {t("mer.multivendor.approve")}
                            </Button>
                          )}
                          {s.kyc_status === "pending" && (
                            <Button
                              size="sm"
                              color="danger"
                              outline
                              className="me-1"
                              onClick={() =>
                                void act(
                                  () => decideMvKyc(orgId, s.code, "rejected"),
                                  t("mer.multivendor.saved"),
                                  reload
                                )
                              }
                            >
                              {t("mer.multivendor.reject")}
                            </Button>
                          )}
                          {s.kyc_status === "approved" && (
                            <Button
                              size="sm"
                              color="dark"
                              outline
                              onClick={() =>
                                void act(
                                  () =>
                                    decideMvKyc(orgId, s.code, "suspended"),
                                  t("mer.multivendor.saved"),
                                  reload
                                )
                              }
                            >
                              {t("mer.multivendor.suspend")}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          {t("mer.multivendor.emptySellers")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.multivendor.addSeller")}
              </h5>
              {(
                [
                  ["code", "mer.multivendor.code"],
                  ["shopName", "mer.multivendor.shopName"],
                  ["slug", "mer.multivendor.slug"],
                  ["phone", "mer.multivendor.phone"],
                  ["email", "mer.multivendor.email"],
                  ["commissionPercent", "mer.multivendor.commission"],
                  ["shippingFeeVnd", "mer.multivendor.shippingFee"],
                ] as const
              ).map(([field, label]) => (
                <div className="mb-2" key={field}>
                  <Label>{t(label)}</Label>
                  <Input
                    value={form[field]}
                    onChange={e =>
                      setForm({ ...form, [field]: e.target.value })
                    }
                  />
                </div>
              ))}
              <Button
                color="primary"
                onClick={() =>
                  void act(
                    () =>
                      registerMvSeller(orgId, {
                        ...form,
                        commissionPercent:
                          Number(form.commissionPercent) || 0,
                        shippingFeeVnd: Number(form.shippingFeeVnd) || 0,
                      }),
                    t("mer.multivendor.saved"),
                    reload
                  )
                }
              >
                {t("mer.multivendor.save")}
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

function SellerProductsSection() {
  const { t } = useTranslation();
  const { orgId, data, error, reload } = useLoader<MvSellerProduct[]>(
    listMvSellerProducts,
    []
  );
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ sellerCode: "", productSku: "" });
  const rows = data.filter(p =>
    matchesSearch(search, p.product_sku, p.product_name, p.shop_name)
  );
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.multivendor.sellerProducts")}
          </h5>
          <Row className="mb-3">
            <Col md={3}>
              <Input
                placeholder={t("mer.multivendor.sellerCode")}
                value={form.sellerCode}
                onChange={e =>
                  setForm({ ...form, sellerCode: e.target.value })
                }
              />
            </Col>
            <Col md={3}>
              <Input
                placeholder={t("mer.multivendor.productSku")}
                value={form.productSku}
                onChange={e =>
                  setForm({ ...form, productSku: e.target.value })
                }
              />
            </Col>
            <Col md={2}>
              <Button
                color="primary"
                onClick={() =>
                  void act(
                    () =>
                      submitMvSellerProduct(
                        orgId,
                        form.sellerCode,
                        form.productSku
                      ),
                    t("mer.multivendor.saved"),
                    reload
                  )
                }
              >
                {t("mer.multivendor.submitListing")}
              </Button>
            </Col>
          </Row>
          <SearchBox value={search} onChange={setSearch} />
          <div className="table-responsive">
            <Table className="align-middle table-nowrap mb-0">
              <thead>
                <tr>
                  <th>{t("mer.multivendor.product")}</th>
                  <th>{t("mer.multivendor.shop")}</th>
                  <th>{t("mer.multivendor.price")}</th>
                  <th>{t("mer.multivendor.statusLabel")}</th>
                  <th>{t("mer.multivendor.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(p => (
                  <tr key={p.id}>
                    <td>
                      <div className="fw-medium">{p.product_name}</div>
                      <div className="text-muted">{p.product_sku}</div>
                    </td>
                    <td>{p.shop_name}</td>
                    <td>
                      {p.price_vnd ? fmtVnd(Number(p.price_vnd)) : "—"}
                    </td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td>
                      {p.status === "pending" && (
                        <React.Fragment>
                          <Button
                            size="sm"
                            color="success"
                            className="me-1"
                            onClick={() =>
                              void act(
                                () =>
                                  decideMvSellerProduct(
                                    orgId,
                                    p.product_sku,
                                    "approved"
                                  ),
                                t("mer.multivendor.saved"),
                                reload
                              )
                            }
                          >
                            {t("mer.multivendor.approve")}
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() =>
                              void act(
                                () =>
                                  decideMvSellerProduct(
                                    orgId,
                                    p.product_sku,
                                    "rejected"
                                  ),
                                t("mer.multivendor.saved"),
                                reload
                              )
                            }
                          >
                            {t("mer.multivendor.reject")}
                          </Button>
                        </React.Fragment>
                      )}
                      {p.status === "approved" && (
                        <Button
                          size="sm"
                          color="dark"
                          outline
                          onClick={() =>
                            void act(
                              () =>
                                decideMvSellerProduct(
                                  orgId,
                                  p.product_sku,
                                  "suspended"
                                ),
                              t("mer.multivendor.saved"),
                              reload
                            )
                          }
                        >
                          {t("mer.multivendor.suspend")}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      {t("mer.multivendor.emptyListings")}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

const NEXT_STATUS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["packed", "shipped", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered"],
};

function SubOrdersSection() {
  const { t } = useTranslation();
  const { orgId, data, error, reload } = useLoader<MvSubOrder[]>(
    listMvSubOrders,
    []
  );
  const [search, setSearch] = useState("");
  const [tracking, setTracking] = useState<Record<string, string>>({});
  const rows = data.filter(o =>
    matchesSearch(search, o.code, o.parent_order_code, o.shop_name)
  );
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.multivendor.subOrders")}
          </h5>
          <SearchBox value={search} onChange={setSearch} />
          <div className="table-responsive">
            <Table className="align-middle table-nowrap mb-0">
              <thead>
                <tr>
                  <th>{t("mer.multivendor.order")}</th>
                  <th>{t("mer.multivendor.shop")}</th>
                  <th>{t("mer.multivendor.subtotal")}</th>
                  <th>{t("mer.multivendor.shippingFee")}</th>
                  <th>{t("mer.multivendor.total")}</th>
                  <th>{t("mer.multivendor.statusLabel")}</th>
                  <th>{t("mer.multivendor.tracking")}</th>
                  <th>{t("mer.multivendor.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(o => (
                  <tr key={o.code}>
                    <td>
                      <div className="fw-medium">{o.code}</div>
                      <div className="text-muted">{o.parent_order_code}</div>
                    </td>
                    <td>{o.shop_name}</td>
                    <td>{fmtVnd(Number(o.subtotal_vnd))}</td>
                    <td>{fmtVnd(Number(o.shipping_fee_vnd))}</td>
                    <td>{fmtVnd(Number(o.total_vnd))}</td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      <Input
                        bsSize="sm"
                        placeholder={t("mer.multivendor.tracking")}
                        value={tracking[o.code] ?? o.tracking_code ?? ""}
                        onChange={e =>
                          setTracking({
                            ...tracking,
                            [o.code]: e.target.value,
                          })
                        }
                      />
                    </td>
                    <td>
                      {(NEXT_STATUS[o.status] ?? []).map(next => (
                        <Button
                          key={next}
                          size="sm"
                          color={next === "cancelled" ? "danger" : "primary"}
                          outline={next === "cancelled"}
                          className="me-1"
                          onClick={() =>
                            void act(
                              () =>
                                transitionMvSubOrder(
                                  orgId,
                                  o.code,
                                  next,
                                  "",
                                  tracking[o.code] ?? ""
                                ),
                              t("mer.multivendor.saved"),
                              reload
                            )
                          }
                        >
                          {t(`mer.multivendor.status.${next}`, next)}
                        </Button>
                      ))}
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={8} className="text-muted">
                      {t("mer.multivendor.emptySubOrders")}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function PayoutsSection() {
  const { t } = useTranslation();
  const { orgId, data, error, reload } = useLoader<MvPayout[]>(
    listMvPayouts,
    []
  );
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.multivendor.payouts")}</h5>
          <div className="table-responsive">
            <Table className="align-middle table-nowrap mb-0">
              <thead>
                <tr>
                  <th>{t("mer.multivendor.code")}</th>
                  <th>{t("mer.multivendor.shop")}</th>
                  <th>{t("mer.multivendor.amount")}</th>
                  <th>{t("mer.multivendor.statusLabel")}</th>
                  <th>{t("mer.multivendor.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {data.map(p => (
                  <tr key={p.code}>
                    <td className="fw-medium">{p.code}</td>
                    <td>{p.shop_name}</td>
                    <td>{fmtVnd(Number(p.amount_vnd))}</td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td>
                      {p.status === "pending" && (
                        <React.Fragment>
                          <Button
                            size="sm"
                            color="success"
                            className="me-1"
                            onClick={() =>
                              void act(
                                () =>
                                  decideMvPayout(orgId, p.code, "approved"),
                                t("mer.multivendor.saved"),
                                reload
                              )
                            }
                          >
                            {t("mer.multivendor.approve")}
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() =>
                              void act(
                                () =>
                                  decideMvPayout(orgId, p.code, "rejected"),
                                t("mer.multivendor.saved"),
                                reload
                              )
                            }
                          >
                            {t("mer.multivendor.reject")}
                          </Button>
                        </React.Fragment>
                      )}
                      {p.status === "approved" && (
                        <Button
                          size="sm"
                          color="primary"
                          onClick={() =>
                            void act(
                              () => decideMvPayout(orgId, p.code, "paid"),
                              t("mer.multivendor.saved"),
                              reload
                            )
                          }
                        >
                          {t("mer.multivendor.markPaid")}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!data.length && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      {t("mer.multivendor.emptyPayouts")}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function ReturnsSection() {
  const { t } = useTranslation();
  const { orgId, data, error, reload } = useLoader<MvReturn[]>(
    listMvReturns,
    []
  );
  const next: Record<string, string[]> = {
    requested: ["approved", "rejected"],
    approved: ["received"],
    received: ["refunded"],
  };
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.multivendor.returns")}</h5>
          <div className="table-responsive">
            <Table className="align-middle table-nowrap mb-0">
              <thead>
                <tr>
                  <th>{t("mer.multivendor.code")}</th>
                  <th>{t("mer.multivendor.order")}</th>
                  <th>{t("mer.multivendor.reason")}</th>
                  <th>{t("mer.multivendor.amount")}</th>
                  <th>{t("mer.multivendor.statusLabel")}</th>
                  <th>{t("mer.multivendor.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {data.map(r => (
                  <tr key={r.code}>
                    <td className="fw-medium">{r.code}</td>
                    <td>{r.sub_order_code}</td>
                    <td>{r.reason}</td>
                    <td>{fmtVnd(Number(r.amount_vnd))}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      {(next[r.status] ?? []).map(decision => (
                        <Button
                          key={decision}
                          size="sm"
                          color="primary"
                          className="me-1"
                          onClick={() =>
                            void act(
                              () => decideMvReturn(orgId, r.code, decision),
                              t("mer.multivendor.saved"),
                              reload
                            )
                          }
                        >
                          {t(`mer.multivendor.status.${decision}`, decision)}
                        </Button>
                      ))}
                    </td>
                  </tr>
                ))}
                {!data.length && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      {t("mer.multivendor.emptyReturns")}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function DisputesSection() {
  const { t } = useTranslation();
  const { orgId, data, error, reload } = useLoader<MvDispute[]>(
    listMvDisputes,
    []
  );
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.multivendor.disputes")}</h5>
          <div className="table-responsive">
            <Table className="align-middle table-nowrap mb-0">
              <thead>
                <tr>
                  <th>{t("mer.multivendor.code")}</th>
                  <th>{t("mer.multivendor.order")}</th>
                  <th>{t("mer.multivendor.reason")}</th>
                  <th>{t("mer.multivendor.sellerResponse")}</th>
                  <th>{t("mer.multivendor.amount")}</th>
                  <th>{t("mer.multivendor.statusLabel")}</th>
                  <th>{t("mer.multivendor.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {data.map(d => (
                  <tr key={d.code}>
                    <td className="fw-medium">{d.code}</td>
                    <td>{d.sub_order_code}</td>
                    <td>{d.reason}</td>
                    <td>{d.seller_response}</td>
                    <td>{fmtVnd(Number(d.amount_vnd))}</td>
                    <td>
                      <StatusBadge status={d.status} />
                    </td>
                    <td>
                      {["open", "seller_responded"].includes(d.status) &&
                        ["resolved_buyer", "resolved_seller", "closed"].map(
                          decision => (
                            <Button
                              key={decision}
                              size="sm"
                              color="primary"
                              outline
                              className="me-1"
                              onClick={() =>
                                void act(
                                  () =>
                                    resolveDispute(orgId, d.code, decision),
                                  t("mer.multivendor.saved"),
                                  reload
                                )
                              }
                            >
                              {t(
                                `mer.multivendor.status.${decision}`,
                                decision
                              )}
                            </Button>
                          )
                        )}
                    </td>
                  </tr>
                ))}
                {!data.length && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      {t("mer.multivendor.emptyDisputes")}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function SettlementsSection() {
  const { t } = useTranslation();
  const { orgId, data, error, reload } = useLoader<MvSettlement[]>(
    listMvSettlements,
    []
  );
  const [period, setPeriod] = useState({ start: "", end: "" });
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.multivendor.settlements")}
          </h5>
          <Row className="mb-3">
            <Col md={3}>
              <Label>{t("mer.multivendor.periodStart")}</Label>
              <Input
                type="date"
                value={period.start}
                onChange={e => setPeriod({ ...period, start: e.target.value })}
              />
            </Col>
            <Col md={3}>
              <Label>{t("mer.multivendor.periodEnd")}</Label>
              <Input
                type="date"
                value={period.end}
                onChange={e => setPeriod({ ...period, end: e.target.value })}
              />
            </Col>
            <Col md={3} className="d-flex align-items-end">
              <Button
                color="primary"
                onClick={() =>
                  void act(
                    () =>
                      generateMvSettlements(orgId, period.start, period.end),
                    t("mer.multivendor.saved"),
                    reload
                  )
                }
              >
                {t("mer.multivendor.generate")}
              </Button>
            </Col>
          </Row>
          <div className="table-responsive">
            <Table className="align-middle table-nowrap mb-0">
              <thead>
                <tr>
                  <th>{t("mer.multivendor.code")}</th>
                  <th>{t("mer.multivendor.shop")}</th>
                  <th>{t("mer.multivendor.gross")}</th>
                  <th>{t("mer.multivendor.commissionAmount")}</th>
                  <th>{t("mer.multivendor.refunds")}</th>
                  <th>{t("mer.multivendor.net")}</th>
                  <th>{t("mer.multivendor.statusLabel")}</th>
                  <th>{t("mer.multivendor.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {data.map(s => (
                  <tr key={s.code}>
                    <td className="fw-medium">{s.code}</td>
                    <td>{s.shop_name}</td>
                    <td>{fmtVnd(Number(s.gross_vnd))}</td>
                    <td>{fmtVnd(Number(s.commission_vnd))}</td>
                    <td>{fmtVnd(Number(s.refund_vnd))}</td>
                    <td>{fmtVnd(Number(s.net_vnd))}</td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td>
                      {s.status === "draft" && (
                        <Button
                          size="sm"
                          color="primary"
                          onClick={() =>
                            void act(
                              () =>
                                decideMvSettlement(
                                  orgId,
                                  s.code,
                                  "finalized"
                                ),
                              t("mer.multivendor.saved"),
                              reload
                            )
                          }
                        >
                          {t("mer.multivendor.finalize")}
                        </Button>
                      )}
                      {s.status === "finalized" && (
                        <Button
                          size="sm"
                          color="success"
                          onClick={() =>
                            void act(
                              () => decideMvSettlement(orgId, s.code, "paid"),
                              t("mer.multivendor.saved"),
                              reload
                            )
                          }
                        >
                          {t("mer.multivendor.markPaid")}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!data.length && (
                  <tr>
                    <td colSpan={8} className="text-muted">
                      {t("mer.multivendor.emptySettlements")}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

function ReportsSection() {
  const { t } = useTranslation();
  const { data, error } = useLoader<MvReport | null>(mvReport, null);
  const cards: [string, string][] = data
    ? [
        ["mer.multivendor.sellers", data.sellers],
        ["mer.multivendor.sellersApproved", data.sellers_approved],
        ["mer.multivendor.sellersPendingKyc", data.sellers_pending_kyc],
        ["mer.multivendor.gross", fmtVnd(Number(data.gross_vnd))],
        [
          "mer.multivendor.commissionAmount",
          fmtVnd(Number(data.commission_vnd)),
        ],
        ["mer.multivendor.payoutOwed", fmtVnd(Number(data.payout_owed_vnd))],
        [
          "mer.multivendor.payoutPending",
          fmtVnd(Number(data.payout_pending_vnd)),
        ],
      ]
    : [];
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        {cards.map(([label, value]) => (
          <Col key={label} xl={3} md={6}>
            <Card>
              <CardBody>
                <p className="text-muted mb-1">{t(label)}</p>
                <h4 className="mb-0">{value}</h4>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
    </React.Fragment>
  );
}

function CommissionRulesSection() {
  const { t } = useTranslation();
  const { orgId, data, error, reload } = useLoader<
    { category_slug: string; commission_percent: string }[]
  >(listMvCommissionRules, []);
  const [form, setForm] = useState({ categorySlug: "", percent: "" });
  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.multivendor.commissionRules")}
          </h5>
          <Row className="mb-3">
            <Col md={4}>
              <Input
                placeholder={t("mer.multivendor.categorySlug")}
                value={form.categorySlug}
                onChange={e =>
                  setForm({ ...form, categorySlug: e.target.value })
                }
              />
            </Col>
            <Col md={3}>
              <Input
                type="number"
                placeholder={t("mer.multivendor.commission")}
                value={form.percent}
                onChange={e => setForm({ ...form, percent: e.target.value })}
              />
            </Col>
            <Col md={2}>
              <Button
                color="primary"
                onClick={() =>
                  void act(
                    () =>
                      setMvCommissionRule(
                        orgId,
                        form.categorySlug,
                        Number(form.percent) || 0
                      ),
                    t("mer.multivendor.saved"),
                    reload
                  )
                }
              >
                {t("mer.multivendor.save")}
              </Button>
            </Col>
          </Row>
          <div className="table-responsive">
            <Table className="align-middle table-nowrap mb-0">
              <thead>
                <tr>
                  <th>{t("mer.multivendor.categorySlug")}</th>
                  <th>{t("mer.multivendor.commission")}</th>
                </tr>
              </thead>
              <tbody>
                {data.map(rule => (
                  <tr key={rule.category_slug}>
                    <td>{rule.category_slug || t("mer.multivendor.defaultRule")}</td>
                    <td>{rule.commission_percent}%</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

export default function MultivendorSection({ section }: { section: string }) {
  switch (section) {
    case "sellers":
      return <SellersSection />;
    case "seller-products":
      return <SellerProductsSection />;
    case "sub-orders":
      return <SubOrdersSection />;
    case "payouts":
      return <PayoutsSection />;
    case "returns":
      return <ReturnsSection />;
    case "disputes":
      return <DisputesSection />;
    case "settlements":
      return <SettlementsSection />;
    case "reports":
      return <ReportsSection />;
    case "commission-rules":
      return <CommissionRulesSection />;
    default:
      return <ReportsSection />;
  }
}
