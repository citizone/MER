"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Row,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import { useTranslation } from "react-i18next";
import { ErrorNotice, RelatedActions, SuccessNotice, errText } from "@/components/mer/shared";
import {
  CrudDataTable,
  type CrudColumn,
} from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import {
  listCompare,
  listReviews,
  listWishlist,
  moderateReview,
  replyReview,
  reviewsDashboard,
  type CustomerListItem,
  type ProductReview,
  type ReviewStatus,
} from "@/lib/mer/commerce";
import {
  CommerceCrudView,
  CommerceDashboard,
  CommercePage,
  CommerceStatusBadge,
  CommerceWriteButton,
  ReloadButton,
  StatusFilter,
  fmtNum,
  fmtTime,
  fmtVnd,
  useCommerceOrgId,
  useDashboard,
} from "./shared";
import { formatDecimalTrim } from "@/lib/mer/money";

const MANAGE = "commerce-reviews.manage";
const REVIEW_STATUSES: ReviewStatus[] = ["pending", "approved", "rejected"];

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-warning" aria-label={`${rating}/5`}>
      {"★".repeat(Math.max(0, Math.min(5, rating)))}
      <span className="text-muted">
        {"★".repeat(Math.max(0, 5 - Math.min(5, rating)))}
      </span>
    </span>
  );
}

export function ReviewsDashboardScreen() {
  const { i18n } = useTranslation();
  const { data, error, loading } = useDashboard(reviewsDashboard);
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-reviews"
      titleKey="mer.menu.section.commerce-reviews.dashboard"
      error={error}
    >
      <CommerceDashboard
        loading={loading || !data}
        kpis={
          data
            ? [
                {
                  icon: "ri-star-line",
                  color: "warning",
                  labelKey: "mer.commerce.reviews.total",
                  value: fmtNum(data.reviews),
                  href: "/modules/commerce-reviews/reviews",
                },
                {
                  icon: "ri-time-line",
                  color: "warning",
                  labelKey: "mer.commerce.reviews.pending",
                  value: fmtNum(data.pendingReviews),
                  href: "/modules/commerce-reviews/reviews",
                },
                {
                  icon: "ri-check-double-line",
                  color: "success",
                  labelKey: "mer.commerce.reviews.approved",
                  value: fmtNum(data.approvedReviews),
                },
                {
                  icon: "ri-star-smile-line",
                  color: "primary",
                  labelKey: "mer.commerce.reviews.averageRating",
                  value: `${formatDecimalTrim(data.averageRating, i18n.language, 1)} / 5`,
                },
                {
                  icon: "ri-close-circle-line",
                  color: "danger",
                  labelKey: "mer.commerce.reviews.rejected",
                  value: fmtNum(data.rejectedReviews),
                },
                {
                  icon: "ri-archive-line",
                  color: "info",
                  labelKey: "mer.commerce.reviews.productsReviewed",
                  value: fmtNum(data.productsReviewed),
                },
                {
                  icon: "ri-heart-line",
                  color: "danger",
                  labelKey: "mer.commerce.reviews.wishlistItems",
                  value: fmtNum(data.wishlistItems),
                  href: "/modules/commerce-reviews/wishlist",
                },
                {
                  icon: "ri-scales-3-line",
                  color: "secondary",
                  labelKey: "mer.commerce.reviews.compareItems",
                  value: fmtNum(data.compareItems),
                  href: "/modules/commerce-reviews/compare",
                },
              ]
            : []
        }
        breakdownTitleKey="mer.commerce.byStatus"
        breakdownLabelKeyPrefix="mer.commerce.reviewStatus"
        breakdown={
          data
            ? {
                pending: data.pendingReviews,
                approved: data.approvedReviews,
                rejected: data.rejectedReviews,
              }
            : undefined
        }
      />
    </CommercePage>
  );
}

export function ReviewsListScreen() {
  const { t } = useTranslation();
  const orgId = useCommerceOrgId();
  const [status, setStatus] = useState("");
  const [rating, setRating] = useState("");
  const [detail, setDetail] = useState<ProductReview | null>(null);
  const [replyOpen, setReplyOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (id: string): Promise<ProductReview[]> => {
      const result = await listReviews(id, { status, rating });
      const rows = Array.isArray(result) ? result : result.items;
      return [...rows].sort((a, b) => b.createdAt - a.createdAt);
    },
    [status, rating]
  );

  const moderate = async (
    review: ProductReview,
    next: ReviewStatus,
    reload: () => Promise<void>
  ) => {
    try {
      await moderateReview(orgId, review.id, next);
      setNotice(t("mer.commerce.reviews.moderated"));
      setDetail(null);
      await reload();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-reviews"
      titleKey="mer.menu.section.commerce-reviews.reviews"
    >
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <div className="d-flex gap-2 mb-3 flex-wrap">
        <StatusFilter
          value={status}
          options={REVIEW_STATUSES}
          labelKeyPrefix="mer.commerce.reviewStatus"
          onChange={setStatus}
        />
        <Input
          type="select"
          className="form-select"
          style={{ width: 170 }}
          aria-label={t("mer.commerce.reviews.rating")}
          value={rating}
          onChange={e => setRating(e.target.value)}
        >
          <option value="">{t("mer.commerce.reviews.rating")}</option>
          {[5, 4, 3, 2, 1].map(stars => (
            <option key={stars} value={stars}>
              {stars} ★
            </option>
          ))}
        </Input>
      </div>
      <CommerceCrudView<ProductReview>
        key={`${status}-${rating}`}
        config={{
          module: "commerce-reviews",
          resource: "reviews",
          permission: MANAGE,
          titleKey: "mer.commerce.reviews.listTitle",
          addLabelKey: "mer.commerce.reviews.addReview",
          load,
          searchText: row =>
            `${row.customerName} ${row.title} ${row.body} ${row.productId}`,
          rowLabel: row => row.title,
          onRowClick: row => setDetail(row),
          extraActions: (row, reload) => [
            ...(row.status !== "approved"
              ? [
                  {
                    label: t("mer.commerce.reviews.approve"),
                    icon: "ri-check-line",
                    onClick: () => void moderate(row, "approved", reload),
                  },
                ]
              : []),
            ...(row.status !== "rejected"
              ? [
                  {
                    label: t("mer.commerce.reviews.reject"),
                    icon: "ri-close-line",
                    onClick: () => void moderate(row, "rejected", reload),
                  },
                ]
              : []),
            {
              label: t("mer.commerce.reviews.reply"),
              icon: "ri-reply-line",
              onClick: () => {
                setDetail(row);
                setReplyOpen(true);
              },
            },
          ],
          columns: [
            {
              key: "customerName",
              header: t("mer.commerce.customer"),
              render: row => (
                <div>
                  <div className="fw-medium">{row.customerName}</div>
                  {row.verifiedPurchase && (
                    <Badge color="success" className="bg-success-subtle text-success">
                      {t("mer.commerce.reviews.verified")}
                    </Badge>
                  )}
                </div>
              ),
            },
            {
              key: "rating",
              header: t("mer.commerce.reviews.rating"),
              render: row => <Stars rating={row.rating} />,
            },
            {
              key: "title",
              header: t("mer.commerce.reviews.title"),
              render: row => (
                <div>
                  <div className="fw-medium">{row.title}</div>
                  <div className="text-muted fs-13 text-truncate" style={{ maxWidth: 320 }}>
                    {row.body}
                  </div>
                </div>
              ),
            },
            {
              key: "status",
              header: t("mer.commerce.status"),
              render: row => (
                <CommerceStatusBadge
                  status={row.status}
                  labelKeyPrefix="mer.commerce.reviewStatus"
                />
              ),
            },
            {
              key: "createdAt",
              header: t("mer.commerce.createdAt"),
              render: row => fmtTime(row.createdAt),
            },
          ],
          fields: [
            {
              name: "productId",
              label: t("mer.commerce.reviews.productId"),
              required: true,
              col: 6,
            },
            {
              name: "customerName",
              label: t("mer.commerce.reviews.customerName"),
              required: true,
              col: 6,
            },
            {
              name: "customerKey",
              label: t("mer.commerce.customerKey"),
              required: true,
              col: 6,
            },
            {
              name: "rating",
              label: t("mer.commerce.reviews.rating"),
              type: "select",
              required: true,
              col: 6,
              options: [5, 4, 3, 2, 1].map(stars => ({
                value: String(stars),
                label: `${stars} ★`,
              })),
            },
            {
              name: "title",
              label: t("mer.commerce.reviews.title"),
              required: true,
            },
            {
              name: "body",
              label: t("mer.commerce.reviews.body"),
              type: "textarea",
              required: true,
            },
          ],
          initialValues: row => ({
            productId: row?.productId ?? "",
            customerName: row?.customerName ?? "",
            customerKey: row?.customerKey ?? "",
            rating: String(row?.rating ?? 5),
            title: row?.title ?? "",
            body: row?.body ?? "",
          }),
          toBody: values => ({
            productId: values.productId,
            customerName: values.customerName,
            customerKey: values.customerKey,
            rating: Number(values.rating),
            title: values.title,
            body: values.body,
          }),
        }}
      />

      <EntityPage isOpen={detail !== null && !replyOpen} title={<>{t("mer.commerce.reviews.detailTitle")}</>} mode="view" entityId={detail?.id} onClose={() => setDetail(null)}>
          {detail && (
            <React.Fragment>
              <RelatedActions
                actions={[
                  { label: t("mer.platform.openCatalog"), href: "/modules/catalog/products", icon: "ri-archive-line" },
                  { label: t("mer.shared.crmCustomers"), href: "/modules/customer-crm/customers", icon: "ri-user-line" },
                  { label: t("mer.shared.orders"), href: "/modules/commerce-orders/orders", icon: "ri-shopping-bag-line" },
                ]}
              />
              <Row className="g-3 mb-3">
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.customer")}
                  </div>
                  <div className="fw-medium">{detail.customerName}</div>
                  {detail.verifiedPurchase && (
                    <Badge color="success" className="bg-success-subtle text-success">
                      {t("mer.commerce.reviews.verified")}
                    </Badge>
                  )}
                </Col>
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.reviews.rating")}
                  </div>
                  <Stars rating={detail.rating} />
                </Col>
                <Col md={4}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.status")}
                  </div>
                  <CommerceStatusBadge
                    status={detail.status}
                    labelKeyPrefix="mer.commerce.reviewStatus"
                  />
                </Col>
              </Row>
              <h6>{detail.title}</h6>
              <p>{detail.body}</p>
              {detail.imageUrls.length > 0 && (
                <div className="d-flex gap-2 flex-wrap mb-3">
                  {detail.imageUrls.map(url => (
                    // Review photos come from the real API payload.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={url}
                      src={url}
                      alt={detail.title}
                      className="rounded"
                      style={{ width: 96, height: 96, objectFit: "cover" }}
                    />
                  ))}
                </div>
              )}
              {detail.shopReply && (
                <Card className="mb-3">
                  <CardBody className="py-3">
                    <div className="text-muted fs-13">
                      {t("mer.commerce.reviews.shopReply")} ·{" "}
                      {fmtTime(detail.shopRepliedAt)}
                    </div>
                    <div>{detail.shopReply}</div>
                  </CardBody>
                </Card>
              )}
              <div className="d-flex gap-2 flex-wrap">
                {detail.status !== "approved" && (
                  <CommerceWriteButton
                    permission={MANAGE}
                    color="success"
                    size="sm"
                    onClick={() =>
                      void moderate(detail, "approved", async () => undefined)
                    }
                  >
                    {t("mer.commerce.reviews.approve")}
                  </CommerceWriteButton>
                )}
                {detail.status !== "rejected" && (
                  <CommerceWriteButton
                    permission={MANAGE}
                    color="danger"
                    size="sm"
                    onClick={() =>
                      void moderate(detail, "rejected", async () => undefined)
                    }
                  >
                    {t("mer.commerce.reviews.reject")}
                  </CommerceWriteButton>
                )}
                <CommerceWriteButton
                  permission={MANAGE}
                  color="primary"
                  size="sm"
                  onClick={() => setReplyOpen(true)}
                >
                  {t("mer.commerce.reviews.reply")}
                </CommerceWriteButton>
              </div>
            </React.Fragment>
          )}

      </EntityPage>

      <CrudFormModal
        isOpen={replyOpen}
        title={t("mer.commerce.reviews.reply")}
        fields={[
          {
            name: "reply",
            label: t("mer.commerce.reviews.shopReply"),
            type: "textarea",
            required: true,
          },
        ]}
        initialValues={{ reply: detail?.shopReply ?? "" }}
        onClose={() => setReplyOpen(false)}
        onSubmit={async values => {
          if (!detail) return;
          const updated = await replyReview(
            orgId,
            detail.id,
            typeof values.reply === "string" ? values.reply : ""
          );
          setDetail(updated);
          setNotice(t("mer.commerce.reviews.replied"));
          setReplyOpen(false);
        }}
      />
    </CommercePage>
  );
}

function CustomerListScreen({ kind }: { kind: "wishlist" | "compare" }) {
  const { t } = useTranslation();
  const orgId = useCommerceOrgId();
  const [customerKey, setCustomerKey] = useState("");
  const [rows, setRows] = useState<CustomerListItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = useCallback(async () => {
    if (!orgId || !customerKey.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data =
        kind === "wishlist"
          ? await listWishlist(orgId, customerKey.trim())
          : await listCompare(orgId, customerKey.trim());
      setRows([...data].sort((a, b) => b.createdAt - a.createdAt));
    } catch (e) {
      setError(errText(e, t("mer.commerce.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, customerKey, kind, t]);

  useEffect(() => {
    setRows(null);
  }, [kind]);

  const columns: CrudColumn<CustomerListItem>[] = [
    {
      key: "product",
      header: t("mer.commerce.promo.productName"),
      render: row => (
        <span className="fw-medium">{row.productName ?? row.productId}</span>
      ),
    },
    {
      key: "priceVnd",
      header: t("mer.commerce.price"),
      render: row => fmtVnd(row.priceVnd),
    },
    {
      key: "createdAt",
      header: t("mer.commerce.addedAt"),
      render: row => fmtTime(row.createdAt),
    },
  ];

  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-reviews"
      titleKey={
        kind === "wishlist"
          ? "mer.menu.section.commerce-reviews.wishlist"
          : "mer.menu.section.commerce-reviews.compare"
      }
    >
      <ErrorNotice error={error} />
      <Card className="mb-3">
        <CardBody>
          <div className="d-flex gap-2 flex-wrap align-items-center">
            <div className="flex-grow-1" style={{ minWidth: "min(260px, 100%)" }}>
              <Input
                type="text"
                value={customerKey}
                placeholder={t("mer.commerce.customerKeyPlaceholder")}
                aria-label={t("mer.commerce.customerKey")}
                onChange={e => setCustomerKey(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter") void lookup();
                }}
              />
              <div className="text-muted fs-13 mt-1">
                {t("mer.commerce.customerKeyHint")}
              </div>
            </div>
            <Button
              color="primary"
              disabled={!customerKey.trim() || loading}
              onClick={() => void lookup()}
            >
              <i className="ri-search-line align-bottom me-1"></i>
              {t("mer.commerce.lookup")}
            </Button>
            <ReloadButton onClick={() => void lookup()} />
          </div>
        </CardBody>
      </Card>
      {rows !== null && (
        <CrudDataTable
          title={t(
            kind === "wishlist"
              ? "mer.commerce.wishlist.title"
              : "mer.commerce.compare.title"
          )}
          columns={columns}
          rows={rows}
          rowKey={row => row.id}
          loading={loading}
          emptyTitle={t("mer.commerce.listEmpty")}
        />
      )}
    </CommercePage>
  );
}

export const WishlistScreen = () => <CustomerListScreen kind="wishlist" />;
export const CompareScreen = () => <CustomerListScreen kind="compare" />;
