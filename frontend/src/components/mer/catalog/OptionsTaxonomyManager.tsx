"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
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
  SuccessNotice,
  TaxonomyErrorAlert,
  WriteButton,
  errText,
  fmtVnd,
} from "@/components/mer/shared";
import { matchesSearch } from "@/lib/mer/text";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  createGlobalOption,
  createTaxonomyItem,
  deleteGlobalOption,
  deleteTaxonomyItem,
  listGlobalOptions,
  listTaxonomyItems,
  updateGlobalOption,
  updateTaxonomyItem,
  type GlobalOptionType,
  type GlobalProductOption,
  type ProductTaxonomyItem,
  type ProductTaxonomyKind,
} from "@/lib/mer/catalog";

// ─────────────────────────────────────────────────────────────────────────────
// Global product options + collections/labels/taxes management
// (STOREFRONT-01, Botble "Product options / collections / labels /
// taxes"): store-wide lists the product editor assigns from. Deleting
// an entry unassigns it from every product on the server.
// ─────────────────────────────────────────────────────────────────────────────

const OPTION_TYPES: GlobalOptionType[] = [
  "dropdown",
  "radio",
  "checkbox",
  "text",
  "textarea",
];

const parseValues = (text: string) =>
  text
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

const formatValues = (option: GlobalProductOption): string =>
  option.values
    .map(value =>
      value.priceDelta ? `${value.label}:${value.priceDelta}` : value.label
    )
    .join(", ");

const TAXONOMY_KINDS: ProductTaxonomyKind[] = [
  "categories",
  "brands",
  "tags",
  "attributes",
  "collections",
  "labels",
  "taxes",
];

type ItemDraft = {
  id?: string;
  name: string;
  slug: string;
  rate: string;
  color: string;
  parentSlug: string;
};

const emptyDraft = (kind: ProductTaxonomyKind): ItemDraft => ({
  name: "",
  slug: "",
  rate: kind === "taxes" ? "10" : "",
  color: kind === "labels" ? "#f7b84b" : "",
  parentSlug: "",
});

export default function OptionsTaxonomyManager({
  orgId,
  initialKind,
}: {
  orgId: string;
  initialKind?: ProductTaxonomyKind;
}) {
  const { t } = useTranslation();
  const [options, setOptions] = useState<GlobalProductOption[]>([]);
  const [taxonomy, setTaxonomy] = useState<
    Record<ProductTaxonomyKind, ProductTaxonomyItem[]>
  >({
    categories: [],
    brands: [],
    tags: [],
    attributes: [],
    collections: [],
    labels: [],
    taxes: [],
  });
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [optionDraft, setOptionDraft] = useState<{
    id?: string;
    name: string;
    optionType: GlobalOptionType;
    required: boolean;
    values: string;
  }>({ name: "", optionType: "dropdown", required: false, values: "" });
  const [deleting, setDeleting] = useState<
    | { kind: "taxonomy"; taxonomyKind: ProductTaxonomyKind; item: ProductTaxonomyItem }
    | { kind: "option"; option: GlobalProductOption }
    | null
  >(null);
  const [itemDrafts, setItemDrafts] = useState<
    Record<ProductTaxonomyKind, ItemDraft>
  >({
    categories: emptyDraft("categories"),
    brands: emptyDraft("brands"),
    tags: emptyDraft("tags"),
    attributes: emptyDraft("attributes"),
    collections: emptyDraft("collections"),
    labels: emptyDraft("labels"),
    taxes: emptyDraft("taxes"),
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    // Each kind settles independently: one failing taxonomy endpoint
    // must not blank the other six or the options panel.
    const result = await settlePanelLoads([
      {
        key: "options",
        load: () => listGlobalOptions(orgId),
        apply: rows => setOptions(rows as GlobalProductOption[]),
      },
      ...TAXONOMY_KINDS.map(kind => ({
        key: kind,
        load: () => listTaxonomyItems(orgId, kind, { counts: true }),
        apply: (rows: unknown) =>
          setTaxonomy(prev => ({
            ...prev,
            [kind]: rows as ProductTaxonomyItem[],
          })),
      })),
    ]);
    setPanelErrors(panelErrorTexts(result.errors, errText));
    setTaxonomyError(null);
    setLoading(false);
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(message);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const saveOption = () =>
    act(async () => {
      const body = {
        name: optionDraft.name.trim(),
        optionType: optionDraft.optionType,
        required: optionDraft.required,
        values: parseValues(optionDraft.values),
      };
      if (optionDraft.id) {
        await updateGlobalOption(orgId, optionDraft.id, body);
      } else {
        await createGlobalOption(orgId, body);
      }
      setOptionDraft({
        name: "",
        optionType: "dropdown",
        required: false,
        values: "",
      });
    }, t("mer.optionsTaxonomy.saved"));

  const saveItem = (kind: ProductTaxonomyKind) =>
    act(async () => {
      const draft = itemDrafts[kind];
      const body = {
        name: draft.name.trim(),
        slug: draft.slug.trim() || undefined,
        rate: kind === "taxes" ? Number(draft.rate) || 0 : undefined,
        color: draft.color || undefined,
        parentSlug:
          kind === "categories" ? draft.parentSlug || undefined : undefined,
      };
      if (draft.id) {
        await updateTaxonomyItem(orgId, kind, draft.id, body);
      } else {
        await createTaxonomyItem(orgId, kind, body);
      }
      setItemDrafts(prev => ({ ...prev, [kind]: emptyDraft(kind) }));
    }, t("mer.optionsTaxonomy.saved"));

  if (loading) {
    return (
      <div className="text-center py-4">
        <Spinner />
      </div>
    );
  }

  const taxonomyCard = (kind: ProductTaxonomyKind, title: string) => {
    const draft = itemDrafts[kind];
    const rows = taxonomy[kind].filter(item =>
      matchesSearch(search, item.name, item.slug)
    );
    return (
      <Card>
        <CardHeader>
          <h5 className="card-title mb-0">{title}</h5>
        </CardHeader>
        <CardBody>
          {rows.length === 0 ? (
            <p className="text-muted fs-13">{t("mer.optionsTaxonomy.empty")}</p>
          ) : (
            <Table responsive size="sm" className="align-middle">
              <tbody>
                {rows.map(item => (
                  <tr key={item.id}>
                    <td>
                      <span className="fw-medium">{item.name}</span>
                      {item.color && (
                        <span
                          className="d-inline-block rounded-circle ms-2"
                          style={{
                            width: 10,
                            height: 10,
                            backgroundColor: item.color,
                          }}
                        />
                      )}
                      <div className="text-muted fs-12 font-monospace">
                        {item.slug}
                        {item.parentSlug ? ` · ↑ ${item.parentSlug}` : ""}
                        {kind === "taxes" ? ` · ${item.rate ?? 0}%` : ""}
                      </div>
                      <div className="fs-12">
                        <span className="text-muted">
                          {item.productCount ?? 0}{" "}
                          {t("mer.catalog.productCount").toLowerCase()}
                        </span>
                        {kind !== "taxes" && kind !== "attributes" && (
                          <a
                            className="ms-2"
                            href={`/modules/catalog/products?${
                              kind === "categories"
                                ? "category"
                                : kind === "brands"
                                  ? "brand"
                                  : kind === "tags"
                                    ? "tag"
                                    : kind === "collections"
                                      ? "collection"
                                      : "label"
                            }=${encodeURIComponent(
                              kind === "collections" || kind === "labels"
                                ? item.id
                                : item.slug
                            )}`}
                          >
                            {t("mer.catalog.viewProducts")}
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="text-end text-nowrap">
                      <Button
                        size="sm"
                        color="light"
                        className="me-1"
                        onClick={() =>
                          setItemDrafts(prev => ({
                            ...prev,
                            [kind]: {
                              id: item.id,
                              name: item.name,
                              slug: item.slug,
                              rate: String(item.rate ?? ""),
                              color: item.color ?? "",
                              parentSlug: item.parentSlug ?? "",
                            },
                          }))
                        }
                      >
                        <i className="ri-pencil-fill" />
                      </Button>
                      <WriteButton
                        permission="catalog.product.manage"
                        size="sm"
                        color="danger"
                        outline
                        onClick={() =>
                          setDeleting({
                            kind: "taxonomy",
                            taxonomyKind: kind,
                            item,
                          })
                        }
                      >
                        <i className="ri-delete-bin-line" />
                      </WriteButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Row className="g-2 align-items-end">
            <Col md={5}>
              <Label className="fs-12">{t("mer.optionsTaxonomy.name")}</Label>
              <Input
                bsSize="sm"
                value={draft.name}
                onChange={e =>
                  setItemDrafts(prev => ({
                    ...prev,
                    [kind]: { ...draft, name: e.target.value },
                  }))
                }
              />
            </Col>
            <Col md={3}>
              <Label className="fs-12">{t("mer.optionsTaxonomy.slug")}</Label>
              <Input
                bsSize="sm"
                value={draft.slug}
                onChange={e =>
                  setItemDrafts(prev => ({
                    ...prev,
                    [kind]: { ...draft, slug: e.target.value },
                  }))
                }
                placeholder={t("mer.optionsTaxonomy.slugPlaceholder")}
              />
            </Col>
            {kind === "categories" && (
              <Col md={3}>
                <Label className="fs-12">
                  {t("mer.catalog.parentCategory")}
                </Label>
                <Input
                  bsSize="sm"
                  type="select"
                  value={draft.parentSlug}
                  onChange={e =>
                    setItemDrafts(prev => ({
                      ...prev,
                      [kind]: { ...draft, parentSlug: e.target.value },
                    }))
                  }
                >
                  <option value="">{t("mer.catalog.rootCategory")}</option>
                  {taxonomy.categories
                    .filter(row => row.slug !== draft.slug)
                    .map(row => (
                      <option key={row.id} value={row.slug}>
                        {row.name} ({row.slug})
                      </option>
                    ))}
                </Input>
              </Col>
            )}
            {kind === "taxes" && (
              <Col md={2}>
                <Label className="fs-12">{t("mer.optionsTaxonomy.rate")}</Label>
                <Input
                  bsSize="sm"
                  type="number"
                  min={0}
                  max={100}
                  value={draft.rate}
                  onChange={e =>
                    setItemDrafts(prev => ({
                      ...prev,
                      [kind]: { ...draft, rate: e.target.value },
                    }))
                  }
                />
              </Col>
            )}
            {kind === "labels" && (
              <Col md={2}>
                <Label className="fs-12">{t("mer.optionsTaxonomy.color")}</Label>
                <Input
                  bsSize="sm"
                  type="color"
                  value={draft.color || "#f7b84b"}
                  onChange={e =>
                    setItemDrafts(prev => ({
                      ...prev,
                      [kind]: { ...draft, color: e.target.value },
                    }))
                  }
                />
              </Col>
            )}
            <Col md={2}>
              <WriteButton
                permission="catalog.product.manage"
                size="sm"
                color="primary"
                className="w-100"
                disabled={draft.name.trim() === ""}
                onClick={() => void saveItem(kind)}
              >
                {draft.id
                  ? t("mer.optionsTaxonomy.save")
                  : t("mer.optionsTaxonomy.add")}
              </WriteButton>
            </Col>
          </Row>
        </CardBody>
      </Card>
    );
  };

  const visibleOptions = options.filter(option =>
    matchesSearch(search, option.name)
  );

  const kindTitle = (kind: ProductTaxonomyKind): string =>
    kind === "categories"
      ? t("mer.catalog.categories")
      : kind === "brands"
        ? t("mer.catalog.brands")
        : kind === "tags"
          ? t("mer.catalog.tags")
          : kind === "attributes"
            ? t("mer.catalog.attributes")
            : kind === "collections"
              ? t("mer.productEditor.collections")
              : kind === "labels"
                ? t("mer.productEditor.labels")
                : t("mer.productEditor.taxes");
  const orderedKinds = initialKind
    ? [initialKind, ...TAXONOMY_KINDS.filter(kind => kind !== initialKind)]
    : TAXONOMY_KINDS;

  return (
    <div>
      <OrgSiteHeader orgId={orgId} />
      <TaxonomyErrorAlert
        error={taxonomyError}
        orgId={orgId}
        onRetry={() => void load()}
      />
      {Object.entries(panelErrors).map(([key, message]) => (
        <PanelErrorNotice
          key={key}
          error={`${key === "options" ? t("mer.productEditor.globalOptions") : kindTitle(key as ProductTaxonomyKind)}: ${message}`}
          onRetry={() => void load()}
        />
      ))}
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Input
        className="mb-3"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder={t("mer.optionsTaxonomy.searchPlaceholder")}
      />
      <Card>
        <CardHeader>
          <h5 className="card-title mb-0">
            {t("mer.productEditor.globalOptions")}
          </h5>
        </CardHeader>
        <CardBody>
          {visibleOptions.length === 0 ? (
            <p className="text-muted fs-13">{t("mer.optionsTaxonomy.empty")}</p>
          ) : (
            <Table responsive size="sm" className="align-middle">
              <thead>
                <tr>
                  <th>{t("mer.optionsTaxonomy.name")}</th>
                  <th>{t("mer.productEditor.optionTypeLabel")}</th>
                  <th>{t("mer.productEditor.optionValues")}</th>
                  <th className="text-end">{t("mer.catalog.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {visibleOptions.map(option => (
                  <tr key={option.id}>
                    <td className="fw-medium">
                      {option.name}
                      {option.required && (
                        <Badge color="warning" className="ms-2">
                          {t("mer.productEditor.required")}
                        </Badge>
                      )}
                    </td>
                    <td>
                      {t(`mer.productEditor.optionType.${option.optionType}`)}
                    </td>
                    <td className="fs-12">
                      {option.values
                        .map(
                          value =>
                            `${value.label}${
                              value.priceDelta
                                ? ` (${value.priceDelta > 0 ? "+" : ""}${fmtVnd(value.priceDelta)})`
                                : ""
                            }`
                        )
                        .join(", ") || "—"}
                    </td>
                    <td className="text-end text-nowrap">
                      <Button
                        size="sm"
                        color="light"
                        className="me-1"
                        onClick={() =>
                          setOptionDraft({
                            id: option.id,
                            name: option.name,
                            optionType: option.optionType,
                            required: option.required,
                            values: formatValues(option),
                          })
                        }
                      >
                        <i className="ri-pencil-fill" />
                      </Button>
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        onClick={() =>
                          setDeleting({ kind: "option", option })
                        }
                      >
                        <i className="ri-delete-bin-line" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Row className="g-2 align-items-end">
            <Col md={3}>
              <Label className="fs-12">{t("mer.optionsTaxonomy.name")}</Label>
              <Input
                bsSize="sm"
                value={optionDraft.name}
                onChange={e =>
                  setOptionDraft({ ...optionDraft, name: e.target.value })
                }
                placeholder={t("mer.productEditor.optionNamePlaceholder")}
              />
            </Col>
            <Col md={2}>
              <Label className="fs-12">
                {t("mer.productEditor.optionTypeLabel")}
              </Label>
              <Input
                bsSize="sm"
                type="select"
                value={optionDraft.optionType}
                onChange={e =>
                  setOptionDraft({
                    ...optionDraft,
                    optionType: e.target.value as GlobalOptionType,
                  })
                }
              >
                {OPTION_TYPES.map(type => (
                  <option key={type} value={type}>
                    {t(`mer.productEditor.optionType.${type}`)}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={4}>
              <Label className="fs-12">
                {t("mer.productEditor.optionValues")}
              </Label>
              <Input
                bsSize="sm"
                value={optionDraft.values}
                onChange={e =>
                  setOptionDraft({ ...optionDraft, values: e.target.value })
                }
                placeholder={t("mer.productEditor.optionValuesPlaceholder")}
              />
            </Col>
            <Col md={1}>
              <div className="form-check">
                <Input
                  type="checkbox"
                  className="form-check-input"
                  id="ot-option-required"
                  checked={optionDraft.required}
                  onChange={e =>
                    setOptionDraft({
                      ...optionDraft,
                      required: e.target.checked,
                    })
                  }
                />
                <Label
                  className="form-check-label fs-12"
                  htmlFor="ot-option-required"
                >
                  {t("mer.productEditor.required")}
                </Label>
              </div>
            </Col>
            <Col md={2}>
              <Button
                size="sm"
                color="primary"
                className="w-100"
                disabled={optionDraft.name.trim() === ""}
                onClick={() => void saveOption()}
              >
                {optionDraft.id
                  ? t("mer.optionsTaxonomy.save")
                  : t("mer.optionsTaxonomy.add")}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>
      <Row>
        {orderedKinds.map(kind => (
          <Col xl={kind === "categories" ? 12 : 4} key={kind}>
            {taxonomyCard(kind, kindTitle(kind))}
          </Col>
        ))}
      </Row>
      <DeleteConfirmModal
        nested
        entityId={
          deleting?.kind === "taxonomy"
            ? deleting.item.id
            : deleting?.option.id
        }
        isOpen={deleting !== null}
        title={t("mer.optionsTaxonomy.deleteTitle")}
        message={
          deleting
            ? `${t("mer.optionsTaxonomy.deleteConfirm")} ${
                deleting.kind === "taxonomy"
                  ? `${deleting.item.name} (${deleting.item.slug}) · ${deleting.item.productCount ?? 0} ${t("mer.catalog.productCount").toLowerCase()}`
                  : deleting.option.name
              }`
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          if (deleting.kind === "taxonomy") {
            await deleteTaxonomyItem(
              orgId,
              deleting.taxonomyKind,
              deleting.item.id
            );
          } else {
            await deleteGlobalOption(orgId, deleting.option.id);
          }
          setNotice(t("mer.optionsTaxonomy.deleted"));
          await load();
        }}
      />
    </div>
  );
}
