"use client";

import React, { useCallback, useEffect, useState } from "react";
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
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  buildQuote,
  catalogOrgId,
  convertQuantity,
  createProduct,
  deleteProduct,
  deleteVariant,
  createSkuRule,
  createVariant,
  getComboAvailability,
  getFacets,
  listProducts,
  listSkuRules,
  listVariants,
  searchProducts,
  setComboSpec,
  updateProduct,
  updateVariant,
  type BuildEvaluation,
  type ComboAvailability,
  type FacetedSearchResult,
  type ProductRecord,
  type ProductVariant,
  type SkuGenerationRule,
} from "@/lib/mer/catalog";

// ─────────────────────────────────────────────────────────────────────────────
// catalog admin screens (frontend Phase 5 — completes FE-06 together
// with Phase 1 catalog-inventory, Phase 4 product-pim and this
// phase's product-seo). Submenus: products / search / facets /
// sku-rules. These are the master-data surfaces: product + variant
// CRUD, build/combo specs, barcode + unit conversions, the faceted
// search workbench and the attribute-facet overview.
// ─────────────────────────────────────────────────────────────────────────────

// WS-D: product/variant form definitions for the shared CRUD modal.
const productFields = (t: TFunction): CrudField[] => [
  { name: "sku", label: "SKU", required: true, col: 4 },
  { name: "name", label: t("mer.catalog.productName"), required: true, col: 8 },
  { name: "brandName", label: t("mer.catalog.brand"), col: 4 },
  { name: "categoryId", label: t("mer.catalog.categoryCode"), col: 4 },
  { name: "barcode", label: "Barcode", col: 4 },
  { name: "baseUnit", label: t("mer.catalog.baseUnit"), col: 4 },
  {
    name: "warrantyMonths",
    label: t("mer.catalog.warrantyMonths"),
    type: "number",
    min: 0,
    max: 120,
    col: 4,
  },
  {
    name: "condition",
    label: t("mer.catalog.condition"),
    type: "select",
    col: 4,
    options: [
      { value: "new", label: t("mer.catalog.new") },
      { value: "used", label: t("mer.catalog.used") },
    ],
  },
  {
    name: "productType",
    label: t("mer.catalog.productType"),
    type: "select",
    col: 6,
    options: [
      { value: "standard", label: t("mer.catalog.standard") },
      {
        value: "configurable-build",
        label: t("mer.catalog.configurableBuild"),
      },
      { value: "combo", label: "Combo" },
      { value: "digital-service", label: t("mer.catalog.digitalService") },
    ],
  },
];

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

const ProductsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(catalogOrgId);
  const [q, setQ] = useState("");
  const [page, setPage] = useState<PageResult<ProductRecord> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<ProductRecord | null>(null);
  const [variants, setVariants] = useState<PageResult<ProductVariant> | null>(
    null
  );
  const [editing, setEditing] = useState<ProductRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<ProductRecord | null>(null);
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

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listProducts(
          orgId,
          { q: q.trim().replace(/\s+/g, " ") || undefined },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, q, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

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

  return (
    <React.Fragment>
      <CrudToastContainer />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <CrudDataTable<ProductRecord>
        title={t("mer.catalog.productMasterData")}
        rows={page?.items ?? []}
        rowKey={p => p.id}
        loading={!page}
        total={page?.total ?? 0}
        page={pageNum}
        pageSize={20}
        onPageChange={setPageNum}
        searchValue={q}
        onSearchChange={v => {
          setQ(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.catalog.searchByNameSku")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.catalog.addProduct")}
        emptyTitle={t("mer.catalog.noProductsYet")}
        emptyHint={t("mer.catalog.addTheFirstProductToTheCatalog")}
        selectedKey={selected?.id ?? null}
        onRowClick={p => void openProduct(p)}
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
              <React.Fragment>
                <div className="fw-medium">{p.name}</div>
                <div className="text-muted fs-12">
                  {p.brandName ?? ""}
                  {p.categoryId && ` · ${p.categoryId}`}
                  {p.condition === "used" &&
                    t("mer.catalog.usedGoods") +
                      (p.grading
                        ? t("mer.catalog.gradeSuffix", { v1: p.grading })
                        : "")}
                </div>
              </React.Fragment>
            ),
          },
          {
            key: "type",
            header: t("mer.catalog.type"),
            render: p => (
              <StatusBadge color="info">
                {p.productType === "configurable-build"
                  ? t("mer.catalog.configurableBuild")
                  : p.productType === "combo"
                    ? "Combo"
                    : p.productType === "digital-service"
                      ? t("mer.catalog.digitalService")
                      : t("mer.catalog.standard")}
              </StatusBadge>
            ),
          },
          {
            key: "barcode",
            header: "Barcode",
            render: p => (
              <span className="font-monospace fs-12">{p.barcode ?? "—"}</span>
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
                    label: t("mer.catalog.variantsTools"),
                    icon: "ri-eye-line",
                    onClick: () => void openProduct(p),
                  },
                  {
                    label: t("mer.catalog.edit"),
                    icon: "ri-pencil-fill",
                    disabled: p.status !== "active",
                    onClick: () => {
                      setEditing(p);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.catalog.deleteCloseProduct"),
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    disabled: p.status !== "active",
                    onClick: () => setDeleting(p),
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
        isOpen={formOpen}
        title={
          editing
            ? t("mer.catalog.editProductSku", { v1: editing.sku })
            : t("mer.catalog.addNewProduct")
        }
        size="lg"
        fields={productFields(t)}
        initialValues={
          editing
            ? {
                sku: editing.sku,
                name: editing.name,
                brandName: editing.brandName ?? "",
                categoryId: editing.categoryId ?? "",
                barcode: editing.barcode ?? "",
                baseUnit: editing.baseUnit ?? "cái",
                warrantyMonths: String(editing.warrantyMonths ?? 12),
                condition: editing.condition ?? "new",
                productType: editing.productType ?? "standard",
              }
            : {
                sku: "",
                name: "",
                brandName: "",
                categoryId: "",
                barcode: "",
                baseUnit: "cái",
                warrantyMonths: "12",
                condition: "new",
                productType: "standard",
              }
        }
        submitLabel={
          editing
            ? t("mer.catalog.saveChanges")
            : t("mer.catalog.createProduct")
        }
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            sku: String(values.sku),
            name: String(values.name),
            brandName: String(values.brandName) || undefined,
            categoryId: String(values.categoryId) || undefined,
            barcode: String(values.barcode) || undefined,
            baseUnit: String(values.baseUnit) || undefined,
            warrantyMonths: Number(values.warrantyMonths),
            condition: values.condition as ProductRecord["condition"],
            productType: values.productType as ProductRecord["productType"],
          };
          if (editing) {
            await updateProduct(orgId, editing.id, body);
            notifySuccess(t("mer.catalog.productUpdated"));
          } else {
            await createProduct(orgId, body);
            notifySuccess(t("mer.catalog.productCreatedInCatalog"));
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.catalog.closeProduct")}
        message={
          deleting
            ? t("mer.catalog.closeProductMessage", {
                v1: deleting.sku,
                v2: deleting.name,
              })
            : ""
        }
        confirmLabel={t("mer.catalog.closeProduct2")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteProduct(orgId, deleting.id);
          notifySuccess(t("mer.catalog.productClosed"));
          if (selected?.id === deleting.id) setSelected(null);
          await load();
        }}
      />
      <CrudFormModal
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
  const titles: Record<string, string> = {
    products: t("mer.catalog.productsVariantsMasterData"),
    search: t("mer.catalog.advancedSearch"),
    facets: t("mer.catalog.attributeFacets"),
    "sku-rules": t("mer.catalog.skuGenerationRules"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.catalog.productCatalog")}
          pageTitle={t("mer.catalog.commerceCatalog")}
        />
        {section === "products" && <ProductsView />}
        {section === "search" && <SearchView />}
        {section === "facets" && <FacetsView />}
        {section === "sku-rules" && <SkuRulesView />}
      </div>
    </div>
  );
};

export default CatalogSection;
