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
const PRODUCT_FIELDS: CrudField[] = [
  { name: "sku", label: "SKU", required: true, col: 4 },
  { name: "name", label: "Tên sản phẩm", required: true, col: 8 },
  { name: "brandName", label: "Thương hiệu", col: 4 },
  { name: "categoryId", label: "Danh mục (mã)", col: 4 },
  { name: "barcode", label: "Barcode", col: 4 },
  { name: "baseUnit", label: "Đơn vị gốc", col: 4 },
  {
    name: "warrantyMonths",
    label: "Bảo hành (tháng)",
    type: "number",
    min: 0,
    max: 120,
    col: 4,
  },
  {
    name: "condition",
    label: "Tình trạng",
    type: "select",
    col: 4,
    options: [
      { value: "new", label: "Mới" },
      { value: "used", label: "Đã qua sử dụng" },
    ],
  },
  {
    name: "productType",
    label: "Loại sản phẩm",
    type: "select",
    col: 6,
    options: [
      { value: "standard", label: "Tiêu chuẩn" },
      { value: "configurable-build", label: "Lắp ráp (build)" },
      { value: "combo", label: "Combo" },
      { value: "digital-service", label: "Dịch vụ số" },
    ],
  },
];

const VARIANT_FIELDS: CrudField[] = [
  { name: "sku", label: "SKU biến thể", required: true, col: 6 },
  {
    name: "price",
    label: "Giá (VNĐ)",
    type: "number",
    required: true,
    min: 0,
    col: 6,
  },
  {
    name: "compareAtPrice",
    label: "Giá so sánh (VNĐ)",
    type: "number",
    min: 0,
    col: 6,
  },
  { name: "barcode", label: "Barcode", col: 6 },
  {
    name: "attributes",
    label: "Thuộc tính (key=value, cách nhau dấu phẩy)",
    placeholder: "storage=256GB, color=Đen",
  },
];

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
  const [editing, setEditing] = useState<ProductRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<ProductRecord | null>(null);
  const [editingVariant, setEditingVariant] =
    useState<ProductVariant | null>(null);
  const [variantFormOpen, setVariantFormOpen] = useState(false);
  const [deletingVariant, setDeletingVariant] =
    useState<ProductVariant | null>(null);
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
        title="Dữ liệu gốc sản phẩm (master data)"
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
        searchPlaceholder="Tìm theo tên / SKU…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm sản phẩm"
        emptyTitle="Chưa có sản phẩm nào"
        emptyHint="Thêm sản phẩm đầu tiên vào catalog để POS, kho và storefront cùng dùng."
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
            header: "Sản phẩm",
            render: p => (
              <React.Fragment>
                <div className="fw-medium">{p.name}</div>
                <div className="text-muted fs-12">
                  {p.brandName ?? ""}
                  {p.categoryId && ` · ${p.categoryId}`}
                  {p.condition === "used" &&
                    ` · hàng cũ${p.grading ? ` loại ${p.grading}` : ""}`}
                </div>
              </React.Fragment>
            ),
          },
          {
            key: "type",
            header: "Loại",
            render: p => (
              <StatusBadge color="info">
                {p.productType === "configurable-build"
                  ? "Lắp ráp (build)"
                  : p.productType === "combo"
                    ? "Combo"
                    : p.productType === "digital-service"
                      ? "Dịch vụ số"
                      : "Tiêu chuẩn"}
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
            header: "Trạng thái",
            render: p => (
              <StatusBadge color={p.status === "active" ? "success" : "dark"}>
                {p.status === "active" ? "Đang bán" : "Đã đóng"}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "Thao tác",
            headerClassName: "text-end",
            className: "text-end",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: "Biến thể & công cụ",
                    icon: "ri-eye-line",
                    onClick: () => void openProduct(p),
                  },
                  {
                    label: "Sửa",
                    icon: "ri-pencil-fill",
                    disabled: p.status !== "active",
                    onClick: () => {
                      setEditing(p);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: "Xóa (đóng sản phẩm)",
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
        Catalog là nguồn dữ liệu gốc: POS, kho, PIM và storefront đều đọc từ
        đây. Quản lý tồn kho/sổ kho nằm ở module Kho (catalog-inventory); hồ
        sơ PIM (giá kênh, nội dung) nằm ở product-pim.
      </p>
      {selected && (
        <Row>
          <Col xl={12}>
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
                        <th>Trạng thái</th>
                        <th className="text-end">Thao tác</th>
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
                          <td>
                            <StatusBadge
                              color={v.status === "active" ? "success" : "dark"}
                            >
                              {v.status === "active" ? "Đang bán" : "Đã đóng"}
                            </StatusBadge>
                          </td>
                          <td className="text-end">
                            <CrudRowActions
                              actions={[
                                {
                                  label: "Sửa",
                                  icon: "ri-pencil-fill",
                                  disabled: v.status !== "active",
                                  onClick: () => {
                                    setEditingVariant(v);
                                    setVariantFormOpen(true);
                                  },
                                },
                                {
                                  label: "Xóa (đóng biến thể)",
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
        </Row>
      )}
      <CrudFormModal
        isOpen={formOpen}
        title={editing ? `Sửa sản phẩm ${editing.sku}` : "Thêm sản phẩm mới"}
        size="lg"
        fields={PRODUCT_FIELDS}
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
        submitLabel={editing ? "Lưu thay đổi" : "Tạo sản phẩm"}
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
            notifySuccess("Đã cập nhật sản phẩm.");
          } else {
            await createProduct(orgId, body);
            notifySuccess("Đã tạo sản phẩm trong catalog.");
          }
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title="Đóng sản phẩm?"
        message={
          deleting
            ? `Sản phẩm ${deleting.sku} — ${deleting.name} sẽ bị đóng và không còn bán được nữa. Bản ghi và lịch sử vẫn được giữ.`
            : ""
        }
        confirmLabel="Đóng sản phẩm"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteProduct(orgId, deleting.id);
          notifySuccess("Đã đóng sản phẩm.");
          if (selected?.id === deleting.id) setSelected(null);
          await load();
        }}
      />
      <CrudFormModal
        isOpen={variantFormOpen}
        title={
          editingVariant
            ? `Sửa biến thể ${editingVariant.sku}`
            : "Thêm biến thể mới"
        }
        fields={VARIANT_FIELDS}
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
            : { sku: "", price: "", compareAtPrice: "", barcode: "", attributes: "" }
        }
        submitLabel={editingVariant ? "Lưu thay đổi" : "Thêm biến thể"}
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
            notifySuccess("Đã cập nhật biến thể.");
          } else {
            await createVariant(orgId, selected.id, body);
            notifySuccess("Đã thêm biến thể.");
          }
          await openProduct(selected);
        }}
      />
      <DeleteConfirmModal
        isOpen={deletingVariant !== null}
        title="Đóng biến thể?"
        message={
          deletingVariant
            ? `Biến thể ${deletingVariant.sku} sẽ bị đóng và không còn bán được nữa. Bản ghi vẫn được giữ.`
            : ""
        }
        confirmLabel="Đóng biến thể"
        onClose={() => setDeletingVariant(null)}
        onConfirm={async () => {
          if (!selected || !deletingVariant) return;
          await deleteVariant(orgId, selected.id, deletingVariant.id);
          notifySuccess("Đã đóng biến thể.");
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
