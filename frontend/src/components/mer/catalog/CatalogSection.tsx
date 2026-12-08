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
  MockNotice,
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
  createSkuRule,
  createVariant,
  getComboAvailability,
  getFacets,
  listProducts,
  listSkuRules,
  listVariants,
  searchProducts,
  setComboSpec,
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

const ProductsView = () => {
  const orgId = useOrgId(catalogOrgId);
  const [q, setQ] = useState("");
  const [page, setPage] = useState<PageResult<ProductRecord> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<ProductRecord | null>(null);
  const [variants, setVariants] = useState<PageResult<ProductVariant> | null>(null);
  const [form, setForm] = useState({
    sku: "",
    name: "",
    brandName: "",
    categoryId: "",
    barcode: "",
    baseUnit: "cái",
    warrantyMonths: "12",
    condition: "new",
  });
  const [variantForm, setVariantForm] = useState({
    sku: "",
    price: "",
    barcode: "",
    attributes: "",
  });
  const [convertForm, setConvertForm] = useState({ quantity: "1", fromUnit: "", toUnit: "" });
  const [convertResult, setConvertResult] = useState<string | null>(null);
  const [buildForm, setBuildForm] = useState({ selections: "cpu:CPU-I5-13400F" });
  const [buildResult, setBuildResult] = useState<BuildEvaluation | null>(null);
  const [comboForm, setComboForm] = useState({ components: "DT-XIAOMI-14:1", price: "" });
  const [comboAvail, setComboAvail] = useState<ComboAvailability | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listProducts(orgId, { q: q || undefined }, pageNum, 20));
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
      setSuccess(message);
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
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={selected ? 6 : 8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Dữ liệu gốc sản phẩm (master data)</h5>
                <Input
                  bsSize="sm"
                  style={{ width: 220 }}
                  placeholder="Tìm theo tên / SKU"
                  value={q}
                  onChange={e => {
                    setQ(e.target.value);
                    setPageNum(1);
                  }}
                />
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>SKU</th>
                          <th>Sản phẩm</th>
                          <th>Loại</th>
                          <th>Barcode</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(p => (
                          <tr
                            key={p.id}
                            onClick={() => void openProduct(p)}
                            style={{ cursor: "pointer" }}
                            className={selected?.id === p.id ? "table-active" : ""}
                          >
                            <td className="fw-medium font-monospace fs-12">{p.sku}</td>
                            <td>
                              {p.name}
                              <div className="text-muted fs-11">
                                {p.brandName ?? ""}
                                {p.categoryId && ` · ${p.categoryId}`}
                                {p.condition === "used" &&
                                  ` · hàng cũ${p.grading ? ` loại ${p.grading}` : ""}`}
                              </div>
                            </td>
                            <td>
                              <Badge color="light" className="text-dark">
                                {p.productType === "configurable-build"
                                  ? "Lắp ráp (build)"
                                  : p.productType === "combo"
                                    ? "Combo"
                                    : p.productType === "digital-service"
                                      ? "Dịch vụ số"
                                      : "Tiêu chuẩn"}
                              </Badge>
                            </td>
                            <td className="font-monospace fs-12">{p.barcode ?? "—"}</td>
                            <td>
                              <Badge color={p.status === "active" ? "success" : "dark"}>
                                {p.status === "active" ? "Đang bán" : "Đã đóng"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-muted">
                              Chưa có sản phẩm nào.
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
                Catalog là nguồn dữ liệu gốc: POS, kho, PIM và storefront đều
                đọc từ đây. Quản lý tồn kho/sổ kho nằm ở module Kho
                (catalog-inventory); hồ sơ PIM (giá kênh, nội dung) nằm ở
                product-pim.
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo sản phẩm</h5>
              <Row>
                <Col md={4}>
                  <FormGroup>
                    <Label>SKU</Label>
                    <Input
                      value={form.sku}
                      onChange={e => setForm({ ...form, sku: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={8}>
                  <FormGroup>
                    <Label>Tên sản phẩm</Label>
                    <Input
                      value={form.name}
                      onChange={e => setForm({ ...form, name: e.target.value })}
                    />
                  </FormGroup>
                </Col>
              </Row>
              <Row>
                <Col md={4}>
                  <FormGroup>
                    <Label>Thương hiệu</Label>
                    <Input
                      value={form.brandName}
                      onChange={e => setForm({ ...form, brandName: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>ID danh mục</Label>
                    <Input
                      value={form.categoryId}
                      onChange={e => setForm({ ...form, categoryId: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>Barcode</Label>
                    <Input
                      value={form.barcode}
                      onChange={e => setForm({ ...form, barcode: e.target.value })}
                    />
                  </FormGroup>
                </Col>
              </Row>
              <Row>
                <Col md={4}>
                  <FormGroup>
                    <Label>Đơn vị gốc</Label>
                    <Input
                      value={form.baseUnit}
                      onChange={e => setForm({ ...form, baseUnit: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>Bảo hành (tháng)</Label>
                    <Input
                      type="number"
                      value={form.warrantyMonths}
                      onChange={e =>
                        setForm({ ...form, warrantyMonths: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>Tình trạng</Label>
                    <Input
                      type="select"
                      value={form.condition}
                      onChange={e => setForm({ ...form, condition: e.target.value })}
                    >
                      <option value="new">Mới</option>
                      <option value="used">Đã qua sử dụng</option>
                    </Input>
                  </FormGroup>
                </Col>
              </Row>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createProduct(orgId!, {
                        sku: form.sku,
                        name: form.name,
                        brandName: form.brandName || undefined,
                        categoryId: form.categoryId || undefined,
                        barcode: form.barcode || undefined,
                        baseUnit: form.baseUnit || undefined,
                        warrantyMonths: Number(form.warrantyMonths),
                        condition: form.condition as ProductRecord["condition"],
                      }),
                    "Đã tạo sản phẩm trong catalog."
                  )
                }
              >
                Tạo sản phẩm
              </Button>
            </CardBody>
          </Card>
        </Col>
        {selected && (
          <Col xl={6}>
            <Card>
              <CardBody>
                <div className="d-flex align-items-center mb-3">
                  <h5 className="card-title mb-0 flex-grow-1">
                    {selected.sku} — biến thể & công cụ
                  </h5>
                  <Button size="sm" close onClick={() => setSelected(null)} />
                </div>
                <h6>Biến thể (variants)</h6>
                {!variants ? (
                  <Spinner size="sm" />
                ) : variants.items.length === 0 ? (
                  <p className="text-muted fs-13">Chưa có biến thể nào.</p>
                ) : (
                  <Table size="sm" className="align-middle">
                    <thead>
                      <tr>
                        <th>SKU biến thể</th>
                        <th>Thuộc tính</th>
                        <th>Giá</th>
                        <th>Barcode</th>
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
                          <td className="font-monospace fs-11">{v.barcode ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>SKU biến thể mới</Label>
                      <Input
                        value={variantForm.sku}
                        onChange={e =>
                          setVariantForm({ ...variantForm, sku: e.target.value })
                        }
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Giá (VNĐ)</Label>
                      <Input
                        type="number"
                        value={variantForm.price}
                        onChange={e =>
                          setVariantForm({ ...variantForm, price: e.target.value })
                        }
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Thuộc tính (dạng key=value, cách nhau dấu phẩy)</Label>
                  <Input
                    value={variantForm.attributes}
                    onChange={e =>
                      setVariantForm({ ...variantForm, attributes: e.target.value })
                    }
                    placeholder="storage=256GB, color=Đen"
                  />
                </FormGroup>
                <Button
                  size="sm"
                  color="primary"
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      const attributes: Record<string, string> = {};
                      for (const pair of variantForm.attributes.split(",")) {
                        const [k, v] = pair.split("=");
                        if (k && v) attributes[k.trim()] = v.trim();
                      }
                      await createVariant(orgId!, selected.id, {
                        sku: variantForm.sku,
                        price: Number(variantForm.price),
                        attributes,
                      });
                    }, "Đã thêm biến thể.")
                  }
                >
                  Thêm biến thể
                </Button>
                <hr />
                <h6>Quy đổi đơn vị</h6>
                <p className="text-muted fs-12">
                  Đơn vị gốc: {selected.baseUnit ?? "—"}
                  {selected.unitConversions.length > 0 &&
                    ` · Quy đổi: ${selected.unitConversions
                      .map(u => `1 ${u.unit} = ${u.factor} ${selected.baseUnit ?? ""}`)
                      .join(", ")}`}
                </p>
                <div className="d-flex gap-2 align-items-end mb-2">
                  <Input
                    type="number"
                    style={{ width: 100 }}
                    value={convertForm.quantity}
                    onChange={e =>
                      setConvertForm({ ...convertForm, quantity: e.target.value })
                    }
                  />
                  <Input
                    placeholder="Từ đơn vị"
                    value={convertForm.fromUnit}
                    onChange={e =>
                      setConvertForm({ ...convertForm, fromUnit: e.target.value })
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
                          `${r.quantity} ${r.fromUnit} = ${r.baseQuantity} ${r.toUnit} (theo đơn vị gốc${r.exact ? ", chẵn" : ", có lẻ"})`
                        );
                      } catch (e) {
                        setError(errText(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Quy đổi
                  </Button>
                </div>
                {convertResult && (
                  <Alert color="info" className="py-2 fs-13">
                    {convertResult}
                  </Alert>
                )}
                {selected.productType === "configurable-build" && selected.buildSpec && (
                  <React.Fragment>
                    <hr />
                    <h6>Báo giá lắp ráp (build quote)</h6>
                    <p className="text-muted fs-12">
                      Phí lắp ráp {fmtVnd(selected.buildSpec.assemblyFee)} · Khe:{" "}
                      {selected.buildSpec.slots
                        .map(s => `${s.key} (${s.componentSkus.join("/")})`)
                        .join(", ")}
                    </p>
                    <FormGroup>
                      <Label>Lựa chọn (mỗi dòng: khe:SKU linh kiện)</Label>
                      <Input
                        type="textarea"
                        rows={3}
                        value={buildForm.selections}
                        onChange={e => setBuildForm({ selections: e.target.value })}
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
                      Kiểm tra tương thích & báo giá
                    </Button>
                    {buildResult && (
                      <div className="mt-2 fs-13">
                        {buildResult.valid ? (
                          <Alert color="success" className="py-2">
                            Cấu hình hợp lệ — linh kiện {fmtVnd(buildResult.componentsTotal)}{" "}
                            + phí lắp {fmtVnd(buildResult.assemblyFee)} ={" "}
                            <strong>{fmtVnd(buildResult.totalPrice)}</strong>
                          </Alert>
                        ) : (
                          <Alert color="danger" className="py-2">
                            Không hợp lệ:{" "}
                            {buildResult.violations.map(v => v.message).join("; ")}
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
                      <Label>Thành phần (mỗi dòng: SKU:số lượng)</Label>
                      <Input
                        type="textarea"
                        rows={2}
                        value={comboForm.components}
                        onChange={e =>
                          setComboForm({ ...comboForm, components: e.target.value })
                        }
                      />
                    </FormGroup>
                    <FormGroup>
                      <Label>Giá combo (VNĐ)</Label>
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
                            "Đã lưu cấu hình combo (phiên bản mới)."
                          )
                        }
                      >
                        Lưu combo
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
                        Kiểm tra khả năng bán
                      </Button>
                    </div>
                    {comboAvail && (
                      <p className="fs-13 mt-2 mb-0">
                        Bán được tối đa <strong>{fmtNum(comboAvail.combosAvailable)}</strong>{" "}
                        combo (giá {fmtVnd(comboAvail.price)}, phiên bản{" "}
                        {comboAvail.version})
                        {comboAvail.limitingSkus.length > 0 &&
                          ` — giới hạn bởi: ${comboAvail.limitingSkus.join(", ")}`}
                      </p>
                    )}
                  </React.Fragment>
                )}
                <hr />
                <p className="text-muted fs-12 mb-0">
                  Cấu hình khe linh kiện (slots) và quy tắc tương thích cho sản
                  phẩm lắp ráp được khai báo qua API build-spec của catalog
                  (PUT /products/:id/build-spec) — màn hình này hiển thị và báo
                  giá thử theo cấu hình đã khai.
                </p>
              </CardBody>
            </Card>
          </Col>
        )}
      </Row>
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

const SearchResults = ({ result }: { result: FacetedSearchResult }) => (
  <React.Fragment>
    <p className="fs-13">
      Tìm thấy <strong>{fmtNum(result.total)}</strong> biến thể khớp.
    </p>
    <div className="table-responsive">
      <Table size="sm" className="align-middle mb-0">
        <thead>
          <tr>
            <th>SKU</th>
            <th>Sản phẩm</th>
            <th>Giá</th>
            <th>Tình trạng</th>
            <th>Tồn khả dụng</th>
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
                  ? `Cũ${item.grading ? ` (loại ${item.grading})` : ""}`
                  : "Mới"}
              </td>
              <td>
                {item.availableQuantity === null
                  ? "Không theo dõi"
                  : fmtNum(item.availableQuantity)}
              </td>
            </tr>
          ))}
          {result.items.length === 0 && (
            <tr>
              <td colSpan={5} className="text-muted">
                Không có kết quả phù hợp.
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </div>
  </React.Fragment>
);

const SearchView = () => {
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
          q: form.q || undefined,
          priceMin: form.priceMin ? Number(form.priceMin) : undefined,
          priceMax: form.priceMax ? Number(form.priceMax) : undefined,
          condition: (form.condition || undefined) as ProductRecord["condition"],
          inStock: form.inStock || undefined,
          sort: (form.sort || undefined) as
            | "price-asc"
            | "price-desc"
            | "name-asc"
            | "name-desc"
            | undefined,
          brands: form.brands
            ? form.brands.split(",").map(s => s.trim()).filter(Boolean)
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
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      <Row>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Bộ lọc tìm kiếm</h5>
              <FormGroup>
                <Label>Từ khoá</Label>
                <Input
                  value={form.q}
                  onChange={e => setForm({ ...form, q: e.target.value })}
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>Giá từ</Label>
                    <Input
                      type="number"
                      value={form.priceMin}
                      onChange={e => setForm({ ...form, priceMin: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>Giá đến</Label>
                    <Input
                      type="number"
                      value={form.priceMax}
                      onChange={e => setForm({ ...form, priceMax: e.target.value })}
                    />
                  </FormGroup>
                </Col>
              </Row>
              <FormGroup>
                <Label>Thương hiệu (cách nhau dấu phẩy)</Label>
                <Input
                  value={form.brands}
                  onChange={e => setForm({ ...form, brands: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Tình trạng</Label>
                <Input
                  type="select"
                  value={form.condition}
                  onChange={e => setForm({ ...form, condition: e.target.value })}
                >
                  <option value="">Tất cả</option>
                  <option value="new">Mới</option>
                  <option value="used">Đã qua sử dụng</option>
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Sắp xếp</Label>
                <Input
                  type="select"
                  value={form.sort}
                  onChange={e => setForm({ ...form, sort: e.target.value })}
                >
                  <option value="">Mặc định</option>
                  <option value="price-asc">Giá tăng dần</option>
                  <option value="price-desc">Giá giảm dần</option>
                  <option value="name-asc">Tên A → Z</option>
                  <option value="name-desc">Tên Z → A</option>
                </Input>
              </FormGroup>
              <FormGroup check className="mb-3">
                <Input
                  type="checkbox"
                  checked={form.inStock}
                  onChange={e => setForm({ ...form, inStock: e.target.checked })}
                />{" "}
                <Label check>Chỉ còn hàng</Label>
              </FormGroup>
              <Button color="primary" disabled={busy} onClick={() => void run()}>
                Tìm kiếm
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Đây là cùng engine tìm kiếm mà storefront và POS dùng — kết quả
                là theo biến thể, kèm số tồn khả dụng theo thời gian thực.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={8}>
          {result && (
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">Kết quả</h5>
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
      setResult(await getFacets(orgId, { q: q || undefined, page: 1, pageSize: 1 }));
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
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tổng quan bộ lọc (facets)</h5>
          <div className="d-flex gap-2 mb-3" style={{ maxWidth: 480 }}>
            <Input
              placeholder="Thu hẹp theo từ khoá (tuỳ chọn)"
              value={q}
              onChange={e => setQ(e.target.value)}
            />
            <Button color="primary" disabled={busy} onClick={() => void run()}>
              Tải facets
            </Button>
          </div>
          {!result ? (
            <Spinner size="sm" />
          ) : result.facets.length === 0 ? (
            <p className="text-muted mb-0">
              Chưa có facet nào — facets hình thành từ thương hiệu, danh mục và
              thuộc tính của sản phẩm đang bán.
            </p>
          ) : (
            <Row>
              {result.facets.map(facet => (
                <Col md={4} key={facet.key} className="mb-3">
                  <h6 className="text-capitalize">{facet.key}</h6>
                  <div className="d-flex flex-wrap gap-1">
                    {facet.values.map(v => (
                      <Badge key={v.value} color="light" className="text-dark fs-12">
                        {v.value} · {fmtNum(v.count)}
                      </Badge>
                    ))}
                  </div>
                </Col>
              ))}
            </Row>
          )}
          <p className="text-muted fs-12 mt-2 mb-0">
            Facets là nguồn cho bộ lọc ở storefront/POS: mỗi giá trị kèm số
            lượng biến thể khớp. Lọc thuộc tính tự do dùng tham số{" "}
            <span className="font-monospace">attr.&lt;key&gt;</span> ở API tìm
            kiếm.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const SkuRulesView = () => {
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
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Quy tắc sinh SKU theo danh mục</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Tiền tố</th>
                          <th>Danh mục</th>
                          <th>Độ dài dãy số</th>
                          <th>Dấu phân cách</th>
                          <th>Ví dụ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(r => (
                          <tr key={r.id}>
                            <td className="fw-medium font-monospace">{r.prefix}</td>
                            <td>{r.categoryId ?? "Mọi danh mục"}</td>
                            <td>{r.sequenceWidth ?? 5}</td>
                            <td className="font-monospace">{r.separator ?? "-"}</td>
                            <td className="font-monospace">{example(r)}</td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-muted">
                              Chưa có quy tắc nào.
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
              <h5 className="card-title mb-3">Thêm quy tắc</h5>
              <FormGroup>
                <Label>Tiền tố SKU</Label>
                <Input
                  value={form.prefix}
                  onChange={e => setForm({ ...form, prefix: e.target.value })}
                  placeholder="VD: DT, LT, PK"
                />
              </FormGroup>
              <FormGroup>
                <Label>ID danh mục áp dụng (trống = mọi danh mục)</Label>
                <Input
                  value={form.categoryId}
                  onChange={e => setForm({ ...form, categoryId: e.target.value })}
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>Độ dài dãy số</Label>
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
                    <Label>Dấu phân cách</Label>
                    <Input
                      value={form.separator}
                      onChange={e => setForm({ ...form, separator: e.target.value })}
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
                    setSuccess("Đã thêm quy tắc sinh SKU.");
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Thêm quy tắc
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Quy tắc áp dụng khi tạo sản phẩm/biến thể không nhập SKU thủ
                công; SKU đã phát hành không đổi khi sửa quy tắc.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const CatalogSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    products: "Sản phẩm & biến thể (master data)",
    search: "Tìm kiếm nâng cao",
    facets: "Bộ lọc thuộc tính (facets)",
    "sku-rules": "Quy tắc sinh SKU",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Danh mục sản phẩm"}
          pageTitle="Thương mại · Catalog"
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
