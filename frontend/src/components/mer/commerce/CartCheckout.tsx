"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  Col,
  Modal,
  ModalBody,
  ModalHeader,
  Row,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import { ErrorNotice, SuccessNotice, errText } from "@/components/mer/shared";
import {
  CrudDataTable,
  CrudRowActions,
  type CrudColumn,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudFormValues,
} from "@/components/mer/shared/CrudFormModal";
import {
  cartDashboard,
  checkoutDashboard,
  getCart,
  listAbandonedCarts,
  listCarts,
  listCheckoutSessions,
  sweepAbandonedCarts,
  type CartStatus,
  type CheckoutSession,
  type CheckoutSessionStatus,
  type CommerceCart,
  type CommerceLineItem,
} from "@/lib/mer/commerce";
import {
  CommerceDashboard,
  CommercePage,
  CommerceStatusBadge,
  PaymentMethodLabel,
  ReloadButton,
  StatusFilter,
  fmtNum,
  fmtTime,
  fmtVnd,
  useCommerceOrgId,
  useDashboard,
} from "./shared";

const CART_STATUSES: CartStatus[] = [
  "active",
  "abandoned",
  "converted",
  "merged",
  "expired",
];

const SESSION_STATUSES: CheckoutSessionStatus[] = [
  "open",
  "placed",
  "expired",
  "cancelled",
];

function LineItemsTable({ items }: { items: CommerceLineItem[] }) {
  const { t } = useTranslation();
  return (
    <Table className="align-middle mb-0" responsive>
      <thead className="table-light text-muted">
        <tr>
          <th>{t("mer.commerce.items")}</th>
          <th>SKU</th>
          <th className="text-end">{t("mer.commerce.unitPrice")}</th>
          <th className="text-end">{t("mer.commerce.itemCount")}</th>
          <th className="text-end">{t("mer.commerce.lineTotal")}</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item, index) => (
          <tr key={item.id ?? `${item.sku}-${index}`}>
            <td className="fw-medium">{item.name}</td>
            <td>{item.sku}</td>
            <td className="text-end">{fmtVnd(item.unitPriceVnd)}</td>
            <td className="text-end">{fmtNum(item.quantity)}</td>
            <td className="text-end">{fmtVnd(item.lineTotalVnd)}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export function CartDashboardScreen() {
  const { data, error, loading } = useDashboard(cartDashboard);
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-cart"
      titleKey="mer.menu.section.commerce-cart.dashboard"
      error={error}
    >
      <CommerceDashboard
        loading={loading || !data}
        kpis={
          data
            ? [
                {
                  icon: "ri-shopping-cart-line",
                  color: "primary",
                  labelKey: "mer.commerce.cart.totalCarts",
                  value: fmtNum(data.totalCarts),
                  href: "/modules/commerce-cart/carts",
                },
                {
                  icon: "ri-time-line",
                  color: "warning",
                  labelKey: "mer.commerce.cart.abandonedCarts",
                  value: fmtNum(data.abandonedCarts),
                  href: "/modules/commerce-cart/abandoned",
                },
                {
                  icon: "ri-check-double-line",
                  color: "success",
                  labelKey: "mer.commerce.cart.convertedCarts",
                  value: fmtNum(data.convertedCarts),
                },
                {
                  icon: "ri-money-dollar-circle-line",
                  color: "info",
                  labelKey: "mer.commerce.cart.openValue",
                  value: fmtVnd(data.openCartValueVnd),
                },
                {
                  icon: "ri-shopping-basket-line",
                  color: "secondary",
                  labelKey: "mer.commerce.cart.activeCarts",
                  value: fmtNum(data.activeCarts),
                },
                {
                  icon: "ri-user-line",
                  color: "dark",
                  labelKey: "mer.commerce.cart.guestCarts",
                  value: fmtNum(data.guestCarts),
                },
                {
                  icon: "ri-team-line",
                  color: "primary",
                  labelKey: "mer.commerce.cart.customerCarts",
                  value: fmtNum(data.customerCarts),
                },
                {
                  icon: "ri-calculator-line",
                  color: "success",
                  labelKey: "mer.commerce.cart.averageValue",
                  value: fmtVnd(data.averageCartValueVnd),
                },
              ]
            : []
        }
        breakdownTitleKey="mer.commerce.byStatus"
        breakdownLabelKeyPrefix="mer.commerce.cartStatus"
        breakdown={
          data
            ? {
                active: data.activeCarts,
                abandoned: data.abandonedCarts,
                converted: data.convertedCarts,
              }
            : undefined
        }
      />
    </CommercePage>
  );
}

function CartListScreen({ abandonedOnly }: { abandonedOnly: boolean }) {
  const { t } = useTranslation();
  const orgId = useCommerceOrgId();
  const [rows, setRows] = useState<CommerceCart[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [detail, setDetail] = useState<CommerceCart | null>(null);
  const [sweepOpen, setSweepOpen] = useState(false);
  const pageSize = 20;

  const reload = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const result = abandonedOnly
        ? await listAbandonedCarts(orgId, { page, pageSize })
        : await listCarts(orgId, { page, pageSize, search, status });
      setRows(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e, t("mer.commerce.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, page, search, status, abandonedOnly, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const openDetail = async (cart: CommerceCart) => {
    try {
      setDetail(await getCart(orgId, cart.id));
    } catch (e) {
      setError(errText(e, t("mer.commerce.loadFailed")));
    }
  };

  const columns: CrudColumn<CommerceCart>[] = [
    {
      key: "customer",
      header: t("mer.commerce.customer"),
      render: row =>
        row.customerId ? (
          <span className="fw-medium">{t("mer.commerce.cart.customerCarts")}</span>
        ) : (
          t("mer.commerce.guest")
        ),
    },
    {
      key: "status",
      header: t("mer.commerce.status"),
      render: row => (
        <CommerceStatusBadge
          status={row.status}
          labelKeyPrefix="mer.commerce.cartStatus"
        />
      ),
    },
    {
      key: "items",
      header: t("mer.commerce.items"),
      render: row => fmtNum(row.totals.itemCount),
    },
    {
      key: "total",
      header: t("mer.commerce.total"),
      render: row => (
        <span className="fw-medium">{fmtVnd(row.totals.totalVnd)}</span>
      ),
    },
    {
      key: "coupon",
      header: t("mer.commerce.coupon"),
      render: row => row.couponCode ?? "—",
    },
    {
      key: "lastActivityAt",
      header: abandonedOnly
        ? t("mer.commerce.cart.abandonedAt")
        : t("mer.commerce.cart.lastActivity"),
      render: row => fmtTime(abandonedOnly ? row.abandonedAt : row.lastActivityAt),
    },
    {
      key: "__actions",
      header: "",
      render: row => (
        <CrudRowActions
          actions={[
            {
              label: t("mer.commerce.viewDetail"),
              icon: "ri-eye-fill",
              onClick: () => void openDetail(row),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-cart"
      titleKey={
        abandonedOnly
          ? "mer.menu.section.commerce-cart.abandoned"
          : "mer.menu.section.commerce-cart.carts"
      }
    >
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <CrudDataTable
        title={t(
          abandonedOnly
            ? "mer.commerce.cart.abandonedTitle"
            : "mer.commerce.cart.listTitle"
        )}
        columns={columns}
        rows={rows}
        rowKey={row => row.id}
        loading={loading}
        total={total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        searchValue={abandonedOnly ? undefined : search}
        onSearchChange={
          abandonedOnly
            ? undefined
            : value => {
                setSearch(value);
                setPage(1);
              }
        }
        searchPlaceholder={t("mer.commerce.searchPlaceholder")}
        toolbar={
          <React.Fragment>
            {!abandonedOnly && (
              <StatusFilter
                value={status}
                options={CART_STATUSES}
                labelKeyPrefix="mer.commerce.cartStatus"
                onChange={value => {
                  setStatus(value);
                  setPage(1);
                }}
              />
            )}
            {abandonedOnly && (
              <Button color="warning" onClick={() => setSweepOpen(true)}>
                <i className="ri-brush-line align-bottom me-1"></i>
                {t("mer.commerce.cart.sweep")}
              </Button>
            )}
            <ReloadButton onClick={() => void reload()} />
          </React.Fragment>
        }
        emptyTitle={t(
          abandonedOnly
            ? "mer.commerce.cart.abandonedEmpty"
            : "mer.commerce.cart.empty"
        )}
        onRowClick={row => void openDetail(row)}
      />
      <Modal
        isOpen={detail !== null}
        toggle={() => setDetail(null)}
        centered
        size="lg"
      >
        <ModalHeader toggle={() => setDetail(null)}>
          {t("mer.commerce.cart.detailTitle")}
        </ModalHeader>
        <ModalBody>
          {detail && (
            <React.Fragment>
              <Row className="mb-3">
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.status")}
                  </div>
                  <CommerceStatusBadge
                    status={detail.status}
                    labelKeyPrefix="mer.commerce.cartStatus"
                  />
                </Col>
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.customer")}
                  </div>
                  <div className="fw-medium">
                    {detail.customerId
                      ? t("mer.commerce.cart.customerCarts")
                      : t("mer.commerce.guest")}
                  </div>
                </Col>
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.cart.lastActivity")}
                  </div>
                  <div className="fw-medium">
                    {fmtTime(detail.lastActivityAt)}
                  </div>
                </Col>
              </Row>
              <LineItemsTable items={detail.items} />
              <div className="text-end mt-3">
                <div>
                  {t("mer.commerce.subtotal")}:{" "}
                  {fmtVnd(detail.totals.subtotalVnd)}
                </div>
                <div>
                  {t("mer.commerce.discount")}:{" "}
                  {fmtVnd(detail.totals.discountVnd)}
                </div>
                <div className="fw-semibold fs-15">
                  {t("mer.commerce.total")}: {fmtVnd(detail.totals.totalVnd)}
                </div>
              </div>
            </React.Fragment>
          )}
        </ModalBody>
      </Modal>
      <CrudFormModal
        isOpen={sweepOpen}
        title={t("mer.commerce.cart.sweep")}
        fields={[
          {
            name: "hours",
            label: t("mer.commerce.cart.sweepHours"),
            type: "number",
            required: true,
            min: 1,
            max: 8760,
          },
        ]}
        initialValues={{ hours: "24" }}
        onClose={() => setSweepOpen(false)}
        onSubmit={async (values: CrudFormValues) => {
          await sweepAbandonedCarts(orgId, Number(values.hours));
          setSuccess(t("mer.commerce.cart.sweepDone"));
          await reload();
        }}
      />
    </CommercePage>
  );
}

export const CartListScreenExport = () => <CartListScreen abandonedOnly={false} />;
export const AbandonedCartScreen = () => <CartListScreen abandonedOnly />;

export function CheckoutDashboardScreen() {
  const { data, error, loading } = useDashboard(checkoutDashboard);
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-checkout"
      titleKey="mer.menu.section.commerce-checkout.dashboard"
      error={error}
    >
      <CommerceDashboard
        loading={loading || !data}
        kpis={
          data
            ? [
                {
                  icon: "ri-bank-card-line",
                  color: "primary",
                  labelKey: "mer.commerce.checkout.totalSessions",
                  value: fmtNum(data.totalSessions),
                  href: "/modules/commerce-checkout/sessions",
                },
                {
                  icon: "ri-check-double-line",
                  color: "success",
                  labelKey: "mer.commerce.checkout.placedSessions",
                  value: fmtNum(data.placedSessions),
                },
                {
                  icon: "ri-percent-line",
                  color: "info",
                  labelKey: "mer.commerce.checkout.conversionRate",
                  value: `${(data.conversionRate * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`,
                },
                {
                  icon: "ri-money-dollar-circle-line",
                  color: "success",
                  labelKey: "mer.commerce.checkout.placedValue",
                  value: fmtVnd(data.placedValueVnd),
                },
                {
                  icon: "ri-time-line",
                  color: "warning",
                  labelKey: "mer.commerce.checkout.openSessions",
                  value: fmtNum(data.openSessions),
                },
                {
                  icon: "ri-timer-line",
                  color: "secondary",
                  labelKey: "mer.commerce.checkout.expiredSessions",
                  value: fmtNum(data.expiredSessions),
                },
              ]
            : []
        }
        breakdownTitleKey="mer.commerce.byStatus"
        breakdownLabelKeyPrefix="mer.commerce.sessionStatus"
        breakdown={
          data
            ? {
                open: data.openSessions,
                placed: data.placedSessions,
                expired: data.expiredSessions,
              }
            : undefined
        }
      />
    </CommercePage>
  );
}

export function CheckoutSessionsScreen() {
  const { t } = useTranslation();
  const orgId = useCommerceOrgId();
  const [rows, setRows] = useState<CheckoutSession[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [detail, setDetail] = useState<CheckoutSession | null>(null);
  const pageSize = 20;

  const reload = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await listCheckoutSessions(orgId, {
        page,
        pageSize,
        search,
        status,
      });
      setRows(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e, t("mer.commerce.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, page, search, status, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const columns: CrudColumn<CheckoutSession>[] = [
    {
      key: "customer",
      header: t("mer.commerce.customer"),
      render: row => (
        <div>
          <div className="fw-medium">{row.customer?.name ?? t("mer.commerce.guest")}</div>
          <div className="text-muted fs-13">{row.customer?.phone ?? "—"}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: t("mer.commerce.status"),
      render: row => (
        <CommerceStatusBadge
          status={row.status}
          labelKeyPrefix="mer.commerce.sessionStatus"
        />
      ),
    },
    {
      key: "items",
      header: t("mer.commerce.items"),
      render: row => fmtNum(row.totals.itemCount),
    },
    {
      key: "total",
      header: t("mer.commerce.grandTotal"),
      render: row => (
        <span className="fw-medium">{fmtVnd(row.totals.grandTotalVnd)}</span>
      ),
    },
    {
      key: "paymentMethod",
      header: t("mer.commerce.paymentMethod"),
      render: row => <PaymentMethodLabel method={row.paymentMethod} />,
    },
    {
      key: "orderCode",
      header: t("mer.commerce.checkout.orderCode"),
      render: row => row.orderCode ?? "—",
    },
    {
      key: "createdAt",
      header: t("mer.commerce.createdAt"),
      render: row => fmtTime(row.createdAt),
    },
    {
      key: "__actions",
      header: "",
      render: row => (
        <CrudRowActions
          actions={[
            {
              label: t("mer.commerce.viewDetail"),
              icon: "ri-eye-fill",
              onClick: () => setDetail(row),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-checkout"
      titleKey="mer.menu.section.commerce-checkout.sessions"
    >
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.commerce.checkout.listTitle")}
        columns={columns}
        rows={rows}
        rowKey={row => row.id}
        loading={loading}
        total={total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={t("mer.commerce.searchPlaceholder")}
        toolbar={
          <React.Fragment>
            <StatusFilter
              value={status}
              options={SESSION_STATUSES}
              labelKeyPrefix="mer.commerce.sessionStatus"
              onChange={value => {
                setStatus(value);
                setPage(1);
              }}
            />
            <ReloadButton onClick={() => void reload()} />
          </React.Fragment>
        }
        emptyTitle={t("mer.commerce.checkout.empty")}
        onRowClick={row => setDetail(row)}
      />
      <Modal
        isOpen={detail !== null}
        toggle={() => setDetail(null)}
        centered
        size="lg"
      >
        <ModalHeader toggle={() => setDetail(null)}>
          {t("mer.commerce.checkout.detailTitle")}
        </ModalHeader>
        <ModalBody>
          {detail && (
            <React.Fragment>
              <Row className="mb-3">
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.customer")}
                  </div>
                  <div className="fw-medium">
                    {detail.customer?.name ?? t("mer.commerce.guest")}
                  </div>
                  <div className="text-muted fs-13">
                    {detail.customer?.phone ?? ""}
                  </div>
                </Col>
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.address")}
                  </div>
                  <div className="fw-medium">
                    {detail.address
                      ? `${detail.address.detail}, ${detail.address.ward}, ${detail.address.district}, ${detail.address.province}`
                      : "—"}
                  </div>
                </Col>
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.status")}
                  </div>
                  <CommerceStatusBadge
                    status={detail.status}
                    labelKeyPrefix="mer.commerce.sessionStatus"
                  />
                  <div className="text-muted fs-13 mt-1">
                    {t("mer.commerce.checkout.expiresAt")}:{" "}
                    {fmtTime(detail.expiresAt)}
                  </div>
                </Col>
              </Row>
              <LineItemsTable items={detail.items} />
              <Card className="mt-3 mb-0">
                <CardBody className="py-3">
                  <div className="d-flex justify-content-between">
                    <span>{t("mer.commerce.subtotal")}</span>
                    <span>{fmtVnd(detail.totals.subtotalVnd)}</span>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span>{t("mer.commerce.discount")}</span>
                    <span>{fmtVnd(detail.totals.discountVnd)}</span>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span>{t("mer.commerce.shippingFee")}</span>
                    <span>{fmtVnd(detail.totals.shippingFeeVnd)}</span>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span>{t("mer.commerce.tax")}</span>
                    <span>{fmtVnd(detail.totals.taxVnd)}</span>
                  </div>
                  <div className="d-flex justify-content-between fw-semibold fs-15">
                    <span>{t("mer.commerce.grandTotal")}</span>
                    <span>{fmtVnd(detail.totals.grandTotalVnd)}</span>
                  </div>
                </CardBody>
              </Card>
            </React.Fragment>
          )}
        </ModalBody>
      </Modal>
    </CommercePage>
  );
}
