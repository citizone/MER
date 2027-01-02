"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import {
  ErrorNotice,
  OrgSiteHeader,
  PanelErrorNotice,
  RelatedActions,
  SuccessNotice,
  WriteButton,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";
import RichTextEditor from "@/components/mer/shared/RichTextEditor";
import MediaPicker from "@/components/mer/shared/MediaPicker";
import SeoBox, { type SeoValue } from "@/components/mer/shared/SeoBox";
import ReviewsModeration, { Stars } from "./ReviewsModeration";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import { matchesSearch } from "@/lib/mer/text";
import {
  mergePanelErrorTexts,
  settlePanelLoads,
  withPanelError,
  type PanelLoadJob,
} from "@/lib/mer/panelLoad";
import { retryOnceOnTransient } from "@/lib/mer/apiError";
import {
  createGlobalOption,
  createProduct,
  createTaxonomyItem,
  createVariant,
  deleteProduct,
  deleteVariant,
  duplicateProduct,
  generateVariants,
  getProduct,
  getRatingSummary,
  listGlobalOptions,
  listProducts,
  listTaxonomyItems,
  listVariants,
  slugifyName,
  updateProduct,
  updateVariant,
  type GlobalOptionType,
  type GlobalProductOption,
  type ProductFaq,
  type ProductPublishStatus,
  type ProductRatingSummary,
  type ProductRecord,
  type ProductStorefront,
  type ProductTaxonomyItem,
  type ProductTaxonomyKind,
  type ProductType,
  type ProductVariant,
  type VariationAttribute,
} from "@/lib/mer/catalog";
// CATALOG-FIX-2012: categories/brands/tags come from the catalog
// taxonomy registry (canonical slugs) — product-seo is only the
// auto-generated SEO projection, never a second taxonomy source.

// ─────────────────────────────────────────────────────────────────────────────
// Botble-style product editor (STOREFRONT-01): one full page instead of
// the old modal — name + permalink preview, description/content rich
// editors with Add media, publish card (Save / Save & Exit /
// Duplicate, status, featured, new-until), categories/brand/SKU/
// featured image/gallery, collections/labels/tags/taxes, variations
// (attribute definitions → generate → inline table edit), global
// options assignment, related/up-sell/cross-sell product pickers,
// FAQs, SEO box with preview + counters, and review moderation.
// Everything persists through the real catalog/product-seo APIs.
// ─────────────────────────────────────────────────────────────────────────────

interface EditorForm {
  name: string;
  slug: string;
  slugTouched: boolean;
  sku: string;
  brandName: string;
  barcode: string;
  baseUnit: string;
  warrantyMonths: string;
  condition: "new" | "used";
  grading: string;
  productType: ProductType;
  price: string;
  compareAtPrice: string;
  description: string;
  content: string;
  publishStatus: ProductPublishStatus;
  isFeatured: boolean;
  isNewUntil: string; // yyyy-mm-dd
  categoryIds: string[];
  collectionIds: string[];
  labelIds: string[];
  tagIds: string[];
  taxIds: string[];
  optionIds: string[];
  featuredImage: string;
  galleryImages: string[];
  relatedProductIds: string[];
  upSellProductIds: string[];
  crossSellProductIds: string[];
  faqs: ProductFaq[];
  seo: SeoValue;
  variationAttributes: VariationAttribute[];
}

const emptyForm = (): EditorForm => ({
  name: "",
  slug: "",
  slugTouched: false,
  sku: "",
  brandName: "",
  barcode: "",
  baseUnit: "",
  warrantyMonths: "",
  condition: "new",
  grading: "",
  productType: "standard",
  price: "",
  compareAtPrice: "",
  description: "",
  content: "",
  publishStatus: "published",
  isFeatured: false,
  isNewUntil: "",
  categoryIds: [],
  collectionIds: [],
  labelIds: [],
  tagIds: [],
  taxIds: [],
  optionIds: [],
  featuredImage: "",
  galleryImages: [],
  relatedProductIds: [],
  upSellProductIds: [],
  crossSellProductIds: [],
  faqs: [],
  seo: {},
  variationAttributes: [],
});

const toDateInput = (ms?: number): string =>
  ms ? new Date(ms).toISOString().slice(0, 10) : "";

const fromDateInput = (value: string): number | undefined => {
  if (!value) return undefined;
  const ms = Date.parse(`${value}T23:59:59`);
  return Number.isNaN(ms) ? undefined : ms;
};

export function EditorCard({
  title,
  children,
  headerExtra,
  id,
}: {
  title: string;
  children: React.ReactNode;
  headerExtra?: React.ReactNode;
  id?: string;
}) {
  return (
    <Card id={id}>
      <CardHeader className="d-flex align-items-center">
        <h5 className="card-title mb-0 flex-grow-1">{title}</h5>
        {headerExtra}
      </CardHeader>
      <CardBody>{children}</CardBody>
    </Card>
  );
}

/** Checkbox list with accent-insensitive filter, used by every taxonomy. */
export function CheckList({
  items,
  selected,
  onToggle,
  searchPlaceholder,
  emptyText,
  renderExtra,
}: {
  items: { id: string; label: string; depth?: number }[];
  selected: string[];
  onToggle: (id: string) => void;
  searchPlaceholder: string;
  emptyText: string;
  renderExtra?: (id: string) => React.ReactNode;
}) {
  const [search, setSearch] = useState("");
  const filtered = items.filter(item => matchesSearch(search, item.label));
  return (
    <div>
      {items.length > 6 && (
        <Input
          bsSize="sm"
          className="mb-2"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={searchPlaceholder}
        />
      )}
      <div style={{ maxHeight: 220, overflowY: "auto" }}>
        {filtered.length === 0 ? (
          <p className="text-muted fs-13 mb-0">{emptyText}</p>
        ) : (
          filtered.map(item => (
            <div
              key={item.id}
              className="form-check"
              style={{ marginLeft: (item.depth ?? 0) * 18 }}
            >
              <Input
                type="checkbox"
                className="form-check-input"
                id={`check-${item.id}`}
                checked={selected.includes(item.id)}
                onChange={() => onToggle(item.id)}
              />
              <Label className="form-check-label" htmlFor={`check-${item.id}`}>
                {item.label}
                {renderExtra?.(item.id)}
              </Label>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/** Quick-add row (name + button) under a taxonomy checklist. */
export function QuickAdd({
  placeholder,
  buttonLabel,
  onAdd,
  extra,
}: {
  placeholder: string;
  buttonLabel: string;
  onAdd: (name: string) => Promise<void>;
  extra?: React.ReactNode;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="d-flex gap-2 mt-2">
      <Input
        bsSize="sm"
        value={name}
        onChange={e => setName(e.target.value)}
        placeholder={placeholder}
        onKeyDown={e => {
          if (e.key === "Enter") e.preventDefault();
        }}
      />
      {extra}
      <Button
        size="sm"
        color="light"
        disabled={busy || name.trim() === ""}
        onClick={async () => {
          setBusy(true);
          try {
            await onAdd(name.trim());
            setName("");
          } finally {
            setBusy(false);
          }
        }}
      >
        {buttonLabel}
      </Button>
    </div>
  );
}

/**
 * Related/up-sell/cross-sell picker: server search over real products
 * (accent-insensitive), selected products as removable chips.
 */
function ProductPicker({
  orgId,
  selectedIds,
  excludeId,
  onChange,
  searchPlaceholder,
}: {
  orgId: string;
  selectedIds: string[];
  excludeId?: string;
  onChange: (ids: string[]) => void;
  searchPlaceholder: string;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductRecord[]>([]);
  const [known, setKnown] = useState<Record<string, ProductRecord>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Resolve already-selected products for chip labels.
  useEffect(() => {
    const missing = selectedIds.filter(id => !known[id]);
    if (missing.length === 0) return;
    let cancelled = false;
    void Promise.all(
      missing.map(id => getProduct(orgId, id).catch(() => null))
    ).then(found => {
      if (cancelled) return;
      setKnown(prev => {
        const next = { ...prev };
        for (const product of found) {
          if (product) next[product.id] = product;
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, selectedIds.join(",")]);

  const search = (value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void listProducts(
        orgId,
        { q: value.trim().replace(/\s+/g, " ") || undefined, status: "active" },
        1,
        10
      )
        .then(page => {
          setResults(page.items);
          setKnown(prev => {
            const next = { ...prev };
            for (const product of page.items) next[product.id] = product;
            return next;
          });
        })
        .catch(() => setResults([]));
    }, 300);
  };

  const candidates = results.filter(
    product => product.id !== excludeId && !selectedIds.includes(product.id)
  );

  return (
    <div>
      <div className="d-flex flex-wrap gap-1 mb-2">
        {selectedIds.map(id => (
          <Badge key={id} color="primary" className="d-inline-flex align-items-center gap-1">
            {known[id] ? `${known[id].name} (${known[id].sku})` : id}
            <button
              type="button"
              className="btn-close btn-close-white"
              style={{ fontSize: 9 }}
              aria-label={t("mer.productEditor.remove")}
              onClick={() => onChange(selectedIds.filter(entry => entry !== id))}
            />
          </Badge>
        ))}
        {selectedIds.length === 0 && (
          <span className="text-muted fs-13">
            {t("mer.productEditor.noProductsSelected")}
          </span>
        )}
      </div>
      <Input
        bsSize="sm"
        value={query}
        onChange={e => search(e.target.value)}
        onFocus={() => {
          if (results.length === 0) search(query);
        }}
        placeholder={searchPlaceholder}
      />
      {candidates.length > 0 && (
        <div className="border rounded mt-1" style={{ maxHeight: 200, overflowY: "auto" }}>
          {candidates.map(product => (
            <button
              key={product.id}
              type="button"
              className="d-flex w-100 align-items-center gap-2 border-0 bg-white text-start px-2 py-1"
              onClick={() => onChange([...selectedIds, product.id])}
            >
              {product.storefront?.featuredImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={product.storefront.featuredImage}
                  alt=""
                  className="rounded"
                  style={{ width: 32, height: 32, objectFit: "cover" }}
                />
              )}
              <span className="flex-grow-1">
                <span className="fw-medium fs-13">{product.name}</span>
                <span className="text-muted fs-12 d-block font-monospace">
                  {product.sku}
                  {product.brandName ? ` · ${product.brandName}` : ""}
                </span>
              </span>
              <i className="ri-add-line" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface ProductEditorProps {
  orgId: string;
  /** null = create a new product. */
  productId: string | null;
  /** Duplicate route: prefill a new product from this source id.
   *  Nothing is created until the user saves. */
  duplicateFromId?: string;
  onExit: () => void;
  /** Open another product in the editor (after Duplicate). */
  onOpenProduct: (productId: string) => void;
  /** Navigate to the duplicate page; falls back to the duplicate API. */
  onDuplicate?: (productId: string) => void;
  /** Navigate to the delete page; falls back to a confirm page. */
  onDelete?: (productId: string) => void;
}

type MediaTarget =
  | "featured"
  | "gallery"
  | "seo"
  | "description"
  | "content"
  | null;

export default function ProductEditor({
  orgId,
  productId,
  duplicateFromId,
  onExit,
  onOpenProduct,
  onDuplicate,
  onDelete,
}: ProductEditorProps) {
  const { t } = useTranslation();
  // The load effect must not rerun when react-i18next hands back a
  // new `t` identity (language resources finishing loading): that
  // reran the primary GET and a transient 5xx on the rerun replaced
  // a correctly loaded draft form with a red page banner. Read the
  // translator through a ref inside effects instead.
  const tRef = useRef(t);
  tRef.current = t;
  const [form, setForm] = useState<EditorForm>(emptyForm);
  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [mediaTarget, setMediaTarget] = useState<MediaTarget>(null);
  const [categories, setCategories] = useState<ProductTaxonomyItem[]>([]);
  const [categoryDepths, setCategoryDepths] = useState<Record<string, number>>({});
  const [tags, setTags] = useState<ProductTaxonomyItem[]>([]);
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});
  const [brands, setBrands] = useState<string[]>([]);
  const [options, setOptions] = useState<GlobalProductOption[]>([]);
  const [collections, setCollections] = useState<ProductTaxonomyItem[]>([]);
  const [labels, setLabels] = useState<ProductTaxonomyItem[]>([]);
  const [taxes, setTaxes] = useState<ProductTaxonomyItem[]>([]);
  const [rating, setRating] = useState<ProductRatingSummary | null>(null);
  const [taxRate, setTaxRate] = useState("10");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const initialFormRef = useRef<string>(JSON.stringify(emptyForm()));
  // Id of the product whose form is already on screen. Once set, a
  // primary-load failure (rerun/retry) is a panel warning that keeps
  // the form — never the red page banner, never a spinner swap.
  const loadedProductIdRef = useRef<string | null>(null);
  const variantsRef = useRef<ProductVariant[]>([]);
  variantsRef.current = variants;
  // Per-panel load generation: a slow earlier load must not
  // overwrite a later retry's result (or resurrect its error).
  const panelGenRef = useRef<Record<string, number>>({});

  const setPanelError = useCallback((key: string, message: string | null) => {
    setPanelErrors(prev => withPanelError(prev, key, message));
  }, []);
  /** onError handler scoped to one panel (variations/options/...). */
  const panelErrorHandler = useCallback(
    (key: string) => (message: string | null) => setPanelError(key, message),
    [setPanelError]
  );

  const patch = useCallback((partial: Partial<EditorForm>) => {
    setForm(prev => ({ ...prev, ...partial }));
  }, []);

  const toggleIn = (field: keyof EditorForm) => (id: string) => {
    setForm(prev => {
      const list = prev[field] as string[];
      return {
        ...prev,
        [field]: list.includes(id)
          ? list.filter(entry => entry !== id)
          : [...list, id],
      };
    });
  };

  const applyProduct = useCallback(
    (record: ProductRecord, variantRows: ProductVariant[]) => {
      const profile = record.storefront ?? {};
      const defaultVariant =
        variantRows.find(variant => variant.isDefault) ??
        variantRows.find(variant => variant.status === "active");
      setProduct(record);
      setVariants(variantRows);
      const nextForm: EditorForm = {
        name: record.name,
        slug: record.slug ?? slugifyName(record.name),
        slugTouched: Boolean(record.slug),
        sku: record.sku,
        brandName: record.brandName ?? "",
        barcode: record.barcode ?? "",
        baseUnit: record.baseUnit ?? "",
        warrantyMonths:
          record.warrantyMonths !== undefined
            ? String(record.warrantyMonths)
            : "",
        condition: record.condition ?? "new",
        grading: record.grading ?? "",
        productType: record.productType ?? "standard",
        price:
          variantRows.length <= 1 && defaultVariant
            ? String(defaultVariant.price)
            : "",
        compareAtPrice:
          variantRows.length <= 1 &&
          defaultVariant?.compareAtPrice !== undefined
            ? String(defaultVariant.compareAtPrice)
            : "",
        description: profile.description ?? "",
        content: profile.content ?? "",
        publishStatus: profile.publishStatus ?? "draft",
        isFeatured: profile.isFeatured === true,
        isNewUntil: toDateInput(profile.isNewUntil),
        categoryIds:
          profile.categoryIds ??
          (record.categoryId ? [record.categoryId] : []),
        collectionIds: profile.collectionIds ?? [],
        labelIds: profile.labelIds ?? [],
        tagIds: profile.tagIds ?? [],
        taxIds: profile.taxIds ?? [],
        optionIds: profile.optionIds ?? [],
        featuredImage: profile.featuredImage ?? "",
        galleryImages: profile.galleryImages ?? [],
        relatedProductIds: profile.relatedProductIds ?? [],
        upSellProductIds: profile.upSellProductIds ?? [],
        crossSellProductIds: profile.crossSellProductIds ?? [],
        faqs: profile.faqs ?? [],
        seo: profile.seo ?? {},
        variationAttributes: profile.variationAttributes ?? [],
      };
      initialFormRef.current = JSON.stringify(nextForm);
      setForm(nextForm);
      return nextForm;
    },
    []
  );

  const reloadProduct = useCallback(
    async (id: string) => {
      // Product is the critical path; variants are a related panel.
      // A variants 5xx must not hide a loaded/saved product behind a
      // page-wide banner. On variants failure keep the rows already
      // on screen instead of blanking the panel.
      const record = await getProduct(orgId, id);
      try {
        const variantRows = (await listVariants(orgId, id, 1, 200)).items;
        setPanelError("variants", null);
        applyProduct(record, variantRows);
      } catch (e) {
        setPanelError("variants", errText(e));
        if (loadedProductIdRef.current === record.id) {
          // Form already on screen: keep it (and the variant rows)
          // exactly as-is, only refresh the product record.
          setProduct(record);
        } else {
          applyProduct(record, variantsRef.current);
        }
      }
      loadedProductIdRef.current = record.id;
      setPanelError("product", null);
      return record;
    },
    [orgId, applyProduct, setPanelError]
  );

  /** Reload only the variants panel; failure stays in that panel. */
  const reloadVariants = useCallback(
    async (id: string) => {
      try {
        const variantRows = (await listVariants(orgId, id, 1, 200)).items;
        setVariants(variantRows);
        setPanelError("variants", null);
      } catch (e) {
        setPanelError("variants", errText(e));
      }
    },
    [orgId, setPanelError]
  );

  /**
   * Related-panel load jobs (taxonomy + global options). Each panel
   * settles independently; retrying one panel reruns only its job,
   * and a successful retry clears that panel's stale error.
   */
  const panelJobs = useCallback((): PanelLoadJob[] => {
    const taxonomyJob = (
      kind: ProductTaxonomyKind,
      apply: (rows: ProductTaxonomyItem[]) => void
    ): PanelLoadJob => ({
      key: kind,
      load: () => listTaxonomyItems(orgId, kind),
      apply: rows => apply(rows as ProductTaxonomyItem[]),
    });
    return [
      taxonomyJob("categories", categoryRows => {
        const bySlug = new Map(categoryRows.map(row => [row.slug, row]));
        const depths: Record<string, number> = {};
        for (const row of categoryRows) {
          let depth = 0;
          let current: ProductTaxonomyItem | undefined = row;
          const seen = new Set<string>();
          while (current?.parentSlug && !seen.has(current.slug)) {
            seen.add(current.slug);
            depth += 1;
            current = bySlug.get(current.parentSlug);
          }
          depths[row.slug] = depth;
        }
        setCategories(categoryRows);
        setCategoryDepths(depths);
      }),
      taxonomyJob("tags", rows => setTags(rows)),
      taxonomyJob("brands", rows => setBrands(rows.map(row => row.name))),
      {
        key: "options",
        load: () => listGlobalOptions(orgId),
        apply: rows => setOptions(rows as GlobalProductOption[]),
      },
      taxonomyJob("collections", rows => setCollections(rows)),
      taxonomyJob("labels", rows => setLabels(rows)),
      taxonomyJob("taxes", rows => setTaxes(rows)),
    ];
  }, [orgId]);

  /** Run all related panels, or only the named one (panel retry). */
  const loadPanels = useCallback(
    async (onlyKey?: string) => {
      const generations = new Map<string, number>();
      const jobs = panelJobs()
        .filter(job => !onlyKey || job.key === onlyKey)
        .map(job => {
          const generation = (panelGenRef.current[job.key] ?? 0) + 1;
          panelGenRef.current[job.key] = generation;
          generations.set(job.key, generation);
          return {
            ...job,
            apply: (value: unknown) => {
              if (panelGenRef.current[job.key] === generation) {
                job.apply(value);
              }
            },
          };
        });
      const result = await settlePanelLoads(jobs);
      const currentKeys = jobs
        .map(job => job.key)
        .filter(key => panelGenRef.current[key] === generations.get(key));
      if (currentKeys.length === 0) return;
      setPanelErrors(prev =>
        mergePanelErrorTexts(prev, currentKeys, result, errText)
      );
    },
    [panelJobs]
  );

  /** Retry exactly the panel that failed — never the whole page. */
  const retryPanel = useCallback(
    (key: string) => {
      if (key === "variants") {
        const id = loadedProductIdRef.current ?? productId;
        if (id) void reloadVariants(id);
        return;
      }
      if (key === "product") {
        const id = loadedProductIdRef.current ?? productId;
        if (!id) return;
        void reloadProduct(id).catch(e =>
          setPanelError("product", errText(e))
        );
        return;
      }
      void loadPanels(key);
    },
    [loadPanels, productId, reloadProduct, reloadVariants, setPanelError]
  );

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const alreadyLoaded =
        productId !== null && loadedProductIdRef.current === productId;
      // A rerun with the form already on screen keeps the form: no
      // spinner swap, and a primary failure below becomes a panel
      // warning instead of the red banner.
      if (!alreadyLoaded) setLoading(true);
      setError(null);
      // Related panels settle independently and never block the
      // product form: one taxonomy/options endpoint returning 5xx
      // shows its own panel warning, the rest of the page works.
      const panelsLoad = loadPanels();
      try {
        if (productId) {
          // First load: one retry on 5xx/network before any banner —
          // a single transient blip must not fail the whole editor.
          if (alreadyLoaded) {
            await reloadProduct(productId);
          } else {
            await retryOnceOnTransient(() => reloadProduct(productId));
          }
          if (!cancelled) {
            setRating(
              await getRatingSummary(orgId, productId).catch(() => null)
            );
          }
        } else if (duplicateFromId) {
          const record = await retryOnceOnTransient(() =>
            getProduct(orgId, duplicateFromId)
          );
          const variantRows = await listVariants(
            orgId,
            duplicateFromId,
            1,
            200
          )
            .then(page => page.items)
            .catch(e => {
              if (!cancelled) setPanelError("variants", errText(e));
              return [] as ProductVariant[];
            });
          if (cancelled) return;
          const base = applyProduct(record, variantRows);
          const defaultVariant =
            variantRows.find(variant => variant.isDefault) ??
            variantRows.find(variant => variant.status === "active");
          const nextForm: EditorForm = {
            ...base,
            name: `${base.name} ${tRef.current("mer.catalog.copySuffix")}`,
            slug: `${base.slug || slugifyName(base.name)}-copy`,
            slugTouched: true,
            sku: "",
            barcode: "",
            price: defaultVariant ? String(defaultVariant.price) : base.price,
            compareAtPrice:
              defaultVariant?.compareAtPrice !== undefined
                ? String(defaultVariant.compareAtPrice)
                : base.compareAtPrice,
            publishStatus: "draft",
            relatedProductIds: base.relatedProductIds.filter(
              id => id !== record.id
            ),
            upSellProductIds: base.upSellProductIds.filter(
              id => id !== record.id
            ),
            crossSellProductIds: base.crossSellProductIds.filter(
              id => id !== record.id
            ),
          };
          setProduct(null);
          setVariants([]);
          loadedProductIdRef.current = null;
          initialFormRef.current = JSON.stringify(nextForm);
          setForm(nextForm);
        } else {
          setProduct(null);
          setVariants([]);
          loadedProductIdRef.current = null;
          initialFormRef.current = JSON.stringify(emptyForm());
          setForm(emptyForm());
        }
      } catch (e) {
        if (cancelled) return;
        if (alreadyLoaded) {
          // The draft form is already loaded and editable; a failed
          // refresh is a warning, not a page-wide server error.
          setPanelError("product", errText(e));
        } else {
          // Only the primary product load reaches the page banner.
          setError(errText(e));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
      await panelsLoad;
    };
    void load();
    return () => {
      cancelled = true;
    };
    // No `t` dep (see tRef): translator identity changes must not
    // rerun the primary load. Panel retries go through retryPanel,
    // not an effect rerun.
  }, [
    orgId,
    productId,
    duplicateFromId,
    reloadProduct,
    applyProduct,
    loadPanels,
    setPanelError,
  ]);

  const permalinkSlug = form.slugTouched
    ? slugifyName(form.slug)
    : slugifyName(form.name) || slugifyName(form.sku);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (form.name.trim() === "") {
      errors.name = t("mer.productEditor.nameRequired");
    }
    if (
      form.sku.trim() !== "" &&
      !/^[A-Za-z0-9_-]{1,64}$/.test(form.sku.trim())
    ) {
      errors.sku = t("mer.productEditor.skuInvalid");
    }
    const price = form.price.trim() === "" ? null : Number(form.price);
    if (price !== null && (!Number.isInteger(price) || price < 0)) {
      errors.price = t("mer.productEditor.priceInvalid");
    }
    const compareAt =
      form.compareAtPrice.trim() === "" ? null : Number(form.compareAtPrice);
    if (compareAt !== null && (!Number.isInteger(compareAt) || compareAt < 0)) {
      errors.compareAtPrice = t("mer.productEditor.priceInvalid");
    } else if (price !== null && compareAt !== null && compareAt <= price) {
      errors.compareAtPrice = t("mer.productEditor.compareAtMustExceedPrice");
    }
    if (
      form.warrantyMonths.trim() !== "" &&
      (!Number.isInteger(Number(form.warrantyMonths)) ||
        Number(form.warrantyMonths) < 0)
    ) {
      errors.warrantyMonths = t("mer.productEditor.warrantyInvalid");
    }
    for (const [index, faq] of form.faqs.entries()) {
      if (faq.question.trim() === "" || faq.answer.trim() === "") {
        errors[`faq-${index}`] = t("mer.productEditor.faqIncomplete");
      }
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const buildStorefront = (): ProductStorefront => ({
    publishStatus: form.publishStatus,
    description: form.description || undefined,
    content: form.content || undefined,
    isFeatured: form.isFeatured,
    isNewUntil: fromDateInput(form.isNewUntil),
    categoryIds: form.categoryIds,
    collectionIds: form.collectionIds,
    labelIds: form.labelIds,
    tagIds: form.tagIds,
    taxIds: form.taxIds,
    optionIds: form.optionIds,
    featuredImage: form.featuredImage || undefined,
    galleryImages: form.galleryImages,
    relatedProductIds: form.relatedProductIds,
    upSellProductIds: form.upSellProductIds,
    crossSellProductIds: form.crossSellProductIds,
    faqs: form.faqs,
    seo: {
      title: form.seo.title?.trim() || undefined,
      description: form.seo.description?.trim() || undefined,
      image: form.seo.image?.trim() || undefined,
      index: form.seo.index,
    },
    variationAttributes: form.variationAttributes.filter(
      attribute => attribute.name.trim() !== "" && attribute.values.length > 0
    ),
  });

  /** Save (create or update); returns the saved product or null. */
  const save = async (): Promise<ProductRecord | null> => {
    if (!validate()) {
      setError(t("mer.productEditor.fixErrors"));
      return null;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body = {
        sku: form.sku.trim() ? form.sku.trim().toUpperCase() : undefined,
        name: form.name.trim(),
        brandName: form.brandName.trim() || undefined,
        brandId: form.brandName.trim()
          ? slugifyName(form.brandName)
          : undefined,
        categoryId: form.categoryIds[0],
        barcode: form.barcode.trim() || undefined,
        baseUnit: form.baseUnit.trim() || undefined,
        warrantyMonths:
          form.warrantyMonths.trim() === ""
            ? undefined
            : Number(form.warrantyMonths),
        condition: form.condition,
        grading:
          form.condition === "used" && form.grading
            ? (form.grading as ProductRecord["grading"])
            : undefined,
        productType: form.productType,
        slug: permalinkSlug || undefined,
        storefront: buildStorefront(),
      };
      const saved = product
        ? await updateProduct(orgId, product.id, body)
        : await createProduct(orgId, {
            ...body,
            sku: body.sku as string,
          });
      // Simple-product price lives on the default variant. The
      // product write already succeeded: a variant/reload failure is
      // a panel error, never a page-wide "server error" that makes
      // the user think nothing saved (and retry into duplicates).
      const price = form.price.trim() === "" ? null : Number(form.price);
      if (price !== null && variants.length <= 1) {
        try {
          const compareAtPrice =
            form.compareAtPrice.trim() === ""
              ? undefined
              : Number(form.compareAtPrice);
          let knownVariants = variants;
          if (knownVariants.length === 0) {
            knownVariants = (
              await listVariants(orgId, saved.id, 1, 200)
            ).items;
          }
          const existing =
            knownVariants.find(variant => variant.isDefault) ??
            knownVariants.find(variant => variant.status === "active");
          if (existing) {
            await updateVariant(orgId, saved.id, existing.id, {
              price,
              compareAtPrice,
              isDefault: true,
            });
          } else {
            await createVariant(orgId, saved.id, {
              sku: undefined as unknown as string,
              attributes: {},
              price,
              compareAtPrice,
              isDefault: true,
            });
          }
        } catch (e) {
          setPanelError("variants", errText(e));
        }
      }
      try {
        const fresh = await reloadProduct(saved.id);
        setNotice(t("mer.productEditor.saved"));
        return fresh;
      } catch (e) {
        // Save succeeded; only the refresh GET failed. Keep the
        // form, warn in the product panel — not a red banner.
        setPanelError("product", errText(e));
        loadedProductIdRef.current = saved.id;
        setProduct(saved);
        setNotice(t("mer.productEditor.saved"));
        return saved;
      }
    } catch (e) {
      setError(errText(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const saveAndExit = async () => {
    const saved = await save();
    if (saved) onExit();
  };

  const duplicate = async () => {
    if (!product) return;
    if (onDuplicate) {
      onDuplicate(product.id);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const copy = await duplicateProduct(orgId, product.id);
      onOpenProduct(copy.id);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const closeProduct = async () => {
    if (!product) return;
    if (onDelete) {
      onDelete(product.id);
      return;
    }
    setConfirmClose(true);
  };

  const confirmCloseProduct = async () => {
    if (!product) return;
    setBusy(true);
    try {
      await deleteProduct(orgId, product.id);
      onExit();
    } catch (e) {
      setError(errText(e));
      setBusy(false);
    }
  };

  const onMediaSelect = (urls: string[]) => {
    if (urls.length === 0) return;
    if (mediaTarget === "featured") patch({ featuredImage: urls[0] });
    else if (mediaTarget === "gallery") {
      patch({
        galleryImages: [...new Set([...form.galleryImages, ...urls])],
      });
    } else if (mediaTarget === "seo") {
      patch({ seo: { ...form.seo, image: urls[0] } });
    } else if (mediaTarget === "description" || mediaTarget === "content") {
      const field = mediaTarget;
      const images = urls
        .map(url => `<p><img src="${url}" alt="" /></p>`)
        .join("");
      patch({ [field]: `${form[field]}${images}` } as Partial<EditorForm>);
    }
  };

  // Quick-add failures belong to that taxonomy panel, never the
  // page banner; success clears the panel's stale error.
  const taxonomyQuickAdd =
    (kind: ProductTaxonomyKind, setter: typeof setCollections, field: keyof EditorForm) =>
    async (name: string) => {
      try {
        const created = await createTaxonomyItem(orgId, kind, {
          name,
          rate: kind === "taxes" ? Number(taxRate) || 0 : undefined,
        });
        setter(prev => [created, ...prev]);
        toggleIn(field)(created.id);
        setPanelError(kind, null);
      } catch (e) {
        setPanelError(kind, errText(e));
      }
    };

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner />
      </div>
    );
  }

  const isNewProduct = !product;
  const simplePrice = variants.length <= 1;
  const isDirty = JSON.stringify(form) !== initialFormRef.current;
  const requestExit = () => {
    if (isDirty) {
      setConfirmLeave(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      onExit();
    }
  };

  return (
    <div>
      <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
        <Button color="light" size="sm" onClick={requestExit}>
          <i className="ri-arrow-left-line me-1" />
          {t("mer.productEditor.backToList")}
        </Button>
        <h4 className="mb-0 flex-grow-1">
          {duplicateFromId && isNewProduct
            ? t("mer.catalog.duplicateTitle", { v1: form.name })
            : isNewProduct
              ? t("mer.productEditor.createTitle")
              : t("mer.productEditor.editTitle", { v1: form.name })}
        </h4>
        {product && (
          <Badge color={product.status === "active" ? "success" : "dark"}>
            {product.status === "active"
              ? t("mer.catalog.active")
              : t("mer.catalog.closed")}
          </Badge>
        )}
        <WriteButton
          permission="catalog.product.manage"
          color="primary"
          disabled={busy}
          onClick={() => void save()}
        >
          <i className="ri-save-line me-1" />
          {t("mer.productEditor.save")}
        </WriteButton>
        <WriteButton
          permission="catalog.product.manage"
          color="success"
          disabled={busy}
          onClick={() => void saveAndExit()}
        >
          {t("mer.productEditor.saveAndExit")}
        </WriteButton>
      </div>
      <OrgSiteHeader orgId={orgId} />
      {product?.publicVisibility && (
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
      {duplicateFromId && isNewProduct && (
        <Alert color="info" className="py-2 fs-13">
          {t("mer.catalog.duplicateNotice")}
        </Alert>
      )}
      {confirmLeave && (
        <Alert color="warning" className="py-2">
          <p className="mb-2 fs-13">{t("mer.catalog.unsavedLeaveConfirm")}</p>
          <div className="d-flex gap-2">
            <Button size="sm" color="light" onClick={() => setConfirmLeave(false)}>
              {t("mer.catalog.stayOnPage")}
            </Button>
            <Button size="sm" color="warning" onClick={onExit}>
              {t("mer.catalog.leaveWithoutSaving")}
            </Button>
          </div>
        </Alert>
      )}
      {product && (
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
              label: t("mer.catalog.seoProjection"),
              href: "/modules/product-seo/products",
              icon: "ri-search-eye-line",
            },
            {
              label: t("mer.catalog.reviews"),
              href: `/modules/catalog/products/${product.id}`,
              icon: "ri-star-line",
            },
            ...(product.publicVisibility?.eligible && permalinkSlug
              ? [
                  {
                    label: t("mer.catalog.viewOnWeb"),
                    href: `https://mercms.shop/mer-tech/${permalinkSlug}`,
                    icon: "ri-external-link-line",
                    external: true,
                  },
                ]
              : []),
          ]}
        />
      )}
      <div className="d-flex gap-2 mb-3 flex-wrap" role="navigation">
        {[
          ["#pe-basic", t("mer.productEditor.basicInfo")],
          ["#pe-general", t("mer.productEditor.general")],
          ["#pe-variations", t("mer.productEditor.variations")],
          ["#pe-related", t("mer.catalog.relatedProducts")],
          ["#pe-seo", "SEO"],
          ["#pe-reviews", t("mer.catalog.reviews")],
        ].map(([href, label]) => (
          <a key={href} href={href} className="btn btn-sm btn-light">
            {label}
          </a>
        ))}
      </div>
      <ErrorNotice error={error} />
      <PanelErrorNotice
        error={panelErrors.product ?? null}
        onRetry={() => retryPanel("product")}
      />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <EditorCard id="pe-basic" title={t("mer.productEditor.basicInfo")}>
            <FormGroup>
              <Label htmlFor="pe-name">
                {t("mer.productEditor.name")} <span className="text-danger">*</span>
              </Label>
              <Input
                id="pe-name"
                value={form.name}
                invalid={Boolean(fieldErrors.name)}
                onChange={e => patch({ name: e.target.value })}
                placeholder={t("mer.productEditor.namePlaceholder")}
              />
              {fieldErrors.name && (
                <FormFeedback>{fieldErrors.name}</FormFeedback>
              )}
            </FormGroup>
            <FormGroup className="mb-0">
              <Label htmlFor="pe-slug">{t("mer.productEditor.permalink")}</Label>
              <div className="d-flex align-items-center gap-1 flex-wrap">
                <span className="text-muted fs-13">
                  /mer-tech/
                </span>
                <Input
                  id="pe-slug"
                  bsSize="sm"
                  style={{ maxWidth: 320 }}
                  value={form.slugTouched ? form.slug : permalinkSlug}
                  onChange={e =>
                    patch({ slug: e.target.value, slugTouched: true })
                  }
                />
                <span className="text-muted fs-13">/</span>
              </div>
              <div className="text-muted fs-12 mt-1">
                {product?.publicVisibility?.eligible ? (
                  <>
                    {t("mer.productEditor.permalinkPreview")}:{" "}
                    <span className="font-monospace">
                      {product.publicVisibility.publicPath}/
                    </span>
                  </>
                ) : (
                  t("mer.productEditor.publicBlocked")
                )}
              </div>
            </FormGroup>
          </EditorCard>

          <EditorCard
            title={t("mer.productEditor.description")}
            headerExtra={
              <Button
                size="sm"
                color="light"
                onClick={() => setMediaTarget("description")}
              >
                <i className="ri-image-add-line me-1" />
                {t("mer.productEditor.addMedia")}
              </Button>
            }
          >
            <RichTextEditor
              value={form.description}
              onChange={html => patch({ description: html })}
              minHeight={140}
              ariaLabel={t("mer.productEditor.description")}
            />
          </EditorCard>

          <EditorCard
            title={t("mer.productEditor.content")}
            headerExtra={
              <Button
                size="sm"
                color="light"
                onClick={() => setMediaTarget("content")}
              >
                <i className="ri-image-add-line me-1" />
                {t("mer.productEditor.addMedia")}
              </Button>
            }
          >
            <RichTextEditor
              value={form.content}
              onChange={html => patch({ content: html })}
              minHeight={280}
              ariaLabel={t("mer.productEditor.content")}
            />
          </EditorCard>

          <EditorCard id="pe-general" title={t("mer.productEditor.general")}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label htmlFor="pe-sku">SKU</Label>
                  <Input
                    id="pe-sku"
                    value={form.sku}
                    invalid={Boolean(fieldErrors.sku)}
                    onChange={e =>
                      patch({ sku: e.target.value.toUpperCase() })
                    }
                    placeholder={t("mer.productEditor.skuPlaceholder")}
                  />
                  {fieldErrors.sku && (
                    <FormFeedback>{fieldErrors.sku}</FormFeedback>
                  )}
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label htmlFor="pe-barcode">{t("mer.catalog.barcode")}</Label>
                  <Input
                    id="pe-barcode"
                    value={form.barcode}
                    onChange={e => patch({ barcode: e.target.value })}
                  />
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label htmlFor="pe-base-unit">
                    {t("mer.catalog.baseUnit")}
                  </Label>
                  <Input
                    id="pe-base-unit"
                    value={form.baseUnit}
                    onChange={e => patch({ baseUnit: e.target.value })}
                  />
                </FormGroup>
              </Col>
              {simplePrice ? (
                <>
                  <Col md={4}>
                    <FormGroup>
                      <Label htmlFor="pe-price">
                        {t("mer.productEditor.price")}
                      </Label>
                      <Input
                        id="pe-price"
                        type="number"
                        min={0}
                        value={form.price}
                        invalid={Boolean(fieldErrors.price)}
                        onChange={e => patch({ price: e.target.value })}
                        placeholder="0"
                      />
                      {fieldErrors.price && (
                        <FormFeedback>{fieldErrors.price}</FormFeedback>
                      )}
                      {form.price.trim() !== "" &&
                        !fieldErrors.price && (
                          <div className="text-muted fs-12 mt-1">
                            {fmtVnd(Number(form.price) || 0)}
                          </div>
                        )}
                    </FormGroup>
                  </Col>
                  <Col md={4}>
                    <FormGroup>
                      <Label htmlFor="pe-compare-at">
                        {t("mer.productEditor.compareAtPrice")}
                      </Label>
                      <Input
                        id="pe-compare-at"
                        type="number"
                        min={0}
                        value={form.compareAtPrice}
                        invalid={Boolean(fieldErrors.compareAtPrice)}
                        onChange={e =>
                          patch({ compareAtPrice: e.target.value })
                        }
                        placeholder="0"
                      />
                      {fieldErrors.compareAtPrice && (
                        <FormFeedback>
                          {fieldErrors.compareAtPrice}
                        </FormFeedback>
                      )}
                    </FormGroup>
                  </Col>
                </>
              ) : (
                <Col md={8}>
                  <Alert color="info" className="py-2 fs-13">
                    {t("mer.productEditor.pricePerVariation")}
                  </Alert>
                </Col>
              )}
              <Col md={4}>
                <FormGroup>
                  <Label htmlFor="pe-warranty">
                    {t("mer.catalog.warrantyMonths")}
                  </Label>
                  <Input
                    id="pe-warranty"
                    type="number"
                    min={0}
                    max={120}
                    value={form.warrantyMonths}
                    invalid={Boolean(fieldErrors.warrantyMonths)}
                    onChange={e => patch({ warrantyMonths: e.target.value })}
                  />
                  {fieldErrors.warrantyMonths && (
                    <FormFeedback>{fieldErrors.warrantyMonths}</FormFeedback>
                  )}
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label htmlFor="pe-condition">
                    {t("mer.catalog.condition")}
                  </Label>
                  <Input
                    id="pe-condition"
                    type="select"
                    value={form.condition}
                    onChange={e =>
                      patch({
                        condition: e.target.value as "new" | "used",
                      })
                    }
                  >
                    <option value="new">{t("mer.catalog.new")}</option>
                    <option value="used">{t("mer.catalog.used")}</option>
                  </Input>
                </FormGroup>
              </Col>
              {form.condition === "used" && (
                <Col md={4}>
                  <FormGroup>
                    <Label htmlFor="pe-grading">
                      {t("mer.productEditor.grading")}
                    </Label>
                    <Input
                      id="pe-grading"
                      type="select"
                      value={form.grading}
                      onChange={e => patch({ grading: e.target.value })}
                    >
                      <option value="">—</option>
                      {["A", "B", "C", "D"].map(grade => (
                        <option key={grade} value={grade}>
                          {grade}
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
              )}
              <Col md={4}>
                <FormGroup>
                  <Label htmlFor="pe-type">{t("mer.catalog.productType")}</Label>
                  <Input
                    id="pe-type"
                    type="select"
                    value={form.productType}
                    onChange={e =>
                      patch({ productType: e.target.value as ProductType })
                    }
                  >
                    <option value="standard">{t("mer.catalog.standard")}</option>
                    <option value="configurable-build">
                      {t("mer.catalog.configurableBuild")}
                    </option>
                    <option value="combo">{t("mer.catalog.combo")}</option>
                    <option value="digital-service">
                      {t("mer.catalog.digitalService")}
                    </option>
                  </Input>
                </FormGroup>
              </Col>
            </Row>
          </EditorCard>

          <PanelErrorNotice error={panelErrors.variants ?? null} onRetry={() => retryPanel("variants")} />
          <VariationsPanel
            orgId={orgId}
            product={product}
            variants={variants}
            attributes={form.variationAttributes}
            onAttributesChange={variationAttributes =>
              patch({ variationAttributes })
            }
            defaultPrice={form.price}
            onChanged={async () => {
              if (product) await reloadVariants(product.id);
            }}
            onError={panelErrorHandler("variants")}
            onNotice={setNotice}
          />

          <PanelErrorNotice error={panelErrors.options ?? null} onRetry={() => retryPanel("options")} />
          <OptionsPanel
            orgId={orgId}
            options={options}
            selectedIds={form.optionIds}
            onToggle={toggleIn("optionIds")}
            onCreated={option => {
              setOptions(prev => [option, ...prev]);
              toggleIn("optionIds")(option.id);
            }}
            onError={panelErrorHandler("options")}
          />

          <EditorCard id="pe-related" title={t("mer.productEditor.relatedProducts")}>
            <ProductPicker
              orgId={orgId}
              selectedIds={form.relatedProductIds}
              excludeId={product?.id}
              onChange={ids => patch({ relatedProductIds: ids })}
              searchPlaceholder={t("mer.productEditor.searchProducts")}
            />
          </EditorCard>
          <EditorCard title={t("mer.productEditor.upSellProducts")}>
            <p className="text-muted fs-13">
              {t("mer.productEditor.upSellHint")}
            </p>
            <ProductPicker
              orgId={orgId}
              selectedIds={form.upSellProductIds}
              excludeId={product?.id}
              onChange={ids => patch({ upSellProductIds: ids })}
              searchPlaceholder={t("mer.productEditor.searchProducts")}
            />
          </EditorCard>
          <EditorCard title={t("mer.productEditor.crossSellProducts")}>
            <p className="text-muted fs-13">
              {t("mer.productEditor.crossSellHint")}
            </p>
            <ProductPicker
              orgId={orgId}
              selectedIds={form.crossSellProductIds}
              excludeId={product?.id}
              onChange={ids => patch({ crossSellProductIds: ids })}
              searchPlaceholder={t("mer.productEditor.searchProducts")}
            />
          </EditorCard>

          <EditorCard
            title={t("mer.productEditor.faqs")}
            headerExtra={
              <Button
                size="sm"
                color="light"
                onClick={() =>
                  patch({
                    faqs: [...form.faqs, { question: "", answer: "" }],
                  })
                }
              >
                <i className="ri-add-line me-1" />
                {t("mer.productEditor.addFaq")}
              </Button>
            }
          >
            <p className="text-muted fs-13">{t("mer.productEditor.faqHint")}</p>
            {form.faqs.length === 0 && (
              <p className="text-muted fs-13 mb-0">
                {t("mer.productEditor.noFaqs")}
              </p>
            )}
            {form.faqs.map((faq, index) => (
              <div key={index} className="border rounded p-3 mb-3">
                <div className="d-flex gap-2 mb-2">
                  <Input
                    value={faq.question}
                    invalid={Boolean(fieldErrors[`faq-${index}`])}
                    onChange={e =>
                      patch({
                        faqs: form.faqs.map((entry, i) =>
                          i === index
                            ? { ...entry, question: e.target.value }
                            : entry
                        ),
                      })
                    }
                    placeholder={t("mer.productEditor.faqQuestion")}
                  />
                  <Button
                    size="sm"
                    color="danger"
                    outline
                    onClick={() =>
                      patch({
                        faqs: form.faqs.filter((_, i) => i !== index),
                      })
                    }
                  >
                    <i className="ri-delete-bin-line" />
                  </Button>
                </div>
                <RichTextEditor
                  value={faq.answer}
                  onChange={html =>
                    patch({
                      faqs: form.faqs.map((entry, i) =>
                        i === index ? { ...entry, answer: html } : entry
                      ),
                    })
                  }
                  minHeight={100}
                  ariaLabel={t("mer.productEditor.faqAnswer")}
                />
                {fieldErrors[`faq-${index}`] && (
                  <div className="text-danger fs-12 mt-1">
                    {fieldErrors[`faq-${index}`]}
                  </div>
                )}
              </div>
            ))}
          </EditorCard>

          <EditorCard id="pe-seo" title={t("mer.productEditor.seo")}>
            <SeoBox
              value={form.seo}
              onChange={seo => patch({ seo })}
              fallbackTitle={form.name}
              fallbackDescription={form.description}
              permalinkPath={`/mer-tech/${permalinkSlug || "…"}/`}
              onPickImage={() => setMediaTarget("seo")}
            />
          </EditorCard>

          {product && (
            <EditorCard id="pe-reviews" title={t("mer.productEditor.reviews")}>
              {rating && (
                <p className="fs-13 mb-3">
                  {rating.average !== null ? (
                    <>
                      <Stars rating={Math.round(rating.average)} />{" "}
                      <strong>{rating.average}</strong> ·{" "}
                    </>
                  ) : null}
                  {t("mer.productEditor.ratingSummary", {
                    v1: fmtNum(rating.approvedCount),
                    v2: fmtNum(rating.pendingCount),
                  })}
                </p>
              )}
              <ReviewsModeration orgId={orgId} productId={product.id} />
            </EditorCard>
          )}
        </Col>

        <Col xl={4}>
          <EditorCard title={t("mer.productEditor.publish")}>
            <FormGroup>
              <Label htmlFor="pe-status">{t("mer.productEditor.status")}</Label>
              <Input
                id="pe-status"
                type="select"
                value={form.publishStatus}
                onChange={e =>
                  patch({
                    publishStatus: e.target.value as ProductPublishStatus,
                  })
                }
              >
                <option value="published">
                  {t("mer.productEditor.published")}
                </option>
                <option value="draft">{t("mer.productEditor.draft")}</option>
                <option value="pending">
                  {t("mer.productEditor.pending")}
                </option>
              </Input>
            </FormGroup>
            <div className="form-check form-switch mb-3">
              <Input
                type="checkbox"
                className="form-check-input"
                id="pe-featured"
                checked={form.isFeatured}
                onChange={e => patch({ isFeatured: e.target.checked })}
              />
              <Label className="form-check-label" htmlFor="pe-featured">
                {t("mer.productEditor.isFeatured")}
              </Label>
            </div>
            <FormGroup>
              <Label htmlFor="pe-new-until">
                {t("mer.productEditor.isNewUntil")}
              </Label>
              <Input
                id="pe-new-until"
                type="date"
                value={form.isNewUntil}
                onChange={e => patch({ isNewUntil: e.target.value })}
              />
              <div className="text-muted fs-12 mt-1">
                {t("mer.productEditor.isNewUntilHint")}
              </div>
            </FormGroup>
            {product && (
              <div className="text-muted fs-12 mb-3">
                <div>
                  {t("mer.productEditor.createdAt")}:{" "}
                  {fmtTime(product.createdAt)}
                </div>
                <div>
                  {t("mer.productEditor.updatedAt")}:{" "}
                  {fmtTime(product.updatedAt)}
                </div>
              </div>
            )}
            <div className="d-grid gap-2">
              <Button color="primary" disabled={busy} onClick={() => void save()}>
                <i className="ri-save-line me-1" />
                {t("mer.productEditor.save")}
              </Button>
              <Button
                color="success"
                disabled={busy}
                onClick={() => void saveAndExit()}
              >
                {t("mer.productEditor.saveAndExit")}
              </Button>
              <Button
                color="light"
                disabled={busy || isNewProduct}
                onClick={() => void duplicate()}
              >
                <i className="ri-file-copy-line me-1" />
                {t("mer.productEditor.duplicate")}
              </Button>
              {product && product.status === "active" && (
                <Button
                  color="danger"
                  outline
                  disabled={busy}
                  onClick={() => void closeProduct()}
                >
                  <i className="ri-delete-bin-line me-1" />
                  {t("mer.productEditor.closeProduct")}
                </Button>
              )}
            </div>
          </EditorCard>

          <EditorCard title={t("mer.productEditor.featuredImage")}>
            {form.featuredImage ? (
              <div className="position-relative mb-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.featuredImage}
                  alt=""
                  className="w-100 rounded"
                  style={{ maxHeight: 220, objectFit: "cover" }}
                />
                <Button
                  size="sm"
                  color="danger"
                  className="position-absolute top-0 end-0 m-2"
                  onClick={() => patch({ featuredImage: "" })}
                >
                  <i className="ri-close-line" />
                </Button>
              </div>
            ) : (
              <div
                className="border rounded bg-light d-flex align-items-center justify-content-center text-muted mb-2"
                style={{ height: 140 }}
              >
                <i className="ri-image-line fs-24" />
              </div>
            )}
            <Button
              size="sm"
              color="light"
              className="w-100"
              onClick={() => setMediaTarget("featured")}
            >
              <i className="ri-image-add-line me-1" />
              {t("mer.productEditor.chooseImage")}
            </Button>
          </EditorCard>

          <EditorCard title={t("mer.productEditor.gallery")}>
            <Row className="g-2 mb-2">
              {form.galleryImages.map(url => (
                <Col xs={4} key={url}>
                  <div className="position-relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt=""
                      className="w-100 rounded"
                      style={{ height: 72, objectFit: "cover" }}
                    />
                    <Button
                      size="sm"
                      color="danger"
                      className="position-absolute top-0 end-0"
                      style={{ padding: "0 4px" }}
                      onClick={() =>
                        patch({
                          galleryImages: form.galleryImages.filter(
                            entry => entry !== url
                          ),
                        })
                      }
                    >
                      <i className="ri-close-line" />
                    </Button>
                  </div>
                </Col>
              ))}
              {form.galleryImages.length === 0 && (
                <Col xs={12}>
                  <p className="text-muted fs-13 mb-0">
                    {t("mer.productEditor.noGallery")}
                  </p>
                </Col>
              )}
            </Row>
            <Button
              size="sm"
              color="light"
              className="w-100"
              onClick={() => setMediaTarget("gallery")}
            >
              <i className="ri-image-add-line me-1" />
              {t("mer.productEditor.addImages")}
            </Button>
          </EditorCard>

          <EditorCard title={t("mer.productEditor.categories")}>
            <PanelErrorNotice error={panelErrors.categories ?? null} onRetry={() => retryPanel("categories")} />
            <CheckList
              items={[
                ...categories.map(category => ({
                  id: category.slug,
                  label: category.name,
                  depth: categoryDepths[category.slug] ?? 0,
                })),
                ...form.categoryIds
                  .filter(id => !categories.some(c => c.slug === id))
                  .map(id => ({ id, label: id })),
              ]}
              selected={form.categoryIds}
              onToggle={toggleIn("categoryIds")}
              searchPlaceholder={t("mer.productEditor.searchCategories")}
              emptyText={t("mer.productEditor.noCategories")}
            />
            <QuickAdd
              placeholder={t("mer.productEditor.newCategory")}
              buttonLabel={t("mer.productEditor.add")}
              onAdd={async name => {
                try {
                  const created = await createTaxonomyItem(
                    orgId,
                    "categories",
                    { name, slug: slugifyName(name) }
                  );
                  setCategories(prev => [...prev, created]);
                  toggleIn("categoryIds")(created.slug);
                  setPanelError("categories", null);
                } catch (e) {
                  setPanelError("categories", errText(e));
                }
              }}
            />
          </EditorCard>

          <EditorCard title={t("mer.catalog.brand")}>
            <PanelErrorNotice error={panelErrors.brands ?? null} onRetry={() => retryPanel("brands")} />
            <Input
              value={form.brandName}
              onChange={e => patch({ brandName: e.target.value })}
              placeholder={t("mer.productEditor.brandPlaceholder")}
              list="pe-brand-options"
            />
            <datalist id="pe-brand-options">
              {brands.map(brand => (
                <option key={brand} value={brand} />
              ))}
            </datalist>
          </EditorCard>

          <EditorCard title={t("mer.productEditor.collections")}>
            <PanelErrorNotice error={panelErrors.collections ?? null} onRetry={() => retryPanel("collections")} />
            <CheckList
              items={collections.map(item => ({
                id: item.id,
                label: item.name,
              }))}
              selected={form.collectionIds}
              onToggle={toggleIn("collectionIds")}
              searchPlaceholder={t("mer.productEditor.searchCollections")}
              emptyText={t("mer.productEditor.noCollections")}
            />
            <QuickAdd
              placeholder={t("mer.productEditor.newCollection")}
              buttonLabel={t("mer.productEditor.add")}
              onAdd={taxonomyQuickAdd(
                "collections",
                setCollections,
                "collectionIds"
              )}
            />
          </EditorCard>

          <EditorCard title={t("mer.productEditor.labels")}>
            <PanelErrorNotice error={panelErrors.labels ?? null} onRetry={() => retryPanel("labels")} />
            <CheckList
              items={labels.map(item => ({ id: item.id, label: item.name }))}
              selected={form.labelIds}
              onToggle={toggleIn("labelIds")}
              searchPlaceholder={t("mer.productEditor.searchLabels")}
              emptyText={t("mer.productEditor.noLabels")}
              renderExtra={id => {
                const item = labels.find(entry => entry.id === id);
                return item?.color ? (
                  <span
                    className="d-inline-block rounded-circle ms-2"
                    style={{
                      width: 10,
                      height: 10,
                      backgroundColor: item.color,
                    }}
                  />
                ) : null;
              }}
            />
            <QuickAdd
              placeholder={t("mer.productEditor.newLabel")}
              buttonLabel={t("mer.productEditor.add")}
              onAdd={taxonomyQuickAdd("labels", setLabels, "labelIds")}
            />
          </EditorCard>

          <EditorCard title={t("mer.productEditor.tags")}>
            <PanelErrorNotice error={panelErrors.tags ?? null} onRetry={() => retryPanel("tags")} />
            <CheckList
              items={[
                ...tags.map(tag => ({ id: tag.slug, label: tag.name })),
                ...form.tagIds
                  .filter(id => !tags.some(tag => tag.slug === id))
                  .map(id => ({ id, label: id })),
              ]}
              selected={form.tagIds}
              onToggle={toggleIn("tagIds")}
              searchPlaceholder={t("mer.productEditor.searchTags")}
              emptyText={t("mer.productEditor.noTags")}
            />
            <QuickAdd
              placeholder={t("mer.productEditor.newTag")}
              buttonLabel={t("mer.productEditor.add")}
              onAdd={async name => {
                try {
                  const created = await createTaxonomyItem(orgId, "tags", {
                    name,
                    slug: slugifyName(name),
                  });
                  setTags(prev => [...prev, created]);
                  toggleIn("tagIds")(created.slug);
                  setPanelError("tags", null);
                } catch (e) {
                  setPanelError("tags", errText(e));
                }
              }}
            />
          </EditorCard>

          <EditorCard title={t("mer.productEditor.taxes")}>
            <PanelErrorNotice error={panelErrors.taxes ?? null} onRetry={() => retryPanel("taxes")} />
            <CheckList
              items={taxes.map(item => ({
                id: item.id,
                label: `${item.name} (${item.rate ?? 0}%)`,
              }))}
              selected={form.taxIds}
              onToggle={toggleIn("taxIds")}
              searchPlaceholder={t("mer.productEditor.searchTaxes")}
              emptyText={t("mer.productEditor.noTaxes")}
            />
            <QuickAdd
              placeholder={t("mer.productEditor.newTax")}
              buttonLabel={t("mer.productEditor.add")}
              onAdd={taxonomyQuickAdd("taxes", setTaxes, "taxIds")}
              extra={
                <Input
                  bsSize="sm"
                  type="number"
                  min={0}
                  max={100}
                  style={{ width: 80 }}
                  value={taxRate}
                  onChange={e => setTaxRate(e.target.value)}
                  aria-label={t("mer.productEditor.taxRate")}
                />
              }
            />
          </EditorCard>
        </Col>
      </Row>

      <DeleteConfirmModal
        nested
        entityId={product?.id}
        isOpen={confirmClose}
        title={t("mer.productEditor.closeProduct")}
        message={t("mer.productEditor.closeConfirm")}
        confirmLabel={t("mer.productEditor.closeProduct")}
        onClose={() => setConfirmClose(false)}
        onConfirm={confirmCloseProduct}
      />
      <MediaPicker
        isOpen={mediaTarget !== null}
        onClose={() => setMediaTarget(null)}
        onSelect={onMediaSelect}
        multiple={mediaTarget === "gallery" || mediaTarget === "content"}
      />
    </div>
  );
}

// ── Variations: attribute definitions → generate → inline table ─────

function VariationsPanel({
  orgId,
  product,
  variants,
  attributes,
  onAttributesChange,
  defaultPrice,
  onChanged,
  onError,
  onNotice,
}: {
  orgId: string;
  product: ProductRecord | null;
  variants: ProductVariant[];
  attributes: VariationAttribute[];
  onAttributesChange: (attributes: VariationAttribute[]) => void;
  defaultPrice: string;
  onChanged: () => Promise<void>;
  onError: (message: string | null) => void;
  onNotice: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const [generatePrice, setGeneratePrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<
    Record<
      string,
      { sku: string; price: string; compareAtPrice: string; weightGrams: string }
    >
  >({});
  const [mediaVariantId, setMediaVariantId] = useState<string | null>(null);
  const [deletingVariant, setDeletingVariant] =
    useState<ProductVariant | null>(null);
  const [newVariant, setNewVariant] = useState({
    sku: "",
    price: "",
    attributes: "",
  });

  const draftOf = (variant: ProductVariant) =>
    drafts[variant.id] ?? {
      sku: variant.sku,
      price: String(variant.price),
      compareAtPrice:
        variant.compareAtPrice !== undefined
          ? String(variant.compareAtPrice)
          : "",
      weightGrams:
        variant.weightGrams !== undefined ? String(variant.weightGrams) : "",
    };

  const generate = async () => {
    if (!product) {
      onError(t("mer.productEditor.saveBeforeVariations"));
      return;
    }
    const cleaned = attributes
      .map(attribute => ({
        name: attribute.name.trim(),
        values: attribute.values.map(value => value.trim()).filter(Boolean),
      }))
      .filter(attribute => attribute.name !== "" && attribute.values.length > 0);
    if (cleaned.length === 0) {
      onError(t("mer.productEditor.defineAttributesFirst"));
      return;
    }
    const price = Number(generatePrice || defaultPrice);
    if (!Number.isInteger(price) || price < 0) {
      onError(t("mer.productEditor.priceInvalid"));
      return;
    }
    setBusy(true);
    onError(null);
    try {
      const result = await generateVariants(orgId, product.id, {
        attributes: cleaned,
        price,
      });
      onNotice(
        t("mer.productEditor.variationsGenerated", {
          v1: result.created.length,
          v2: result.skipped,
        })
      );
      await onChanged();
    } catch (e) {
      onError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const saveVariant = async (variant: ProductVariant) => {
    if (!product) return;
    const draft = draftOf(variant);
    const price = Number(draft.price);
    if (!Number.isInteger(price) || price < 0) {
      onError(t("mer.productEditor.priceInvalid"));
      return;
    }
    setBusy(true);
    onError(null);
    try {
      await updateVariant(orgId, product.id, variant.id, {
        sku: draft.sku.trim().toUpperCase(),
        price,
        compareAtPrice:
          draft.compareAtPrice.trim() === ""
            ? undefined
            : Number(draft.compareAtPrice),
        weightGrams:
          draft.weightGrams.trim() === ""
            ? undefined
            : Number(draft.weightGrams),
      });
      onNotice(t("mer.productEditor.variationSaved"));
      await onChanged();
    } catch (e) {
      onError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <EditorCard id="pe-variations" title={t("mer.productEditor.variations")}>
      <p className="text-muted fs-13">{t("mer.productEditor.variationsHint")}</p>
      {attributes.map((attribute, index) => (
        <Row key={index} className="g-2 mb-2">
          <Col md={4}>
            <Input
              value={attribute.name}
              onChange={e =>
                onAttributesChange(
                  attributes.map((entry, i) =>
                    i === index ? { ...entry, name: e.target.value } : entry
                  )
                )
              }
              placeholder={t("mer.productEditor.attributeName")}
            />
          </Col>
          <Col md={7}>
            <Input
              value={attribute.values.join(", ")}
              onChange={e =>
                onAttributesChange(
                  attributes.map((entry, i) =>
                    i === index
                      ? {
                          ...entry,
                          values: e.target.value
                            .split(",")
                            .map(value => value.trimStart()),
                        }
                      : entry
                  )
                )
              }
              placeholder={t("mer.productEditor.attributeValues")}
            />
          </Col>
          <Col md={1}>
            <Button
              size="sm"
              color="danger"
              outline
              onClick={() =>
                onAttributesChange(attributes.filter((_, i) => i !== index))
              }
            >
              <i className="ri-delete-bin-line" />
            </Button>
          </Col>
        </Row>
      ))}
      <div className="d-flex gap-2 flex-wrap mb-3">
        <Button
          size="sm"
          color="light"
          onClick={() =>
            onAttributesChange([...attributes, { name: "", values: [] }])
          }
        >
          <i className="ri-add-line me-1" />
          {t("mer.productEditor.addAttribute")}
        </Button>
        <Input
          bsSize="sm"
          type="number"
          min={0}
          style={{ width: 180 }}
          value={generatePrice}
          onChange={e => setGeneratePrice(e.target.value)}
          placeholder={t("mer.productEditor.generatePrice")}
        />
        <Button size="sm" color="primary" disabled={busy} onClick={() => void generate()}>
          <i className="ri-magic-line me-1" />
          {t("mer.productEditor.generateVariations")}
        </Button>
      </div>

      {variants.length === 0 ? (
        <p className="text-muted fs-13">
          {t("mer.productEditor.noVariationsYet")}
        </p>
      ) : (
        <div className="table-responsive">
          <Table size="sm" className="align-middle">
            <thead>
              <tr>
                <th>{t("mer.productEditor.variationImage")}</th>
                <th>{t("mer.catalog.attributes")}</th>
                <th>SKU</th>
                <th>{t("mer.productEditor.price")}</th>
                <th>{t("mer.productEditor.compareAtPrice")}</th>
                <th>{t("mer.productEditor.weightGrams")}</th>
                <th>{t("mer.productEditor.isDefault")}</th>
                <th>{t("mer.catalog.status")}</th>
                <th className="text-end">{t("mer.catalog.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {variants.map(variant => {
                const draft = draftOf(variant);
                const setDraft = (partial: Partial<typeof draft>) =>
                  setDrafts(prev => ({
                    ...prev,
                    [variant.id]: { ...draft, ...partial },
                  }));
                return (
                  <tr key={variant.id}>
                    <td>
                      <button
                        type="button"
                        className="border rounded p-0 bg-white"
                        onClick={() => setMediaVariantId(variant.id)}
                        title={t("mer.productEditor.chooseImage")}
                      >
                        {variant.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={variant.image}
                            alt=""
                            className="rounded"
                            style={{ width: 40, height: 40, objectFit: "cover" }}
                          />
                        ) : (
                          <span
                            className="d-flex align-items-center justify-content-center text-muted"
                            style={{ width: 40, height: 40 }}
                          >
                            <i className="ri-image-line" />
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="fs-12" style={{ minWidth: 140 }}>
                      {Object.entries(variant.attributes)
                        .map(([key, value]) => `${key}: ${value}`)
                        .join(", ") || "—"}
                    </td>
                    <td style={{ minWidth: 150 }}>
                      <Input
                        bsSize="sm"
                        value={draft.sku}
                        onChange={e =>
                          setDraft({ sku: e.target.value.toUpperCase() })
                        }
                      />
                    </td>
                    <td style={{ minWidth: 120 }}>
                      <Input
                        bsSize="sm"
                        type="number"
                        min={0}
                        value={draft.price}
                        onChange={e => setDraft({ price: e.target.value })}
                      />
                      <div className="text-muted fs-11">
                        {fmtVnd(Number(draft.price) || 0)}
                      </div>
                    </td>
                    <td style={{ minWidth: 120 }}>
                      <Input
                        bsSize="sm"
                        type="number"
                        min={0}
                        value={draft.compareAtPrice}
                        onChange={e =>
                          setDraft({ compareAtPrice: e.target.value })
                        }
                      />
                    </td>
                    <td style={{ minWidth: 90 }}>
                      <Input
                        bsSize="sm"
                        type="number"
                        min={0}
                        value={draft.weightGrams}
                        onChange={e =>
                          setDraft({ weightGrams: e.target.value })
                        }
                      />
                    </td>
                    <td>
                      <Input
                        type="radio"
                        name="pe-default-variant"
                        checked={variant.isDefault === true}
                        onChange={async () => {
                          if (!product) return;
                          try {
                            await updateVariant(orgId, product.id, variant.id, {
                              isDefault: true,
                            });
                            await onChanged();
                          } catch (e) {
                            onError(errText(e));
                          }
                        }}
                      />
                    </td>
                    <td>
                      <Badge
                        color={variant.status === "active" ? "success" : "dark"}
                      >
                        {variant.status === "active"
                          ? t("mer.catalog.active")
                          : t("mer.catalog.closed")}
                      </Badge>
                    </td>
                    <td className="text-end text-nowrap">
                      <Button
                        size="sm"
                        color="primary"
                        className="me-1"
                        disabled={busy || variant.status !== "active"}
                        onClick={() => void saveVariant(variant)}
                      >
                        {t("mer.productEditor.save")}
                      </Button>
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        disabled={busy || variant.status !== "active"}
                        onClick={() => setDeletingVariant(variant)}
                      >
                        <i className="ri-delete-bin-line" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}

      <Row className="g-2 align-items-end">
        <Col md={3}>
          <Label className="fs-12">{t("mer.catalog.variantSku")}</Label>
          <Input
            bsSize="sm"
            value={newVariant.sku}
            onChange={e =>
              setNewVariant({ ...newVariant, sku: e.target.value.toUpperCase() })
            }
            placeholder={t("mer.productEditor.skuPlaceholder")}
          />
        </Col>
        <Col md={3}>
          <Label className="fs-12">{t("mer.productEditor.price")}</Label>
          <Input
            bsSize="sm"
            type="number"
            min={0}
            value={newVariant.price}
            onChange={e =>
              setNewVariant({ ...newVariant, price: e.target.value })
            }
          />
        </Col>
        <Col md={4}>
          <Label className="fs-12">{t("mer.catalog.attributes")}</Label>
          <Input
            bsSize="sm"
            value={newVariant.attributes}
            onChange={e =>
              setNewVariant({ ...newVariant, attributes: e.target.value })
            }
            placeholder={t("mer.productEditor.variantAttributesPlaceholder")}
          />
        </Col>
        <Col md={2}>
          <Button
            size="sm"
            color="light"
            className="w-100"
            disabled={busy || !product}
            onClick={async () => {
              if (!product) return;
              const price = Number(newVariant.price);
              if (!Number.isInteger(price) || price < 0) {
                onError(t("mer.productEditor.priceInvalid"));
                return;
              }
              const attributes: Record<string, string> = {};
              for (const pair of newVariant.attributes.split(",")) {
                const [key, value] = pair.split("=");
                if (key?.trim() && value?.trim()) {
                  attributes[key.trim()] = value.trim();
                }
              }
              setBusy(true);
              try {
                await createVariant(orgId, product.id, {
                  sku: (newVariant.sku.trim() ||
                    undefined) as unknown as string,
                  attributes,
                  price,
                });
                setNewVariant({ sku: "", price: "", attributes: "" });
                await onChanged();
              } catch (e) {
                onError(errText(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <i className="ri-add-line me-1" />
            {t("mer.catalog.addVariant")}
          </Button>
        </Col>
      </Row>

      <DeleteConfirmModal
        nested
        entityId={deletingVariant?.id}
        isOpen={deletingVariant !== null}
        title={t("mer.catalog.closeVariant")}
        message={
          deletingVariant
            ? t("mer.catalog.closeVariantMessage", {
                v1: deletingVariant.sku,
              })
            : t("mer.productEditor.closeVariationConfirm")
        }
        confirmLabel={t("mer.catalog.closeVariant2")}
        onClose={() => setDeletingVariant(null)}
        onConfirm={async () => {
          if (!product || !deletingVariant) return;
          await deleteVariant(orgId, product.id, deletingVariant.id);
          await onChanged();
        }}
      />
      <MediaPicker
        isOpen={mediaVariantId !== null}
        onClose={() => setMediaVariantId(null)}
        onSelect={urls => {
          if (!product || !mediaVariantId || urls.length === 0) return;
          void updateVariant(orgId, product.id, mediaVariantId, {
            image: urls[0],
          })
            .then(() => onChanged())
            .catch(e => onError(errText(e)));
        }}
      />
    </EditorCard>
  );
}

// ── Global options assignment + quick create ────────────────────────

function OptionsPanel({
  orgId,
  options,
  selectedIds,
  onToggle,
  onCreated,
  onError,
}: {
  orgId: string;
  options: GlobalProductOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onCreated: (option: GlobalProductOption) => void;
  onError: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [optionType, setOptionType] = useState<GlobalOptionType>("dropdown");
  const [valuesText, setValuesText] = useState("");
  const [required, setRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const isChoice = ["dropdown", "radio", "checkbox"].includes(optionType);

  return (
    <EditorCard title={t("mer.productEditor.globalOptions")}>
      <p className="text-muted fs-13">{t("mer.productEditor.optionsHint")}</p>
      {options.length === 0 ? (
        <p className="text-muted fs-13">{t("mer.productEditor.noOptions")}</p>
      ) : (
        <div className="mb-3">
          {options.map(option => (
            <div key={option.id} className="form-check">
              <Input
                type="checkbox"
                className="form-check-input"
                id={`option-${option.id}`}
                checked={selectedIds.includes(option.id)}
                onChange={() => onToggle(option.id)}
              />
              <Label className="form-check-label" htmlFor={`option-${option.id}`}>
                {option.name}{" "}
                <span className="text-muted fs-12">
                  ({t(`mer.productEditor.optionType.${option.optionType}`)}
                  {option.required
                    ? ` · ${t("mer.productEditor.required")}`
                    : ""}
                  {option.values.length > 0
                    ? ` · ${option.values
                        .map(
                          value =>
                            `${value.label}${
                              value.priceDelta
                                ? ` (${value.priceDelta > 0 ? "+" : ""}${fmtVnd(value.priceDelta)})`
                                : ""
                            }`
                        )
                        .join(", ")}`
                    : ""}
                  )
                </span>
              </Label>
            </div>
          ))}
        </div>
      )}
      <Row className="g-2 align-items-end">
        <Col md={3}>
          <Label className="fs-12">{t("mer.productEditor.newOption")}</Label>
          <Input
            bsSize="sm"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder={t("mer.productEditor.optionNamePlaceholder")}
          />
        </Col>
        <Col md={2}>
          <Label className="fs-12">{t("mer.productEditor.optionTypeLabel")}</Label>
          <Input
            bsSize="sm"
            type="select"
            value={optionType}
            onChange={e => setOptionType(e.target.value as GlobalOptionType)}
          >
            {(["dropdown", "radio", "checkbox", "text", "textarea"] as const).map(
              type => (
                <option key={type} value={type}>
                  {t(`mer.productEditor.optionType.${type}`)}
                </option>
              )
            )}
          </Input>
        </Col>
        {isChoice && (
          <Col md={4}>
            <Label className="fs-12">{t("mer.productEditor.optionValues")}</Label>
            <Input
              bsSize="sm"
              value={valuesText}
              onChange={e => setValuesText(e.target.value)}
              placeholder={t("mer.productEditor.optionValuesPlaceholder")}
            />
          </Col>
        )}
        <Col md={1}>
          <div className="form-check">
            <Input
              type="checkbox"
              className="form-check-input"
              id="pe-option-required"
              checked={required}
              onChange={e => setRequired(e.target.checked)}
            />
            <Label className="form-check-label fs-12" htmlFor="pe-option-required">
              {t("mer.productEditor.required")}
            </Label>
          </div>
        </Col>
        <Col md={2}>
          <Button
            size="sm"
            color="light"
            className="w-100"
            disabled={busy || name.trim() === ""}
            onClick={async () => {
              setBusy(true);
              onError(null);
              try {
                const values = valuesText
                  .split(",")
                  .map(entry => entry.trim())
                  .filter(Boolean)
                  .map(entry => {
                    const [label, delta] = entry.split(":");
                    return {
                      label: (label ?? "").trim(),
                      priceDelta: delta ? Number(delta.trim()) || 0 : 0,
                    };
                  });
                const created = await createGlobalOption(orgId, {
                  name: name.trim(),
                  optionType,
                  required,
                  values: isChoice ? values : [],
                });
                onCreated(created);
                setName("");
                setValuesText("");
                setRequired(false);
              } catch (e) {
                onError(errText(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <i className="ri-add-line me-1" />
            {t("mer.productEditor.addOption")}
          </Button>
        </Col>
      </Row>
    </EditorCard>
  );
}
