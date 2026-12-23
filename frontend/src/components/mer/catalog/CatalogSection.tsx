"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { fieldLabel } from "@/lib/mer/systemLabels";
import type { TFunction } from "i18next";
import {
  Alert,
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
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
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
  OrgSiteHeader,
  Pager,
  RelatedActions,
  SuccessNotice,
  TaxonomyErrorAlert,
  WriteButton,
  errText,
  fmtNum,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  bootstrapCatalog,
  buildQuote,
  catalogOrgId,
  createProduct,
  deleteProduct,
  updateProduct,
  convertQuantity,
  deleteVariant,
  createSkuRule,
  createVariant,
  getComboAvailability,
  getFacets,
  listProducts,
  listSkuRules,
  listTaxonomyItems,
  listVariants,
  searchProducts,
  setComboSpec,
  updateVariant,
  type BuildEvaluation,
  type ComboAvailability,
  type FacetedSearchResult,
  type ProductRecord,
  type ProductTaxonomyItem,
  type ProductTaxonomyKind,
  type ProductVariant,
  type SkuGenerationRule,
} from "@/lib/mer/catalog";
import { settlePanelLoads } from "@/lib/mer/panelLoad";
import ProductEditor from "./ProductEditor";
import ProductDetailPage, { PRODUCT_LIST_PATH } from "./ProductDetailPage";
import { parseEntitySegments } from "@/components/mer/shared/EntityPage";
import { BulkActionPage } from "@/components/mer/shared/BulkActionPage";
import {
  ExportPage,
  ImportPage,
} from "@/components/mer/shared/ImportExportPage";
import ReviewsModeration from "./ReviewsModeration";
import OptionsTaxonomyManager from "./OptionsTaxonomyManager";

// ─────────────────────────────────────────────────────────────────────────────
// catalog admin screens (frontend Phase 5 — completes FE-06 together
// with Phase 1 catalog-inventory, Phase 4 product-pim and this
// phase's product-seo). Submenus: products / search / facets /
// sku-rules. These are the master-data surfaces: product + variant
// CRUD, build/combo specs, barcode + unit conversions, the faceted
// search workbench and the attribute-facet overview.
// ─────────────────────────────────────────────────────────────────────────────

// Variant form definition for the shared CRUD modal (product create/edit
// moved to the full-page Botble-style ProductEditor).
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
  { name: "barcode", label: "Barcode", col: 6 },
  {
    name: "attributes",
    label: t("mer.catalog.attributesKeyValueCommaSeparated"),
    placeholder: t("mer.catalog.storage256gbColorBlack"),
  },
];

export type CatalogTaxonomySection =
  | "categories"
  | "brands"
  | "tags"
  | "attributes"
  | "collections"
  | "labels";

const urlParam = (name: string): string => {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get(name) ?? "";
};

const ProductsView = ({
  initialTaxonomyKind,
}: {
  initialTaxonomyKind?: CatalogTaxonomySection;
}) => {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname() ?? PRODUCT_LIST_PATH;
  const orgId = useOrgId(catalogOrgId);
  // No-popup product routes: the [...entity] route renders this same
  // section; the entity action lives in the pathname, not ?product=.
  const entity =
    !initialTaxonomyKind && pathname.startsWith(`${PRODUCT_LIST_PATH}/`)
      ? parseEntitySegments(
          pathname.slice(PRODUCT_LIST_PATH.length + 1).split("/").filter(Boolean)
        )
      : null;
  const goProduct = useCallback(
    (path: string) => router.push(path),
    [router]
  );
  // CATALOG-FIX-2012 deep-link: filters/editor/tab live in searchParams
  // so taxonomy rows, orders, inbox and SEO can link straight here.
  const [q, setQ] = useState(() => urlParam("q"));
  const [filters, setFilters] = useState({
    category: urlParam("category"),
    brand: urlParam("brand"),
    collection: urlParam("collection"),
    label: urlParam("label"),
    tag: urlParam("tag"),
    status: urlParam("status"),
    publish: urlParam("publish"),
    stock: urlParam("stock"),
  });
  const [taxonomyOptions, setTaxonomyOptions] = useState<
    Partial<Record<ProductTaxonomyKind, ProductTaxonomyItem[]>>
  >({});
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);
  const [page, setPage] = useState<PageResult<ProductRecord> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<ProductRecord | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  // Reload/deep-link on …/bulk|import|export reopens that page; those
  // modes are list-level and must never fall into the product editor.
  const [bulkOpen, setBulkOpen] = useState(entity?.mode === "bulk");
  const [importOpen, setImportOpen] = useState(entity?.mode === "import");
  const [exportOpen, setExportOpen] = useState(entity?.mode === "export");
  const [variants, setVariants] = useState<PageResult<ProductVariant> | null>(
    null
  );
  // STOREFRONT-01: full-page editor (product id, "new", or closed)
  // and the products / reviews / options-taxonomy tabs.
  const [legacyProductId] = useState<string>(() => urlParam("product"));
  const [tab, setTab] = useState<"products" | "reviews" | "options">(() =>
    initialTaxonomyKind
      ? "options"
      : urlParam("tab") === "reviews"
        ? "reviews"
        : urlParam("tab") === "options"
          ? "options"
          : "products"
  );
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(
    null
  );
  const [variantFormOpen, setVariantFormOpen] = useState(false);
  const [deletingVariant, setDeletingVariant] = useState<ProductVariant | null>(
    null
  );
  const [convertForm, setConvertForm] = useState({
    quantity: "1",
    fromUnit: "",
    toUnit: "",
  });
  const [convertResult, setConvertResult] = useState<string | null>(null);
  const [buildForm, setBuildForm] = useState({
    selections: "cpu:CPU-I5-13400F",
  });
  const [buildResult, setBuildResult] = useState<BuildEvaluation | null>(null);
  const [comboForm, setComboForm] = useState({
    components: "DT-XIAOMI-14:1",
    price: "",
  });
  const [comboAvail, setComboAvail] = useState<ComboAvailability | null>(null);

  const isEntityDetail =
    entity !== null &&
    entity.mode !== "bulk" &&
    entity.mode !== "import" &&
    entity.mode !== "export" &&
    entity.mode !== "history";
  const load = useCallback(async () => {
    if (!orgId || isEntityDetail) return;
    setError(null);
    try {
      setPage(
        await listProducts(
          orgId,
          {
            q: q.trim().replace(/\s+/g, " ") || undefined,
            category: filters.category || undefined,
            brand: filters.brand || undefined,
            collection: filters.collection || undefined,
            label: filters.label || undefined,
            tag: filters.tag || undefined,
            status:
              filters.status === "active" || filters.status === "closed"
                ? filters.status
                : undefined,
            publishStatus: filters.publish || undefined,
            stock: filters.stock || undefined,
          },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, q, pageNum, filters, isEntityDetail]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadTaxonomyOptions = useCallback(async () => {
    if (!orgId || isEntityDetail) return;
    setTaxonomyError(null);
    const kinds: ProductTaxonomyKind[] = [
      "categories",
      "brands",
      "collections",
      "labels",
      "tags",
    ];
    // Each filter list settles independently; one failing kind does
    // not empty the other filters.
    const result = await settlePanelLoads(
      kinds.map(kind => ({
        key: kind,
        load: () => listTaxonomyItems(orgId, kind),
        apply: rows =>
          setTaxonomyOptions(prev => ({
            ...prev,
            [kind]: rows as ProductTaxonomyItem[],
          })),
      }))
    );
    const firstError = Object.values(result.errors)[0];
    if (firstError) setTaxonomyError(errText(firstError));
  }, [orgId, isEntityDetail]);

  useEffect(() => {
    void loadTaxonomyOptions();
  }, [loadTaxonomyOptions]);

  // Legacy ?product=<id|new> deep links move to the entity route.
  useEffect(() => {
    if (!legacyProductId || entity) return;
    router.replace(
      legacyProductId === "new"
        ? `${PRODUCT_LIST_PATH}/new`
        : `${PRODUCT_LIST_PATH}/${encodeURIComponent(legacyProductId)}/edit`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legacyProductId]);

  // Keep the URL shareable/back-button friendly without a navigation.
  // Only on the list route — entity pages own their pathname.
  useEffect(() => {
    if (typeof window === "undefined" || entity) return;
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    for (const [key, value] of Object.entries(filters)) {
      if (value) params.set(key, value);
    }
    if (tab !== "products") params.set("tab", tab);
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`
    );
  }, [q, filters, tab, entity]);

  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters(current => ({ ...current, [key]: value }));
    setPageNum(1);
  };

  const openProduct = async (product: ProductRecord) => {
    if (!orgId) return;
    setSelected(product);
    setVariants(null);
    setBuildResult(null);
    setComboAvail(null);
    setConvertResult(null);
    try {
      setVariants(await listVariants(orgId, product.id, 1, 50));
    } catch (e) {
      setError(errText(e));
    }
  };

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      notifySuccess(message);
      await load();
      if (selected) {
        const fresh = await listProducts(orgId!, { q: selected.sku }, 1, 5);
        const updated = fresh.items.find(p => p.id === selected.id);
        if (updated) await openProduct(updated);
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  if (
    entity &&
    entity.mode !== "bulk" &&
    entity.mode !== "import" &&
    entity.mode !== "export" &&
    entity.mode !== "history"
  ) {
    const backToList = () => goProduct(PRODUCT_LIST_PATH);
    if (entity.mode === "view" || entity.mode === "delete") {
      if (!entity.entityId) {
        return (
          <Alert color="warning">{t("mer.catalog.productNotFound")}</Alert>
        );
      }
      return (
        <ProductDetailPage
          orgId={orgId}
          productId={entity.entityId}
          mode={entity.mode}
          onBack={backToList}
          onNavigate={goProduct}
          onDeleted={backToList}
        />
      );
    }
    if (
      entity.mode === "action" ||
      ((entity.mode === "edit" || entity.mode === "duplicate") &&
        !entity.entityId)
    ) {
      return <Alert color="warning">{t("mer.catalog.productNotFound")}</Alert>;
    }
    // new / edit / duplicate all open the full-page editor; duplicate
    // is prefilled as a new product (nothing is created until Save).
    return (
      <ProductEditor
        orgId={orgId}
        productId={entity.mode === "edit" ? (entity.entityId ?? null) : null}
        duplicateFromId={
          entity.mode === "duplicate" ? entity.entityId : undefined
        }
        onExit={backToList}
        onOpenProduct={id => goProduct(`${PRODUCT_LIST_PATH}/${encodeURIComponent(id)}/edit`)}
        onDuplicate={id => goProduct(`${PRODUCT_LIST_PATH}/${encodeURIComponent(id)}/duplicate`)}
        onDelete={id => goProduct(`${PRODUCT_LIST_PATH}/${encodeURIComponent(id)}/delete`)}
      />
    );
  }

  const filterSelect = (
    key: keyof typeof filters,
    label: string,
    options: { value: string; label: string }[]
  ) => (
    <FormGroup className="mb-0" style={{ minWidth: 150 }}>
      <Label className="fs-12 text-muted mb-1">{label}</Label>
      <Input
        type="select"
        bsSize="sm"
        value={filters[key]}
        onChange={event => setFilter(key, event.target.value)}
        aria-label={label}
      >
        <option value="">{t("mer.catalog.allOptions")}</option>
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Input>
    </FormGroup>
  );
  const taxonomySelectOptions = (kind: ProductTaxonomyKind) =>
    (taxonomyOptions[kind] ?? []).map(item => ({
      value: kind === "collections" || kind === "labels" ? item.id : item.slug,
      label:
        kind === "categories" && item.parentSlug
          ? `${"— ".repeat(1)}${item.name}`
          : item.name,
    }));

  return (
    <React.Fragment>
      <CrudToastContainer />
      <OrgSiteHeader orgId={orgId} />
      <RelatedActions
        actions={[
          {
            label: t("mer.catalog.inventory"),
            href: "/modules/catalog-inventory/balances",
            icon: "ri-inbox-archive-line",
          },
          {
            label: t("mer.catalog.categories"),
            href: "/modules/catalog/categories",
            icon: "ri-folder-line",
          },
          {
            label: t("mer.catalog.brands"),
            href: "/modules/catalog/brands",
            icon: "ri-award-line",
          },
          {
            label: t("mer.catalog.reviews"),
            href: "/modules/catalog/products?tab=reviews",
            icon: "ri-star-line",
          },
          {
            label: "MER Tech",
            href: "https://mercms.shop/mer-tech",
            icon: "ri-external-link-line",
            external: true,
          },
        ]}
      />
      <TaxonomyErrorAlert
        error={taxonomyError}
        orgId={orgId}
        onRetry={() => void loadTaxonomyOptions()}
      />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <div className="d-flex gap-2 mb-3 flex-wrap">
        {(
          [
            ["products", t("mer.productEditor.tabProducts")],
            ["reviews", t("mer.productEditor.tabReviews")],
            ["options", t("mer.productEditor.tabOptionsTaxonomy")],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            color={tab === key ? "primary" : "light"}
            onClick={() => setTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>
      {tab === "reviews" && (
        <Card>
          <CardBody>
            <ReviewsModeration orgId={orgId} />
          </CardBody>
        </Card>
      )}
      {tab === "options" && (
        <OptionsTaxonomyManager
          orgId={orgId}
          initialKind={initialTaxonomyKind}
        />
      )}
      {tab === "products" && (
        <React.Fragment>
      <Card className="mb-3">
        <CardBody className="d-flex flex-wrap gap-3 align-items-end py-3">
          {filterSelect(
            "category",
            t("mer.catalog.filterCategory"),
            taxonomySelectOptions("categories")
          )}
          {filterSelect(
            "brand",
            t("mer.catalog.filterBrand"),
            taxonomySelectOptions("brands")
          )}
          {filterSelect(
            "collection",
            t("mer.catalog.filterCollection"),
            taxonomySelectOptions("collections")
          )}
          {filterSelect(
            "label",
            t("mer.catalog.filterLabel"),
            taxonomySelectOptions("labels")
          )}
          {filterSelect(
            "tag",
            t("mer.catalog.filterTag"),
            taxonomySelectOptions("tags")
          )}
          {filterSelect("status", t("mer.catalog.filterStatus"), [
            { value: "active", label: t("mer.catalog.active") },
            { value: "closed", label: t("mer.catalog.closed") },
          ])}
          {filterSelect("publish", t("mer.catalog.filterPublish"), [
            { value: "published", label: t("mer.catalog.published") },
            { value: "draft", label: t("mer.catalog.draft") },
            { value: "pending", label: t("mer.catalog.pending") },
          ])}
          {filterSelect("stock", t("mer.catalog.filterStock"), [
            { value: "in-stock", label: t("mer.catalog.inStock") },
            { value: "out-of-stock", label: t("mer.catalog.outOfStock") },
            { value: "unknown", label: t("mer.catalog.unknownStock") },
          ])}
          <WriteButton
            permission="catalog.product.manage"
            size="sm"
            color="light"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                const report = await bootstrapCatalog(orgId);
                setSuccess(
                  t("mer.catalog.bootstrapDone", {
                    created: report.created,
                    existing: report.existing,
                  })
                );
                await loadTaxonomyOptions();
              }, t("mer.catalog.bootstrapTaxonomy"))
            }
          >
            <i className="ri-seedling-line me-1" aria-hidden="true" />
            {t("mer.catalog.bootstrapTaxonomy")}
          </WriteButton>
        </CardBody>
      </Card>
      <CrudDataTable<ProductRecord>
        title={t("mer.catalog.productMasterData")}
        rows={page?.items ?? []}
        rowKey={p => p.id}
        loading={!page}
        total={page?.total ?? 0}
        page={pageNum}
        pageSize={20}
        onPageChange={next => {
          setPageNum(next);
          setSelectedKeys([]);
        }}
        searchValue={q}
        onSearchChange={v => {
          setQ(v);
          setPageNum(1);
          setSelectedKeys([]);
        }}
        searchPlaceholder={t("mer.catalog.searchByNameSku")}
        onAdd={() => goProduct(`${PRODUCT_LIST_PATH}/new`)}
        addLabel={t("mer.catalog.addProduct")}
        emptyTitle={t("mer.catalog.noProductsYet")}
        emptyHint={t("mer.catalog.addTheFirstProductToTheCatalog")}
        selectedKey={selected?.id ?? null}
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
          </React.Fragment>
        }
        onRowClick={p => goProduct(`${PRODUCT_LIST_PATH}/${p.id}`)}
        columns={[
          {
            key: "sku",
            header: "SKU",
            render: p => (
              <span className="fw-medium font-monospace fs-12">{p.sku}</span>
            ),
          },
          {
            key: "name",
            header: t("mer.catalog.product"),
            render: p => (
              <div className="d-flex align-items-center gap-2">
                {p.storefront?.featuredImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.storefront.featuredImage}
                    alt=""
                    className="rounded"
                    style={{ width: 40, height: 40, objectFit: "cover" }}
                  />
                )}
                <div>
                  <div className="fw-medium">
                    {p.name}
                    {p.storefront?.isFeatured && (
                      <i className="ri-star-fill text-warning ms-1" />
                    )}
                  </div>
                  <div className="text-muted fs-12">
                    {p.brandName ?? ""}
                    {p.categoryId && ` · ${p.categoryId}`}
                    {p.publicVisibility?.eligible && p.publicVisibility.publicPath && ` · ${p.publicVisibility.publicPath}`}
                    {p.condition === "used" &&
                      t("mer.catalog.usedGoods") +
                        (p.grading
                          ? t("mer.catalog.gradeSuffix", { v1: p.grading })
                          : "")}
                  </div>
                  {p.storefront?.publishStatus &&
                    p.storefront.publishStatus !== "published" && (
                      <StatusBadge color="warning">
                        {t(
                          `mer.productEditor.${p.storefront.publishStatus}`
                        )}
                      </StatusBadge>
                    )}
                </div>
              </div>
            ),
          },
          {
            key: "category",
            header: t("mer.catalog.filterCategory"),
            render: p =>
              p.categorySlug ? (
                <a
                  href={`/modules/catalog/products?category=${encodeURIComponent(p.categorySlug)}`}
                  onClick={event => {
                    event.preventDefault();
                    setFilter("category", p.categorySlug!);
                  }}
                >
                  {p.categoryName ?? p.categorySlug}
                </a>
              ) : (
                "—"
              ),
          },
          {
            key: "brand",
            header: t("mer.catalog.filterBrand"),
            render: p =>
              p.brandSlug ? (
                <a
                  href={`/modules/catalog/products?brand=${encodeURIComponent(p.brandSlug)}`}
                  onClick={event => {
                    event.preventDefault();
                    setFilter("brand", p.brandSlug!);
                  }}
                >
                  {p.brandName ?? p.brandSlug}
                </a>
              ) : (
                (p.brandName ?? "—")
              ),
          },
          {
            key: "price",
            header: t("mer.catalog.priceRange"),
            render: p => (
              <span className="fs-12">
                {p.priceMinVnd === null || p.priceMinVnd === undefined
                  ? "—"
                  : p.priceMaxVnd && p.priceMaxVnd !== p.priceMinVnd
                    ? `${fmtVnd(p.priceMinVnd)} – ${fmtVnd(p.priceMaxVnd)}`
                    : fmtVnd(p.priceMinVnd)}
                <span className="text-muted">
                  {` · ${p.variantCount ?? 0} ${t("mer.catalog.variantsCount").toLowerCase()}`}
                </span>
              </span>
            ),
          },
          {
            key: "stock",
            header: t("mer.catalog.filterStock"),
            render: p => (
              <a
                href={`/modules/catalog-inventory/balances?q=${encodeURIComponent(p.sku)}`}
                title={t("mer.catalog.inventory")}
              >
                <StatusBadge
                  color={
                    p.stockStatus === "in-stock"
                      ? "success"
                      : p.stockStatus === "out-of-stock"
                        ? "danger"
                        : "secondary"
                  }
                >
                  {p.stockStatus === "in-stock"
                    ? `${t("mer.catalog.inStock")} (${fmtNum(p.availableQuantity)})`
                    : p.stockStatus === "out-of-stock"
                      ? t("mer.catalog.outOfStock")
                      : t("mer.catalog.unknownStock")}
                </StatusBadge>
              </a>
            ),
          },
          {
            key: "publish",
            header: t("mer.catalog.filterPublish"),
            render: p => (
              <div className="d-flex flex-column gap-1">
                <StatusBadge
                  color={
                    p.publishStatus === "published" ? "success" : "warning"
                  }
                >
                  {p.publishStatus === "published"
                    ? t("mer.catalog.published")
                    : p.publishStatus === "pending"
                      ? t("mer.catalog.pending")
                      : t("mer.catalog.draft")}
                </StatusBadge>
                {p.publicVisibility?.eligible && p.publicVisibility.publicPath && (
                  <a
                    className="fs-12"
                    href={`https://mercms.shop${p.publicVisibility.publicPath}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t("mer.catalog.viewOnWeb")}
                  </a>
                )}
              </div>
            ),
          },
          {
            key: "status",
            header: t("mer.catalog.status"),
            render: p => (
              <StatusBadge color={p.status === "active" ? "success" : "dark"}>
                {p.status === "active"
                  ? t("mer.catalog.active")
                  : t("mer.catalog.closed")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: t("mer.catalog.actions"),
            headerClassName: "text-end",
            className: "text-end",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.catalog.viewProduct"),
                    icon: "ri-eye-line",
                    onClick: () => goProduct(`${PRODUCT_LIST_PATH}/${p.id}`),
                  },
                  {
                    label: t("mer.catalog.variantsTools"),
                    icon: "ri-tools-line",
                    onClick: () => void openProduct(p),
                  },
                  {
                    label: t("mer.catalog.edit"),
                    icon: "ri-pencil-fill",
                    disabled: p.status !== "active",
                    onClick: () =>
                      goProduct(`${PRODUCT_LIST_PATH}/${p.id}/edit`),
                  },
                  {
                    label: t("mer.productEditor.duplicate"),
                    icon: "ri-file-copy-line",
                    disabled: p.status !== "active" || busy,
                    onClick: () =>
                      goProduct(`${PRODUCT_LIST_PATH}/${p.id}/duplicate`),
                  },
                  {
                    label: t("mer.catalog.deleteCloseProduct"),
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    disabled: p.status !== "active",
                    onClick: () =>
                      goProduct(`${PRODUCT_LIST_PATH}/${p.id}/delete`),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <p className="text-muted fs-12 mb-3">
        {t("mer.catalog.theCatalogIsTheMasterDataSource")}
      </p>

      <BulkActionPage
        isOpen={bulkOpen}
        title={`${t("mer.adminOps.bulkTitle")} — ${t("mer.catalog.productMasterData")}`}
        permission="catalog.product.manage"
        items={(page?.items ?? [])
          .filter(product => selectedKeys.includes(product.id))
          .map(product => ({
            id: product.id,
            label: `${product.sku} · ${product.name}`,
            hint: product.publishStatus ?? product.status,
          }))}
        actions={[
          {
            key: "publish",
            label: t("mer.catalog.published"),
            icon: "ri-eye-line",
            run: async item => {
              const product = page?.items.find(entry => entry.id === item.id);
              if (!product || product.status !== "active")
                throw new Error(t("mer.adminOps.bulkItemFailed"));
              await updateProduct(orgId!, item.id, {
                sku: product.sku,
                name: product.name,
                storefront: {
                  ...(product.storefront ?? {}),
                  publishStatus: "published",
                },
              });
            },
          },
          {
            key: "draft",
            label: t("mer.catalog.draft"),
            icon: "ri-eye-off-line",
            run: async item => {
              const product = page?.items.find(entry => entry.id === item.id);
              if (!product || product.status !== "active")
                throw new Error(t("mer.adminOps.bulkItemFailed"));
              await updateProduct(orgId!, item.id, {
                sku: product.sku,
                name: product.name,
                storefront: {
                  ...(product.storefront ?? {}),
                  publishStatus: "draft",
                },
              });
            },
          },
          {
            key: "close",
            label: t("mer.catalog.deleteCloseProduct"),
            icon: "ri-delete-bin-line",
            color: "danger" as const,
            danger: true,
            run: async item => {
              const product = page?.items.find(entry => entry.id === item.id);
              if (!product || product.status !== "active")
                throw new Error(t("mer.adminOps.bulkItemFailed"));
              await deleteProduct(orgId!, item.id);
            },
          },
        ]}
        onClose={() => setBulkOpen(false)}
        onDone={() => {
          setSelectedKeys([]);
          void load();
        }}
      />

      <ImportPage
        isOpen={importOpen}
        title={`${t("mer.adminOps.importTitle")} — ${t("mer.catalog.productMasterData")}`}
        templateFilename="mer-products-template.csv"
        permission="catalog.product.manage"
        columns={[
          { key: "sku", label: "SKU", required: true, example: "SP-001" },
          { key: "name", label: t("mer.catalog.product"), required: true, example: "San pham mau" },
          { key: "brandName", label: t("mer.catalog.filterBrand") },
          { key: "categoryId", label: t("mer.catalog.filterCategory") },
          { key: "barcode", label: "Barcode" },
          { key: "baseUnit", label: t("mer.catalog.baseUnit2"), example: "cai" },
          { key: "slug", label: "Slug" },
        ]}
        onImportRow={async row => {
          await createProduct(orgId!, {
            sku: row.sku ?? "",
            name: row.name ?? "",
            brandName: row.brandName || undefined,
            categoryId: row.categoryId || undefined,
            barcode: row.barcode || undefined,
            baseUnit: row.baseUnit || undefined,
            slug: row.slug || undefined,
          });
        }}
        onClose={() => setImportOpen(false)}
        onDone={() => void load()}
      />

      <ExportPage
        isOpen={exportOpen}
        title={`${t("mer.adminOps.exportTitle")} — ${t("mer.catalog.productMasterData")}`}
        filename="mer-products.csv"
        columns={[
          { key: "sku", label: "SKU", value: (product: ProductRecord) => product.sku },
          { key: "name", label: t("mer.catalog.product"), value: (product: ProductRecord) => product.name },
          { key: "brand", label: t("mer.catalog.filterBrand"), value: (product: ProductRecord) => product.brandName ?? "" },
          { key: "category", label: t("mer.catalog.filterCategory"), value: (product: ProductRecord) => product.categoryName ?? product.categorySlug ?? "" },
          { key: "priceMin", label: t("mer.catalog.priceRange"), value: (product: ProductRecord) => product.priceMinVnd ?? "" },
          { key: "priceMax", label: t("mer.catalog.priceRange"), value: (product: ProductRecord) => product.priceMaxVnd ?? "" },
          { key: "stock", label: t("mer.catalog.filterStock"), value: (product: ProductRecord) => product.availableQuantity ?? "" },
          { key: "publish", label: t("mer.catalog.filterPublish"), value: (product: ProductRecord) => product.publishStatus ?? "" },
          { key: "status", label: t("mer.catalog.status"), value: (product: ProductRecord) => product.status },
          { key: "slug", label: "Slug", value: (product: ProductRecord) => product.slug ?? "" },
        ]}
        fetchRows={async () => {
          const all: ProductRecord[] = [];
          for (let p = 1; p <= 50; p++) {
            const chunk = await listProducts(
              orgId!,
              {
                q: q.trim().replace(/\s+/g, " ") || undefined,
                category: filters.category || undefined,
                brand: filters.brand || undefined,
                collection: filters.collection || undefined,
                label: filters.label || undefined,
                tag: filters.tag || undefined,
                status:
                  filters.status === "active" || filters.status === "closed"
                    ? filters.status
                    : undefined,
                publishStatus: filters.publish || undefined,
                stock: filters.stock || undefined,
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
      {selected && (
        <Row>
          <Col xl={12}>
            <Card>
              <CardBody>
                <div className="d-flex align-items-center mb-3">
                  <h5 className="card-title mb-0 flex-grow-1">
                    {selected.sku} {t("mer.catalog.variantsTools2")}
                  </h5>
                  <Button size="sm" close onClick={() => setSelected(null)} />
                </div>
                <h6>{t("mer.catalog.variants")}</h6>
                {!variants ? (
                  <Spinner size="sm" />
                ) : variants.items.length === 0 ? (
                  <p className="text-muted fs-13">
                    {t("mer.catalog.noVariantsYet")}
                  </p>
                ) : (
                  <Table responsive size="sm" className="align-middle">
                    <thead>
                      <tr>
                        <th>{t("mer.catalog.variantSku")}</th>
                        <th>{t("mer.catalog.attributes")}</th>
                        <th>{t("mer.catalog.price")}</th>
                        <th>Barcode</th>
                        <th>{t("mer.catalog.status")}</th>
                        <th className="text-end">{t("mer.catalog.actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {variants.items.map(v => (
                        <tr key={v.id}>
                          <td className="font-monospace fs-11">{v.sku}</td>
                          <td className="fs-12">
                            {Object.entries(v.attributes)
                              .map(([k, val]) => `${k}: ${val}`)
                              .join(", ") || "—"}
                          </td>
                          <td>{fmtVnd(v.price)}</td>
                          <td className="font-monospace fs-11">
                            {v.barcode ?? "—"}
                          </td>
                          <td>
                            <StatusBadge
                              color={v.status === "active" ? "success" : "dark"}
                            >
                              {v.status === "active"
                                ? t("mer.catalog.active")
                                : t("mer.catalog.closed")}
                            </StatusBadge>
                          </td>
                          <td className="text-end">
                            <CrudRowActions
                              actions={[
                                {
                                  label: t("mer.catalog.edit"),
                                  icon: "ri-pencil-fill",
                                  disabled: v.status !== "active",
                                  onClick: () => {
                                    setEditingVariant(v);
                                    setVariantFormOpen(true);
                                  },
                                },
                                {
                                  label: t("mer.catalog.deleteCloseVariant"),
                                  icon: "ri-delete-bin-line",
                                  color: "danger",
                                  disabled: v.status !== "active",
                                  onClick: () => setDeletingVariant(v),
                                },
                              ]}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                <Button
                  size="sm"
                  color="primary"
                  onClick={() => {
                    setEditingVariant(null);
                    setVariantFormOpen(true);
                  }}
                >
                  <i className="ri-add-line align-bottom me-1"></i>

                  {t("mer.catalog.addVariant")}
                </Button>
                <hr />
                <h6>{t("mer.catalog.unitConversion")}</h6>
                <p className="text-muted fs-12">
                  {t("mer.catalog.baseUnit2")} {selected.baseUnit ?? "—"}
                  {selected.unitConversions.length > 0 &&
                    t("mer.catalog.conversionsList", {
                      v1: selected.unitConversions
                        .map(
                          u =>
                            `1 ${u.unit} = ${u.factor} ${selected.baseUnit ?? ""}`
                        )
                        .join(", "),
                    })}
                </p>
                <div className="d-flex gap-2 align-items-end mb-2">
                  <Input
                    type="number"
                    style={{ width: 100 }}
                    value={convertForm.quantity}
                    onChange={e =>
                      setConvertForm({
                        ...convertForm,
                        quantity: e.target.value,
                      })
                    }
                  />
                  <Input
                    placeholder={t("mer.catalog.fromUnit")}
                    value={convertForm.fromUnit}
                    onChange={e =>
                      setConvertForm({
                        ...convertForm,
                        fromUnit: e.target.value,
                      })
                    }
                  />
                  <Button
                    size="sm"
                    color="info"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        const r = await convertQuantity(orgId!, selected.id, {
                          quantity: Number(convertForm.quantity),
                          fromUnit: convertForm.fromUnit || undefined,
                        });
                        setConvertResult(
                          t("mer.catalog.conversionResult", {
                            v1: r.quantity,
                            v2: r.fromUnit,
                            v3: r.baseQuantity,
                            v4: r.toUnit,
                            v5: r.exact
                              ? t("mer.catalog.exactSuffix")
                              : t("mer.catalog.remainderSuffix"),
                          })
                        );
                      } catch (e) {
                        setError(errText(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {t("mer.catalog.convert")}
                  </Button>
                </div>
                {convertResult && (
                  <Alert color="info" className="py-2 fs-13">
                    {convertResult}
                  </Alert>
                )}
                {selected.productType === "configurable-build" &&
                  selected.buildSpec && (
                    <React.Fragment>
                      <hr />
                      <h6>{t("mer.catalog.buildQuote")}</h6>
                      <p className="text-muted fs-12">
                        {t("mer.catalog.assemblyFee")}{" "}
                        {fmtVnd(selected.buildSpec.assemblyFee)}{" "}
                        {t("mer.catalog.slotsLabel")}{" "}
                        {selected.buildSpec.slots
                          .map(s => `${s.key} (${s.componentSkus.join("/")})`)
                          .join(", ")}
                      </p>
                      <FormGroup>
                        <Label>
                          {t(
                            "mer.catalog.selectionsOnePerLineSlotComponentSku"
                          )}
                        </Label>
                        <Input
                          type="textarea"
                          rows={3}
                          value={buildForm.selections}
                          onChange={e =>
                            setBuildForm({ selections: e.target.value })
                          }
                        />
                      </FormGroup>
                      <Button
                        size="sm"
                        color="primary"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          setError(null);
                          try {
                            setBuildResult(
                              await buildQuote(
                                orgId!,
                                selected.id,
                                buildForm.selections
                                  .split("\n")
                                  .map(l => l.trim())
                                  .filter(Boolean)
                                  .map(l => {
                                    const [slotKey, sku] = l.split(":");
                                    return {
                                      slotKey: (slotKey ?? "").trim(),
                                      sku: (sku ?? "").trim(),
                                    };
                                  })
                              )
                            );
                          } catch (e) {
                            setError(errText(e));
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        {t("mer.catalog.checkCompatibilityQuote")}
                      </Button>
                      {buildResult && (
                        <div className="mt-2 fs-13">
                          {buildResult.valid ? (
                            <Alert color="success" className="py-2">
                              {t("mer.catalog.validConfiguration", {
                                v1: fmtVnd(buildResult.componentsTotal),
                                v2: fmtVnd(buildResult.assemblyFee),
                              })}{" "}
                              <strong>{fmtVnd(buildResult.totalPrice)}</strong>
                            </Alert>
                          ) : (
                            <Alert color="danger" className="py-2">
                              {t("mer.catalog.invalid")}{" "}
                              {buildResult.violations
                                .map(v => v.message)
                                .join("; ")}
                            </Alert>
                          )}
                        </div>
                      )}
                    </React.Fragment>
                  )}
                {selected.productType === "combo" && (
                  <React.Fragment>
                    <hr />
                    <h6>Combo</h6>
                    <FormGroup>
                      <Label>
                        {t("mer.catalog.componentsOnePerLineSkuQuantity")}
                      </Label>
                      <Input
                        type="textarea"
                        rows={2}
                        value={comboForm.components}
                        onChange={e =>
                          setComboForm({
                            ...comboForm,
                            components: e.target.value,
                          })
                        }
                      />
                    </FormGroup>
                    <FormGroup>
                      <Label>{t("mer.catalog.comboPriceVnd")}</Label>
                      <Input
                        type="number"
                        value={comboForm.price}
                        onChange={e =>
                          setComboForm({ ...comboForm, price: e.target.value })
                        }
                      />
                    </FormGroup>
                    <div className="d-flex gap-1">
                      <Button
                        size="sm"
                        color="primary"
                        disabled={busy}
                        onClick={() =>
                          void act(
                            () =>
                              setComboSpec(orgId!, selected.id, {
                                components: comboForm.components
                                  .split("\n")
                                  .map(l => l.trim())
                                  .filter(Boolean)
                                  .map(l => {
                                    const [sku, quantity] = l.split(":");
                                    return {
                                      sku: (sku ?? "").trim(),
                                      quantity: Number(quantity ?? 1),
                                    };
                                  }),
                                price: Number(comboForm.price),
                              }),
                            t("mer.catalog.comboConfigurationSavedNewVersion")
                          )
                        }
                      >
                        {t("mer.catalog.saveCombo")}
                      </Button>
                      <Button
                        size="sm"
                        color="info"
                        outline
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            setComboAvail(
                              await getComboAvailability(orgId!, selected.id)
                            );
                          } catch (e) {
                            setError(errText(e));
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        {t("mer.catalog.checkAvailability")}
                      </Button>
                    </div>
                    {comboAvail && (
                      <p className="fs-13 mt-2 mb-0">
                        {t("mer.catalog.maxCombosAvailable", {
                          v1: fmtNum(comboAvail.combosAvailable),
                          v2: fmtVnd(comboAvail.price),
                          v3: comboAvail.version,
                        })}
                        {comboAvail.limitingSkus.length > 0 &&
                          t("mer.catalog.limitedBy", {
                            v1: comboAvail.limitingSkus.join(", "),
                          })}
                      </p>
                    )}
                  </React.Fragment>
                )}
                <hr />
                <p className="text-muted fs-12 mb-0">
                  {t("mer.catalog.componentSlotsAndCompatibilityRulesForBuild")}
                </p>
              </CardBody>
            </Card>
          </Col>
        </Row>
      )}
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
          if (!selected) return;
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
            await updateVariant(orgId, selected.id, editingVariant.id, body);
            notifySuccess(t("mer.catalog.variantUpdated"));
          } else {
            await createVariant(orgId, selected.id, body);
            notifySuccess(t("mer.catalog.variantAdded"));
          }
          await openProduct(selected);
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
          if (!selected || !deletingVariant) return;
          await deleteVariant(orgId, selected.id, deletingVariant.id);
          notifySuccess(t("mer.catalog.variantClosed"));
          await openProduct(selected);
        }}
      />
        </React.Fragment>
      )}
    </React.Fragment>
  );
};

interface SearchState {
  q: string;
  priceMin: string;
  priceMax: string;
  condition: string;
  inStock: boolean;
  sort: string;
  brands: string;
}

const emptySearch: SearchState = {
  q: "",
  priceMin: "",
  priceMax: "",
  condition: "",
  inStock: false,
  sort: "",
  brands: "",
};

const SearchResults = ({ result }: { result: FacetedSearchResult }) => {
  const { t } = useTranslation();
  return (
    <React.Fragment>
      <p className="fs-13">
        {t("mer.catalog.foundVariants", { v1: fmtNum(result.total) })}
      </p>
      <div className="table-responsive">
        <Table size="sm" className="align-middle mb-0">
          <thead>
            <tr>
              <th>SKU</th>
              <th>{t("mer.catalog.product")}</th>
              <th>{t("mer.catalog.price")}</th>
              <th>{t("mer.catalog.condition")}</th>
              <th>{t("mer.catalog.availableStock")}</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map(item => (
              <tr key={item.variantId}>
                <td className="font-monospace fs-11">{item.sku}</td>
                <td>
                  {item.name}
                  <div className="text-muted fs-11">
                    {item.brandName ?? ""}
                    {Object.entries(item.attributes).length > 0 &&
                      ` · ${Object.entries(item.attributes)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(", ")}`}
                  </div>
                </td>
                <td>
                  {fmtVnd(item.price)}
                  {item.compareAtPrice !== undefined && (
                    <div className="text-muted fs-11 text-decoration-line-through">
                      {fmtVnd(item.compareAtPrice)}
                    </div>
                  )}
                </td>
                <td>
                  {item.condition === "used"
                    ? t("mer.catalog.usedCondition") +
                      (item.grading
                        ? t("mer.catalog.gradeParen", { v1: item.grading })
                        : "")
                    : t("mer.catalog.new")}
                </td>
                <td>
                  {item.availableQuantity === null
                    ? t("mer.catalog.notTracked")
                    : fmtNum(item.availableQuantity)}
                </td>
              </tr>
            ))}
            {result.items.length === 0 && (
              <tr>
                <td colSpan={5} className="text-muted">
                  {t("mer.catalog.noMatchingResults")}
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
    </React.Fragment>
  );
};

const SearchView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(catalogOrgId);
  const [form, setForm] = useState<SearchState>(emptySearch);
  const [result, setResult] = useState<FacetedSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        await searchProducts(orgId, {
          q: form.q.trim().replace(/\s+/g, " ") || undefined,
          priceMin: form.priceMin ? Number(form.priceMin) : undefined,
          priceMax: form.priceMax ? Number(form.priceMax) : undefined,
          condition: (form.condition ||
            undefined) as ProductRecord["condition"],
          inStock: form.inStock || undefined,
          sort: (form.sort || undefined) as
            | "price-asc"
            | "price-desc"
            | "name-asc"
            | "name-desc"
            | undefined,
          brands: form.brands
            ? form.brands
                .split(",")
                .map(s => s.trim().replace(/\s+/g, " "))
                .filter(Boolean)
            : undefined,
          page: 1,
          pageSize: 50,
        })
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      <Row>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.catalog.searchFilters")}
              </h5>
              <FormGroup>
                <Label>{t("mer.catalog.keyword")}</Label>
                <Input
                  value={form.q}
                  onChange={e => setForm({ ...form, q: e.target.value })}
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.catalog.priceFrom")}</Label>
                    <Input
                      type="number"
                      value={form.priceMin}
                      onChange={e =>
                        setForm({ ...form, priceMin: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.catalog.priceTo")}</Label>
                    <Input
                      type="number"
                      value={form.priceMax}
                      onChange={e =>
                        setForm({ ...form, priceMax: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
              </Row>
              <FormGroup>
                <Label>{t("mer.catalog.brandsCommaSeparated")}</Label>
                <Input
                  value={form.brands}
                  onChange={e => setForm({ ...form, brands: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.catalog.condition")}</Label>
                <Input
                  type="select"
                  value={form.condition}
                  onChange={e =>
                    setForm({ ...form, condition: e.target.value })
                  }
                >
                  <option value="">{t("mer.catalog.all")}</option>
                  <option value="new">{t("mer.catalog.new")}</option>
                  <option value="used">{t("mer.catalog.used")}</option>
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.catalog.sort")}</Label>
                <Input
                  type="select"
                  value={form.sort}
                  onChange={e => setForm({ ...form, sort: e.target.value })}
                >
                  <option value="">{t("mer.catalog.default")}</option>
                  <option value="price-asc">
                    {t("mer.catalog.priceAscending")}
                  </option>
                  <option value="price-desc">
                    {t("mer.catalog.priceDescending")}
                  </option>
                  <option value="name-asc">{t("mer.catalog.nameAZ")}</option>
                  <option value="name-desc">{t("mer.catalog.nameZA")}</option>
                </Input>
              </FormGroup>
              <FormGroup check className="mb-3">
                <Input
                  type="checkbox"
                  checked={form.inStock}
                  onChange={e =>
                    setForm({ ...form, inStock: e.target.checked })
                  }
                />{" "}
                <Label check>{t("mer.catalog.inStockOnly")}</Label>
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() => void run()}
              >
                {t("mer.catalog.search")}
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                {t("mer.catalog.thisIsTheSameSearchEngineThe")}
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={8}>
          {result && (
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">{t("mer.catalog.results")}</h5>
                <SearchResults result={result} />
              </CardBody>
            </Card>
          )}
        </Col>
      </Row>
    </React.Fragment>
  );
};

const FacetsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(catalogOrgId);
  const [q, setQ] = useState("");
  const [result, setResult] = useState<FacetedSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        await getFacets(orgId, {
          q: q.trim().replace(/\s+/g, " ") || undefined,
          page: 1,
          pageSize: 1,
        })
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void (async () => {
      if (!orgId) return;
      try {
        setResult(await getFacets(orgId, { page: 1, pageSize: 1 }));
      } catch {
        // surfaced on manual run
      }
    })();
  }, [orgId]);

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.catalog.facetsOverview")}</h5>
          <div className="d-flex gap-2 mb-3" style={{ maxWidth: 480 }}>
            <Input
              placeholder={t("mer.catalog.narrowByKeywordOptional")}
              value={q}
              onChange={e => setQ(e.target.value)}
            />
            <Button color="primary" disabled={busy} onClick={() => void run()}>
              {t("mer.catalog.loadFacets")}
            </Button>
          </div>
          {!result ? (
            <Spinner size="sm" />
          ) : result.facets.length === 0 ? (
            <p className="text-muted mb-0">
              {t("mer.catalog.noFacetsYetFacetsAreFormedFrom")}
            </p>
          ) : (
            <Row>
              {result.facets.map(facet => (
                <Col md={4} key={facet.key} className="mb-3">
                  <h6>{fieldLabel(t, facet.key)}</h6>
                  <div className="d-flex flex-wrap gap-1">
                    {facet.values.map(v => (
                      <Badge
                        key={v.value}
                        color="light"
                        className="text-dark fs-12"
                      >
                        {v.value} · {fmtNum(v.count)}
                      </Badge>
                    ))}
                  </div>
                </Col>
              ))}
            </Row>
          )}
          <p className="text-muted fs-12 mt-2 mb-0">
            {t("mer.catalog.facetsNote", { v1: "attr.<key>" })}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const SkuRulesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(catalogOrgId);
  const [page, setPage] = useState<PageResult<SkuGenerationRule> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    prefix: "",
    sequenceWidth: "5",
    separator: "-",
    categoryId: "",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listSkuRules(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const example = (rule: {
    prefix: string;
    separator?: string;
    sequenceWidth?: number;
  }): string =>
    `${rule.prefix}${rule.separator ?? "-"}${"0".repeat(
      Math.max(0, (rule.sequenceWidth ?? 5) - 1)
    )}1`;

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.catalog.skuGenerationRulesByCategory")}
              </h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>{t("mer.catalog.prefix")}</th>
                          <th>{t("mer.catalog.category")}</th>
                          <th>{t("mer.catalog.sequenceLength")}</th>
                          <th>{t("mer.catalog.separator")}</th>
                          <th>{t("mer.catalog.example")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(r => (
                          <tr key={r.id}>
                            <td className="fw-medium font-monospace">
                              {r.prefix}
                            </td>
                            <td>
                              {r.categoryId ?? t("mer.catalog.allCategories")}
                            </td>
                            <td>{r.sequenceWidth ?? 5}</td>
                            <td className="font-monospace">
                              {r.separator ?? "-"}
                            </td>
                            <td className="font-monospace">{example(r)}</td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-muted">
                              {t("mer.catalog.noRulesYet")}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.catalog.addRule")}</h5>
              <FormGroup>
                <Label>{t("mer.catalog.skuPrefix")}</Label>
                <Input
                  value={form.prefix}
                  onChange={e => setForm({ ...form, prefix: e.target.value })}
                  placeholder="VD: DT, LT, PK"
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.catalog.categoryIdEmptyAllCategories")}</Label>
                <Input
                  value={form.categoryId}
                  onChange={e =>
                    setForm({ ...form, categoryId: e.target.value })
                  }
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.catalog.sequenceLength")}</Label>
                    <Input
                      type="number"
                      value={form.sequenceWidth}
                      onChange={e =>
                        setForm({ ...form, sequenceWidth: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.catalog.separator")}</Label>
                    <Input
                      value={form.separator}
                      onChange={e =>
                        setForm({ ...form, separator: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
              </Row>
              <Button
                color="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setSuccess(null);
                  try {
                    await createSkuRule(orgId!, {
                      prefix: form.prefix,
                      sequenceWidth: Number(form.sequenceWidth),
                      separator: form.separator || undefined,
                      categoryId: form.categoryId || undefined,
                    });
                    setSuccess(t("mer.catalog.skuGenerationRuleAdded"));
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t("mer.catalog.addRule")}
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                {t("mer.catalog.rulesApplyWhenAProductVariantIs")}
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const CatalogSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const taxonomySections: CatalogTaxonomySection[] = [
    "categories",
    "brands",
    "tags",
    "attributes",
    "collections",
    "labels",
  ];
  const titles: Record<string, string> = {
    products: t("mer.catalog.productsVariantsMasterData"),
    categories: t("mer.catalog.categories"),
    brands: t("mer.catalog.brands"),
    tags: t("mer.catalog.tags"),
    attributes: t("mer.catalog.attributes"),
    collections: t("mer.catalog.collections"),
    labels: t("mer.catalog.labels"),
    search: t("mer.catalog.advancedSearch"),
    facets: t("mer.catalog.attributeFacets"),
    "sku-rules": t("mer.catalog.skuGenerationRules"),
  };
  const isTaxonomy = taxonomySections.includes(
    section as CatalogTaxonomySection
  );
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.catalog.productCatalog")}
          pageTitle={t("mer.catalog.warehouseProducts")}
          trail={[
            {
              label: t("mer.catalog.warehouseProducts"),
              href: "/modules/catalog/products",
            },
            ...(isTaxonomy
              ? [
                  {
                    label: t("mer.catalog.productsVariantsMasterData"),
                    href: "/modules/catalog/products",
                  },
                ]
              : []),
          ]}
        />
        {(section === "products" || isTaxonomy) && (
          <ProductsView
            initialTaxonomyKind={
              isTaxonomy ? (section as CatalogTaxonomySection) : undefined
            }
          />
        )}
        {section === "search" && <SearchView />}
        {section === "facets" && <FacetsView />}
        {section === "sku-rules" && <SkuRulesView />}
      </div>
    </div>
  );
};

export default CatalogSection;
