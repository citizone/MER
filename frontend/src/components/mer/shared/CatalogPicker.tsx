"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Input, Spinner } from "reactstrap";
import { useTranslation } from "react-i18next";
import { getDefaultOrgId } from "@/lib/mer/auth";
import {
  getProduct,
  listProducts,
  listTaxonomyItems,
  listVariants,
} from "@/lib/mer/catalog";
import { matchesSearch } from "@/lib/mer/text";

// ─────────────────────────────────────────────────────────────────────────────
// Catalog picker (Platform P0): pick real catalog records in admin —
// products (promotion scope / flash sale / blog related products),
// category or brand slugs, or variant SKUs — instead of typing raw
// ids. Search goes to the catalog API (accent-insensitive server
// side); taxonomy lists are filtered locally with matchesSearch.
// Selected refs render as removable chips; the server re-validates
// every ref against the tenant catalog on save.
// ─────────────────────────────────────────────────────────────────────────────

export type CatalogPickerMode = "product" | "category" | "brand" | "variant";

export interface CatalogPickerProps {
  mode: CatalogPickerMode;
  /** Selected refs: product ids, category/brand slugs, variant SKUs. */
  value: string[];
  onChange: (refs: string[], labels: Record<string, string>) => void;
  /** Single-select (flash sale product) vs multi-select. */
  multiple?: boolean;
  max?: number;
  disabled?: boolean;
  placeholder?: string;
}

interface PickerOption {
  ref: string;
  label: string;
  hint?: string;
}

export default function CatalogPicker({
  mode,
  value,
  onChange,
  multiple = true,
  max = 24,
  disabled,
  placeholder,
}: CatalogPickerProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<PickerOption[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const orgId = getDefaultOrgId();

  const remember = useCallback((opts: PickerOption[]) => {
    setLabels(prev => {
      const next = { ...prev };
      for (const opt of opts) next[opt.ref] = opt.label;
      return next;
    });
  }, []);

  const search = useCallback(
    async (q: string) => {
      if (!orgId) return;
      setLoading(true);
      setError(null);
      try {
        let opts: PickerOption[] = [];
        if (mode === "product" || mode === "variant") {
          const page = await listProducts(orgId, { q: q || undefined }, 1, 20);
          if (mode === "product") {
            opts = page.items.map(product => ({
              ref: product.id,
              label: product.name,
              hint: product.sku,
            }));
          } else {
            const variantLists = await Promise.all(
              page.items.slice(0, 10).map(async product => {
                const variants = await listVariants(
                  orgId,
                  product.id,
                  1,
                  50
                ).catch(() => ({ items: [] as never[] }));
                return variants.items.map(variant => ({
                  ref: variant.sku,
                  label: `${product.name} — ${variant.sku}`,
                  hint: Object.values(variant.attributes ?? {}).join(" / "),
                }));
              })
            );
            opts = variantLists.flat();
            if (q)
              opts = opts.filter(
                opt =>
                  matchesSearch(q, opt.label, opt.ref) ||
                  opt.ref.toLowerCase().includes(q.trim().toLowerCase())
              );
          }
        } else {
          const kind = mode === "category" ? "categories" : "brands";
          const items = await listTaxonomyItems(orgId, kind);
          opts = items
            .filter(item => !q || matchesSearch(q, item.name, item.slug))
            .slice(0, 50)
            .map(item => ({
              ref: item.slug,
              label: item.name,
              hint: item.slug,
            }));
        }
        setOptions(opts);
        remember(opts);
      } catch {
        setError(t("mer.shared.catalogPicker.loadFailed"));
        setOptions([]);
      } finally {
        setLoading(false);
      }
    },
    [mode, orgId, remember, t]
  );

  // Resolve labels for pre-selected refs (edit forms).
  useEffect(() => {
    if (!orgId || value.length === 0) return;
    const missing = value.filter(ref => !labels[ref]);
    if (missing.length === 0) return;
    void (async () => {
      const resolved: PickerOption[] = [];
      if (mode === "product") {
        for (const id of missing) {
          const product = await getProduct(orgId, id).catch(() => null);
          if (product)
            resolved.push({ ref: id, label: product.name, hint: product.sku });
        }
      } else if (mode === "category" || mode === "brand") {
        const items = await listTaxonomyItems(
          orgId,
          mode === "category" ? "categories" : "brands"
        ).catch(() => []);
        for (const slug of missing) {
          const item = items.find(entry => entry.slug === slug);
          if (item) resolved.push({ ref: slug, label: item.name });
        }
      }
      if (resolved.length > 0) remember(resolved);
    })();
    // labels intentionally excluded: resolve once per value/mode change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, orgId, value.join(","), remember]);

  const onQuery = (next: string) => {
    setQuery(next);
    setOpen(true);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => void search(next.trim()), 300);
  };

  const toggle = (opt: PickerOption) => {
    remember([opt]);
    if (value.includes(opt.ref)) {
      onChange(
        value.filter(ref => ref !== opt.ref),
        { ...labels, [opt.ref]: opt.label }
      );
    } else if (!multiple) {
      onChange([opt.ref], { ...labels, [opt.ref]: opt.label });
      setOpen(false);
    } else if (value.length < max) {
      onChange([...value, opt.ref], { ...labels, [opt.ref]: opt.label });
    }
  };

  return (
    <div>
      {value.length > 0 && (
        <div className="d-flex flex-wrap gap-1 mb-2">
          {value.map(ref => (
            <Badge
              key={ref}
              color="primary"
              pill
              className="d-inline-flex align-items-center gap-1"
            >
              {labels[ref] ?? ref}
              {!disabled && (
                <Button
                  close
                  className="btn-close-white ms-1"
                  style={{ fontSize: "0.55rem" }}
                  aria-label={t("mer.shared.catalogPicker.remove")}
                  onClick={() =>
                    onChange(
                      value.filter(entry => entry !== ref),
                      labels
                    )
                  }
                />
              )}
            </Badge>
          ))}
        </div>
      )}
      <div className="position-relative">
        <Input
          value={query}
          disabled={disabled}
          placeholder={
            placeholder ??
            (mode === "product"
              ? t("mer.shared.catalogPicker.searchProduct")
              : mode === "variant"
                ? t("mer.shared.catalogPicker.searchVariant")
                : mode === "category"
                  ? t("mer.shared.catalogPicker.searchCategory")
                  : t("mer.shared.catalogPicker.searchBrand"))
          }
          onChange={e => onQuery(e.target.value)}
          onFocus={() => {
            setOpen(true);
            if (options.length === 0) void search(query.trim());
          }}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
        />
        {open && (
          <div
            className="position-absolute w-100 bg-white border rounded shadow-sm mt-1"
            style={{ zIndex: 1050, maxHeight: 260, overflowY: "auto" }}
          >
            {loading ? (
              <div className="p-3 text-center">
                <Spinner size="sm" />
              </div>
            ) : error ? (
              <div className="p-3 text-danger small">{error}</div>
            ) : options.length === 0 ? (
              <div className="p-3 text-muted small">
                {t("mer.shared.catalogPicker.empty")}
              </div>
            ) : (
              options.map(opt => {
                const selected = value.includes(opt.ref);
                return (
                  <button
                    key={opt.ref}
                    type="button"
                    className={`d-flex w-100 align-items-center gap-2 border-0 px-3 py-2 text-start ${
                      selected ? "bg-light" : "bg-white"
                    }`}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => toggle(opt)}
                  >
                    <i
                      className={
                        selected
                          ? "ri-checkbox-circle-fill text-success"
                          : "ri-checkbox-blank-circle-line text-muted"
                      }
                    />
                    <span className="flex-grow-1">
                      <span className="d-block">{opt.label}</span>
                      {opt.hint && (
                        <span className="d-block text-muted small">
                          {opt.hint}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
      <div className="form-text">
        {t("mer.shared.catalogPicker.selectedCount", {
          count: value.length,
          max: multiple ? max : 1,
        })}
      </div>
    </div>
  );
}
