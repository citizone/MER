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
  PUBLISHABLE_FIELDS,
  approveProfile,
  createPublishBatch,
  createPriceList,
  deletePriceList,
  getChannelProfile,
  getPublishBatch,
  listAttributeSets,
  listChannelRuleSets,
  listChannelSkuMappings,
  listPriceLists,
  listProfileVersions,
  listProfiles,
  listPublishBatches,
  pimOrgId,
  previewPublish,
  publishBatch,
  rejectProfile,
  reopenProfile,
  resendPublishBatch,
  resolvePrice,
  setChannelSkuMapping,
  submitProfile,
  upsertChannelProfile,
  upsertChannelRuleSet,
  upsertProfile,
  createAttributeSet,
  type AttributeSet,
  type ChannelRuleSet,
  type ChannelSkuMapping,
  type EffectiveChannelProfile,
  type PriceList,
  type PriceResolution,
  type ProductProfile,
  type ProfileVersion,
  type PublishBatch,
  type PublishItemInput,
  type PublishPreview,
} from "@/lib/mer/pim";
import type { PageResult } from "@/lib/mer/api";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";

const PROFILE_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Nháp", color: "warning" },
  "in-review": { label: "Chờ duyệt", color: "info" },
  approved: { label: "Đã duyệt", color: "success" },
  rejected: { label: "Bị từ chối", color: "danger" },
};

const parseJson = <T,>(text: string, fallback: T): T => {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
};

// ── Attribute sets (configuration) ─────────────────────────────────────────
const AttributeSetsView = () => {
  const orgId = pimOrgId();
  const [sets, setSets] = useState<AttributeSet[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [attributesJson, setAttributesJson] = useState(
    '[{"key":"brand","label":"Thương hiệu","type":"text","required":true}]'
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSets((await listAttributeSets(orgId, 1, 100)).items);
    } catch (e) {
      setError(errText(e, "Không tải được bộ thuộc tính."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createAttributeSet(orgId, {
        name,
        category: category || undefined,
        attributes: parseJson(attributesJson, []),
      });
      setNotice("Đã tạo bộ thuộc tính.");
      setName("");
      setCategory("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được bộ thuộc tính."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Bộ thuộc tính sản phẩm</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Tên bộ thuộc tính</Label>
                <Input value={name} onChange={e => setName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Danh mục</Label>
                <Input value={category} onChange={e => setCategory(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup className="mb-0">
                <Label>Thuộc tính (JSON: key, label, type, required, options)</Label>
                <Input
                  type="textarea"
                  rows={2}
                  value={attributesJson}
                  onChange={e => setAttributesJson(e.target.value)}
                />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!name}>
                Tạo bộ thuộc tính
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tên</th>
                  <th>Danh mục</th>
                  <th>Thuộc tính</th>
                  <th>Cập nhật</th>
                </tr>
              </thead>
              <tbody>
                {sets.map(s => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.category ?? "—"}</td>
                    <td>
                      {s.attributes
                        .map(a => `${a.label} (${a.type}${a.required ? ", bắt buộc" : ""})`)
                        .join("; ")}
                    </td>
                    <td>{fmtTime(s.updatedAt)}</td>
                  </tr>
                ))}
                {sets.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      Chưa có bộ thuộc tính nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Profiles + channel profiles + versions ─────────────────────────────────
const ProfilesView = () => {
  const orgId = pimOrgId();
  const [page, setPage] = useState<PageResult<ProductProfile> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [productId, setProductId] = useState("");
  const [attributeSetId, setAttributeSetId] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [longDescription, setLongDescription] = useState("");
  const [attributesJson, setAttributesJson] = useState("{}");
  const [mediaUrl, setMediaUrl] = useState("");

  const [selected, setSelected] = useState<ProductProfile | null>(null);
  const [channel, setChannel] = useState("shopee");
  const [effective, setEffective] = useState<EffectiveChannelProfile | null>(null);
  const [cpTitle, setCpTitle] = useState("");
  const [cpShort, setCpShort] = useState("");
  const [versions, setVersions] = useState<ProfileVersion[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await listProfiles(
          orgId,
          status ? { status: status as ProductProfile["status"] } : {},
          pageNo,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được hồ sơ sản phẩm."));
    } finally {
      setLoading(false);
    }
  }, [orgId, status, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setError(null);
    setNotice(null);
    try {
      const saved = await upsertProfile(orgId, {
        productId,
        attributeSetId: attributeSetId || undefined,
        shortDescription: shortDescription || undefined,
        longDescription: longDescription || undefined,
        attributes: parseJson<Record<string, unknown>>(attributesJson, {}),
        media: mediaUrl ? [{ kind: "image", url: mediaUrl }] : [],
      });
      setNotice(`Đã lưu hồ sơ (phiên bản ${saved.version}, độ đầy đủ ${saved.completeness}%).`);
      void load();
    } catch (e) {
      setError(errText(e, "Không lưu được hồ sơ."));
    }
  };

  const act = async (fn: () => Promise<ProductProfile>, ok: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      void load();
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    }
  };

  const openDetail = async (p: ProductProfile) => {
    setSelected(p);
    setEffective(null);
    setVersions([]);
    try {
      setVersions(await listProfileVersions(orgId, p.id));
    } catch (e) {
      setError(errText(e, "Không tải được lịch sử phiên bản."));
    }
  };

  const loadChannel = async () => {
    if (!selected) return;
    setError(null);
    try {
      setEffective(await getChannelProfile(orgId, selected.id, channel));
    } catch (e) {
      setError(errText(e, "Không tải được hồ sơ theo kênh."));
    }
  };

  const saveChannel = async () => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    try {
      await upsertChannelProfile(orgId, selected.id, channel, {
        title: cpTitle || undefined,
        shortDescription: cpShort || undefined,
      });
      setNotice("Đã lưu hồ sơ theo kênh.");
      void loadChannel();
    } catch (e) {
      setError(errText(e, "Không lưu được hồ sơ theo kênh."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hồ sơ sản phẩm (PIM)</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Product ID</Label>
                <Input value={productId} onChange={e => setProductId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Bộ thuộc tính (ID)</Label>
                <Input value={attributeSetId} onChange={e => setAttributeSetId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Mô tả ngắn</Label>
                <Input value={shortDescription} onChange={e => setShortDescription(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Thuộc tính (JSON)</Label>
                <Input value={attributesJson} onChange={e => setAttributesJson(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>URL ảnh chính</Label>
                <Input value={mediaUrl} onChange={e => setMediaUrl(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button color="primary" onClick={save} disabled={!productId}>
                Lưu
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3" style={{ maxWidth: 360 }}>
            <Label>Mô tả dài</Label>
            <Input
              type="textarea"
              rows={2}
              value={longDescription}
              onChange={e => setLongDescription(e.target.value)}
            />
          </FormGroup>
          <FormGroup className="mb-3" style={{ maxWidth: 240 }}>
            <Label>Lọc trạng thái</Label>
            <Input
              type="select"
              value={status}
              onChange={e => {
                setStatus(e.target.value);
                setPageNo(1);
              }}
            >
              <option value="">Tất cả</option>
              {Object.entries(PROFILE_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Input>
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Độ đầy đủ</th>
                  <th>Phiên bản</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(p => (
                  <tr key={p.id}>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openDetail(p)}>
                        {p.productId}
                      </Button>
                      <div className="text-muted fs-12">{p.shortDescription ?? ""}</div>
                    </td>
                    <td>{p.completeness}%</td>
                    <td>v{p.version}</td>
                    <td>
                      <Badge color={PROFILE_STATUS[p.status]?.color ?? "secondary"}>
                        {PROFILE_STATUS[p.status]?.label ?? p.status}
                      </Badge>
                      {p.status === "rejected" && p.rejectionReason && (
                        <div className="text-danger fs-12">{p.rejectionReason}</div>
                      )}
                    </td>
                    <td className="text-nowrap">
                      {p.status === "draft" && (
                        <Button size="sm" color="info" className="me-1" onClick={() => void act(() => submitProfile(orgId, p.id), "Đã gửi duyệt hồ sơ.")}>
                          Gửi duyệt
                        </Button>
                      )}
                      {p.status === "in-review" && (
                        <React.Fragment>
                          <Button size="sm" color="success" className="me-1" onClick={() => void act(() => approveProfile(orgId, p.id), "Đã duyệt hồ sơ.")}>
                            Duyệt
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            className="me-1"
                            onClick={() => {
                              const reason = window.prompt("Lý do từ chối?") ?? "";
                              if (reason) void act(() => rejectProfile(orgId, p.id, reason), "Đã từ chối hồ sơ.");
                            }}
                          >
                            Từ chối
                          </Button>
                        </React.Fragment>
                      )}
                      {p.status === "rejected" && (
                        <Button size="sm" color="warning" onClick={() => void act(() => reopenProfile(orgId, p.id), "Đã mở lại hồ sơ về nháp.")}>
                          Mở lại
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có hồ sơ nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>

      {selected && (
        <Card className="mt-3">
          <CardBody>
            <h5 className="card-title mb-3">
              Chi tiết hồ sơ — {selected.productId} (v{selected.version})
            </h5>
            <Row className="g-2 mb-3">
              <Col md={3}>
                <FormGroup className="mb-0">
                  <Label>Kênh</Label>
                  <Input value={channel} onChange={e => setChannel(e.target.value)} placeholder="shopee / lazada / website…" />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <Button color="primary" onClick={() => void loadChannel()}>
                  Xem hồ sơ kênh
                </Button>
              </Col>
              <Col md={3}>
                <FormGroup className="mb-0">
                  <Label>Tiêu đề riêng kênh</Label>
                  <Input value={cpTitle} onChange={e => setCpTitle(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup className="mb-0">
                  <Label>Mô tả ngắn riêng kênh</Label>
                  <Input value={cpShort} onChange={e => setCpShort(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <Button color="success" onClick={() => void saveChannel()}>
                  Lưu hồ sơ kênh
                </Button>
              </Col>
            </Row>
            {effective && (
              <div className="mb-3">
                <p className="mb-1">
                  <strong>Nội dung hiệu lực trên kênh {channel}:</strong>{" "}
                  {effective.effective.title ?? "(tiêu đề gốc)"} —{" "}
                  {effective.effective.shortDescription ?? "—"}
                </p>
                <p className="text-muted fs-13 mb-0">
                  Thuộc tính hiệu lực: {JSON.stringify(effective.effective.attributes)} · Media:{" "}
                  {effective.effective.media.length} mục
                  {effective.channelProfile
                    ? ` · Có ghi đè theo kênh (v${effective.channelProfile.version})`
                    : " · Chưa có ghi đè theo kênh"}
                </p>
              </div>
            )}
            <h6>Lịch sử phiên bản</h6>
            <Table responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Phạm vi</th>
                  <th>Phiên bản</th>
                  <th>Thay đổi</th>
                  <th>Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {versions.map(v => (
                  <tr key={v.id}>
                    <td>{v.scope}</td>
                    <td>v{v.version}</td>
                    <td>{v.diffSummary.join("; ")}</td>
                    <td>{fmtTime(v.createdAt)}</td>
                  </tr>
                ))}
                {versions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      Chưa có phiên bản nào được ghi.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
};

// ── Channel SKU mappings (configuration) ───────────────────────────────────
const ChannelSkuMappingsView = () => {
  const orgId = pimOrgId();
  const [page, setPage] = useState<PageResult<ChannelSkuMapping> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [channelFilter, setChannelFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [productId, setProductId] = useState("");
  const [channel, setChannel] = useState("");
  const [channelSku, setChannelSku] = useState("");
  const [externalSku, setExternalSku] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await listChannelSkuMappings(
          orgId,
          channelFilter ? { channel: channelFilter } : {},
          pageNo,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được ánh xạ SKU."));
    } finally {
      setLoading(false);
    }
  }, [orgId, channelFilter, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setError(null);
    setNotice(null);
    try {
      await setChannelSkuMapping(orgId, {
        productId,
        channel,
        channelSku,
        externalSku: externalSku || undefined,
      });
      setNotice("Đã lưu ánh xạ SKU.");
      void load();
    } catch (e) {
      setError(errText(e, "Không lưu được ánh xạ SKU."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Ánh xạ SKU theo kênh</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Product ID</Label>
                <Input value={productId} onChange={e => setProductId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Kênh</Label>
                <Input value={channel} onChange={e => setChannel(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>SKU trên kênh</Label>
                <Input value={channelSku} onChange={e => setChannelSku(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>SKU ngoài (tuỳ chọn)</Label>
                <Input value={externalSku} onChange={e => setExternalSku(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={save} disabled={!productId || !channel || !channelSku}>
                Lưu ánh xạ
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3" style={{ maxWidth: 240 }}>
            <Label>Lọc theo kênh</Label>
            <Input
              value={channelFilter}
              onChange={e => {
                setChannelFilter(e.target.value);
                setPageNo(1);
              }}
              placeholder="shopee…"
            />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Kênh</th>
                  <th>SKU kênh</th>
                  <th>SKU ngoài</th>
                  <th>Cập nhật</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(m => (
                  <tr key={m.id}>
                    <td>{m.productId}</td>
                    <td>{m.channel}</td>
                    <td>{m.channelSku}</td>
                    <td>{m.externalSku ?? "—"}</td>
                    <td>{fmtTime(m.updatedAt)}</td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có ánh xạ nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Price lists ────────────────────────────────────────────────────────────
const PriceListsView = () => {
  const orgId = pimOrgId();
  const [page, setPage] = useState<PageResult<PriceList> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [priority, setPriority] = useState("0");
  const [scopeChannel, setScopeChannel] = useState("");
  const [scopeBranch, setScopeBranch] = useState("");
  const [scopeSegment, setScopeSegment] = useState("");
  const [entriesJson, setEntriesJson] = useState(
    '[{"sku":"IP15-128-BLK","unitPrice":20990000,"compareAtPrice":22990000}]'
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listPriceLists(orgId, pageNo, 20));
    } catch (e) {
      setError(errText(e, "Không tải được bảng giá."));
    } finally {
      setLoading(false);
    }
  }, [orgId, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createPriceList(orgId, {
        name,
        priority: Number(priority) || 0,
        scope: {
          channel: scopeChannel || undefined,
          branchId: scopeBranch || undefined,
          segmentId: scopeSegment || undefined,
        },
        entries: parseJson(entriesJson, []),
      });
      setNotice("Đã tạo bảng giá.");
      setName("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được bảng giá."));
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await deletePriceList(orgId, id);
      setNotice("Đã xoá bảng giá.");
      void load();
    } catch (e) {
      setError(errText(e, "Không xoá được bảng giá."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Bảng giá theo kênh / chi nhánh / phân khúc</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Tên bảng giá</Label>
                <Input value={name} onChange={e => setName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup className="mb-0">
                <Label>Ưu tiên</Label>
                <Input type="number" value={priority} onChange={e => setPriority(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Phạm vi: kênh</Label>
                <Input value={scopeChannel} onChange={e => setScopeChannel(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Phạm vi: chi nhánh</Label>
                <Input value={scopeBranch} onChange={e => setScopeBranch(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Phạm vi: phân khúc</Label>
                <Input value={scopeSegment} onChange={e => setScopeSegment(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!name}>
                Tạo bảng giá
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3">
            <Label>Dòng giá (JSON: sku, unitPrice, compareAtPrice)</Label>
            <Input
              type="textarea"
              rows={2}
              value={entriesJson}
              onChange={e => setEntriesJson(e.target.value)}
            />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tên</th>
                  <th>Ưu tiên</th>
                  <th>Phạm vi</th>
                  <th>Dòng giá</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(l => (
                  <tr key={l.id}>
                    <td>{l.name}</td>
                    <td>{l.priority}</td>
                    <td>
                      {[l.scope.channel, l.scope.branchId, l.scope.segmentId]
                        .filter(Boolean)
                        .join(" · ") || "Tất cả"}
                    </td>
                    <td>
                      {l.entries.map(e => `${e.sku}: ${fmtVnd(e.unitPrice)}`).join("; ")}
                    </td>
                    <td>
                      <Button size="sm" color="danger" outline onClick={() => void remove(l.id)}>
                        Xoá
                      </Button>
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có bảng giá nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Price resolution tester ────────────────────────────────────────────────
const PriceResolutionView = () => {
  const orgId = pimOrgId();
  const [sku, setSku] = useState("");
  const [channel, setChannel] = useState("");
  const [branchId, setBranchId] = useState("");
  const [segmentId, setSegmentId] = useState("");
  const [result, setResult] = useState<PriceResolution | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setResult(
        await resolvePrice(orgId, {
          sku,
          channel: channel || undefined,
          branchId: branchId || undefined,
          segmentId: segmentId || undefined,
        })
      );
    } catch (e) {
      setError(errText(e, "Không tra cứu được giá."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tra cứu giá hiệu lực</h5>
          <p className="text-muted fs-13">
            Giá hiệu lực được quyết theo bảng giá có độ ưu tiên cao nhất khớp phạm vi
            (kênh / chi nhánh / phân khúc) tại thời điểm tra cứu; xung đột cùng độ ưu
            tiên sẽ bị API từ chối khi lưu bảng giá.
          </p>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>SKU</Label>
                <Input value={sku} onChange={e => setSku(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Kênh</Label>
                <Input value={channel} onChange={e => setChannel(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Chi nhánh</Label>
                <Input value={branchId} onChange={e => setBranchId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Phân khúc</Label>
                <Input value={segmentId} onChange={e => setSegmentId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={() => void run()} disabled={!sku || loading}>
                Tra cứu
              </Button>
            </Col>
          </Row>
          {result && (
            <div className="alert alert-success py-2 mb-0">
              SKU <strong>{result.sku}</strong>: giá bán <strong>{fmtVnd(result.unitPrice)}</strong>
              {result.compareAtPrice ? ` · giá so sánh ${fmtVnd(result.compareAtPrice)}` : ""} — từ
              bảng giá “{result.priceListName}” (ưu tiên {result.priority}), tra lúc{" "}
              {fmtTime(result.resolvedAt)}.
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Channel rule sets (configuration) ──────────────────────────────────────
const ChannelRuleSetsView = () => {
  const orgId = pimOrgId();
  const [rules, setRules] = useState<ChannelRuleSet[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [channel, setChannel] = useState("");
  const [fields, setFields] = useState<string[]>(["title", "media"]);
  const [minMedia, setMinMedia] = useState("1");
  const [requiredAttributes, setRequiredAttributes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRules(await listChannelRuleSets(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được luật kênh."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleField = (f: string) =>
    setFields(prev => (prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]));

  const save = async () => {
    setError(null);
    setNotice(null);
    try {
      await upsertChannelRuleSet(orgId, channel, {
        requiredFields: fields as ChannelRuleSet["requiredFields"],
        minMedia: Number(minMedia) || 0,
        requiredAttributes: requiredAttributes
          .split(",")
          .map(s => s.trim())
          .filter(Boolean),
      });
      setNotice("Đã lưu luật xuất bản cho kênh.");
      void load();
    } catch (e) {
      setError(errText(e, "Không lưu được luật kênh."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Luật xuất bản theo kênh</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Kênh</Label>
                <Input value={channel} onChange={e => setChannel(e.target.value)} placeholder="shopee…" />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label>Trường bắt buộc</Label>
                <div>
                  {PUBLISHABLE_FIELDS.map(f => (
                    <Label key={f} check className="me-3">
                      <Input
                        type="checkbox"
                        checked={fields.includes(f)}
                        onChange={() => toggleField(f)}
                      />{" "}
                      {f}
                    </Label>
                  ))}
                </div>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Số media tối thiểu</Label>
                <Input type="number" value={minMedia} onChange={e => setMinMedia(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Thuộc tính bắt buộc (phẩy)</Label>
                <Input value={requiredAttributes} onChange={e => setRequiredAttributes(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={save} disabled={!channel}>
                Lưu luật kênh
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Kênh</th>
                  <th>Trường bắt buộc</th>
                  <th>Media tối thiểu</th>
                  <th>Thuộc tính bắt buộc</th>
                </tr>
              </thead>
              <tbody>
                {rules.map(r => (
                  <tr key={r.id}>
                    <td>{r.channel}</td>
                    <td>{r.requiredFields.join(", ") || "—"}</td>
                    <td>{r.minMedia}</td>
                    <td>{r.requiredAttributes.join(", ") || "—"}</td>
                  </tr>
                ))}
                {rules.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      Chưa có luật kênh nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Bulk publishing ────────────────────────────────────────────────────────
const PublishBatchesView = () => {
  const orgId = pimOrgId();
  const [itemsJson, setItemsJson] = useState(
    '[{"productId":"","sku":"IP15-128-BLK","channel":"shopee"}]'
  );
  const [preview, setPreview] = useState<PublishPreview | null>(null);
  const [page, setPage] = useState<PageResult<PublishBatch> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [selected, setSelected] = useState<PublishBatch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listPublishBatches(orgId, pageNo, 20));
    } catch (e) {
      setError(errText(e, "Không tải được đợt xuất bản."));
    } finally {
      setLoading(false);
    }
  }, [orgId, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const items = (): PublishItemInput[] => parseJson<PublishItemInput[]>(itemsJson, []);

  const runPreview = async () => {
    setError(null);
    try {
      setPreview(await previewPublish(orgId, items()));
    } catch (e) {
      setError(errText(e, "Không xem trước được đợt xuất bản."));
    }
  };

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      const batch = await createPublishBatch(orgId, { items: items() });
      setNotice(`Đã tạo đợt xuất bản ${batch.number}.`);
      setSelected(batch);
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được đợt xuất bản."));
    }
  };

  const act = async (fn: () => Promise<PublishBatch>, ok: string) => {
    setError(null);
    setNotice(null);
    try {
      const batch = await fn();
      setSelected(batch);
      setNotice(ok);
      void load();
    } catch (e) {
      setError(errText(e, "Thao tác xuất bản thất bại."));
    }
  };

  const openBatch = async (id: string) => {
    try {
      setSelected(await getPublishBatch(orgId, id));
    } catch (e) {
      setError(errText(e, "Không tải được chi tiết đợt xuất bản."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Xuất bản hàng loạt lên kênh</h5>
          <p className="text-muted fs-13">
            Chỉ hồ sơ đã duyệt mới xuất bản được; mỗi mục được kiểm tra theo luật của
            kênh trước khi gửi. Việc gửi thực tế qua adapter của kênh (mock cho tới
            khi tích hợp kênh thật ở đợt pilot).
          </p>
          <FormGroup className="mb-3">
            <Label>Mục xuất bản (JSON: productId, sku, channel)</Label>
            <Input
              type="textarea"
              rows={3}
              value={itemsJson}
              onChange={e => setItemsJson(e.target.value)}
            />
          </FormGroup>
          <div className="d-flex gap-2 mb-3">
            <Button color="info" onClick={() => void runPreview()}>
              Xem trước (kiểm tra)
            </Button>
            <Button color="primary" onClick={() => void create()}>
              Tạo đợt xuất bản
            </Button>
          </div>
          {preview && (
            <div className="alert alert-info py-2">
              Xem trước: {preview.validCount} mục hợp lệ · {preview.errorCount} lỗi.{" "}
              {preview.items
                .flatMap(i => i.errors.map(er => `${i.sku}/${i.channel}: ${er.message}`))
                .join(" · ")}
            </div>
          )}
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Số đợt</th>
                  <th>Trạng thái</th>
                  <th>Số mục</th>
                  <th>Đã xuất bản</th>
                  <th>Lỗi</th>
                  <th>Tạo lúc</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(b => (
                  <tr key={b.id}>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openBatch(b.id)}>
                        {b.number}
                      </Button>
                    </td>
                    <td>
                      <Badge color={b.status === "published" ? "success" : b.status === "partially-published" ? "warning" : "secondary"}>
                        {b.status}
                      </Badge>
                    </td>
                    <td>{b.items.length}</td>
                    <td>{b.items.filter(i => i.status === "published").length}</td>
                    <td>{b.items.filter(i => i.status === "failed").length}</td>
                    <td>{fmtTime(b.createdAt)}</td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có đợt xuất bản nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>

      {selected && (
        <Card className="mt-3">
          <CardBody>
            <h5 className="card-title mb-3">Đợt {selected.number}</h5>
            <div className="d-flex gap-2 mb-3">
              <Button
                color="success"
                onClick={() => void act(() => publishBatch(orgId, selected.id), "Đã chạy xuất bản.")}
              >
                Xuất bản các mục đang chờ
              </Button>
              <Button
                color="warning"
                onClick={() => void act(() => resendPublishBatch(orgId, selected.id), "Đã gửi lại các mục lỗi.")}
              >
                Gửi lại mục lỗi
              </Button>
            </div>
            <Table responsive className="align-middle mb-3">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>SKU</th>
                  <th>Kênh</th>
                  <th>Trạng thái</th>
                  <th>Lỗi / cảnh báo</th>
                  <th>Lần thử</th>
                </tr>
              </thead>
              <tbody>
                {selected.items.map((i, idx) => (
                  <tr key={idx}>
                    <td>{i.productId}</td>
                    <td>{i.sku}</td>
                    <td>{i.channel}</td>
                    <td>
                      <Badge color={i.status === "published" ? "success" : i.status === "failed" ? "danger" : "secondary"}>
                        {i.status}
                      </Badge>
                    </td>
                    <td>
                      {[...i.errors, ...i.warnings].map(e => `${e.field}: ${e.message}`).join(" · ") || "—"}
                    </td>
                    <td>{i.attempts}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <h6>Lượt chạy</h6>
            <p className="text-muted fs-13 mb-0">
              {selected.runs.length === 0
                ? "Chưa có lượt chạy nào."
                : selected.runs
                    .map(
                      r =>
                        `${r.kind} lúc ${fmtTime(r.createdAt)}: ${r.publishedCount} thành công, ${r.failedCount} lỗi, ${r.skippedCount} bỏ qua`
                    )
                    .join(" · ")}
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
};

const PimSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Thông tin sản phẩm (PIM)" pageTitle="Sản phẩm & Kho" />
          {section === "attribute-sets" && <AttributeSetsView />}
          {section === "profiles" && <ProfilesView />}
          {section === "channel-sku-mappings" && <ChannelSkuMappingsView />}
          {section === "price-lists" && <PriceListsView />}
          {section === "price-resolution" && <PriceResolutionView />}
          {section === "channel-rule-sets" && <ChannelRuleSetsView />}
          {section === "publish-batches" && <PublishBatchesView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default PimSection;
