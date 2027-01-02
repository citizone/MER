"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import {
  CrudRowActions,
  StatusBadge,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import { notifySuccess } from "@/components/mer/shared/CrudToast";
import {
  ErrorNotice,
  OrgSiteHeader,
  PanelErrorNotice,
  RelatedActions,
  WriteButton,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";
import {
  createVariant,
  deleteProduct,
  deleteVariant,
  getProduct,
  getRatingSummary,
  listGlobalOptions,
  listProductReviews,
  listTaxonomyItems,
  listVariants,
  updateVariant,
  type GlobalProductOption,
  type ProductRatingSummary,
  type ProductRecord,
  type ProductReview,
  type ProductTaxonomyItem,
  type ProductTaxonomyKind,
  type ProductVariant,
} from "@/lib/mer/catalog";
import {
  listBalances,
  listWarehouses,
  type StockBalance,
  type Warehouse,
} from "@/lib/mer/inventory";
import {
  listFlashSales,
  listOrders,
  listPromotions,
  type CommerceOrder,
  type FlashSale,
  type Promotion,
} from "@/lib/mer/commerce";
import { queryAuditLogs, type AuditEvent } from "@/lib/mer/audit";
import { auditActionLabel, fieldLabel } from "@/lib/mer/systemLabels";
import { Stars } from "./ReviewsModeration";
import { formatDecimalPlain } from "@/lib/mer/money";

// ─────────────────────────────────────────────────────────────────────────────
// Product view / delete pages (no-popup standard, 2026-12-21):
//   /modules/catalog/products/<id>         read-only detail
//   /modules/catalog/products/<id>/delete  delete confirmation page
// Both load the product plus its related real data in-page: taxonomy
// (category/brand/tags/collections/labels/taxes/attributes/options),
// variants, inventory by warehouse, promotions/flash sales, orders,
// reviews, SEO, media, related/up-sell/cross-sell and audit history.
// Related modules are linked to their own detail/list pages. A related
// source that fails to load shows its error inline instead of hiding
// the whole page or inventing data.
// ─────────────────────────────────────────────────────────────────────────────

export const PRODUCT_LIST_PATH = "/modules/catalog/products";

const variantFields = (t: TFunction): CrudField[] => [
  { name: "sku", label: t("mer.catalog.variantSku"), required: true, col: 6 },
  {
    name: "price",
    label: t("mer.catalog.priceVnd"),
    type: "number",
    required: true,
    min: 0,
    col: 6,
  },
  {
    name: "compareAtPrice",
    label: t("mer.catalog.compareAtPriceVnd"),
    type: "number",
    min: 0,
    col: 6,
  },
  { name: "barcode", label: t("mer.catalog.barcode"), col: 6 },
  {
    name: "attributes",
    label: t("mer.catalog.attributesKeyValueCommaSeparated"),
    placeholder: t("mer.catalog.storage256gbColorBlack"),
  },
];

interface RelatedData {
  taxonomy: Partial<Record<ProductTaxonomyKind, ProductTaxonomyItem[]>>;
  options: GlobalProductOption[];
  balances: StockBalance[];
  warehouses: Warehouse[];
  promotions: Promotion[];
  flashSales: FlashSale[];
  orders: CommerceOrder[];
  reviews: ProductReview[];
  reviewsTotal: number;
  rating: ProductRatingSummary | null;
  audit: AuditEvent[];
  linked: Record<string, ProductRecord>;
  errors: Record<string, string>;
}

const emptyRelated = (): RelatedData => ({
  taxonomy: {},
  options: [],
  balances: [],
  warehouses: [],
  promotions: [],
  flashSales: [],
  orders: [],
  reviews: [],
  reviewsTotal: 0,
  rating: null,
  audit: [],
  linked: {},
  errors: {},
});

function Section({
  title,
  error,
  children,
}: {
  title: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="mb-3">
      <CardHeader>
        <h5 className="card-title mb-0">{title}</h5>
      </CardHeader>
      <CardBody>
        {error && (
          <Alert color="warning" className="py-2 fs-13">
            {error}
          </Alert>
        )}
        {/* Partial failure still shows the data that did load. */}
        {children}
      </CardBody>
    </Card>
  );
}

function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Row className="py-1 border-bottom">
      <Col sm={4} className="text-muted fs-13">
        {label}
      </Col>
      <Col sm={8} className="fs-13">
        {children}
      </Col>
    </Row>
  );
}

export default function ProductDetailPage({
  orgId,
  productId,
  mode,
  onBack,
  onNavigate,
  onDeleted,
}: {
  orgId: string;
  productId: string;
  mode: "view" | "delete";
  onBack: () => void;
  onNavigate: (path: string) => void;
  onDeleted: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [related, setRelated] = useState<RelatedData>(emptyRelated);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Refresh failure after the page already loaded (e.g. reload
  // after variant CRUD): warning only, page and data stay.
  const [reloadWarning, setReloadWarning] = useState<string | null>(null);
  const productRef = useRef<ProductRecord | null>(null);
  const relatedRef = useRef<RelatedData>(emptyRelated());
  const variantsRef = useRef<ProductVariant[]>([]);
  const [busy, setBusy] = useState(false);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(
    null
  );
  const [variantFormOpen, setVariantFormOpen] = useState(false);
  const [deletingVariant, setDeletingVariant] = useState<ProductVariant | null>(
    null
  );

  const load = useCallback(async () => {
    if (!orgId) return;
    // Reload after variant CRUD (or any refresh) with the page
    // already on screen: keep the page and its data; a failure is a
    // warning, never a whole-page error/spinner swap. Only the
    // first load may replace the page.
    const keepExisting = productRef.current?.id === productId;
    if (!keepExisting) {
      setLoading(true);
      setError(null);
    }
    setReloadWarning(null);
    try {
      const record = await getProduct(orgId, productId);
      productRef.current = record;
      setProduct(record);
      // Seed from the data already on screen so a related panel
      // that fails on refresh keeps its previous rows + warning
      // instead of blanking.
      const prev = relatedRef.current;
      const next: RelatedData = keepExisting
        ? {
            ...prev,
            taxonomy: { ...prev.taxonomy },
            errors: {},
          }
        : emptyRelated();
      let variantItems: ProductVariant[] = keepExisting
        ? variantsRef.current
        : [];
      try {
        variantItems = (await listVariants(orgId, productId, 1, 200)).items;
      } catch (e) {
        next.errors.variants = errText(e);
      }
      variantsRef.current = variantItems;
      setVariants(variantItems);
      const variantPage = { items: variantItems };

      const settle = async <T,>(
        key: string,
        fn: () => Promise<T>,
        apply: (v: T) => void
      ) => {
        try {
          apply(await fn());
        } catch (e) {
          next.errors[key] = errText(e);
        }
      };
      const kinds: ProductTaxonomyKind[] = [
        "categories",
        "brands",
        "tags",
        "collections",
        "labels",
        "taxes",
        "attributes",
      ];
      const skus = [
        ...new Set(
          [record.sku, ...variantPage.items.map(v => v.sku)].filter(Boolean)
        ),
      ].slice(0, 25);
      const linkedIds = [
        ...new Set([
          ...(record.storefront?.relatedProductIds ?? []),
          ...(record.storefront?.upSellProductIds ?? []),
          ...(record.storefront?.crossSellProductIds ?? []),
        ]),
      ];
      await Promise.all([
        ...kinds.map(kind =>
          settle(
            `taxonomy-${kind}`,
            () => listTaxonomyItems(orgId, kind),
            rows => {
              next.taxonomy[kind] = rows;
            }
          )
        ),
        settle(
          "options",
          () => listGlobalOptions(orgId),
          rows => {
            next.options = rows;
          }
        ),
        settle(
          "warehouses",
          () => listWarehouses(orgId),
          rows => {
            next.warehouses = rows;
          }
        ),
        settle(
          "inventory",
          async () => {
            const settled = await Promise.allSettled(skus.map(sku => listBalances(orgId, { sku })));
            const failed = settled.find(r => r.status === "rejected") as PromiseRejectedResult | undefined;
            const perSku = settled.map(r => r.status === "fulfilled" ? r.value : []);
            if (failed && perSku.every(rows => rows.length === 0)) throw failed.reason;
            if (failed) next.errors.inventory = errText(failed.reason);
            const seen = new Set<string>();
            return perSku.flat().filter(row => {
              const key = `${row.warehouseId}:${row.sku}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return skus.includes(row.sku);
            });
          },
          rows => {
            next.balances = rows;
          }
        ),
        settle("promotions", async () => {
            const promos = await listPromotions(orgId);
            const refs = new Set([record.id, record.categoryId ?? "", record.brandId ?? "", ...variantPage.items.map(v => v.id), ...(record.storefront?.categoryIds ?? [])]);
            return promos.filter(p => !p.scope || p.scope.type === "all" || p.scope.refs.some(ref => refs.has(ref)));
          }, rows => { next.promotions = rows; }),
        settle("flashSales", async () => (await listFlashSales(orgId)).filter(f => f.productId === record.id), rows => { next.flashSales = rows; }),
        settle(
          "orders",
          async () => {
            const page = await listOrders(orgId, {
              page: 1,
              pageSize: 50,
              search: record.sku,
            });
            return page.items.filter(order =>
              order.items.some(
                item => item.productId === record.id || skus.includes(item.sku)
              )
            );
          },
          rows => {
            next.orders = rows;
          }
        ),
        settle(
          "reviews",
          () => listProductReviews(orgId, { productId: record.id }, 1, 20),
          page => {
            next.reviews = page.items;
            next.reviewsTotal = page.total;
          }
        ),
        settle(
          "rating",
          () => getRatingSummary(orgId, record.id),
          value => {
            next.rating = value;
          }
        ),
        settle(
          "audit",
          () => queryAuditLogs(orgId, { objectId: record.id }, 1, 20),
          page => {
            next.audit = page.items;
          }
        ),
        settle(
          "linked",
          async () => {
            const settled = await Promise.allSettled(linkedIds.map(id => getProduct(orgId, id)));
            const failed = settled.find(r => r.status === "rejected") as PromiseRejectedResult | undefined;
            const found = settled.map(r => r.status === "fulfilled" ? r.value : null);
            if (failed && found.every(v => !v)) throw failed.reason;
            if (failed) next.errors.linked = errText(failed.reason);
            return Object.fromEntries(
              found
                .filter(Boolean)
                .map(p => [(p as ProductRecord).id, p as ProductRecord])
            );
          },
          rows => {
            next.linked = rows;
          }
        ),
      ]);
      relatedRef.current = next;
      setRelated(next);
    } catch (e) {
      if (keepExisting) {
        setReloadWarning(errText(e));
      } else {
        setError(errText(e));
      }
    } finally {
      setLoading(false);
    }
  }, [orgId, productId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner />
      </div>
    );
  }
  if (error || !product) {
    return (
      <div>
        <Button color="light" size="sm" className="mb-3" onClick={onBack}>
          <i className="ri-arrow-left-line me-1" />
          {t("mer.productEditor.backToList")}
        </Button>
        <ErrorNotice error={error ?? t("mer.catalog.productNotFound")} />
      </div>
    );
  }

  const profile = product.storefront ?? {};
  const taxonomyName = (kind: ProductTaxonomyKind, ref: string): string => {
    const rows = related.taxonomy[kind] ?? [];
    return rows.find(row => row.id === ref || row.slug === ref)?.name ?? ref;
  };
  const taxonomyBadges = (kind: ProductTaxonomyKind, refs?: string[]) =>
    refs && refs.length > 0 ? (
      <span className="d-inline-flex flex-wrap gap-1">
        {refs.map(ref => (
          <Badge key={ref} color="light" className="text-dark">
            {taxonomyName(kind, ref)}
          </Badge>
        ))}
      </span>
    ) : (
      "—"
    );
  const warehouseName = (id: string) => {
    const warehouse = related.warehouses.find(w => w.id === id);
    return warehouse ? `${warehouse.name} (${warehouse.code})` : id;
  };
  const totalAvailable = related.balances.reduce(
    (sum, row) => sum + row.available,
    0
  );
  const linkedList = (ids?: string[]) =>
    ids && ids.length > 0 ? (
      <ul className="list-unstyled mb-0">
        {ids.map(id => {
          const linked = related.linked[id];
          return (
            <li key={id} className="py-1">
              {linked ? (
                <a
                  href={`${PRODUCT_LIST_PATH}/${linked.id}`}
                  onClick={event => {
                    event.preventDefault();
                    onNavigate(`${PRODUCT_LIST_PATH}/${linked.id}`);
                  }}
                >
                  {linked.name}
                </a>
              ) : (
                id
              )}
              {linked && (
                <span className="text-muted fs-12 font-monospace ms-2">
                  {linked.sku}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="text-muted fs-13 mb-0">
        {t("mer.catalog.noRelatedProducts")}
      </p>
    );
  const media = [
    ...(profile.featuredImage ? [profile.featuredImage] : []),
    ...(profile.galleryImages ?? []),
  ];

  const confirmDelete = async () => {
    setBusy(true);
    setReloadWarning(null);
    try {
      await deleteProduct(orgId, product.id);
      notifySuccess(t("mer.catalog.productClosed"));
      onDeleted();
    } catch (e) {
      // Action failure: warn on the loaded page, never replace it
      // with the first-load error screen.
      setReloadWarning(errText(e));
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
        <Button color="light" size="sm" onClick={onBack}>
          <i className="ri-arrow-left-line me-1" />
          {t("mer.productEditor.backToList")}
        </Button>
        <h4 className="mb-0 flex-grow-1">
          {mode === "delete"
            ? t("mer.catalog.deleteProductTitle", { v1: product.name })
            : product.name}
        </h4>
        <StatusBadge color={product.status === "active" ? "success" : "dark"}>
          {product.status === "active"
            ? t("mer.catalog.active")
            : t("mer.catalog.closed")}
        </StatusBadge>
        {mode === "view" && (
          <React.Fragment>
            <Button
              color="primary"
              size="sm"
              disabled={product.status !== "active"}
              onClick={() =>
                onNavigate(`${PRODUCT_LIST_PATH}/${product.id}/edit`)
              }
            >
              <i className="ri-pencil-fill me-1" />
              {t("mer.catalog.edit")}
            </Button>
            <Button
              color="light"
              size="sm"
              disabled={product.status !== "active"}
              onClick={() =>
                onNavigate(`${PRODUCT_LIST_PATH}/${product.id}/duplicate`)
              }
            >
              <i className="ri-file-copy-line me-1" />
              {t("mer.productEditor.duplicate")}
            </Button>
            <Button
              color="danger"
              outline
              size="sm"
              disabled={product.status !== "active"}
              onClick={() =>
                onNavigate(`${PRODUCT_LIST_PATH}/${product.id}/delete`)
              }
            >
              <i className="ri-delete-bin-line me-1" />
              {t("mer.catalog.deleteCloseProduct")}
            </Button>
          </React.Fragment>
        )}
      </div>
      <OrgSiteHeader orgId={orgId} />
      {product.publicVisibility && (
        <Alert
          color={product.publicVisibility.eligible ? "success" : "warning"}
          className="py-2 fs-13"
        >
          {product.publicVisibility.eligible
            ? t("mer.productEditor.publicEligible")
            : `${t("mer.productEditor.publicBlocked")}: ${product.publicVisibility.reasons
                .map(reason =>
                  t(`mer.productEditor.publicReason.${reason}`)
                )
                .join(", ")}`}
        </Alert>
      )}
      <RelatedActions
        actions={[
          {
            label: `${t("mer.catalog.inventory")} (${product.sku})`,
            href: `/modules/catalog-inventory/balances?q=${encodeURIComponent(product.sku)}`,
            icon: "ri-inbox-archive-line",
          },
          {
            label: t("mer.catalog.ordersWithSku"),
            href: `/modules/commerce-orders/orders?q=${encodeURIComponent(product.sku)}`,
            icon: "ri-shopping-bag-line",
          },
          {
            label: t("mer.catalog.promotions"),
            href: "/modules/commerce-promotions/promotions",
            icon: "ri-price-tag-3-line",
          },
          {
            label: t("mer.catalog.seoProjection"),
            href: "/modules/product-seo/products",
            icon: "ri-search-eye-line",
          },
          {
            label: t("mer.catalog.historyAudit"),
            href: "/modules/audit-activity/audit-logs",
            icon: "ri-history-line",
          },
          ...(product.publicVisibility?.eligible && product.slug
            ? [
                {
                  label: t("mer.catalog.viewOnWeb"),
                  href: `https://mercms.shop${product.publicVisibility?.publicPath ?? ""}`,
                  icon: "ri-external-link-line",
                  external: true,
                },
              ]
            : []),
        ]}
      />
      <ErrorNotice error={error} />
      <PanelErrorNotice
        error={reloadWarning}
        onRetry={() => void load()}
      />

      {mode === "delete" && (
        <Alert color="danger">
          <h5>{t("mer.catalog.closeProduct")}</h5>
          <p className="mb-2">
            {t("mer.catalog.closeProductMessage", {
              v1: product.sku,
              v2: product.name,
            })}
          </p>
          <ul className="mb-3">
            <li>
              {t("mer.catalog.affectedVariants", {
                v1: variants.filter(v => v.status === "active").length,
                v2: variants.length,
              })}
            </li>
            <li>
              {t("mer.catalog.affectedInventory", {
                v1: fmtNum(totalAvailable),
                v2: related.balances.length,
              })}
            </li>
            <li>
              {t("mer.catalog.affectedOrders", { v1: related.orders.length })}
            </li>
            <li>
              {t("mer.catalog.affectedReviews", { v1: related.reviewsTotal })}
            </li>
            <li>
              {t("mer.catalog.affectedPromotions", {
                v1: related.promotions.length + related.flashSales.length,
              })}
            </li>
          </ul>
          <div className="d-flex gap-2 flex-wrap">
            <Button color="light" disabled={busy} onClick={onBack}>
              {t("mer.common.cancel")}
            </Button>
            <WriteButton
              permission="catalog.product.manage"
              color="danger"
              disabled={busy || product.status !== "active"}
              onClick={() => void confirmDelete()}
            >
              <i className="ri-delete-bin-line me-1" />
              {t("mer.catalog.closeProduct2")}
            </WriteButton>
          </div>
        </Alert>
      )}

      <Row>
        <Col xl={8}>
          <Section title={t("mer.productEditor.basicInfo")}>
            {media.length > 0 && (
              <div className="d-flex flex-wrap gap-2 mb-3">
                {media.map(url => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={url}
                    src={url}
                    alt=""
                    className="rounded border"
                    style={{ width: 120, height: 120, objectFit: "cover" }}
                  />
                ))}
              </div>
            )}
            <InfoRow label="SKU">
              <span className="font-monospace">{product.sku}</span>
            </InfoRow>
            <InfoRow label={t("mer.catalog.product")}>{product.name}</InfoRow>
            <InfoRow label={t("mer.catalog.slug")}>
              {product.publicVisibility?.eligible ? product.publicVisibility.publicPath : product.slug ?? "—"}
            </InfoRow>
            <InfoRow label={t("mer.catalog.brand")}>
              {product.brandName ??
                (product.brandId
                  ? taxonomyName("brands", product.brandId)
                  : "—")}
            </InfoRow>
            <InfoRow label={t("mer.catalog.categories")}>
              {taxonomyBadges(
                "categories",
                profile.categoryIds ??
                  (product.categoryId ? [product.categoryId] : undefined)
              )}
            </InfoRow>
            <InfoRow label={t("mer.catalog.tags")}>
              {taxonomyBadges("tags", profile.tagIds)}
            </InfoRow>
            <InfoRow label={t("mer.productEditor.collections")}>
              {taxonomyBadges("collections", profile.collectionIds)}
            </InfoRow>
            <InfoRow label={t("mer.productEditor.labels")}>
              {taxonomyBadges("labels", profile.labelIds)}
            </InfoRow>
            <InfoRow label={t("mer.productEditor.taxes")}>
              {taxonomyBadges("taxes", profile.taxIds)}
            </InfoRow>
            <InfoRow label={t("mer.productEditor.globalOptions")}>
              {profile.optionIds && profile.optionIds.length > 0
                ? profile.optionIds
                    .map(
                      id =>
                        related.options.find(option => option.id === id)
                          ?.name ?? id
                    )
                    .join(", ")
                : "—"}
            </InfoRow>
            <InfoRow label={t("mer.catalog.attributes")}>
              {product.attributeValues &&
              Object.keys(product.attributeValues).length > 0
                ? Object.entries(product.attributeValues)
                    .map(([key, value]) => `${key}: ${value}`)
                    .join(", ")
                : (profile.variationAttributes ?? [])
                    .map(attr => `${attr.name}: ${attr.values.join("/")}`)
                    .join("; ") || "—"}
            </InfoRow>
            <InfoRow label={t("mer.catalog.condition")}>
              {product.condition === "used"
                ? `${t("mer.catalog.used")}${product.grading ? ` · ${product.grading}` : ""}`
                : t("mer.catalog.new")}
            </InfoRow>
            <InfoRow label={t("mer.catalog.baseUnit")}>
              {product.baseUnit ?? "—"}
            </InfoRow>
            <InfoRow label={t("mer.catalog.warrantyMonths")}>
              {product.warrantyMonths ?? "—"}
            </InfoRow>
            <InfoRow label={t("mer.catalog.barcode")}>
              <span className="font-monospace">{product.barcode ?? "—"}</span>
            </InfoRow>
            <InfoRow label={t("mer.catalog.filterPublish")}>
              {profile.publishStatus ?? product.publishStatus ?? "draft"}
            </InfoRow>
            <InfoRow label={t("mer.productEditor.createdAt")}>
              {fmtTime(product.createdAt)}
            </InfoRow>
            <InfoRow label={t("mer.productEditor.updatedAt")}>
              {fmtTime(product.updatedAt)}
            </InfoRow>
            {profile.description && (
              <div className="mt-3">
                <h6>{t("mer.productEditor.description")}</h6>
                <div
                  className="fs-13"
                  dangerouslySetInnerHTML={{ __html: profile.description }}
                />
              </div>
            )}
            {profile.content && (
              <div className="mt-3">
                <h6>{t("mer.productEditor.content")}</h6>
                <div
                  className="fs-13"
                  dangerouslySetInnerHTML={{ __html: profile.content }}
                />
              </div>
            )}
          </Section>

          <Section title={`${t("mer.catalog.variants")} (${variants.length})`} error={related.errors.variants}>
            {variants.length === 0 ? (
              <p className="text-muted fs-13">
                {t("mer.catalog.noVariantsYet")}
              </p>
            ) : (
              <div className="table-responsive">
                <Table size="sm" className="align-middle">
                  <thead>
                    <tr>
                      <th>{t("mer.catalog.variantSku")}</th>
                      <th>{t("mer.catalog.attributes")}</th>
                      <th>{t("mer.catalog.price")}</th>
                      <th>{t("mer.catalog.barcode")}</th>
                      <th>{t("mer.catalog.status")}</th>
                      {mode === "view" && (
                        <th className="text-end">{t("mer.catalog.actions")}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map(variant => (
                      <tr key={variant.id}>
                        <td className="font-monospace fs-11">
                          {variant.sku}
                          {variant.isDefault && (
                            <Badge color="primary" className="ms-1">
                              {t("mer.productEditor.isDefault")}
                            </Badge>
                          )}
                        </td>
                        <td className="fs-12">
                          {Object.entries(variant.attributes)
                            .map(([key, value]) => `${key}: ${value}`)
                            .join(", ") || "—"}
                        </td>
                        <td>
                          {fmtVnd(variant.price)}
                          {variant.compareAtPrice !== undefined && (
                            <div className="text-muted fs-11 text-decoration-line-through">
                              {fmtVnd(variant.compareAtPrice)}
                            </div>
                          )}
                        </td>
                        <td className="font-monospace fs-11">
                          {variant.barcode ?? "—"}
                        </td>
                        <td>
                          <StatusBadge
                            color={
                              variant.status === "active" ? "success" : "dark"
                            }
                          >
                            {variant.status === "active"
                              ? t("mer.catalog.active")
                              : t("mer.catalog.closed")}
                          </StatusBadge>
                        </td>
                        {mode === "view" && (
                          <td className="text-end">
                            <CrudRowActions
                              actions={[
                                {
                                  label: t("mer.catalog.edit"),
                                  icon: "ri-pencil-fill",
                                  disabled: variant.status !== "active",
                                  onClick: () => {
                                    setEditingVariant(variant);
                                    setVariantFormOpen(true);
                                  },
                                },
                                {
                                  label: t("mer.catalog.deleteCloseVariant"),
                                  icon: "ri-delete-bin-line",
                                  color: "danger",
                                  disabled: variant.status !== "active",
                                  onClick: () => setDeletingVariant(variant),
                                },
                              ]}
                            />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
            {mode === "view" && (
              <WriteButton
                permission="catalog.product.manage"
                size="sm"
                color="primary"
                onClick={() => {
                  setEditingVariant(null);
                  setVariantFormOpen(true);
                }}
              >
                <i className="ri-add-line align-bottom me-1" />
                {t("mer.catalog.addVariant")}
              </WriteButton>
            )}
          </Section>

          <Section
            title={t("mer.catalog.inventoryByWarehouse")}
            error={related.errors.inventory}
          >
            {related.balances.length === 0 ? (
              <p className="text-muted fs-13 mb-0">
                {t("mer.catalog.noInventoryRows")}
              </p>
            ) : (
              <div className="table-responsive">
                <Table size="sm" className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.catalog.warehouse")}</th>
                      <th>SKU</th>
                      <th>{t("mer.catalog.onHand")}</th>
                      <th>{t("mer.catalog.reserved")}</th>
                      <th>{t("mer.catalog.availableStock")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {related.balances.map(row => (
                      <tr key={`${row.warehouseId}:${row.sku}`}>
                        <td>
                          <a
                            href={`/modules/catalog-inventory/balances?q=${encodeURIComponent(row.sku)}`}
                          >
                            {warehouseName(row.warehouseId)}
                          </a>
                        </td>
                        <td className="font-monospace fs-11">{row.sku}</td>
                        <td>{fmtNum(row.onHand)}</td>
                        <td>{fmtNum(row.reserved)}</td>
                        <td>{fmtNum(row.available)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </Section>

          <Section
            title={t("mer.catalog.orders")}
            error={related.errors.orders}
          >
            {related.orders.length === 0 ? (
              <p className="text-muted fs-13 mb-0">
                {t("mer.catalog.noOrdersYet")}
              </p>
            ) : (
              <div className="table-responsive">
                <Table size="sm" className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.catalog.orderCode")}</th>
                      <th>{t("mer.catalog.customer")}</th>
                      <th>{t("mer.catalog.status")}</th>
                      <th>{t("mer.catalog.total")}</th>
                      <th>{t("mer.catalog.createdAt")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {related.orders.map(order => (
                      <tr key={order.id}>
                        <td>
                          <a
                            href={`/modules/commerce-orders/orders/${order.id}`}
                            onClick={event => {
                              event.preventDefault();
                              onNavigate(
                                `/modules/commerce-orders/orders/${order.id}`
                              );
                            }}
                          >
                            {order.code}
                          </a>
                        </td>
                        <td>{order.customer?.name ?? "—"}</td>
                        <td>{order.status}</td>
                        <td>{fmtVnd(order.totals?.grandTotalVnd ?? 0)}</td>
                        <td className="fs-12">{fmtTime(order.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </Section>

          <Section
            title={t("mer.catalog.historyAudit")}
            error={related.errors.audit}
          >
            {related.audit.length === 0 ? (
              <p className="text-muted fs-13 mb-0">
                {t("mer.catalog.noHistoryYet")}
              </p>
            ) : (
              <div className="table-responsive">
                <Table size="sm" className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.catalog.time")}</th>
                      <th>{t("mer.catalog.action")}</th>
                      <th>{t("mer.catalog.actor")}</th>
                      <th>{t("mer.catalog.changes")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {related.audit.map(event => (
                      <tr key={event.id}>
                        <td className="fs-12">{fmtTime(event.timestamp)}</td>
                        <td className="fs-12">{auditActionLabel(t, event.action)}</td>
                        <td className="fs-12">{event.actorId ? t("mer.audit.systemUser") : t("mer.audit.system")}</td>
                        <td className="fs-12">
                          {event.changes
                            ?.map(change => fieldLabel(t, change.field))
                            .join(", ") || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </Section>
        </Col>

        <Col xl={4}>
          <Section
            title={t("mer.catalog.promotions")}
            error={related.errors.promotions ?? related.errors.flashSales}
          >
            {related.promotions.length === 0 &&
            related.flashSales.length === 0 ? (
              <p className="text-muted fs-13 mb-0">
                {t("mer.catalog.noPromotionsYet")}
              </p>
            ) : (
              <ul className="list-unstyled mb-0">
                {related.promotions.map(promo => (
                  <li key={promo.id} className="py-1 border-bottom">
                    <a href="/modules/commerce-promotions/promotions">
                      {promo.name}
                    </a>
                    <div className="text-muted fs-12">
                      {promo.kind} · {fmtNum(promo.value)}
                      {promo.active ? "" : ` · ${t("mer.catalog.closed")}`}
                    </div>
                  </li>
                ))}
                {related.flashSales.map(flash => (
                  <li key={flash.id} className="py-1 border-bottom">
                    <a href="/modules/commerce-promotions/flash-sales">
                      Flash sale {flash.variantSku ?? product.sku}
                    </a>
                    <div className="text-muted fs-12">
                      {fmtVnd(flash.salePriceVnd)} · {fmtNum(flash.soldCount)}/
                      {fmtNum(flash.quantityLimit)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            title={`${t("mer.catalog.reviews")} (${related.reviewsTotal})`}
            error={related.errors.reviews}
          >
            {related.rating && (
              <p className="fs-13">
                {related.rating.average !== null && (
                  <React.Fragment>
                    <Stars rating={Math.round(related.rating.average)} />{" "}
                    {formatDecimalPlain(related.rating.average, i18n.language, 1)} ·{" "}
                  </React.Fragment>
                )}
                {t("mer.catalog.ratingSummary", {
                  v1: related.rating.approvedCount,
                  v2: related.rating.pendingCount,
                })}
              </p>
            )}
            {related.reviews.length === 0 ? (
              <p className="text-muted fs-13 mb-0">{t("mer.reviews.empty")}</p>
            ) : (
              <ul className="list-unstyled mb-0">
                {related.reviews.map(review => (
                  <li key={review.id} className="py-2 border-bottom">
                    <Stars rating={review.rating} />{" "}
                    <span className="fw-medium fs-13">{review.authorName}</span>
                    <Badge color="light" className="text-dark ms-1">
                      {t(`mer.reviews.${review.status}`)}
                    </Badge>
                    {review.title && (
                      <div className="fw-medium fs-13">{review.title}</div>
                    )}
                    <div className="fs-13">{review.content}</div>
                    <div className="text-muted fs-12">
                      {fmtTime(review.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <a
              className="btn btn-sm btn-light mt-2"
              href={`${PRODUCT_LIST_PATH}?tab=reviews`}
            >
              {t("mer.catalog.reviews")}
            </a>
          </Section>

          <Section title="SEO">
            <InfoRow label={t("mer.catalog.seoTitle")}>
              {profile.seo?.title ?? "—"}
            </InfoRow>
            <InfoRow label={t("mer.catalog.seoDescription")}>
              {profile.seo?.description ?? "—"}
            </InfoRow>
            <InfoRow label={t("mer.catalog.seoIndex")}>
              {profile.seo?.index === false
                ? t("mer.catalog.noIndex")
                : t("mer.catalog.indexable")}
            </InfoRow>
            {profile.seo?.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.seo.image}
                alt=""
                className="rounded border mt-2 w-100"
                style={{ maxHeight: 140, objectFit: "cover" }}
              />
            )}
          </Section>

          <Section
            title={t("mer.catalog.relatedProducts")}
            error={related.errors.linked}
          >
            <h6>{t("mer.catalog.relatedProducts")}</h6>
            {linkedList(profile.relatedProductIds)}
            <h6 className="mt-3">{t("mer.catalog.upSellProducts")}</h6>
            {linkedList(profile.upSellProductIds)}
            <h6 className="mt-3">{t("mer.catalog.crossSellProducts")}</h6>
            {linkedList(profile.crossSellProductIds)}
          </Section>
        </Col>
      </Row>

      <CrudFormModal
        nested
        entityId={editingVariant?.id}
        mode={editingVariant ? "edit" : "new"}
        isOpen={variantFormOpen}
        title={
          editingVariant
            ? t("mer.catalog.editVariantSku", { v1: editingVariant.sku })
            : t("mer.catalog.addNewVariant")
        }
        fields={variantFields(t)}
        initialValues={
          editingVariant
            ? {
                sku: editingVariant.sku,
                price: String(editingVariant.price),
                compareAtPrice:
                  editingVariant.compareAtPrice !== undefined
                    ? String(editingVariant.compareAtPrice)
                    : "",
                barcode: editingVariant.barcode ?? "",
                attributes: Object.entries(editingVariant.attributes)
                  .map(([k, v]) => `${k}=${v}`)
                  .join(", "),
              }
            : {
                sku: "",
                price: "",
                compareAtPrice: "",
                barcode: "",
                attributes: "",
              }
        }
        submitLabel={
          editingVariant
            ? t("mer.catalog.saveChanges")
            : t("mer.catalog.addVariant")
        }
        onClose={() => setVariantFormOpen(false)}
        onSubmit={async values => {
          const attributes: Record<string, string> = {};
          for (const pair of String(values.attributes).split(",")) {
            const [k, v] = pair.split("=");
            if (k && v) attributes[k.trim()] = v.trim();
          }
          const body = {
            sku: String(values.sku),
            price: Number(values.price),
            compareAtPrice: String(values.compareAtPrice)
              ? Number(values.compareAtPrice)
              : undefined,
            barcode: String(values.barcode) || undefined,
            attributes,
          };
          if (editingVariant) {
            await updateVariant(orgId, product.id, editingVariant.id, body);
            notifySuccess(t("mer.catalog.variantUpdated"));
          } else {
            await createVariant(orgId, product.id, body);
            notifySuccess(t("mer.catalog.variantAdded"));
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        nested
        entityId={deletingVariant?.id}
        isOpen={deletingVariant !== null}
        title={t("mer.catalog.closeVariant")}
        message={
          deletingVariant
            ? t("mer.catalog.closeVariantMessage", { v1: deletingVariant.sku })
            : ""
        }
        confirmLabel={t("mer.catalog.closeVariant2")}
        onClose={() => setDeletingVariant(null)}
        onConfirm={async () => {
          if (!deletingVariant) return;
          await deleteVariant(orgId, product.id, deletingVariant.id);
          notifySuccess(t("mer.catalog.variantClosed"));
          await load();
        }}
      />
    </div>
  );
}
