"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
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
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  createCustomerBooking,
  createReturnRequest,
  createSelfServiceAccount,
  deactivateSelfServiceAccount,
  getCustomerLoyalty,
  getCustomerOrder,
  getOrderTracking,
  listCustomerBookings,
  listCustomerOrders,
  listCustomerReturns,
  listCustomerWarranty,
  listSelfServiceAccounts,
  selfServiceOrgId,
  updateNotificationPreferences,
  type CustomerAccount,
  type NotificationChannel,
  type NotificationTopic,
  type ReturnRequest,
  type SelfServiceLoyalty,
  type SelfServiceOrder,
  type SelfServiceOrderTracking,
  type SelfServiceWarrantyItem,
  type SelfServiceBooking,
} from "@/lib/mer/selfService";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// customer-self-service admin oversight screens (frontend Phase 6).
// Submenus (from the generated menu map): accounts / orders / returns
// / loyalty / warranty / bookings / notification-preferences.
// Customers act through their own portal session; the customer-scoped
// views here carry a userId exactly like the portal does (CSS-01) so
// staff see precisely what the customer sees — nothing more.
// ─────────────────────────────────────────────────────────────────────────────

const TOPICS: NotificationTopic[] = ["order", "promotion", "warranty", "loyalty"];
const CHANNELS: NotificationChannel[] = ["push", "sms", "email", "zalo"];

const AccountsView = ({ onPickUser }: { onPickUser: (userId: string) => void }) => {
  const { t } = useTranslation();
  const orgId = useOrgId(selfServiceOrgId);
  const [page, setPage] = useState<PageResult<CustomerAccount> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ userId: "", customerId: "", displayName: "", email: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listSelfServiceAccounts(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.selfService.couldNotLoadSelfServiceAccounts")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.selfService.linkCustomerAccountCss01")}</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.selfService.customerSignInAccount")}</Label>
                <Input value={form.userId} onChange={e => setForm({ ...form, userId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.selfService.customerProfile")}</Label>
                <Input value={form.customerId} onChange={e => setForm({ ...form, customerId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.selfService.displayName")}</Label>
                <Input value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Email</Label>
                <Input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.userId || !form.customerId}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                try {
                  await createSelfServiceAccount(orgId, {
                    userId: form.userId,
                    customerId: form.customerId,
                    displayName: form.displayName || undefined,
                    email: form.email || undefined,
                  });
                  setSuccess(t("mer.selfService.selfServiceAccountLinked"));
                  await load();
                } catch (e) {
                  setError(errText(e, t("mer.selfService.couldNotLinkTheAccount")));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : t("mer.selfService.linkAccount")}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.selfService.selfServiceAccounts")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.selfService.customer")}</th>
                <th>{t("mer.selfService.notificationPreferences")}</th>
                <th>{t("mer.selfService.enabled")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(a => (
                <tr key={a.id}>
                  <td className="fw-medium">
                    {a.displayName ?? "—"}
                    <div className="text-muted fs-12">{a.email ?? ""}</div>
                  </td>
                  <td className="fs-12">
                    {TOPICS.map(entry => {
                      const channels = a.notificationPreferences[entry];
                      return (
                        <div key={entry}>
                          {entry}: {channels && channels.length > 0 ? channels.join(", ") : t("mer.selfService.default")}
                        </div>
                      );
                    })}
                  </td>
                  <td>
                    <Badge color={a.active ? "success" : "secondary"}>{a.active ? t("mer.selfService.on") : t("mer.selfService.off")}</Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button size="sm" color="primary" outline onClick={() => onPickUser(a.userId)}>
                      
                      {t("mer.selfService.viewCustomerData")}
                    </Button>{" "}
                    {a.active && (
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        onClick={() =>
                          void (async () => {
                            try {
                              await deactivateSelfServiceAccount(orgId, a.id);
                              setSuccess(t("mer.selfService.selfServiceAccountDisabled"));
                              await load();
                            } catch (e) {
                              setError(errText(e, t("mer.selfService.couldNotDisableTheAccount")));
                            }
                          })()
                        }
                      >
                        
                        {t("mer.selfService.disable")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const useUserId = (initial: string) => {
  const [userId, setUserId] = useState(initial);
  useEffect(() => {
    if (initial) setUserId(initial);
  }, [initial]);
  return { userId, setUserId };
};

const OrdersView = ({ userId: initialUserId }: { userId: string }) => {
  const { t } = useTranslation();
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [page, setPage] = useState<PageResult<SelfServiceOrder> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [tracking, setTracking] = useState<SelfServiceOrderTracking | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId || !userId) return;
    try {
      setPage(await listCustomerOrders(orgId, userId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.selfService.couldNotLoadTheCustomerSOrders")));
    }
  }, [orgId, userId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("mer.selfService.customerAccount")}</Label>
              <Input value={userId} onChange={e => { setUserId(e.target.value); setPageNum(1); }} placeholder={t("mer.common.userId")} />
            </FormGroup>
          </div>
          <h5 className="card-title mb-3">{t("mer.selfService.customerOrdersAllSourcesPosOmnichannelB2b")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.selfService.order")}</th>
                <th>{t("mer.selfService.source")}</th>
                <th>{t("mer.selfService.status")}</th>
                <th>{t("mer.selfService.lines")}</th>
                <th className="text-end">{t("mer.selfService.total")}</th>
                <th>{t("mer.selfService.createdAt")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(o => (
                <tr key={o.source + o.id}>
                  <td>
                    <code>{o.number ?? t("mer.selfService.order")}</code>
                  </td>
                  <td>{enumLabel(t, o.source)}</td>
                  <td>
                    <Badge color="info">{enumLabel(t, o.status)}</Badge>
                  </td>
                  <td className="fs-12">
                    {o.lines.map(l => `${l.sku} ×${l.quantity}`).join(" · ")}
                  </td>
                  <td className="text-end fw-medium">{fmtVnd(o.total)}</td>
                  <td className="fs-13">{fmtTime(o.createdAt)}</td>
                  <td>
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            setTracking(await getOrderTracking(orgId, userId, o.source, o.id));
                          } catch (e) {
                            setError(errText(e, t("mer.selfService.couldNotLoadTheOrderJourney")));
                          }
                        })()
                      }
                    >
                      
                      {t("mer.selfService.journey")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          {tracking && (
            <div className="mt-3">
              <h6>
                
                {t("mer.selfService.orderJourneyShipment")} {tracking.shipmentNumber ?? "—"} (
                {tracking.shipmentStatus ?? t("mer.selfService.noShipmentYet")}{t("mer.selfService.trackingCode")} {tracking.trackingCode ?? "—"}
              </h6>
              <ul className="fs-13 mb-0">
                {tracking.events.map((ev, i) => (
                  <li key={i}>
                    {fmtTime(ev.occurredAt)} — {ev.status}
                    {ev.note ? ` · ${ev.note}` : ""}
                  </li>
                ))}
                {tracking.events.length === 0 && <li>{t("mer.selfService.noShippingEventsYet")}</li>}
              </ul>
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ReturnsView = ({ userId: initialUserId }: { userId: string }) => {
  const { t } = useTranslation();
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [page, setPage] = useState<PageResult<ReturnRequest> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ source: "pos", orderId: "", reason: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId || !userId) return;
    try {
      setPage(await listCustomerReturns(orgId, userId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.selfService.couldNotLoadReturnRequests")));
    }
  }, [orgId, userId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3 flex-wrap">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("mer.selfService.customerAccount")}</Label>
              <Input value={userId} onChange={e => { setUserId(e.target.value); setPageNum(1); }} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>{t("mer.selfService.orderSource")}</Label>
              <Input type="select" value={form.source} onChange={e => setForm({ ...form, source: e.target.value })}>
                {["pos", "omnichannel", "b2b"].map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("mer.common.orderId")}</Label>
              <Input value={form.orderId} onChange={e => setForm({ ...form, orderId: e.target.value })} />
            </FormGroup>
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("mer.selfService.returnReason")}</Label>
              <Input value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
            </FormGroup>
            <Button
              color="primary"
              disabled={busy || !userId || !form.orderId || !form.reason}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await createReturnRequest(orgId, {
                      userId,
                      source: form.source as ReturnRequest["source"],
                      orderId: form.orderId,
                      reason: form.reason,
                    });
                    setSuccess(t("mer.selfService.returnRequestCreatedWithinThePolicyWindow"));
                    await load();
                  } catch (e) {
                    setError(errText(e, t("mer.selfService.couldNotCreateTheReturnRequestCheck")));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : t("mer.selfService.createReturnRequest")}
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.selfService.order")}</th>
                <th>{t("mer.selfService.reason")}</th>
                <th>{t("mer.selfService.status")}</th>
                <th>{t("mer.selfService.policyWindow")}</th>
                <th>{t("mer.selfService.createdAt")}</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td className="fs-13">
                    
                    {t("mer.selfService.order")} {enumLabel(t, r.source)}
                    <div className="text-muted fs-12">{r.lines.map(l => `${l.sku} ×${l.quantity}`).join(" · ")}</div>
                  </td>
                  <td className="fs-13">{r.reason}</td>
                  <td>
                    <Badge color={r.status === "requested" ? "info" : "secondary"}>{enumLabel(t, r.status)}</Badge>
                  </td>
                  <td className="fs-13">
                    {r.policyWindowDays}  {t("mer.selfService.daysExpires")} {fmtTime(r.policyWindowEndsAt)}
                  </td>
                  <td className="fs-13">{fmtTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.selfService.refundRestockingHandlingBelongsToTheSales")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const LoyaltyView = ({ userId: initialUserId }: { userId: string }) => {
  const { t } = useTranslation();
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [loyalty, setLoyalty] = useState<SelfServiceLoyalty | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("mer.selfService.customerAccount")}</Label>
              <Input value={userId} onChange={e => setUserId(e.target.value)} />
            </FormGroup>
            <Button
              color="primary"
              disabled={!userId}
              onClick={() =>
                void (async () => {
                  try {
                    setLoyalty(await getCustomerLoyalty(orgId, userId));
                  } catch (e) {
                    setError(errText(e, t("mer.selfService.couldNotLoadRewardPoints")));
                  }
                })()
              }
            >
              
              {t("mer.selfService.viewPointsTier")}
            </Button>
          </div>
          {loyalty && (
            <Row>
              {[
                [t("mer.selfService.pointsBalance"), fmtNum(loyalty.pointsBalance)],
                [t("mer.selfService.usablePoints"), fmtNum(loyalty.pointsSpendable)],
                [t("mer.selfService.conversion"), t("mer.selfService.n1PointValueVnd", { v0: fmtNum(loyalty.pointsToVnd) })],
                [t("mer.selfService.tierByPoints"), loyalty.pointsTier],
                [t("mer.selfService.tierBySpending"), loyalty.spendTier],
                [t("mer.selfService.effectiveTier"), loyalty.effectiveTier],
              ].map(([label, value]) => (
                <Col key={label} md={4} xl={2} className="mb-3">
                  <p className="text-muted fs-13 mb-1">{label}</p>
                  <h5 className="mb-0">{value}</h5>
                </Col>
              ))}
              <Col md={12}>
                <p className="text-muted fs-13 mb-0">
                  
                  {t("mer.selfService.offersByProductGroup")}{" "}
                  {Object.entries(loyalty.discountPercentByCategory)
                    .map(([cat, pctValue]) => `${cat}: ${pctValue}%`)
                    .join(" · ") || "—"}
                  
                  {t("mer.selfService.theEffectiveTierIsTheHigherOf")}
                </p>
              </Col>
            </Row>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const WarrantyView = ({ userId: initialUserId }: { userId: string }) => {
  const { t } = useTranslation();
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [items, setItems] = useState<SelfServiceWarrantyItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("mer.selfService.customerAccount")}</Label>
              <Input value={userId} onChange={e => setUserId(e.target.value)} />
            </FormGroup>
            <Button
              color="primary"
              disabled={!userId}
              onClick={() =>
                void (async () => {
                  try {
                    setItems(await listCustomerWarranty(orgId, userId));
                  } catch (e) {
                    setError(errText(e, t("mer.selfService.couldNotLoadWarranties")));
                  }
                })()
              }
            >
              
              {t("mer.selfService.viewWarranties")}
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.selfService.serial")}</th>
                <th>SKU</th>
                <th>{t("mer.selfService.scope")}</th>
                <th>{t("mer.selfService.expires")}</th>
                <th>{t("mer.selfService.openRequests")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.serialId}>
                  <td>
                    <code>{item.serial}</code>
                  </td>
                  <td>{item.sku}</td>
                  <td>
                    <Badge color={item.coverage === "in-warranty" ? "success" : "secondary"}>{enumLabel(t, item.coverage)}</Badge>
                  </td>
                  <td className="fs-13">{fmtTime(item.warrantyExpiresAt)}</td>
                  <td className="fs-13">
                    {item.claims.length === 0
                      ? "—"
                      : item.claims.map(c => `${c.number} (${enumLabel(t, c.status)}): ${c.issue}`).join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const BookingsView = ({ userId: initialUserId }: { userId: string }) => {
  const { t } = useTranslation();
  const orgId = useOrgId(selfServiceOrgId);
  const { userId, setUserId } = useUserId(initialUserId);
  const [page, setPage] = useState<PageResult<SelfServiceBooking> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ serviceId: "", employeeId: "", startsAt: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId || !userId) return;
    try {
      setPage(await listCustomerBookings(orgId, userId, pageNum, 20));
    } catch (e) {
      setError(errText(e, t("mer.selfService.couldNotLoadAppointments")));
    }
  }, [orgId, userId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3 flex-wrap">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("mer.selfService.customerAccount")}</Label>
              <Input value={userId} onChange={e => { setUserId(e.target.value); setPageNum(1); }} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>{t("mer.selfService.serviceId")}</Label>
              <Input value={form.serviceId} onChange={e => setForm({ ...form, serviceId: e.target.value })} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>{t("mer.selfService.staffId")}</Label>
              <Input value={form.employeeId} onChange={e => setForm({ ...form, employeeId: e.target.value })} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>{t("mer.selfService.startTime")}</Label>
              <Input type="datetime-local" value={form.startsAt} onChange={e => setForm({ ...form, startsAt: e.target.value })} />
            </FormGroup>
            <Button
              color="primary"
              disabled={busy || !userId || !form.serviceId || !form.employeeId || !form.startsAt}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await createCustomerBooking(orgId, {
                      userId,
                      serviceId: form.serviceId,
                      employeeId: form.employeeId,
                      startsAt: new Date(form.startsAt).getTime(),
                    });
                    setSuccess(t("mer.selfService.appointmentBookedTheRealScheduleLivesIn"));
                    await load();
                  } catch (e) {
                    setError(errText(e, t("mer.selfService.couldNotBookTheAppointment")));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : t("mer.selfService.bookAppointment")}
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.selfService.bookingLink")}</th>
                <th>{t("mer.selfService.createdAt")}</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(b => (
                <tr key={b.id}>
                  <td className="fs-13">{t("mer.selfService.serviceAppointments")}</td>
                  <td className="fs-13">{fmtTime(b.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PreferencesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(selfServiceOrgId);
  const [accounts, setAccounts] = useState<CustomerAccount[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [draft, setDraft] = useState<Partial<Record<NotificationTopic, NotificationChannel[]>>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    listSelfServiceAccounts(orgId, 1, 100)
      .then(p => {
        setAccounts(p.items);
        if (p.items[0]) {
          setSelectedUser(p.items[0].userId);
          setDraft(p.items[0].notificationPreferences);
        }
      })
      .catch(e => setError(errText(e, t("mer.selfService.couldNotLoadTheAccount"))));
  }, [orgId]);

  const toggle = (topic: NotificationTopic, channel: NotificationChannel) => {
    const current = draft[topic] ?? [];
    setDraft({
      ...draft,
      [topic]: current.includes(channel)
        ? current.filter(c => c !== channel)
        : [...current, channel],
    });
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.selfService.customerNotificationPreferences")}</h5>
          <FormGroup style={{ maxWidth: 420 }}>
            <Label>{t("mer.selfService.customerfb92")}</Label>
            <Input
              type="select"
              value={selectedUser}
              onChange={e => {
                setSelectedUser(e.target.value);
                const acc = accounts.find(a => a.userId === e.target.value);
                setDraft(acc?.notificationPreferences ?? {});
              }}
            >
              {accounts.map(a => (
                <option key={a.id} value={a.userId}>
                  {a.displayName ?? a.email ?? t("mer.selfService.customerfb92")}
                </option>
              ))}
            </Input>
          </FormGroup>
          <Table responsive className="align-middle mb-3" style={{ maxWidth: 640 }}>
            <thead>
              <tr>
                <th>{t("mer.selfService.topic")}</th>
                {CHANNELS.map(c => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TOPICS.map(topic => (
                <tr key={topic}>
                  <td className="fw-medium">{topic}</td>
                  {CHANNELS.map(channel => {
                    const on = (draft[topic] ?? []).includes(channel);
                    return (
                      <td key={channel}>
                        <Button size="sm" color={on ? "success" : "secondary"} outline={!on} onClick={() => toggle(topic, channel)}>
                          {on ? t("mer.selfService.on") : t("mer.selfService.off")}
                        </Button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </Table>
          <Button
            color="primary"
            disabled={busy || !selectedUser}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                try {
                  await updateNotificationPreferences(orgId, { userId: selectedUser, preferences: draft });
                  setSuccess(t("mer.selfService.notificationPreferencesSaved"));
                } catch (e) {
                  setError(errText(e, t("mer.selfService.couldNotSaveThePreferences")));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : t("mer.selfService.savePreferences")}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            
            {t("mer.selfService.customersManageThesePreferencesThemselvesInThe")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const SelfServiceSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const [pickedUser, setPickedUser] = useState("");
  const [active, setActive] = useState(section);

  useEffect(() => {
    setActive(section);
  }, [section]);

  const titles: Record<string, string> = {
    accounts: t("mer.selfService.selfServiceAccounts"),
    orders: t("mer.selfService.customerOrders"),
    returns: t("mer.selfService.returnRequests"),
    loyalty: t("mer.selfService.customerPointsTier"),
    warranty: t("mer.selfService.customerWarranties"),
    bookings: t("mer.selfService.customerAppointments"),
    "notification-preferences": t("mer.selfService.notificationPreferences"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[active] ?? t("mer.selfService.customerSelfService")} pageTitle={t("mer.selfService.salesSelfService")} />
        {active === "accounts" && (
          <AccountsView
            onPickUser={userId => {
              setPickedUser(userId);
              setActive("orders");
            }}
          />
        )}
        {active === "orders" && <OrdersView userId={pickedUser} />}
        {active === "returns" && <ReturnsView userId={pickedUser} />}
        {active === "loyalty" && <LoyaltyView userId={pickedUser} />}
        {active === "warranty" && <WarrantyView userId={pickedUser} />}
        {active === "bookings" && <BookingsView userId={pickedUser} />}
        {active === "notification-preferences" && <PreferencesView />}
      </div>
    </div>
  );
};

export default SelfServiceSection;
