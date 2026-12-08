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
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  createCategory,
  createStorefront,
  createTag,
  deleteCategory,
  deleteTag,
  fetchMerchantFeed,
  fetchPublicCategoryPage,
  fetchPublicProductPage,
  fetchPublicTagPage,
  fetchRobots,
  fetchSitemapFile,
  fetchSitemapIndex,
  getCategoryTree,
  getSeoAudit,
  getStorefront,
  getTagOverview,
  listPublishedProducts,
  listStorefronts,
  listTags,
  productSeoOrgId,
  publishProduct,
  unpublishProduct,
  updateCategory,
  updateProductSlug,
  updateTag,
  type CategoryTreeNode,
  type PublicListingPage,
  type PublicProductPage,
  type PublicResponse,
  type PublishedProduct,
  type SeoAuditReport,
  type SeoTag,
  type StorefrontConfig,
  type TagOverview,
} from "@/lib/mer/productSeo";

// ─────────────────────────────────────────────────────────────────────────────
// product-seo admin screens (frontend Phase 5 — completes FE-06).
// Submenus: products / audit / categories / tags / storefronts / root.
// "root" is the PUBLIC storefront surface (sitemap, robots, merchant
// feed, live page metadata + JSON-LD) — inspected over the real
// public endpoints, because the backend deliberately exposes no
// admin copies of them.
// ─────────────────────────────────────────────────────────────────────────────

const ProductsView = () => {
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
      <MockNotice />
      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">
                  Sản phẩm trên storefront (SEO)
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
                  <option value="">Mọi trạng thái</option>
                  <option value="published">Đã xuất bản</option>
                  <option value="draft">Nháp</option>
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
                          <th>Sản phẩm</th>
                          <th>Slug (URL)</th>
                          <th>Giá / tồn</th>
                          <th>SEO</th>
                          <th>Trạng thái</th>
                          <th style={{ width: 210 }}>Thao tác</th>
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
                                      `Đã đổi slug — URL cũ được 301 redirect sang URL mới.`
                                    )
                                  }
                                >
                                  Lưu
                                </Button>
                              </div>
                            </td>
                            <td>
                              {fmtVnd(p.price.amount)}
                              <div className="text-muted fs-11">{p.availability}</div>
                            </td>
                            <td className="fs-12">
                              {p.seoTitle ? (
                                <span title={p.seoTitle}>Có title riêng</span>
                              ) : (
                                <span className="text-warning">Thiếu SEO title</span>
                              )}
                              <div className="text-muted fs-11">
                                {p.images.length} ảnh
                                {p.images.length > 0 && !p.images[0].alt
                                  ? " · thiếu alt"
                                  : ""}
                              </div>
                            </td>
                            <td>
                              <Badge
                                color={p.status === "published" ? "success" : "secondary"}
                              >
                                {p.status === "published" ? "Đã xuất bản" : "Nháp"}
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
                                      `Đã gỡ xuất bản ${p.name} (về nháp).`
                                    )
                                  }
                                >
                                  Gỡ xuất bản
                                </Button>
                              ) : (
                                <span className="text-muted fs-12">
                                  Xuất bản qua form bên phải khi tạo mới, hoặc API
                                  publish với dữ liệu đầy đủ.
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có sản phẩm storefront nào.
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
                Đổi slug: backend tự ghi redirect 301 từ slug cũ và kiểm tra
                trùng lặp — slug đã dùng sẽ bị từ chối. JSON-LD (Product +
                Breadcrumb), sitemap và merchant feed được sinh từ chính dữ
                liệu này; xem bản thật ở mục &quot;Storefront công khai&quot;.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Xuất bản sản phẩm từ catalog</h5>
              <FormGroup>
                <Label>ID sản phẩm catalog</Label>
                <Input
                  value={form.catalogProductId}
                  onChange={e => setForm({ ...form, catalogProductId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Tên hiển thị</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Slug</Label>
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
                    <Label>Giá (VNĐ)</Label>
                    <Input
                      type="number"
                      value={form.price}
                      onChange={e => setForm({ ...form, price: e.target.value })}
                    />
                  </FormGroup>
                </Col>
              </Row>
              <FormGroup>
                <Label>SEO title</Label>
                <Input
                  value={form.seoTitle}
                  onChange={e => setForm({ ...form, seoTitle: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>SEO description</Label>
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
                    <Label>Thương hiệu</Label>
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
                    "Đã xuất bản sản phẩm lên storefront."
                  )
                }
              >
                Xuất bản
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AuditView = () => {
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
      <MockNotice />
      {error && <ErrorNotice message={error} />}
      <Card>
        <CardBody>
          <div className="d-flex align-items-center gap-2 mb-3">
            <h5 className="card-title mb-0 flex-grow-1">Kiểm tra SEO (audit)</h5>
            <Button size="sm" color="primary" disabled={busy} onClick={() => void load()}>
              Chạy lại audit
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
                      Điểm SEO · kiểm tra lúc {fmtTime(report.checkedAt)}
                    </div>
                  </div>
                </Col>
                <Col md={9}>
                  <p className="fs-13 mb-1">
                    Lỗi (error):{" "}
                    <strong>
                      {report.issues.filter(i => i.severity === "error").length}
                    </strong>{" "}
                    · Cảnh báo (warning):{" "}
                    <strong>
                      {report.issues.filter(i => i.severity === "warning").length}
                    </strong>
                  </p>
                  <p className="text-muted fs-12 mb-0">
                    Audit quét toàn bộ sản phẩm/danh mục/tag đã xuất bản: thiếu
                    SEO title/description, ảnh không alt, slug trùng, tag chưa đủ
                    ngưỡng index… Khắc phục ở các mục Sản phẩm / Danh mục / Tags.
                  </p>
                </Col>
              </Row>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead>
                    <tr>
                      <th>Mức độ</th>
                      <th>Mã vấn đề</th>
                      <th>Đối tượng</th>
                      <th>Nội dung</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.issues.map((issue, i) => (
                      <tr key={i}>
                        <td>
                          <Badge color={issue.severity === "error" ? "danger" : "warning"}>
                            {issue.severity === "error" ? "Lỗi" : "Cảnh báo"}
                          </Badge>
                        </td>
                        <td className="font-monospace fs-12">{issue.code}</td>
                        <td>
                          {issue.entityType}
                          {issue.entityId && (
                            <div className="text-muted fs-11">
                              {issue.entityId.slice(0, 8)}…
                            </div>
                          )}
                        </td>
                        <td>{issue.message}</td>
                      </tr>
                    ))}
                    {report.issues.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-success">
                          Không có vấn đề SEO nào — mọi thực thể đã đạt chuẩn.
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
                Sửa
              </Button>
              <Button
                size="sm"
                color="danger"
                outline
                disabled={busy}
                onClick={() => onDelete(node)}
              >
                Xoá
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
        setSuccess("Đã cập nhật danh mục.");
      } else {
        await createCategory(orgId, {
          slug: form.slug,
          name: form.name,
          parentId: form.parentId || undefined,
          description: form.description || undefined,
        });
        setSuccess("Đã tạo danh mục.");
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
      <MockNotice />
      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Cây danh mục storefront</h5>
              {!tree ? (
                <Spinner size="sm" />
              ) : (
                <div className="table-responsive">
                  <Table className="align-middle mb-0" hover>
                    <thead>
                      <tr>
                        <th>Danh mục</th>
                        <th>Slug</th>
                        <th>Mô tả</th>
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
                              setSuccess(`Đã xoá danh mục ${node.category.name}.`);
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
                            Chưa có danh mục nào.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                Danh mục ở đây là cây SEO của storefront (slug riêng cho URL
                công khai), khác với danh mục vận hành trong catalog.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {editingId ? "Sửa danh mục" : "Tạo danh mục"}
              </h5>
              <FormGroup>
                <Label>Tên danh mục</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Slug</Label>
                <Input
                  value={form.slug}
                  disabled={!!editingId}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                />
              </FormGroup>
              {!editingId && (
                <FormGroup>
                  <Label>Danh mục cha</Label>
                  <Input
                    type="select"
                    value={form.parentId}
                    onChange={e => setForm({ ...form, parentId: e.target.value })}
                  >
                    <option value="">— Danh mục gốc —</option>
                    {flat.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              )}
              <FormGroup>
                <Label>Mô tả</Label>
                <Input
                  type="textarea"
                  rows={2}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                />
              </FormGroup>
              <div className="d-flex gap-1">
                <Button color="primary" disabled={busy} onClick={() => void submit()}>
                  {editingId ? "Lưu thay đổi" : "Tạo danh mục"}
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
                    Huỷ sửa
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
      <MockNotice />
      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tags storefront</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Tag</th>
                          <th>Slug</th>
                          <th style={{ width: 220 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(t => (
                          <tr key={t.id}>
                            <td className="fw-medium">{t.name}</td>
                            <td className="font-monospace fs-12">{t.slug}</td>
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
                                      setOverview(await getTagOverview(orgId!, t.id));
                                    } catch (e) {
                                      setError(errText(e));
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                >
                                  Tổng quan
                                </Button>
                                <Button
                                  size="sm"
                                  color="primary"
                                  outline
                                  disabled={busy}
                                  onClick={() => {
                                    setEditingId(t.id);
                                    setForm({
                                      slug: t.slug,
                                      name: t.name,
                                      description: t.description ?? "",
                                    });
                                  }}
                                >
                                  Sửa
                                </Button>
                                <Button
                                  size="sm"
                                  color="danger"
                                  outline
                                  disabled={busy}
                                  onClick={() =>
                                    void act(
                                      () => deleteTag(orgId!, t.id),
                                      `Đã xoá tag ${t.name}.`
                                    )
                                  }
                                >
                                  Xoá
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={3} className="text-muted">
                              Chưa có tag nào.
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
                  {overview.publishedProductCount} sản phẩm đã xuất bản —{" "}
                  {overview.indexable
                    ? "đủ ngưỡng index (≥ 3 sản phẩm), trang tag được index."
                    : "chưa đủ ngưỡng index (cần ≥ 3 sản phẩm) — trang tag đang noindex để tránh nội dung mỏng."}
                </Alert>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{editingId ? "Sửa tag" : "Tạo tag"}</h5>
              <FormGroup>
                <Label>Tên tag</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Slug</Label>
                <Input
                  value={form.slug}
                  disabled={!!editingId}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Mô tả</Label>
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
                      editingId ? "Đã cập nhật tag." : "Đã tạo tag."
                    )
                  }
                >
                  {editingId ? "Lưu thay đổi" : "Tạo tag"}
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
                    Huỷ sửa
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
      <MockNotice />
      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Storefront đã cấu hình</h5>
              {!storefronts ? (
                <Spinner size="sm" />
              ) : (
                <div className="table-responsive">
                  <Table className="align-middle mb-0" hover>
                    <thead>
                      <tr>
                        <th>Slug</th>
                        <th>Tên</th>
                        <th>Base URL</th>
                        <th>Ngôn ngữ</th>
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
                            {s.defaultLocale} (mặc định) · {s.locales.join(", ")}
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
                              Chi tiết
                            </Button>
                          </td>
                        </tr>
                      ))}
                      {storefronts.length === 0 && (
                        <tr>
                          <td colSpan={5} className="text-muted">
                            Chưa có storefront nào.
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
                    API công khai: {detail.publicApiUrl ?? "(dùng chung base URL)"} ·
                    Ngôn ngữ mặc định {detail.defaultLocale} · Hỗ trợ{" "}
                    {detail.locales.join(", ")} (hreflang sinh theo danh sách này)
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo storefront</h5>
              <FormGroup>
                <Label>Slug storefront</Label>
                <Input
                  value={form.slug}
                  onChange={e => setForm({ ...form, slug: e.target.value })}
                  placeholder="vd: cua-hang-chinh"
                />
              </FormGroup>
              <FormGroup>
                <Label>Tên hiển thị</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Base URL</Label>
                <Input
                  value={form.baseUrl}
                  onChange={e => setForm({ ...form, baseUrl: e.target.value })}
                  placeholder="https://store.example.vn"
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>Ngôn ngữ mặc định</Label>
                    <Input
                      value={form.defaultLocale}
                      onChange={e => setForm({ ...form, defaultLocale: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>Ngôn ngữ hỗ trợ (dấu phẩy)</Label>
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
                    setSuccess("Đã tạo storefront.");
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Tạo storefront
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Slug storefront là khoá của mọi URL công khai:{" "}
                <span className="font-monospace">
                  /public/&lt;slug&gt;/products/…
                </span>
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
      HTTP {response.status} · {response.contentType || "không rõ content-type"} ·{" "}
      {response.text.length} ký tự
    </p>
    <pre
      className="bg-light p-2 fs-11"
      style={{ maxHeight: 320, overflow: "auto", whiteSpace: "pre-wrap" }}
    >
      {response.text.slice(0, 4000)}
      {response.text.length > 4000 ? "\n… (đã cắt bớt)" : ""}
    </pre>
  </React.Fragment>
);

const MetadataBlock = ({
  page,
}: {
  page: PublicProductPage | PublicListingPage;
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

const PublicSurfaceView = () => {
  const [storefront, setStorefront] = useState("cua-hang-chinh");
  const [slug, setSlug] = useState("dien-thoai-xiaomi-14");
  const [kind, setKind] = useState<"product" | "category" | "tag">("product");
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
      <MockNotice />
      {error && <ErrorNotice message={error} />}
      <Alert color="info">
        Đây là bề mặt <strong>công khai</strong> mà Google và khách hàng thực sự
        nhận được — backend không có bản sao admin cho JSON-LD, sitemap hay
        merchant feed, nên màn hình này gọi thẳng các endpoint{" "}
        <span className="font-monospace">/public/:storefront/…</span> (không qua
        envelope ARCH-03). Trạng thái hiển thị ở đây là trạng thái thật.
      </Alert>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Kiểm tra trang công khai (metadata + JSON-LD)</h5>
          <Row className="align-items-end">
            <Col md={3}>
              <FormGroup>
                <Label>Storefront</Label>
                <Input
                  value={storefront}
                  onChange={e => setStorefront(e.target.value)}
                />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Loại trang</Label>
                <Input
                  type="select"
                  value={kind}
                  onChange={e => setKind(e.target.value as typeof kind)}
                >
                  <option value="product">Sản phẩm</option>
                  <option value="category">Danh mục</option>
                  <option value="tag">Tag</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Slug</Label>
                <Input value={slug} onChange={e => setSlug(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <Button
                color="primary"
                disabled={busy}
                className="mb-3"
                onClick={() =>
                  void run(async () => {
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
                Kiểm tra
              </Button>
            </Col>
          </Row>
          {pageResult && (
            <React.Fragment>
              {pageResult.redirect ? (
                <Alert color="warning" className="py-2">
                  Slug này trả về redirect {pageResult.redirect.status} →{" "}
                  <span className="font-monospace">{pageResult.redirect.to}</span>{" "}
                  (slug cũ đã được đổi tên — redirect 301 đang hoạt động đúng).
                </Alert>
              ) : pageResult.page ? (
                <React.Fragment>
                  <MetadataBlock page={pageResult.page} />
                  {kind === "product" &&
                    (pageResult.page as PublicProductPage).jsonLd?.length > 0 && (
                      <React.Fragment>
                        <h6 className="mt-3">
                          JSON-LD ({(pageResult.page as PublicProductPage).jsonLd.length}{" "}
                          khối)
                        </h6>
                        <pre
                          className="bg-light p-2 fs-11"
                          style={{ maxHeight: 300, overflow: "auto" }}
                        >
                          {JSON.stringify(
                            (pageResult.page as PublicProductPage).jsonLd,
                            null,
                            2
                          )}
                        </pre>
                      </React.Fragment>
                    )}
                </React.Fragment>
              ) : (
                <Alert color="danger" className="py-2">
                  HTTP {pageResult.status} — không lấy được trang (slug không tồn
                  tại hoặc chưa xuất bản).
                </Alert>
              )}
            </React.Fragment>
          )}
        </CardBody>
      </Card>
      <Row>
        <Col xl={6}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Sitemap</h5>
                <Button
                  size="sm"
                  color="primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => setSitemap(await fetchSitemapIndex(storefront)))
                  }
                >
                  Tải sitemap index
                </Button>
              </div>
              {sitemap && <RawBlock response={sitemap} />}
              <div className="d-flex gap-2 mt-2">
                <Input
                  placeholder="Tên file con, vd: sitemap-products-1.xml"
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
                  Tải file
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
                  Tải robots.txt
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
                  Tải feed
                </Button>
              </div>
              {feed && (
                <React.Fragment>
                  <Alert color={feed.status === 200 ? "success" : "danger"} className="py-2">
                    HTTP {feed.status} — feed chứa <strong>{feedItemCount}</strong>{" "}
                    sản phẩm (&lt;item&gt;). Sản phẩm thiếu GTIN/giá/tồn sẽ bị
                    backend loại khỏi feed và ghi vào báo cáo feed nội bộ.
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
  const titles: Record<string, string> = {
    products: "Sản phẩm storefront & slug",
    audit: "Kiểm tra SEO (audit)",
    categories: "Danh mục storefront",
    tags: "Tags storefront",
    storefronts: "Cấu hình storefront",
    root: "Storefront công khai (sitemap, feed, JSON-LD)",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "SEO sản phẩm"}
          pageTitle="Thương mại · Product SEO"
        />
        {section === "products" && <ProductsView />}
        {section === "audit" && <AuditView />}
        {section === "categories" && <CategoriesView />}
        {section === "tags" && <TagsView />}
        {section === "storefronts" && <StorefrontsView />}
        {section === "root" && <PublicSurfaceView />}
      </div>
    </div>
  );
};

export default ProductSeoSection;
