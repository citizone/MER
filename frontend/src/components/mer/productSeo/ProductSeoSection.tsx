"use client";

import React, { useCallback, useEffect, useState } from "react";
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
  ErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import { ReadableValue } from "@/components/mer/shared/KeyValue";
import type { PageResult } from "@/lib/mer/api";
import {
  createCategory,
  createStorefront,
  createTag,
  deleteCategory,
  deleteTag,
  fetchMerchantFeed,
  fetchPublicBrandPage,
  fetchPublicCategoryPage,
  fetchPublicProductPage,
  fetchPublicTagPage,
  fetchPublicTradeInPage,
  fetchRobots,
  fetchSitemapFile,
  fetchSitemapIndex,
  getCategoryTree,
  getSeoAudit,
  getStorefront,
  getTagOverview,
  getTradeInConfig,
  listBrandLandings,
  listPublishedProducts,
  listStorefronts,
  listTags,
  productSeoOrgId,
  publishProduct,
  TRADE_IN_GRADE_FACTORS,
  unpublishProduct,
  updateCategory,
  updateProductSlug,
  updateTag,
  upsertBrandLanding,
  upsertTradeInConfig,
  type BrandLanding,
  type CategoryTreeNode,
  type PublicBrandPage,
  type PublicListingPage,
  type PublicProductPage,
  type PublicResponse,
  type PublishedProduct,
  type PublicTradeInPage,
  type SeoAuditReport,
  type SeoTag,
  type StorefrontConfig,
  type TagOverview,
  type TradeInLandingConfig,
} from "@/lib/mer/productSeo";
import { useTranslation } from "react-i18next";
import { localizeRecordText } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
import { roundTo } from "@/lib/mer/core";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// ─────────────────────────────────────────────────────────────────────────────
// product-seo admin screens (frontend Phase 5 — completes FE-06).
// Submenus: products / audit / categories / tags / storefronts /
// brands / trade-in / root. brands + trade-in are the Batch 14 landing
// pages (SEO-12/13): admin config here, public pages inspected under
// "root" like every other public surface.
// "root" is the PUBLIC storefront surface (sitemap, robots, merchant
// feed, live page metadata + JSON-LD) — inspected over the real
// public endpoints, because the backend deliberately exposes no
// admin copies of them.
// ─────────────────────────────────────────────────────────────────────────────

const ProductsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(productSeoOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<PublishedProduct> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slugEdits, setSlugEdits] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    catalogProductId: "",
    slug: "",
    name: "",
    sku: "",
    price: "",
    seoTitle: "",
    seoDescription: "",
    gtin: "",
    brand: "",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listPublishedProducts(
          orgId,
          { status: (status || undefined) as PublishedProduct["status"] | undefined },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">
                  
                  {t("mer.productSeo.storefrontProductsSeo")}
                </h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 170 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">{t("mer.productSeo.allStatuses")}</option>
                  <option value="published">{t("mer.productSeo.published")}</option>
                  <option value="draft">{t("mer.productSeo.draft")}</option>
                </Input>
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>{t("mer.productSeo.product")}</th>
                          <th>Slug (URL)</th>
                          <th>{t("mer.productSeo.priceStock")}</th>
                          <th>SEO</th>
                          <th>{t("mer.productSeo.status")}</th>
                          <th style={{ width: 210 }}>{t("mer.productSeo.action")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(p => (
                          <tr key={p.id}>
                            <td>
                              <span className="fw-medium">{p.name}</span>
                              <div className="text-muted fs-11">
                                SKU {p.sku}
                                {p.brand && ` · ${p.brand}`}
                                {p.gtin && ` · GTIN ${p.gtin}`}
                                {p.rating &&
                                  ` · ★ ${p.rating.average} (${p.rating.count})`}
                              </div>
                            </td>
                            <td>
                              <div className="d-flex gap-1">
                                <Input
                                  bsSize="sm"
                                  value={slugEdits[p.id] ?? p.slug}
                                  onChange={e =>
                                    setSlugEdits({
                                      ...slugEdits,
                                      [p.id]: e.target.value,
                                    })
                                  }
                                />
                                <Button
                                  size="sm"
                                  color="primary"
                                  outline
                                  disabled={
                                    busy ||
                                    (slugEdits[p.id] ?? p.slug) === p.slug
                                  }
                                  onClick={() =>
                                    void act(
                                      () =>
                                        updateProductSlug(
                                          orgId!,
                                          p.id,
                                          slugEdits[p.id] ?? p.slug
                                        ),
                                      t("mer.productSeo.slugChangedTheOldUrl301Redirects")
                                    )
                                  }
                                >
                                  
                                  {t("mer.productSeo.save")}
                                </Button>
                              </div>
                            </td>
                            <td>
                              {fmtVnd(p.price.amount)}
                              <div className="text-muted fs-11">{p.availability}</div>
                            </td>
                            <td className="fs-12">
                              {p.seoTitle ? (
                                <span title={p.seoTitle}>{t("mer.productSeo.hasItsOwnTitle")}</span>
                              ) : (
                                <span className="text-warning">{t("mer.productSeo.missingSeoTitle")}</span>
                              )}
                              <div className="text-muted fs-11">
                                {p.images.length}  {t("mer.productSeo.images")}
                                {p.images.length > 0 && !p.images[0].alt
                                  ? t("mer.productSeo.missingAlt")
                                  : ""}
                              </div>
                            </td>
                            <td>
                              <Badge
                                color={p.status === "published" ? "success" : "secondary"}
                              >
                                {p.status === "published" ? t("mer.productSeo.published") : t("mer.productSeo.draft")}
                              </Badge>
                            </td>
                            <td>
                              {p.status === "published" ? (
                                <Button
                                  size="sm"
                                  color="warning"
                                  outline
                                  disabled={busy}
                                  onClick={() =>
                                    void act(
                                      () => unpublishProduct(orgId!, p.id),
                                      t("mer.productSeo.unpublishedValueBackToDraft", { v0: p.name })
                                    )
                                  }
                                >
                                  
                                  {t("mer.productSeo.unpublish")}
                                </Button>
                              ) : (
                                <span className="text-muted fs-12">
                                  
                                  {t("mer.productSeo.publishViaTheFormOnTheRight")}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              
                              {t("mer.productSeo.noStorefrontProductsYet")}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                
                {t("mer.productSeo.changingASlugTheBackendAutomaticallyRecords")}
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.productSeo.publishAProductFromTheCatalog")}</h5>
              <FormGroup>
                <Label>{t("mer.productSeo.catalogProductId")}</Label>
                <Input
                  value={form.catalogProductId}
                  onChange={e => setForm({ ...form, catalogProductId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.displayName")}</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.slug")}</Label>
                <Input
                  value={form.slug}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                  placeholder="vd: dien-thoai-xiaomi-14"
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>SKU</Label>
                    <Input
                      value={form.sku}
                      onChange={e => setForm({ ...form, sku: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.productSeo.priceVnd")}</Label>
                    <Input
                      type="number"
                      value={form.price}
                      onChange={e => setForm({ ...form, price: e.target.value })}
                    />
                  </FormGroup>
                </Col>
              </Row>
              <FormGroup>
                <Label>{t("mer.productSeo.seoTitle")}</Label>
                <Input
                  value={form.seoTitle}
                  onChange={e => setForm({ ...form, seoTitle: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.seoDescription")}</Label>
                <Input
                  type="textarea"
                  rows={2}
                  value={form.seoDescription}
                  onChange={e => setForm({ ...form, seoDescription: e.target.value })}
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.productSeo.branding")}</Label>
                    <Input
                      value={form.brand}
                      onChange={e => setForm({ ...form, brand: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>GTIN (cho merchant feed)</Label>
                    <Input
                      value={form.gtin}
                      onChange={e => setForm({ ...form, gtin: e.target.value })}
                    />
                  </FormGroup>
                </Col>
              </Row>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      publishProduct(orgId!, {
                        catalogProductId: form.catalogProductId,
                        slug: form.slug,
                        name: form.name,
                        sku: form.sku,
                        price: { amount: Number(form.price), currency: "VND" },
                        seoTitle: form.seoTitle || undefined,
                        seoDescription: form.seoDescription || undefined,
                        brand: form.brand || undefined,
                        gtin: form.gtin || undefined,
                      }),
                    t("mer.productSeo.productPublishedToTheStorefront")
                  )
                }
              >
                
                {t("mer.productSeo.publish")}
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AuditView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(productSeoOrgId);
  const [report, setReport] = useState<SeoAuditReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    try {
      setReport(await getSeoAudit(orgId));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      <Card>
        <CardBody>
          <div className="d-flex align-items-center gap-2 mb-3">
            <h5 className="card-title mb-0 flex-grow-1">{t("mer.productSeo.seoCheckAudit")}</h5>
            <Button size="sm" color="primary" disabled={busy} onClick={() => void load()}>
              
              {t("mer.productSeo.reRunAudit")}
            </Button>
          </div>
          {!report ? (
            <Spinner size="sm" />
          ) : (
            <React.Fragment>
              <Row className="mb-3">
                <Col md={3}>
                  <div className="border rounded p-3 text-center">
                    <div className="fs-3 fw-bold">{report.score}/100</div>
                    <div className="text-muted fs-12">
                      
                      {t("mer.productSeo.seoScoreCheckedAt")} {fmtTime(report.checkedAt)}
                    </div>
                  </div>
                </Col>
                <Col md={9}>
                  <p className="fs-13 mb-1">
                    
                    {t("mer.productSeo.errors")}{" "}
                    <strong>
                      {report.issues.filter(i => i.severity === "error").length}
                    </strong>{" "}
                    
                    {t("mer.productSeo.warnings")}{" "}
                    <strong>
                      {report.issues.filter(i => i.severity === "warning").length}
                    </strong>
                  </p>
                  <p className="text-muted fs-12 mb-0">
                    
                    {t("mer.productSeo.theAuditScansAllPublishedProductsCategories")}
                  </p>
                </Col>
              </Row>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead>
                    <tr>
                      <th>{t("mer.productSeo.severity")}</th>
                      <th>{t("mer.productSeo.issueCode")}</th>
                      <th>{t("mer.productSeo.object")}</th>
                      <th>{t("mer.productSeo.content")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.issues.map((issue, i) => (
                      <tr key={i}>
                        <td>
                          <Badge color={issue.severity === "error" ? "danger" : "warning"}>
                            {issue.severity === "error" ? t("mer.productSeo.error") : t("mer.productSeo.warning")}
                          </Badge>
                        </td>
                        <td className="font-monospace fs-12">{issue.code}</td>
                        <td>
                          {issue.entityType}

                        </td>
                        <td>{localizeRecordText(t, issue, "message")}</td>
                      </tr>
                    ))}
                    {report.issues.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-success">
                          
                          {t("mer.productSeo.noSeoIssuesEveryEntityMeetsThe")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const TreeRows = ({
  nodes,
  depth,
  onEdit,
  onDelete,
  busy,
}: {
  nodes: CategoryTreeNode[];
  depth: number;
  onEdit: (node: CategoryTreeNode) => void;
  onDelete: (node: CategoryTreeNode) => void;
  busy: boolean;
}) => (
  <React.Fragment>
    {nodes.map(node => (
      <React.Fragment key={node.category.id}>
        <tr>
          <td style={{ paddingLeft: 12 + depth * 24 }}>
            <span className="fw-medium">{node.category.name}</span>
          </td>
          <td className="font-monospace fs-12">{node.category.slug}</td>
          <td>{node.category.description ?? "—"}</td>
          <td>
            <div className="d-flex gap-1">
              <Button
                size="sm"
                color="primary"
                outline
                disabled={busy}
                onClick={() => onEdit(node)}
              >
                
                {t("mer.productSeo.edit")}
              </Button>
              <Button
                size="sm"
                color="danger"
                outline
                disabled={busy}
                onClick={() => onDelete(node)}
              >
                
                {t("mer.productSeo.delete")}
              </Button>
            </div>
          </td>
        </tr>
        <TreeRows
          nodes={node.children}
          depth={depth + 1}
          onEdit={onEdit}
          onDelete={onDelete}
          busy={busy}
        />
      </React.Fragment>
    ))}
  </React.Fragment>
);

const CategoriesView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(productSeoOrgId);
  const [tree, setTree] = useState<CategoryTreeNode[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ slug: "", name: "", parentId: "", description: "" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setTree(await getCategoryTree(orgId));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const flat: { id: string; name: string }[] = [];
  const walk = (nodes: CategoryTreeNode[]) => {
    for (const n of nodes) {
      flat.push({ id: n.category.id, name: n.category.name });
      walk(n.children);
    }
  };
  if (tree) walk(tree);

  const submit = async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (editingId) {
        await updateCategory(orgId, editingId, {
          name: form.name,
          description: form.description || undefined,
        });
        setSuccess(t("mer.productSeo.categoryUpdated"));
      } else {
        await createCategory(orgId, {
          slug: form.slug,
          name: form.name,
          parentId: form.parentId || undefined,
          description: form.description || undefined,
        });
        setSuccess(t("mer.productSeo.categoryCreated"));
      }
      setEditingId(null);
      setForm({ slug: "", name: "", parentId: "", description: "" });
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.productSeo.storefrontCategoryTree")}</h5>
              {!tree ? (
                <Spinner size="sm" />
              ) : (
                <div className="table-responsive">
                  <Table className="align-middle mb-0" hover>
                    <thead>
                      <tr>
                        <th>{t("mer.productSeo.category")}</th>
                        <th>{t("mer.productSeo.slug")}</th>
                        <th>{t("mer.productSeo.description")}</th>
                        <th style={{ width: 130 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      <TreeRows
                        nodes={tree}
                        depth={0}
                        busy={busy}
                        onEdit={node => {
                          setEditingId(node.category.id);
                          setForm({
                            slug: node.category.slug,
                            name: node.category.name,
                            parentId: node.category.parentId ?? "",
                            description: node.category.description ?? "",
                          });
                        }}
                        onDelete={node => {
                          void (async () => {
                            setBusy(true);
                            setError(null);
                            try {
                              await deleteCategory(orgId!, node.category.id);
                              setSuccess(t("mer.productSeo.deletedCategoryValue", { v0: node.category.name }));
                              await load();
                            } catch (e) {
                              setError(errText(e));
                            } finally {
                              setBusy(false);
                            }
                          })();
                        }}
                      />
                      {tree.length === 0 && (
                        <tr>
                          <td colSpan={4} className="text-muted">
                            
                            {t("mer.productSeo.noCategoriesYet")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                
                {t("mer.productSeo.categoriesHereAreTheStorefrontSeoTree")}
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {editingId ? t("mer.productSeo.editCategory") : t("mer.productSeo.createCategory")}
              </h5>
              <FormGroup>
                <Label>{t("mer.productSeo.categoryName")}</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.slug")}</Label>
                <Input
                  value={form.slug}
                  disabled={!!editingId}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                />
              </FormGroup>
              {!editingId && (
                <FormGroup>
                  <Label>{t("mer.productSeo.parentCategory")}</Label>
                  <Input
                    type="select"
                    value={form.parentId}
                    onChange={e => setForm({ ...form, parentId: e.target.value })}
                  >
                    <option value="">{t("mer.productSeo.rootCategory")}</option>
                    {flat.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              )}
              <FormGroup>
                <Label>{t("mer.productSeo.description")}</Label>
                <Input
                  type="textarea"
                  rows={2}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                />
              </FormGroup>
              <div className="d-flex gap-1">
                <Button color="primary" disabled={busy} onClick={() => void submit()}>
                  {editingId ? t("mer.productSeo.saveChanges") : t("mer.productSeo.createCategory")}
                </Button>
                {editingId && (
                  <Button
                    color="secondary"
                    outline
                    onClick={() => {
                      setEditingId(null);
                      setForm({ slug: "", name: "", parentId: "", description: "" });
                    }}
                  >
                    
                    {t("mer.productSeo.cancelEditing")}
                  </Button>
                )}
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const TagsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(productSeoOrgId);
  const [page, setPage] = useState<PageResult<SeoTag> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [overview, setOverview] = useState<TagOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ slug: "", name: "", description: "" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listTags(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.common.storefrontTags")}</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>{t("mer.productSeo.tag")}</th>
                          <th>{t("mer.productSeo.slug")}</th>
                          <th style={{ width: 220 }}>{t("mer.productSeo.action")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(entry => (
                          <tr key={entry.id}>
                            <td className="fw-medium">{entry.name}</td>
                            <td className="font-monospace fs-12">{entry.slug}</td>
                            <td>
                              <div className="d-flex gap-1">
                                <Button
                                  size="sm"
                                  color="info"
                                  outline
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      setOverview(await getTagOverview(orgId!, entry.id));
                                    } catch (e) {
                                      setError(errText(e));
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                >
                                  
                                  {t("mer.productSeo.overview")}
                                </Button>
                                <Button
                                  size="sm"
                                  color="primary"
                                  outline
                                  disabled={busy}
                                  onClick={() => {
                                    setEditingId(entry.id);
                                    setForm({
                                      slug: entry.slug,
                                      name: entry.name,
                                      description: entry.description ?? "",
                                    });
                                  }}
                                >
                                  
                                  {t("mer.productSeo.edit")}
                                </Button>
                                <Button
                                  size="sm"
                                  color="danger"
                                  outline
                                  disabled={busy}
                                  onClick={() =>
                                    void act(
                                      () => deleteTag(orgId!, entry.id),
                                      t("mer.productSeo.deletedTagValue", { v0: entry.name })
                                    )
                                  }
                                >
                                  
                                  {t("mer.productSeo.delete")}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={3} className="text-muted">
                              
                              {t("mer.productSeo.noTagsYet")}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
              {overview && (
                <Alert color={overview.indexable ? "success" : "warning"} className="mt-3 py-2">
                  Tag <strong>{overview.tag.name}</strong>:{" "}
                  {overview.publishedProductCount}  {t("mer.productSeo.publishedProducts")}{" "}
                  {overview.indexable
                    ? t("mer.productSeo.meetsTheIndexThreshold3ProductsThe")
                    : t("mer.productSeo.belowTheIndexThresholdNeeds3Products")}
                </Alert>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{editingId ? t("mer.productSeo.editTag") : t("mer.productSeo.createTag")}</h5>
              <FormGroup>
                <Label>{t("mer.productSeo.tagName")}</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.slug")}</Label>
                <Input
                  value={form.slug}
                  disabled={!!editingId}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.description")}</Label>
                <Input
                  type="textarea"
                  rows={2}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                />
              </FormGroup>
              <div className="d-flex gap-1">
                <Button
                  color="primary"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () =>
                        editingId
                          ? updateTag(orgId!, editingId, {
                              name: form.name,
                              description: form.description || undefined,
                            })
                          : createTag(orgId!, {
                              slug: form.slug,
                              name: form.name,
                              description: form.description || undefined,
                            }).then(() => undefined),
                      editingId ? t("mer.productSeo.tagUpdated") : t("mer.productSeo.tagCreated")
                    )
                  }
                >
                  {editingId ? t("mer.productSeo.saveChanges") : t("mer.productSeo.createTag")}
                </Button>
                {editingId && (
                  <Button
                    color="secondary"
                    outline
                    onClick={() => {
                      setEditingId(null);
                      setForm({ slug: "", name: "", description: "" });
                    }}
                  >
                    
                    {t("mer.productSeo.cancelEditing")}
                  </Button>
                )}
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const StorefrontsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(productSeoOrgId);
  const [storefronts, setStorefronts] = useState<StorefrontConfig[] | null>(null);
  const [detail, setDetail] = useState<StorefrontConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    slug: "",
    name: "",
    baseUrl: "",
    defaultLocale: "vi",
    locales: "vi, en",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setStorefronts(await listStorefronts(orgId));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.productSeo.configuredStorefronts")}</h5>
              {!storefronts ? (
                <Spinner size="sm" />
              ) : (
                <div className="table-responsive">
                  <Table className="align-middle mb-0" hover>
                    <thead>
                      <tr>
                        <th>{t("mer.productSeo.slug")}</th>
                        <th>{t("mer.productSeo.name")}</th>
                        <th>{t("mer.common.baseUrl")}</th>
                        <th>{t("mer.productSeo.language")}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {storefronts.map(s => (
                        <tr key={s.slug}>
                          <td className="fw-medium font-monospace">{s.slug}</td>
                          <td>{s.name}</td>
                          <td className="fs-12">{s.baseUrl}</td>
                          <td>
                            {s.defaultLocale}  {t("mer.productSeo.default")} {s.locales.join(", ")}
                          </td>
                          <td>
                            <Button
                              size="sm"
                              color="info"
                              outline
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  setDetail(await getStorefront(orgId!, s.slug));
                                } catch (e) {
                                  setError(errText(e));
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              
                              {t("mer.productSeo.details")}
                            </Button>
                          </td>
                        </tr>
                      ))}
                      {storefronts.length === 0 && (
                        <tr>
                          <td colSpan={5} className="text-muted">
                            
                            {t("mer.productSeo.noStorefrontsYet")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              )}
              {detail && (
                <div className="border rounded p-3 mt-3 fs-13">
                  <strong>{detail.name}</strong> — {detail.baseUrl}
                  <div className="text-muted">
                    
                    {t("mer.productSeo.publicApi")} {detail.publicApiUrl ?? t("mer.productSeo.sharedBaseUrl")}  {t("mer.productSeo.defaultLanguage")} {detail.defaultLocale}  {t("mer.productSeo.supported")}{" "}
                    {detail.locales.join(", ")}  {t("mer.productSeo.hreflangIsGeneratedFromThisList")}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.productSeo.createStorefront")}</h5>
              <FormGroup>
                <Label>{t("mer.common.storefrontSlug")}</Label>
                <Input
                  value={form.slug}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                  placeholder="vd: cua-hang-chinh"
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.displayName")}</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.common.baseUrl")}</Label>
                <Input
                  value={form.baseUrl}
                  onChange={e => setForm({ ...form, baseUrl: e.target.value })}
                  placeholder="https://mercms.shop"
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.productSeo.defaultLanguageafac")}</Label>
                    <Input
                      value={form.defaultLocale}
                      onChange={e => setForm({ ...form, defaultLocale: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>{t("mer.productSeo.supportedLanguagesCommaSeparated")}</Label>
                    <Input
                      value={form.locales}
                      onChange={e => setForm({ ...form, locales: e.target.value })}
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
                    await createStorefront(orgId!, {
                      slug: form.slug,
                      name: form.name,
                      baseUrl: form.baseUrl,
                      defaultLocale: form.defaultLocale,
                      locales: form.locales
                        .split(",")
                        .map(l => l.trim())
                        .filter(Boolean),
                    });
                    setSuccess(t("mer.productSeo.storefrontCreated"));
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                
                {t("mer.productSeo.createStorefront")}
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                
                {t("mer.productSeo.theStoreCodeIsTheKeyOf")}
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const RawBlock = ({ response }: { response: PublicResponse }) => (
  <React.Fragment>
    <p className="fs-12 text-muted mb-1">
      HTTP {response.status} · {response.contentType || t("mer.productSeo.unknownContentType")} ·{" "}
      {response.text.length}  {t("mer.productSeo.characters")}
    </p>
    <pre
      className="bg-light p-2 fs-11"
      style={{ maxHeight: 320, overflow: "auto", whiteSpace: "pre-wrap" }}
    >
      {response.text.slice(0, 4000)}
      {response.text.length > 4000 ? t("mer.productSeo.truncated") : ""}
    </pre>
  </React.Fragment>
);

const MetadataBlock = ({
  page,
}: {
  page: {
    metadata: PublicProductPage["metadata"];
    breadcrumbs?: { name: string; url: string }[];
    hreflang?: { locale: string; url: string }[];
  };
}) => (
  <div className="fs-13">
    <p className="mb-1">
      <strong>Title:</strong> {page.metadata.title}
    </p>
    {page.metadata.description && (
      <p className="mb-1">
        <strong>Description:</strong> {page.metadata.description}
      </p>
    )}
    <p className="mb-1">
      <strong>Canonical:</strong>{" "}
      <span className="font-monospace fs-12">{page.metadata.canonicalUrl}</span>
    </p>
    <p className="mb-1">
      <strong>Robots:</strong> {page.metadata.robots}
    </p>
    {page.breadcrumbs && page.breadcrumbs.length > 0 && (
      <p className="mb-1">
        <strong>Breadcrumb:</strong>{" "}
        {page.breadcrumbs.map(b => b.name).join(" › ")}
      </p>
    )}
    {page.hreflang && page.hreflang.length > 0 && (
      <p className="mb-0">
        <strong>Hreflang:</strong>{" "}
        {page.hreflang.map(h => h.locale).join(", ")}
      </p>
    )}
  </div>
);


const BrandsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(productSeoOrgId);
  const [brands, setBrands] = useState<BrandLanding[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    brand: "",
    slug: "",
    logoUrl: "",
    intro: "",
    seoTitle: "",
    seoDescription: "",
    featured: "",
    status: "draft" as BrandLanding["status"],
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setBrands(await listBrandLandings(orgId));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const edit = (b: BrandLanding) => {
    setWarnings([]);
    setForm({
      brand: b.brand,
      slug: b.slug,
      logoUrl: b.logoUrl ?? "",
      intro: b.intro,
      seoTitle: b.seoTitle ?? "",
      seoDescription: b.seoDescription ?? "",
      featured: b.featuredProductIds.join(", "),
      status: b.status,
    });
  };

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      {warnings.length > 0 && (
        <Alert color="warning" className="py-2">
          <strong>{t("mer.productSeo.backendWarnings")}</strong>
          <ul className="mb-0 mt-1">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Alert>
      )}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.productSeo.brandPagesLanding")}</h5>
              {!brands ? (
                <Spinner size="sm" />
              ) : (
                <div className="table-responsive">
                  <Table className="align-middle mb-0" hover>
                    <thead>
                      <tr>
                        <th>{t("mer.productSeo.branding")}</th>
                        <th>{t("mer.productSeo.slug")}</th>
                        <th>{t("mer.productSeo.seoTitle")}</th>
                        <th>{t("mer.productSeo.status")}</th>
                        <th style={{ width: 90 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {brands.map(b => (
                        <tr key={b.id}>
                          <td>
                            <span className="fw-medium">{b.brand}</span>
                            <div className="text-muted fs-11">
                              {b.featuredProductIds.length}  {t("mer.productSeo.featuredProductsUpdated")} {fmtTime(b.updatedAt)}
                            </div>
                          </td>
                          <td className="font-monospace fs-12">{b.slug}</td>
                          <td className="fs-12">
                            {b.seoTitle ?? (
                              <span className="text-muted">
                                
                                {t("mer.productSeo.default55f9")} {b.brand}  {t("mer.productSeo.genuine")}
                              </span>
                            )}
                          </td>
                          <td>
                            <Badge
                              color={b.status === "published" ? "success" : "secondary"}
                            >
                              {b.status === "published" ? t("mer.productSeo.published") : t("mer.productSeo.draft")}
                            </Badge>
                          </td>
                          <td>
                            <Button
                              size="sm"
                              color="primary"
                              outline
                              disabled={busy}
                              onClick={() => edit(b)}
                            >
                              
                              {t("mer.productSeo.edit")}
                            </Button>
                          </td>
                        </tr>
                      ))}
                      {brands.length === 0 && (
                        <tr>
                          <td colSpan={5} className="text-muted">
                            
                            {t("mer.productSeo.noBrandPagesYet")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                
                {t("mer.productSeo.brandPagesLiveAt")}{" "}
                <span className="font-monospace">/brands/&lt;slug&gt;</span>  {t("mer.productSeo.withTheirOwnTitleTemplateGenuineBrand")}
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.productSeo.createUpdateBrandPage")}</h5>
              <FormGroup>
                <Label>{t("mer.productSeo.brandNameMatchesTheProductBrandField")}</Label>
                <Input
                  value={form.brand}
                  onChange={e => setForm({ ...form, brand: e.target.value })}
                  placeholder="vd: Xiaomi"
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.slugEmptyDerivedFromTheBrandName")}</Label>
                <Input
                  value={form.slug}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                  placeholder="vd: xiaomi"
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.common.logoUrl")}</Label>
                <Input
                  value={form.logoUrl}
                  onChange={e => setForm({ ...form, logoUrl: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.brandIntroduction")}</Label>
                <Input
                  type="textarea"
                  rows={3}
                  value={form.intro}
                  onChange={e => setForm({ ...form, intro: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.seoTitle")}</Label>
                <Input
                  value={form.seoTitle}
                  onChange={e => setForm({ ...form, seoTitle: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.seoDescription")}</Label>
                <Input
                  type="textarea"
                  rows={2}
                  value={form.seoDescription}
                  onChange={e => setForm({ ...form, seoDescription: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.featuredProductIdsCommaSeparated")}</Label>
                <Input
                  value={form.featured}
                  onChange={e => setForm({ ...form, featured: e.target.value })}
                  placeholder={t("mer.productSeo.idsOfPublishedProducts")}
                />
              </FormGroup>
              <FormGroup>
                <Label>{t("mer.productSeo.status")}</Label>
                <Input
                  type="select"
                  value={form.status}
                  onChange={e =>
                    setForm({
                      ...form,
                      status: e.target.value as BrandLanding["status"],
                    })
                  }
                >
                  <option value="draft">{t("mer.productSeo.draft")}</option>
                  <option value="published">{t("mer.productSeo.published")}</option>
                </Input>
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setSuccess(null);
                  setWarnings([]);
                  try {
                    const res = await upsertBrandLanding(orgId!, {
                      brand: form.brand,
                      slug: form.slug || undefined,
                      logoUrl: form.logoUrl || undefined,
                      intro: form.intro,
                      seoTitle: form.seoTitle || undefined,
                      seoDescription: form.seoDescription || undefined,
                      featuredProductIds: form.featured
                        .split(",")
                        .map(x => x.trim())
                        .filter(Boolean),
                      status: form.status,
                    });
                    setWarnings(res.warnings);
                    setSuccess(
                      t("mer.productSeo.brandPageSavedValueValue", { v0: res.landing.brand, v1: res.landing.slug })
                    );
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                
                {t("mer.productSeo.saveBrandPage")}
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const TradeInView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(productSeoOrgId);
  const [loaded, setLoaded] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    intro: "",
    ctaPath: "/trade-in",
    usedCategoryPath: "",
    status: "draft" as TradeInLandingConfig["status"],
  });
  const [rows, setRows] = useState<
    { modelLine: string; referencePrice: string; currency: string }[]
  >([]);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const cfg = await getTradeInConfig(orgId);
      setConfigured(!!cfg);
      if (cfg) {
        setForm({
          title: cfg.title,
          description: cfg.description,
          intro: cfg.intro,
          ctaPath: cfg.ctaPath,
          usedCategoryPath: cfg.usedCategoryPath ?? "",
          status: cfg.status,
        });
        setRows(
          cfg.priceRows.map(r => ({
            modelLine: r.modelLine,
            referencePrice: String(r.referencePrice),
            currency: r.currency,
          }))
        );
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoaded(true);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      {!loaded ? (
        <Spinner size="sm" />
      ) : (
        <Row>
          <Col xl={7}>
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">{t("mer.productSeo.tradeInPageLanding")}</h5>
                {!configured && (
                  <Alert color="warning" className="py-2">
                    
                    {t("mer.productSeo.theTenantHasNotConfiguredATrade")}{" "}
                    <span className="font-monospace">/trade-in</span>  {t("mer.productSeo.returns404FillInTheFormAnd")}
                  </Alert>
                )}
                <FormGroup>
                  <Label>{t("mer.productSeo.pageTitle")}</Label>
                  <Input
                    value={form.title}
                    onChange={e => setForm({ ...form, title: e.target.value })}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.productSeo.descriptionMetaDescription")}</Label>
                  <Input
                    type="textarea"
                    rows={2}
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>{t("mer.productSeo.serviceIntroduction")}</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    value={form.intro}
                    onChange={e => setForm({ ...form, intro: e.target.value })}
                  />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>{t("mer.productSeo.ctaPathTradeInFlow")}</Label>
                      <Input
                        value={form.ctaPath}
                        onChange={e => setForm({ ...form, ctaPath: e.target.value })}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>{t("mer.productSeo.usedDeviceCategoryPath")}</Label>
                      <Input
                        value={form.usedCategoryPath}
                        onChange={e =>
                          setForm({ ...form, usedCategoryPath: e.target.value })
                        }
                        placeholder="vd: /categories/dien-thoai-cu"
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>{t("mer.productSeo.status")}</Label>
                  <Input
                    type="select"
                    value={form.status}
                    onChange={e =>
                      setForm({
                        ...form,
                        status: e.target.value as TradeInLandingConfig["status"],
                      })
                    }
                  >
                    <option value="draft">{t("mer.productSeo.draft")}</option>
                    <option value="published">{t("mer.productSeo.published")}</option>
                  </Input>
                </FormGroup>
                <Button
                  color="primary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    setSuccess(null);
                    try {
                      await upsertTradeInConfig(orgId!, {
                        title: form.title,
                        description: form.description,
                        intro: form.intro,
                        ctaPath: form.ctaPath || undefined,
                        usedCategoryPath: form.usedCategoryPath || undefined,
                        priceRows: rows
                          .filter(r => r.modelLine.trim())
                          .map(r => ({
                            modelLine: r.modelLine.trim(),
                            referencePrice: Number(r.referencePrice),
                            currency: r.currency || "VND",
                          })),
                        status: form.status,
                      });
                      setSuccess(t("mer.productSeo.tradeInPageConfigurationSaved"));
                      await load();
                    } catch (e) {
                      setError(errText(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  
                  {t("mer.productSeo.saveConfiguration")}
                </Button>
                <p className="text-muted fs-12 mt-3 mb-0">
                  
                  {t("mer.productSeo.tradeInRatesByConditionArePublished")}
                </p>
              </CardBody>
            </Card>
          </Col>
          <Col xl={5}>
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">{t("mer.productSeo.referencePriceTable")}</h5>
                <div className="table-responsive">
                  <Table className="align-middle mb-0">
                    <thead>
                      <tr>
                        <th>{t("mer.productSeo.deviceModel")}</th>
                        <th>{t("mer.productSeo.referencePrice")}</th>
                        <th>{t("mer.productSeo.currency")}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i}>
                          <td>
                            <Input
                              bsSize="sm"
                              value={r.modelLine}
                              onChange={e =>
                                setRows(
                                  rows.map((x, j) =>
                                    j === i ? { ...x, modelLine: e.target.value } : x
                                  )
                                )
                              }
                              placeholder="vd: iPhone 15"
                            />
                          </td>
                          <td>
                            <Input
                              bsSize="sm"
                              type="number"
                              value={r.referencePrice}
                              onChange={e =>
                                setRows(
                                  rows.map((x, j) =>
                                    j === i
                                      ? { ...x, referencePrice: e.target.value }
                                      : x
                                  )
                                )
                              }
                            />
                          </td>
                          <td>
                            <Input
                              bsSize="sm"
                              value={r.currency}
                              onChange={e =>
                                setRows(
                                  rows.map((x, j) =>
                                    j === i ? { ...x, currency: e.target.value } : x
                                  )
                                )
                              }
                            />
                          </td>
                          <td>
                            <Button
                              size="sm"
                              color="danger"
                              outline
                              onClick={() => setRows(rows.filter((_, j) => j !== i))}
                            >
                              
                              {t("mer.productSeo.delete")}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
                <Button
                  size="sm"
                  color="secondary"
                  outline
                  className="mt-2"
                  onClick={() =>
                    setRows([
                      ...rows,
                      { modelLine: "", referencePrice: "", currency: "VND" },
                    ])
                  }
                >
                  
                  {t("mer.productSeo.addDeviceModel")}
                </Button>
                {rows.some(r => Number(r.referencePrice) > 0) && (
                  <div className="mt-3 fs-12">
                    <strong>{t("mer.productSeo.previewTradeInPricesByGrade")}</strong>  {t("mer.productSeo.calculatedInTheBrowserFromRateA")} {TRADE_IN_GRADE_FACTORS.A} · B{" "}
                    {TRADE_IN_GRADE_FACTORS.B} · C {TRADE_IN_GRADE_FACTORS.C} · D{" "}
                    {TRADE_IN_GRADE_FACTORS.D}):
                    <ul className="mb-0 mt-1">
                      {rows
                        .filter(r => r.modelLine.trim() && Number(r.referencePrice) > 0)
                        .map((r, i) => (
                          <li key={i}>
                            {r.modelLine}:{" "}
                            {Object.entries(TRADE_IN_GRADE_FACTORS)
                              .map(
                                ([g, f]) =>
                                  `${g} ${fmtVnd(roundTo(Number(r.referencePrice) * f))}`
                              )
                              .join(" · ")}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </CardBody>
            </Card>
          </Col>
        </Row>
      )}
    </React.Fragment>
  );
};

const PublicSurfaceView = () => {
  const { t } = useTranslation();
  const [storefront, setStorefront] = useState("cua-hang-chinh");
  const [slug, setSlug] = useState("dien-thoai-xiaomi-14");
  const [kind, setKind] = useState<
    "product" | "category" | "tag" | "brand" | "tradein"
  >("product");
  const [brandPage, setBrandPage] = useState<PublicBrandPage | null>(null);
  const [brandStatus, setBrandStatus] = useState<number | null>(null);
  const [tradeInPage, setTradeInPage] = useState<PublicTradeInPage | null>(null);
  const [tradeInStatus, setTradeInStatus] = useState<number | null>(null);
  const [pageResult, setPageResult] = useState<{
    status: number;
    page?: PublicProductPage | PublicListingPage;
    redirect?: { status: number; to: string };
    raw: string;
  } | null>(null);
  const [sitemap, setSitemap] = useState<PublicResponse | null>(null);
  const [sitemapFile, setSitemapFile] = useState("");
  const [sitemapFileRes, setSitemapFileRes] = useState<PublicResponse | null>(null);
  const [robots, setRobots] = useState<PublicResponse | null>(null);
  const [feed, setFeed] = useState<PublicResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const feedItemCount = feed
    ? (feed.text.match(/<item>/g) ?? []).length
    : 0;

  return (
    <React.Fragment>
      {error && <ErrorNotice error={error} />}
      <Alert color="info">
        
        {t("mer.productSeo.thisIsThe")} <strong>{t("mer.productSeo.public")}</strong>  {t("mer.productSeo.surfaceThatGoogleAndCustomersActuallyReceive")}
      </Alert>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.productSeo.checkPublicPageMetadataJsonLd")}</h5>
          <Row className="align-items-end">
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.productSeo.storefront")}</Label>
                <Input
                  value={storefront}
                  onChange={e => setStorefront(e.target.value)}
                />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.productSeo.pageType")}</Label>
                <Input
                  type="select"
                  value={kind}
                  onChange={e => setKind(e.target.value as typeof kind)}
                >
                  <option value="product">{t("mer.productSeo.product")}</option>
                  <option value="category">{t("mer.productSeo.category")}</option>
                  <option value="tag">{t("mer.productSeo.tag")}</option>
                  <option value="brand">{t("mer.productSeo.branding")}</option>
                  <option value="tradein">{t("mer.productSeo.tradeInNoSlugNeeded")}</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>{t("mer.productSeo.slug")}</Label>
                <Input
                  value={slug}
                  disabled={kind === "tradein"}
                  onChange={e => setSlug(e.target.value)}
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <Button
                color="primary"
                disabled={busy}
                className="mb-3"
                onClick={() =>
                  void run(async () => {
                    setBrandPage(null);
                    setBrandStatus(null);
                    setTradeInPage(null);
                    setTradeInStatus(null);
                    if (kind === "brand") {
                      const res = await fetchPublicBrandPage(storefront, slug);
                      setPageResult(null);
                      setBrandStatus(res.status);
                      setBrandPage(res.page ?? null);
                      return;
                    }
                    if (kind === "tradein") {
                      const res = await fetchPublicTradeInPage(storefront);
                      setPageResult(null);
                      setTradeInStatus(res.status);
                      setTradeInPage(res.page ?? null);
                      return;
                    }
                    const res =
                      kind === "product"
                        ? await fetchPublicProductPage(storefront, slug)
                        : kind === "category"
                          ? await fetchPublicCategoryPage(storefront, slug)
                          : await fetchPublicTagPage(storefront, slug);
                    setPageResult(res);
                  })
                }
              >
                
                {t("mer.productSeo.validate")}
              </Button>
            </Col>
          </Row>
          {pageResult && (
            <React.Fragment>
              {pageResult.redirect ? (
                <Alert color="warning" className="py-2">
                  
                  {t("mer.productSeo.thisSlugReturnsARedirect")} {pageResult.redirect.status} →{" "}
                  <span className="font-monospace">{pageResult.redirect.to}</span>{" "}
                  
                  {t("mer.productSeo.theOldSlugWasRenamedThe301")}
                </Alert>
              ) : pageResult.page ? (
                <React.Fragment>
                  <MetadataBlock page={pageResult.page} />
                  {kind === "product" &&
                    (pageResult.page as PublicProductPage).jsonLd?.length > 0 && (
                      <React.Fragment>
                        <h6 className="mt-3">
                          JSON-LD ({(pageResult.page as PublicProductPage).jsonLd.length}{" "}
                          
                          {t("mer.productSeo.blocks")}
                        </h6>
                        <div
                          className="border rounded p-3 bg-light"
                          style={{ maxHeight: 420, overflow: "auto" }}
                        >
                          <ReadableValue
                            value={(pageResult.page as PublicProductPage).jsonLd}
                          />
                        </div>
                      </React.Fragment>
                    )}
                </React.Fragment>
              ) : (
                <Alert color="danger" className="py-2">
                  HTTP {pageResult.status}  {t("mer.productSeo.couldNotFetchThePageSlugDoes")}
                </Alert>
              )}
            </React.Fragment>
          )}
          {kind === "brand" &&
            (brandPage ? (
              <React.Fragment>
                <MetadataBlock page={brandPage} />
                <p className="fs-13 mt-2 mb-1">
                  
                  {t("mer.productSeo.brandPage")} <strong>{brandPage.landing.brand}</strong>:{" "}
                  {brandPage.products.length}  {t("mer.productSeo.publishedProducts8204")}{" "}
                  {brandPage.featuredProducts.length}  {t("mer.productSeo.featuredProducts")}{" "}
                  {brandPage.relatedCategories.length}  {t("mer.productSeo.relatedCategories")}
                </p>
                {brandPage.jsonLd?.length > 0 && (
                  <React.Fragment>
                    <h6 className="mt-3">JSON-LD ({brandPage.jsonLd.length}  {t("mer.productSeo.blocks")}</h6>
                    <div
                      className="border rounded p-3 bg-light"
                      style={{ maxHeight: 420, overflow: "auto" }}
                    >
                      <ReadableValue value={brandPage.jsonLd} />
                    </div>
                  </React.Fragment>
                )}
              </React.Fragment>
            ) : brandStatus !== null ? (
              <Alert color="danger" className="py-2">
                HTTP {brandStatus}  {t("mer.productSeo.couldNotFetchTheBrandPageSlug")}
              </Alert>
            ) : null)}
          {kind === "tradein" &&
            (tradeInPage ? (
              <React.Fragment>
                <MetadataBlock page={tradeInPage} />
                <p className="fs-13 mt-2 mb-1">
                  CTA:{" "}
                  <span className="font-monospace">{tradeInPage.cta.url}</span>
                  {tradeInPage.usedCategoryUrl &&
                    t("mer.productSeo.usedDeviceCategoryValue", { v0: tradeInPage.usedCategoryUrl })}
                </p>
                <div className="table-responsive mt-2">
                  <Table responsive className="align-middle mb-0" hover size="sm">
                    <thead>
                      <tr>
                        <th>{t("mer.productSeo.deviceModel")}</th>
                        <th>{t("mer.productSeo.referencePrice")}</th>
                        <th>A</th>
                        <th>B</th>
                        <th>C</th>
                        <th>D</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tradeInPage.priceTable.map((row, i) => (
                        <tr key={i}>
                          <td className="fw-medium">{row.modelLine}</td>
                          <td>{row.referencePrice}</td>
                          <td>{row.byGrade.A}</td>
                          <td>{row.byGrade.B}</td>
                          <td>{row.byGrade.C}</td>
                          <td>{row.byGrade.D}</td>
                        </tr>
                      ))}
                      {tradeInPage.priceTable.length === 0 && (
                        <tr>
                          <td colSpan={6} className="text-muted">
                            
                            {t("mer.productSeo.noPriceRowsInTheConfigurationYet")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
                {tradeInPage.jsonLd?.length > 0 && (
                  <React.Fragment>
                    <h6 className="mt-3">
                      JSON-LD ({tradeInPage.jsonLd.length}  {t("mer.productSeo.blocks")}
                    </h6>
                    <div
                      className="border rounded p-3 bg-light"
                      style={{ maxHeight: 420, overflow: "auto" }}
                    >
                      <ReadableValue value={tradeInPage.jsonLd} />
                    </div>
                  </React.Fragment>
                )}
              </React.Fragment>
            ) : tradeInStatus !== null ? (
              <Alert color="danger" className="py-2">
                HTTP {tradeInStatus}  {t("mer.productSeo.theTradeInPageIsNotConfigured")}
              </Alert>
            ) : null)}
        </CardBody>
      </Card>
      <Row>
        <Col xl={6}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">{t("mer.productSeo.sitemap")}</h5>
                <Button
                  size="sm"
                  color="primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => setSitemap(await fetchSitemapIndex(storefront)))
                  }
                >
                  
                  {t("mer.productSeo.loadSitemapIndex")}
                </Button>
              </div>
              {sitemap && <RawBlock response={sitemap} />}
              <div className="d-flex gap-2 mt-2">
                <Input
                  placeholder={t("mer.productSeo.childFileNameEGSitemapProducts")}
                  value={sitemapFile}
                  onChange={e => setSitemapFile(e.target.value)}
                />
                <Button
                  size="sm"
                  color="secondary"
                  disabled={busy || !sitemapFile}
                  onClick={() =>
                    void run(async () =>
                      setSitemapFileRes(await fetchSitemapFile(storefront, sitemapFile))
                    )
                  }
                >
                  
                  {t("mer.productSeo.loadFile")}
                </Button>
              </div>
              {sitemapFileRes && (
                <div className="mt-2">
                  <RawBlock response={sitemapFileRes} />
                </div>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">robots.txt</h5>
                <Button
                  size="sm"
                  color="primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => setRobots(await fetchRobots(storefront)))
                  }
                >
                  
                  {t("mer.productSeo.loadRobotsTxt")}
                </Button>
              </div>
              {robots && <RawBlock response={robots} />}
            </CardBody>
          </Card>
        </Col>
        <Col xl={6}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">
                  Google Merchant feed
                </h5>
                <Button
                  size="sm"
                  color="primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => setFeed(await fetchMerchantFeed(storefront)))
                  }
                >
                  
                  {t("mer.productSeo.loadFeed")}
                </Button>
              </div>
              {feed && (
                <React.Fragment>
                  <Alert color={feed.status === 200 ? "success" : "danger"} className="py-2">
                    HTTP {feed.status}  {t("mer.productSeo.feedContains")} <strong>{feedItemCount}</strong>{" "}
                    
                    {t("mer.productSeo.productsItemProductsMissingGtinPriceStock")}
                  </Alert>
                  <RawBlock response={feed} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const ProductSeoSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    products: t("mer.productSeo.storefrontProductsSlugs"),
    audit: t("mer.productSeo.seoCheckAudit"),
    categories: t("mer.productSeo.storefrontCategories"),
    tags: t("mer.common.storefrontTags"),
    storefronts: t("mer.productSeo.storefrontConfiguration"),
    brands: t("mer.productSeo.brandPagesLanding"),
    "trade-in": t("mer.productSeo.tradeInPageLanding"),
    root: t("mer.productSeo.publicStorefrontSitemapFeedJsonLd"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.productSeo.productSeo")}
          pageTitle={t("mer.productSeo.commerceProductSeo")}
        />
        {section === "products" && <ProductsView />}
        {section === "audit" && <AuditView />}
        {section === "categories" && <CategoriesView />}
        {section === "tags" && <TagsView />}
        {section === "storefronts" && <StorefrontsView />}
        {section === "brands" && <BrandsView />}
        {section === "trade-in" && <TradeInView />}
        {section === "root" && <PublicSurfaceView />}
      </div>
    </div>
  );
};

export default ProductSeoSection;
