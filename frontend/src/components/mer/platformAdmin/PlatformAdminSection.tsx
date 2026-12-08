"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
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
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  getOwnBranding,
  getTenantBrandingAdmin,
  listTenants,
  platformOrgId,
  provisionTenant,
  setTenantSuspended,
  updateTenantBranding,
  type PlatformTenant,
  type TenantBranding,
  type UpdateBrandingBody,
} from "@/lib/mer/platformAdmin";

// ─────────────────────────────────────────────────────────────────────────────
// platform-admin screens (frontend Phase 6 — FEA-42).
// Submenus (from the generated menu map): root / branding.
// - root: the platform operator console — tenant provisioning
//   (idempotent by request key), lifecycle suspend / activate.
//   Platform routes are NOT org-scoped; only platform operators
//   carrying platform.tenants.read / platform.tenants.manage reach
//   them, and no tenant role ever carries those permissions.
// - branding: per-tenant branding editor (platform write, PUT
//   /platform/tenants/:id/branding) plus the tenant-facing own
//   branding read (GET /orgs/:orgId/branding) — the exact record the
//   admin shell applies as its theme via BrandingProvider. The
//   tenant-side route is read-only by design (CORE-06): a tenant
//   cannot restyle itself; the operator edits branding here and the
//   shell re-themes on the mer:branding-updated event.
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  active: "success",
  suspended: "danger",
};

const BrandingForm = ({
  branding,
  onSave,
  saving,
}: {
  branding: TenantBranding;
  onSave: (patch: UpdateBrandingBody) => Promise<void>;
  saving: boolean;
}) => {
  const [form, setForm] = useState({
    appName: branding.appName,
    logoUrl: branding.logoUrl ?? "",
    primaryColor: branding.primaryColor,
    accentColor: branding.accentColor,
    timezone: branding.timezone,
    locale: branding.locale,
    industryTemplateId: branding.industryTemplateId ?? "",
  });

  useEffect(() => {
    setForm({
      appName: branding.appName,
      logoUrl: branding.logoUrl ?? "",
      primaryColor: branding.primaryColor,
      accentColor: branding.accentColor,
      timezone: branding.timezone,
      locale: branding.locale,
      industryTemplateId: branding.industryTemplateId ?? "",
    });
  }, [branding]);

  return (
    <React.Fragment>
      <Row>
        <Col md={4}>
          <FormGroup>
            <Label>Tên ứng dụng</Label>
            <Input value={form.appName} onChange={e => setForm({ ...form, appName: e.target.value })} />
          </FormGroup>
        </Col>
        <Col md={4}>
          <FormGroup>
            <Label>Logo (URL)</Label>
            <Input value={form.logoUrl} onChange={e => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://…/logo.png" />
          </FormGroup>
        </Col>
        <Col md={2}>
          <FormGroup>
            <Label>Múi giờ</Label>
            <Input value={form.timezone} onChange={e => setForm({ ...form, timezone: e.target.value })} />
          </FormGroup>
        </Col>
        <Col md={2}>
          <FormGroup>
            <Label>Ngôn ngữ</Label>
            <Input value={form.locale} onChange={e => setForm({ ...form, locale: e.target.value })} />
          </FormGroup>
        </Col>
        <Col md={3}>
          <FormGroup>
            <Label>Màu chính</Label>
            <div className="d-flex gap-2 align-items-center">
              <Input type="color" value={form.primaryColor} onChange={e => setForm({ ...form, primaryColor: e.target.value })} style={{ width: 56, padding: 2 }} />
              <Input value={form.primaryColor} onChange={e => setForm({ ...form, primaryColor: e.target.value })} />
            </div>
          </FormGroup>
        </Col>
        <Col md={3}>
          <FormGroup>
            <Label>Màu nhấn</Label>
            <div className="d-flex gap-2 align-items-center">
              <Input type="color" value={form.accentColor} onChange={e => setForm({ ...form, accentColor: e.target.value })} style={{ width: 56, padding: 2 }} />
              <Input value={form.accentColor} onChange={e => setForm({ ...form, accentColor: e.target.value })} />
            </div>
          </FormGroup>
        </Col>
        <Col md={3}>
          <FormGroup>
            <Label>Mẫu ngành (industryTemplateId)</Label>
            <Input value={form.industryTemplateId} onChange={e => setForm({ ...form, industryTemplateId: e.target.value })} placeholder="retail-electronics" />
          </FormGroup>
        </Col>
        <Col md={3}>
          <FormGroup>
            <Label>Xem trước</Label>
            <div className="rounded p-3 d-flex align-items-center gap-3" style={{ background: form.primaryColor, color: "#fff" }}>
              {form.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.logoUrl} alt={form.appName} style={{ height: 28 }} />
              ) : (
                <span className="fw-bold">{form.appName}</span>
              )}
              <span className="badge" style={{ background: form.accentColor, color: "#fff" }}>
                {form.appName}
              </span>
            </div>
          </FormGroup>
        </Col>
      </Row>
      <Button
        color="primary"
        disabled={saving || !form.appName}
        onClick={() =>
          void onSave({
            appName: form.appName,
            logoUrl: form.logoUrl || undefined,
            primaryColor: form.primaryColor,
            accentColor: form.accentColor,
            timezone: form.timezone,
            locale: form.locale,
            industryTemplateId: form.industryTemplateId || undefined,
          })
        }
      >
        {saving ? <Spinner size="sm" /> : "Lưu thương hiệu"}
      </Button>
      <span className="text-muted fs-12 ms-3">
        Phiên bản hiện tại: v{branding.version} · cập nhật {fmtTime(branding.updatedAt)}
      </span>
    </React.Fragment>
  );
};

const TenantsView = ({ onSelectTenant }: { onSelectTenant: (tenant: PlatformTenant) => void }) => {
  const [page, setPage] = useState<PageResult<PlatformTenant> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    slug: "",
    name: "",
    packageTier: "standard",
    ownerEmail: "",
    ownerDisplayName: "",
    requestKey: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPage(
        await listTenants(
          statusFilter ? { status: statusFilter as PlatformTenant["status"] } : {},
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được danh sách tenant."));
    }
  }, [pageNum, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo tenant mới (provisioning — CORE-01)</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>Slug</Label>
                <Input value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} placeholder="cua-hang-a" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tên tổ chức</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Gói</Label>
                <Input type="select" value={form.packageTier} onChange={e => setForm({ ...form, packageTier: e.target.value })}>
                  {["trial", "standard", "premium", "enterprise"].map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Email chủ sở hữu</Label>
                <Input value={form.ownerEmail} onChange={e => setForm({ ...form, ownerEmail: e.target.value })} placeholder="owner@shop.vn" />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Tên chủ sở hữu</Label>
                <Input value={form.ownerDisplayName} onChange={e => setForm({ ...form, ownerDisplayName: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Khoá yêu cầu (idempotency, tuỳ chọn)</Label>
                <Input value={form.requestKey} onChange={e => setForm({ ...form, requestKey: e.target.value })} placeholder="req-2026-0001" />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.slug || !form.name || !form.ownerEmail}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  const tenant = await provisionTenant({
                    slug: form.slug,
                    name: form.name,
                    packageTier: form.packageTier,
                    ownerEmail: form.ownerEmail,
                    ownerDisplayName: form.ownerDisplayName || undefined,
                    requestKey: form.requestKey || undefined,
                  });
                  setSuccess(
                    `Đã tạo tenant ${tenant.slug} cùng tài khoản chủ sở hữu ${tenant.ownerEmail} (vai trò owner, bắt buộc MFA ở lần đăng nhập đầu).`
                  );
                  await load();
                } catch (e) {
                  setError(errText(e, "Không tạo được tenant (slug có thể đã tồn tại)."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Tạo tenant"}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            Việc tạo tenant là idempotent theo khoá yêu cầu: gửi lại cùng một khoá sẽ trả về tenant gốc thay vì tạo
            trùng. Mật khẩu của chủ sở hữu không bao giờ hiển thị ở đây — chủ sở hữu đặt mật khẩu qua luồng tài khoản
            người dùng (USR-09) và phải đổi ở lần đăng nhập đầu tiên.
          </p>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">Tenant trên nền tảng</h5>
            <Input
              type="select"
              style={{ maxWidth: 200 }}
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setPageNum(1);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">active</option>
              <option value="suspended">suspended</option>
            </Input>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Slug</th>
                <th>Tên</th>
                <th>Gói</th>
                <th>Chủ sở hữu</th>
                <th>Trạng thái</th>
                <th>Tạo lúc</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(t => (
                <tr key={t.id}>
                  <td>
                    <code>{t.slug}</code>
                  </td>
                  <td className="fw-medium">{t.name}</td>
                  <td>{t.packageTier}</td>
                  <td className="fs-13">
                    {t.ownerEmail}
                    <div className="text-muted fs-12">{t.ownerAccountId}</div>
                  </td>
                  <td>
                    <Badge color={STATUS_BADGE[t.status]}>{t.status}</Badge>
                  </td>
                  <td className="fs-13">{fmtTime(t.createdAt)}</td>
                  <td className="text-nowrap">
                    <Button size="sm" color="primary" outline onClick={() => onSelectTenant(t)}>
                      Thương hiệu
                    </Button>{" "}
                    <Button
                      size="sm"
                      color={t.status === "active" ? "danger" : "success"}
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await setTenantSuspended(t.id, t.status === "active");
                            setSuccess(
                              t.status === "active"
                                ? `Đã tạm dừng tenant ${t.slug} — lớp bảo vệ tenancy chặn mọi truy cập ngay.`
                                : `Đã kích hoạt lại tenant ${t.slug}.`
                            );
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không đổi được trạng thái tenant."));
                          }
                        })()
                      }
                    >
                      {t.status === "active" ? "Tạm dừng" : "Kích hoạt"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const BrandingView = ({ tenant }: { tenant: PlatformTenant | null }) => {
  const orgId = useOrgId(platformOrgId);
  const [branding, setBranding] = useState<TenantBranding | null>(null);
  const [ownBranding, setOwnBranding] = useState<TenantBranding | null>(null);
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listTenants({}, 1, 100)
      .then(p => {
        setTenants(p.items);
        setSelectedId(tenant?.id ?? p.items[0]?.id ?? "");
      })
      .catch(() => undefined);
  }, [tenant]);

  useEffect(() => {
    if (!selectedId) return;
    getTenantBrandingAdmin(selectedId)
      .then(setBranding)
      .catch(e => setError(errText(e, "Không tải được thương hiệu tenant.")));
  }, [selectedId]);

  useEffect(() => {
    if (!orgId) return;
    getOwnBranding(orgId)
      .then(setOwnBranding)
      .catch(() => undefined);
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Thương hiệu theo tenant (phía nền tảng — CORE-06)</h5>
          <FormGroup style={{ maxWidth: 420 }}>
            <Label>Tenant</Label>
            <Input type="select" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
              {tenants.map(t => (
                <option key={t.id} value={t.id}>
                  {t.slug} — {t.name}
                </option>
              ))}
            </Input>
          </FormGroup>
          {branding && (
            <BrandingForm
              branding={branding}
              saving={busy}
              onSave={async patch => {
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  const updated = await updateTenantBranding(selectedId, patch);
                  setBranding(updated);
                  window.dispatchEvent(new CustomEvent("mer:branding-updated", { detail: updated }));
                  setSuccess("Đã lưu thương hiệu tenant — khung giao diện áp dụng ngay nếu đây là tổ chức đang đăng nhập.");
                } catch (e) {
                  setError(errText(e, "Không lưu được thương hiệu."));
                } finally {
                  setBusy(false);
                }
              }}
            />
          )}
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Thương hiệu tổ chức đang đăng nhập (bản đọc phía tenant)</h5>
          <p className="text-muted fs-13">
            Đây là đúng bản ghi mà khung quản trị đang áp dụng làm theme (tiêu đề trang, logo đầu trang, biến màu
            --vz-primary / --vz-secondary) qua BrandingProvider từ GET /orgs/:orgId/branding. Route phía tenant là
            chỉ-đọc theo thiết kế: thay đổi thương hiệu do nhà vận hành nền tảng thực hiện ở biểu mẫu phía trên.
          </p>
          {ownBranding ? (
            <Table className="align-middle mb-0" style={{ maxWidth: 720 }}>
              <tbody>
                <tr>
                  <th style={{ width: 220 }}>Tên ứng dụng</th>
                  <td>{ownBranding.appName}</td>
                </tr>
                <tr>
                  <th>Logo</th>
                  <td className="fs-13">{ownBranding.logoUrl ?? "— (dùng logo mặc định của mẫu)"}</td>
                </tr>
                <tr>
                  <th>Màu chính / màu nhấn</th>
                  <td>
                    <span className="badge me-2" style={{ background: ownBranding.primaryColor }}>
                      {ownBranding.primaryColor}
                    </span>
                    <span className="badge" style={{ background: ownBranding.accentColor }}>
                      {ownBranding.accentColor}
                    </span>
                  </td>
                </tr>
                <tr>
                  <th>Múi giờ / ngôn ngữ</th>
                  <td>
                    {ownBranding.timezone} · {ownBranding.locale}
                  </td>
                </tr>
                <tr>
                  <th>Phiên bản</th>
                  <td>
                    v{ownBranding.version} · cập nhật {fmtTime(ownBranding.updatedAt)}
                  </td>
                </tr>
              </tbody>
            </Table>
          ) : (
            <p className="text-muted fs-13 mb-0">Chưa tải được bản ghi thương hiệu của tổ chức hiện tại.</p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PlatformAdminSection = ({ section }: { section: string }) => {
  const [selectedTenant, setSelectedTenant] = useState<PlatformTenant | null>(null);
  const [active, setActive] = useState(section);

  useEffect(() => {
    setActive(section);
  }, [section]);

  const titles: Record<string, string> = {
    root: "Tenant trên nền tảng",
    branding: "Nhận diện thương hiệu",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[active] ?? "Quản trị nền tảng"} pageTitle="Hệ thống · Nền tảng" />
        {active === "root" && (
          <TenantsView
            onSelectTenant={t => {
              setSelectedTenant(t);
              setActive("branding");
            }}
          />
        )}
        {active === "branding" && <BrandingView tenant={selectedTenant} />}
      </div>
    </div>
  );
};

export default PlatformAdminSection;
