"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Col,
  Input,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import {
  ErrorNotice,
  Pager,
  PanelErrorNotice,
  SuccessNotice,
  errText,
  fmtTime,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  deleteProductReview,
  listProductReviews,
  updateProductReview,
  type ProductReview,
  type ProductReviewStatus,
} from "@/lib/mer/catalog";

// ─────────────────────────────────────────────────────────────────────────────
// Product review moderation (STOREFRONT-01): shopper reviews land as
// pending; the merchant approves/hides, replies, or deletes. Used as
// the catalog "Reviews" tab (all products) and inside the product
// editor (scoped to one product). Search is accent-insensitive on the
// server (author/title/body).
// ─────────────────────────────────────────────────────────────────────────────

const statusColor = (status: ProductReviewStatus): string =>
  status === "approved" ? "success" : status === "pending" ? "warning" : "dark";

export const Stars = ({ rating }: { rating: number }) => (
  <span className="text-warning" aria-label={`${rating}/5`}>
    {"★★★★★".slice(0, rating)}
    <span className="text-muted">{"★★★★★".slice(rating)}</span>
  </span>
);

export default function ReviewsModeration({
  orgId,
  productId,
}: {
  orgId: string;
  productId?: string;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState<PageResult<ProductReview> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [status, setStatus] = useState<string>("");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [deletingReview, setDeletingReview] = useState<ProductReview | null>(
    null
  );

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(
        await listProductReviews(
          orgId,
          {
            productId,
            status: (status || undefined) as ProductReviewStatus | undefined,
            q: debouncedQ.trim().replace(/\s+/g, " ") || undefined,
          },
          pageNum,
          20
        )
      );
      setError(null);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, productId, status, debouncedQ, pageNum]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (review: ProductReview, fn: () => Promise<unknown>) => {
    setBusyId(review.id);
    setNotice(null);
    try {
      await fn();
      setNotice(t("mer.reviews.updated"));
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PanelErrorNotice error={error} onRetry={() => void load()} />
      <SuccessNotice message={notice} />
      <Row className="g-2 mb-3">
        <Col md={6}>
          <Input
            value={q}
            onChange={e => {
              setQ(e.target.value);
              setPageNum(1);
            }}
            placeholder={t("mer.reviews.searchPlaceholder")}
          />
        </Col>
        <Col md={3}>
          <Input
            type="select"
            value={status}
            onChange={e => {
              setStatus(e.target.value);
              setPageNum(1);
            }}
          >
            <option value="">{t("mer.reviews.allStatuses")}</option>
            <option value="pending">{t("mer.reviews.pending")}</option>
            <option value="approved">{t("mer.reviews.approved")}</option>
            <option value="hidden">{t("mer.reviews.hidden")}</option>
          </Input>
        </Col>
      </Row>
      {!page ? (
        <div className="text-center py-4">
          <Spinner />
        </div>
      ) : page.items.length === 0 ? (
        <p className="text-muted text-center py-4 mb-0">
          {t("mer.reviews.empty")}
        </p>
      ) : (
        <div className="table-responsive">
          <Table className="align-middle mb-0">
            <thead>
              <tr>
                {!productId && <th>{t("mer.reviews.product")}</th>}
                <th>{t("mer.reviews.author")}</th>
                <th>{t("mer.reviews.rating")}</th>
                <th>{t("mer.reviews.content")}</th>
                <th>{t("mer.reviews.status")}</th>
                <th className="text-end">{t("mer.reviews.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map(review => (
                <tr key={review.id}>
                  {!productId && (
                    <td>
                      <div className="fw-medium">
                        {review.productName ?? "—"}
                      </div>
                      <div className="text-muted fs-12 font-monospace">
                        {review.productSku ?? ""}
                      </div>
                    </td>
                  )}
                  <td>
                    <div className="fw-medium">{review.authorName}</div>
                    <div className="text-muted fs-12">
                      {review.authorEmail ?? ""}
                    </div>
                    <div className="text-muted fs-12">
                      {fmtTime(review.createdAt)}
                    </div>
                  </td>
                  <td>
                    <Stars rating={review.rating} />
                  </td>
                  <td style={{ minWidth: "min(260px, 100%)" }}>
                    {review.title && (
                      <div className="fw-medium">{review.title}</div>
                    )}
                    <div className="fs-13">{review.content}</div>
                    {review.reply && (
                      <div className="bg-light rounded p-2 mt-2 fs-13">
                        <span className="fw-medium">
                          {t("mer.reviews.merchantReply")}:{" "}
                        </span>
                        {review.reply}
                      </div>
                    )}
                    <div className="d-flex gap-2 mt-2">
                      <Input
                        bsSize="sm"
                        value={replyDrafts[review.id] ?? review.reply ?? ""}
                        onChange={e =>
                          setReplyDrafts(prev => ({
                            ...prev,
                            [review.id]: e.target.value,
                          }))
                        }
                        placeholder={t("mer.reviews.replyPlaceholder")}
                      />
                      <Button
                        size="sm"
                        color="light"
                        disabled={busyId === review.id}
                        onClick={() =>
                          void act(review, () =>
                            updateProductReview(orgId, review.id, {
                              reply: replyDrafts[review.id] ?? "",
                            })
                          )
                        }
                      >
                        {t("mer.reviews.reply")}
                      </Button>
                    </div>
                  </td>
                  <td>
                    <Badge color={statusColor(review.status)}>
                      {t(`mer.reviews.${review.status}`)}
                    </Badge>
                  </td>
                  <td className="text-end text-nowrap">
                    {review.status !== "approved" && (
                      <Button
                        size="sm"
                        color="success"
                        className="me-1"
                        disabled={busyId === review.id}
                        onClick={() =>
                          void act(review, () =>
                            updateProductReview(orgId, review.id, {
                              status: "approved",
                            })
                          )
                        }
                      >
                        {t("mer.reviews.approve")}
                      </Button>
                    )}
                    {review.status !== "hidden" && (
                      <Button
                        size="sm"
                        color="secondary"
                        className="me-1"
                        disabled={busyId === review.id}
                        onClick={() =>
                          void act(review, () =>
                            updateProductReview(orgId, review.id, {
                              status: "hidden",
                            })
                          )
                        }
                      >
                        {t("mer.reviews.hide")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      disabled={busyId === review.id}
                      onClick={() => setDeletingReview(review)}
                    >
                      <i className="ri-delete-bin-line" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
      <Pager page={page} onChange={setPageNum} />
      <DeleteConfirmModal
        nested
        entityId={deletingReview?.id}
        isOpen={deletingReview !== null}
        title={t("mer.reviews.deleteTitle")}
        message={
          deletingReview
            ? `${t("mer.reviews.deleteConfirm")} ${deletingReview.authorName} — ${deletingReview.content}`
            : ""
        }
        onClose={() => setDeletingReview(null)}
        onConfirm={async () => {
          if (!deletingReview) return;
          await deleteProductReview(orgId, deletingReview.id);
          setNotice(t("mer.reviews.updated"));
          await load();
        }}
      />
    </div>
  );
}
