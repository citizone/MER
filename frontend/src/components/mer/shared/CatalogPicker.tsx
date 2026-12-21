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
// every ref against the tenant catalog on save. No-popup standard
// (2026-12-21): picking expands inline inside the form (search box +
// result list in a bordered panel), never a modal or overlay page.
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

  const placeholderText =
    placeholder ??
    (mode === "product"
      ? t("mer.shared.catalogPicker.searchProduct")
      : mode === "variant"
        ? t("mer.shared.catalogPicker.searchVariant")
        : mode === "category"
          ? t("mer.shared.catalogPicker.searchCategory")
          : t("mer.shared.catalogPicker.searchBrand"));

  const chips = value.length > 0 && (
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
  );

  const openPicker = () => {
    setOpen(true);
    if (options.length === 0) void search(query.trim());
  };

  return (
    <div>
      {chips}
      <Button
        type="button"
        color="light"
        className="w-100 text-start d-flex align-items-center gap-2"
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openPicker())}
        aria-expanded={open}
      >
        <i className="ri-search-line text-muted"></i>
        <span className="text-muted text-truncate">{placeholderText}</span>
      </Button>
      <div className="form-text">
        {t("mer.shared.catalogPicker.selectedCount", {
          count: value.length,
          max: multiple ? max : 1,
        })}
      </div>
      {open && (
        <div className="border rounded p-3 mt-2 bg-light-subtle">
          <div className="d-flex align-items-center gap-2 mb-2">
            <span className="fw-medium fs-13 flex-grow-1">
              {placeholderText}
            </span>
            <span className="text-muted fs-12">
              {t("mer.adminOps.pickerInlineHint")}
            </span>
            <Button
              type="button"
              size="sm"
              color="light"
              onClick={() => setOpen(false)}
            >
              <i className="ri-arrow-up-s-line align-bottom me-1" />
              {t("mer.adminOps.pickerClose")}
            </Button>
          </div>
          {chips}
          <Input
            value={query}
            disabled={disabled}
            autoFocus
            placeholder={placeholderText}
            onChange={e => onQuery(e.target.value)}
          />
          <div className="form-text mb-3">
            {t("mer.shared.catalogPicker.selectedCount", {
              count: value.length,
              max: multiple ? max : 1,
            })}
          </div>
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
            <div
              className="list-group overflow-auto"
              style={{ maxHeight: 320 }}
            >
              {options.map(opt => {
                const selected = value.includes(opt.ref);
                return (
                  <button
                    key={opt.ref}
                    type="button"
                    className={`list-group-item list-group-item-action d-flex align-items-center gap-2 ${
                      selected ? "active" : ""
                    }`}
                    onClick={() => toggle(opt)}
                  >
                    <i
                      className={
                        selected
                          ? "ri-checkbox-circle-fill"
                          : "ri-checkbox-blank-circle-line text-muted"
                      }
                    />
                    <span className="flex-grow-1">
                      <span className="d-block">{opt.label}</span>
                      {opt.hint && (
                        <span
                          className={`d-block small ${
                            selected ? "" : "text-muted"
                          }`}
                        >
                          {opt.hint}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="d-flex justify-content-end mt-3">
            <Button
              type="button"
              color="primary"
              size="sm"
              onClick={() => setOpen(false)}
            >
              {t("mer.adminOps.pickerClose")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
