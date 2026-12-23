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
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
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
  type AttributeDefinition,
  type AttributeValueType,
  type PublishItemInput,
  type PublishPreview,
} from "@/lib/mer/pim";
import type { PageResult } from "@/lib/mer/api";
import { settlePanelLoads } from "@/lib/mer/panelLoad";
import {
  ErrorNotice,
  PanelErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";
import { useTranslation } from "react-i18next";
import {
  KeyValueFieldsEditor,
  ReadableValue,
  emptyKeyValueRow,
  keyValueRowsToObject,
  type KeyValueRow,
} from "@/components/mer/shared/KeyValue";
import { enumLabel, localizeRecordText } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

const PROFILE_STATUS: Record<string, { labelKey: string; color: string }> = {
  draft: { labelKey: "mer.pim.draft", color: "warning" },
  "in-review": { labelKey: "mer.pim.pendingReview", color: "info" },
  approved: { labelKey: "mer.pim.approved", color: "success" },
  rejected: { labelKey: "mer.pim.rejected", color: "danger" },
};

// ── Repeatable row editors (real fields instead of raw JSON) ────────────────
interface AttributeDefRow {
  key: string;
  label: string;
  type: AttributeValueType;
  required: boolean;
  options: string;
}

const AttributeDefinitionsEditor = ({
  rows,
  onChange,
}: {
  rows: AttributeDefRow[];
  onChange: (rows: AttributeDefRow[]) => void;
}) => {
  const { t } = useTranslation();
  const update = (index: number, patch: Partial<AttributeDefRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const keys = rows.map(row => row.key.trim());
  return (
    <div>
      {rows.map((row, index) => {
        const duplicate =
          row.key.trim() !== "" &&
          keys.filter(k => k === row.key.trim()).length > 1;
        return (
          <Row className="g-2 mb-2" key={index}>
            <Col md={2}>
              <FormGroup className="mb-0">
                {index === 0 && <Label>{t("mer.pim.attributeKey")}</Label>}
                <Input
                  value={row.key}
                  invalid={duplicate}
                  placeholder="brand-code"
                  onChange={e => update(index, { key: e.target.value })}
                />
                {duplicate && (
                  <div className="invalid-feedback d-block">
                    {t("mer.common.duplicateFieldName")}
                  </div>
                )}
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                {index === 0 && <Label>{t("mer.pim.attributeLabel")}</Label>}
                <Input
                  value={row.label}
                  onChange={e => update(index, { label: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                {index === 0 && <Label>{t("mer.pim.attributeType")}</Label>}
                <Input
                  type="select"
                  value={row.type}
                  onChange={e =>
                    update(index, { type: e.target.value as AttributeValueType })
                  }
                >
                  <option value="text">{t("mer.common.fieldTypeText")}</option>
                  <option value="number">{t("mer.common.fieldTypeNumber")}</option>
                  <option value="boolean">{t("mer.common.fieldTypeBoolean")}</option>
                  <option value="select">{t("mer.pim.attributeTypeSelect")}</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                {index === 0 && <Label>{t("mer.pim.optionsCommaSeparated")}</Label>}
                <Input
                  value={row.options}
                  disabled={row.type !== "select"}
                  onChange={e => update(index, { options: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup className="mb-0">
                {index === 0 && <Label>{t("mer.pim.requiredField")}</Label>}
                <Input
                  type="select"
                  value={row.required ? "yes" : "no"}
                  onChange={e => update(index, { required: e.target.value === "yes" })}
                >
                  <option value="yes">{t("mer.common.yes")}</option>
                  <option value="no">{t("mer.common.no")}</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button
                color="light"
                size="sm"
                aria-label={t("mer.common.removeRow")}
                onClick={() =>
                  onChange(
                    rows.length > 1
                      ? rows.filter((_, i) => i !== index)
                      : [{ key: "", label: "", type: "text", required: false, options: "" }]
                  )
                }
              >
                <i className="ri-delete-bin-line"></i>
              </Button>
            </Col>
          </Row>
        );
      })}
      <Button
        color="light"
        size="sm"
        onClick={() =>
          onChange([
            ...rows,
            { key: "", label: "", type: "text", required: false, options: "" },
          ])
        }
      >
        <i className="ri-add-line align-bottom me-1"></i>
        {t("mer.common.addRow")}
      </Button>
    </div>
  );
};

interface PriceEntryRow {
  sku: string;
  unitPrice: string;
  compareAtPrice: string;
}

const PriceEntriesEditor = ({
  rows,
  onChange,
}: {
  rows: PriceEntryRow[];
  onChange: (rows: PriceEntryRow[]) => void;
}) => {
  const { t } = useTranslation();
  const update = (index: number, patch: Partial<PriceEntryRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <div>
      {rows.map((row, index) => (
        <Row className="g-2 mb-2" key={index}>
          <Col md={4}>
            <FormGroup className="mb-0">
              {index === 0 && <Label>{t("mer.pim.sku")}</Label>}
              <Input
                value={row.sku}
                placeholder="IP15-128-BLK"
                onChange={e => update(index, { sku: e.target.value })}
              />
            </FormGroup>
          </Col>
          <Col md={3}>
            <FormGroup className="mb-0">
              {index === 0 && <Label>{t("mer.pim.unitPrice")}</Label>}
              <Input
                type="number"
                min={0}
                value={row.unitPrice}
                invalid={row.unitPrice !== "" && Number(row.unitPrice) < 0}
                onChange={e => update(index, { unitPrice: e.target.value })}
              />
            </FormGroup>
          </Col>
          <Col md={3}>
            <FormGroup className="mb-0">
              {index === 0 && <Label>{t("mer.pim.compareAtPrice")}</Label>}
              <Input
                type="number"
                min={0}
                value={row.compareAtPrice}
                invalid={row.compareAtPrice !== "" && Number(row.compareAtPrice) < 0}
                onChange={e => update(index, { compareAtPrice: e.target.value })}
              />
            </FormGroup>
          </Col>
          <Col md={2} className="d-flex align-items-end">
            <Button
              color="light"
              size="sm"
              aria-label={t("mer.common.removeRow")}
              onClick={() =>
                onChange(
                  rows.length > 1
                    ? rows.filter((_, i) => i !== index)
                    : [{ sku: "", unitPrice: "", compareAtPrice: "" }]
                )
              }
            >
              <i className="ri-delete-bin-line"></i>
            </Button>
          </Col>
        </Row>
      ))}
      <Button
        color="light"
        size="sm"
        onClick={() =>
          onChange([...rows, { sku: "", unitPrice: "", compareAtPrice: "" }])
        }
      >
        <i className="ri-add-line align-bottom me-1"></i>
        {t("mer.common.addRow")}
      </Button>
    </div>
  );
};

const PublishItemsEditor = ({
  rows,
  onChange,
}: {
  rows: PublishItemInput[];
  onChange: (rows: PublishItemInput[]) => void;
}) => {
  const { t } = useTranslation();
  const update = (index: number, patch: Partial<PublishItemInput>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <div>
      {rows.map((row, index) => (
        <Row className="g-2 mb-2" key={index}>
          <Col md={4}>
            <FormGroup className="mb-0">
              {index === 0 && <Label>{t("mer.common.productId")}</Label>}
              <Input
                value={row.productId}
                onChange={e => update(index, { productId: e.target.value })}
              />
            </FormGroup>
          </Col>
          <Col md={3}>
            <FormGroup className="mb-0">
              {index === 0 && <Label>{t("mer.pim.sku")}</Label>}
              <Input
                value={row.sku}
                placeholder="IP15-128-BLK"
                onChange={e => update(index, { sku: e.target.value })}
              />
            </FormGroup>
          </Col>
          <Col md={3}>
            <FormGroup className="mb-0">
              {index === 0 && <Label>{t("mer.pim.channel")}</Label>}
              <Input
                value={row.channel}
                placeholder="shopee / lazada / website"
                onChange={e => update(index, { channel: e.target.value })}
              />
            </FormGroup>
          </Col>
          <Col md={2} className="d-flex align-items-end">
            <Button
              color="light"
              size="sm"
              aria-label={t("mer.common.removeRow")}
              onClick={() =>
                onChange(
                  rows.length > 1
                    ? rows.filter((_, i) => i !== index)
                    : [{ productId: "", sku: "", channel: "shopee" }]
                )
              }
            >
              <i className="ri-delete-bin-line"></i>
            </Button>
          </Col>
        </Row>
      ))}
      <Button
        color="light"
        size="sm"
        onClick={() =>
          onChange([...rows, { productId: "", sku: "", channel: "shopee" }])
        }
      >
        <i className="ri-add-line align-bottom me-1"></i>
        {t("mer.common.addRow")}
      </Button>
    </div>
  );
};

// ── Attribute sets (configuration) ─────────────────────────────────────────
const AttributeSetsView = () => {
  const { t } = useTranslation();
  const orgId = pimOrgId();
  const [sets, setSets] = useState<AttributeSet[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [attributeRows, setAttributeRows] = useState<AttributeDefRow[]>([
    { key: "brand", label: t("mer.pim.exampleBrandLabel"), type: "text", required: true, options: "" },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSets((await listAttributeSets(orgId, 1, 100)).items);
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotLoadAttributeSets")));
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
        attributes: attributeRows
          .filter(row => row.key.trim() && row.label.trim())
          .map(
            (row): AttributeDefinition => ({
              key: row.key.trim(),
              label: row.label.trim(),
              type: row.type,
              required: row.required,
              ...(row.type === "select"
                ? {
                    options: row.options
                      .split(",")
                      .map(option => option.trim())
                      .filter(Boolean),
                  }
                : {}),
            })
          ),
      });
      setNotice(t("mer.pim.attributeSetCreated"));
      setName("");
      setCategory("");
      void load();
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotCreateTheAttributeSet")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.pim.productAttributeSets")}</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.attributeSetName")}</Label>
                <Input value={name} onChange={e => setName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.category")}</Label>
                <Input value={category} onChange={e => setCategory(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!name}>
                
                {t("mer.pim.createAttributeSet")}
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3">
            <Label>{t("mer.pim.attributeDefinitions")}</Label>
            <AttributeDefinitionsEditor rows={attributeRows} onChange={setAttributeRows} />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.pim.name")}</th>
                  <th>{t("mer.pim.category")}</th>
                  <th>{t("mer.pim.attributes")}</th>
                  <th>{t("mer.pim.updated")}</th>
                </tr>
              </thead>
              <tbody>
                {sets.map(s => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.category ? enumLabel(t, s.category) : "—"}</td>
                    <td>
                      {s.attributes
                        .map(a => `${a.label} (${enumLabel(t, a.type)}${a.required ? t("mer.pim.required") : ""})`)
                        .join("; ")}
                    </td>
                    <td>{fmtTime(s.updatedAt)}</td>
                  </tr>
                ))}
                {sets.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      
                      {t("mer.pim.noAttributeSetsYet")}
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
  const { t } = useTranslation();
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
  const [attributeValueRows, setAttributeValueRows] = useState<KeyValueRow[]>([
    emptyKeyValueRow(),
  ]);
  const [mediaUrl, setMediaUrl] = useState("");

  const [selected, setSelected] = useState<ProductProfile | null>(null);
  const [channel, setChannel] = useState("shopee");
  const [effective, setEffective] = useState<EffectiveChannelProfile | null>(null);
  const [cpTitle, setCpTitle] = useState("");
  const [cpShort, setCpShort] = useState("");
  const [versions, setVersions] = useState<ProfileVersion[]>([]);
  // Related panels of the open profile (version history, channel
  // profile): their failure is scoped to the detail card, never a
  // page-wide banner over the profile list/form.
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});
  const [rejecting, setRejecting] = useState<ProductProfile | null>(null);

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
      setError(errText(e, t("mer.pim.couldNotLoadProductProfiles")));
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
        attributes: keyValueRowsToObject(attributeValueRows),
        media: mediaUrl ? [{ kind: "image", url: mediaUrl }] : [],
      });
      setNotice(t("mer.pim.profileSavedVersionValueCompletenessValue", { v0: saved.version, v1: saved.completeness }));
      void load();
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotSaveTheProfile")));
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
      setError(errText(e, t("mer.pim.actionFailed")));
    }
  };

  const loadVersions = async (p: ProductProfile) => {
    setPanelErrors(prev => {
      const { versions: _versions, ...rest } = prev;
      return rest;
    });
    const { errors } = await settlePanelLoads([
      {
        key: "versions",
        load: () => listProfileVersions(orgId, p.id),
        apply: setVersions,
      },
    ]);
    if (errors.versions) {
      setPanelErrors(prev => ({
        ...prev,
        versions: errText(
          errors.versions,
          t("mer.pim.couldNotLoadVersionHistory")
        ),
      }));
    }
  };

  const openDetail = async (p: ProductProfile) => {
    setSelected(p);
    setEffective(null);
    setVersions([]);
    setPanelErrors({});
    await loadVersions(p);
  };

  const loadChannel = async () => {
    if (!selected) return;
    setPanelErrors(prev => {
      const { channel: _channel, ...rest } = prev;
      return rest;
    });
    const { errors } = await settlePanelLoads([
      {
        key: "channel",
        load: () => getChannelProfile(orgId, selected.id, channel),
        apply: setEffective,
      },
    ]);
    if (errors.channel) {
      setPanelErrors(prev => ({
        ...prev,
        channel: errText(
          errors.channel,
          t("mer.pim.couldNotLoadTheChannelProfile")
        ),
      }));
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
      setNotice(t("mer.pim.channelProfileSaved"));
      void loadChannel();
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotSaveTheChannelProfile")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.pim.productProfilesPim")}</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.common.productId")}</Label>
                <Input value={productId} onChange={e => setProductId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.attributeSetId")}</Label>
                <Input value={attributeSetId} onChange={e => setAttributeSetId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.shortDescription")}</Label>
                <Input value={shortDescription} onChange={e => setShortDescription(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.mainImageUrl")}</Label>
                <Input value={mediaUrl} onChange={e => setMediaUrl(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button color="primary" onClick={save} disabled={!productId}>
                
                {t("mer.pim.save")}
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3">
            <Label>{t("mer.pim.attributeValues")}</Label>
            <KeyValueFieldsEditor
              rows={attributeValueRows}
              onChange={setAttributeValueRows}
              namePlaceholder="brand-code"
            />
          </FormGroup>
          <FormGroup className="mb-3" style={{ maxWidth: 360 }}>
            <Label>{t("mer.pim.longDescription")}</Label>
            <Input
              type="textarea"
              rows={2}
              value={longDescription}
              onChange={e => setLongDescription(e.target.value)}
            />
          </FormGroup>
          <FormGroup className="mb-3" style={{ maxWidth: 240 }}>
            <Label>{t("mer.pim.filterByStatus")}</Label>
            <Input
              type="select"
              value={status}
              onChange={e => {
                setStatus(e.target.value);
                setPageNo(1);
              }}
            >
              <option value="">{t("mer.pim.all")}</option>
              {Object.entries(PROFILE_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {t(v.labelKey)}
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
                  <th>{t("mer.pim.product")}</th>
                  <th>{t("mer.pim.completeness")}</th>
                  <th>{t("mer.pim.version")}</th>
                  <th>{t("mer.pim.status")}</th>
                  <th>{t("mer.pim.action")}</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(p => (
                  <tr key={p.id}>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openDetail(p)}>
                        {p.shortDescription ?? t("mer.pim.productProfile")}
                      </Button>
                    </td>
                    <td>{p.completeness}%</td>
                    <td>v{p.version}</td>
                    <td>
                      <Badge color={PROFILE_STATUS[p.status]?.color ?? "secondary"}>
                        {PROFILE_STATUS[p.status] ? t(PROFILE_STATUS[p.status].labelKey) : enumLabel(t, p.status)}
                      </Badge>
                      {p.status === "rejected" && p.rejectionReason && (
                        <div className="text-danger fs-12">{p.rejectionReason}</div>
                      )}
                    </td>
                    <td className="text-nowrap">
                      {p.status === "draft" && (
                        <Button size="sm" color="info" className="me-1" onClick={() => void act(() => submitProfile(orgId, p.id), t("mer.pim.profileSubmittedForReview"))}>
                          
                          {t("mer.pim.submitForReview")}
                        </Button>
                      )}
                      {p.status === "in-review" && (
                        <React.Fragment>
                          <Button size="sm" color="success" className="me-1" onClick={() => void act(() => approveProfile(orgId, p.id), t("mer.pim.profileApproved"))}>
                            
                            {t("mer.pim.approve")}
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            className="me-1"
                            onClick={() => setRejecting(p)}
                          >
                            
                            {t("mer.pim.reject")}
                          </Button>
                        </React.Fragment>
                      )}
                      {p.status === "rejected" && (
                        <Button size="sm" color="warning" onClick={() => void act(() => reopenProfile(orgId, p.id), t("mer.pim.profileReopenedAsADraft"))}>
                          
                          {t("mer.pim.reopen")}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      
                      {t("mer.pim.noProfilesYet")}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
      <CrudFormModal
        isOpen={rejecting !== null}
        title={t("mer.pim.reject")}
        mode="action"
        entityId={rejecting?.id}
        fields={[{ name: "reason", label: t("mer.pim.rejectionReason"), type: "textarea", required: true }]}
        initialValues={{ reason: "" }}
        submitLabel={t("mer.pim.reject")}
        onClose={() => setRejecting(null)}
        onSubmit={async values => {
          if (!rejecting) return;
          await act(() => rejectProfile(orgId, rejecting.id, String(values.reason)), t("mer.pim.profileRejected"));
        }}
      />
        </CardBody>
      </Card>

      {selected && (
        <Card className="mt-3">
          <CardBody>
            <h5 className="card-title mb-3">
              
              {t("mer.pim.productProfileDetailsVersion")} {selected.version})
            </h5>
            <Row className="g-2 mb-3">
              <Col md={3}>
                <FormGroup className="mb-0">
                  <Label>{t("mer.pim.channel")}</Label>
                  <Input value={channel} onChange={e => { setChannel(e.target.value); setPanelErrors(prev => { const { channel: _channel, ...rest } = prev; return rest; }); }} placeholder="shopee / lazada / website…" />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <Button color="primary" onClick={() => void loadChannel()}>
                  
                  {t("mer.pim.viewChannelProfile")}
                </Button>
              </Col>
              <Col md={3}>
                <FormGroup className="mb-0">
                  <Label>{t("mer.pim.channelSpecificTitle")}</Label>
                  <Input value={cpTitle} onChange={e => setCpTitle(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup className="mb-0">
                  <Label>{t("mer.pim.channelSpecificShortDescription")}</Label>
                  <Input value={cpShort} onChange={e => setCpShort(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <Button color="success" onClick={() => void saveChannel()}>
                  
                  {t("mer.pim.saveChannelProfile")}
                </Button>
              </Col>
            </Row>
            <PanelErrorNotice
              error={panelErrors.channel ?? null}
              onRetry={() => void loadChannel()}
            />
            {effective && (
              <div className="mb-3">
                <p className="mb-1">
                  <strong>{t("mer.pim.effectiveChannelContent")} {channel}:</strong>{" "}
                  {effective.effective.title ?? t("mer.pim.originalTitle")} —{" "}
                  {effective.effective.shortDescription ?? "—"}
                </p>
                <p className="text-muted fs-13 mb-1">
                  {t("mer.pim.effectiveAttributes")} Media:{" "}
                  {effective.effective.media.length} {t("mer.pim.items")}
                  {effective.channelProfile
                    ? t("mer.pim.hasChannelOverrideVValue", { v0: effective.channelProfile.version })
                    : t("mer.pim.noChannelOverrideYet")}
                </p>
                <ReadableValue value={effective.effective.attributes} />
              </div>
            )}
            <h6>{t("mer.pim.versionHistory")}</h6>
            <PanelErrorNotice
              error={panelErrors.versions ?? null}
              onRetry={() => void loadVersions(selected)}
            />
            <Table responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.pim.scope")}</th>
                  <th>{t("mer.pim.version")}</th>
                  <th>{t("mer.pim.change")}</th>
                  <th>{t("mer.pim.time")}</th>
                </tr>
              </thead>
              <tbody>
                {versions.map(v => (
                  <tr key={v.id}>
                    <td>{enumLabel(t, v.scope)}</td>
                    <td>v{v.version}</td>
                    <td>{v.diffSummary.join("; ")}</td>
                    <td>{fmtTime(v.createdAt)}</td>
                  </tr>
                ))}
                {versions.length === 0 && !panelErrors.versions && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      
                      {t("mer.pim.noVersionsRecordedYet")}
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
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.pim.couldNotLoadSkuMappings")));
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
      setNotice(t("mer.pim.skuMappingSaved"));
      void load();
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotSaveTheSkuMapping")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.pim.skuMappingByChannel")}</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>{t("mer.common.productId")}</Label>
                <Input value={productId} onChange={e => setProductId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.channel")}</Label>
                <Input value={channel} onChange={e => setChannel(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.channelSku")}</Label>
                <Input value={channelSku} onChange={e => setChannelSku(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.externalSkuOptional")}</Label>
                <Input value={externalSku} onChange={e => setExternalSku(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={save} disabled={!productId || !channel || !channelSku}>
                
                {t("mer.pim.saveMapping")}
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3" style={{ maxWidth: 240 }}>
            <Label>{t("mer.pim.filterByChannel")}</Label>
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
                  <th>{t("mer.pim.channel")}</th>
                  <th>{t("mer.pim.channelSku902e")}</th>
                  <th>{t("mer.pim.externalSku")}</th>
                  <th>{t("mer.pim.updated")}</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(m => (
                  <tr key={m.id}>
                    <td>{enumLabel(t, m.channel)}</td>
                    <td>{m.channelSku}</td>
                    <td>{m.externalSku ?? "—"}</td>
                    <td>{fmtTime(m.updatedAt)}</td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      
                      {t("mer.pim.noMappingsYet")}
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
  const { t } = useTranslation();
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
  const [entryRows, setEntryRows] = useState<PriceEntryRow[]>([
    { sku: "IP15-128-BLK", unitPrice: "20990000", compareAtPrice: "22990000" },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listPriceLists(orgId, pageNo, 20));
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotLoadPriceLists")));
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
        entries: entryRows
          .filter(row => row.sku.trim())
          .map(row => ({
            sku: row.sku.trim(),
            unitPrice: Number(row.unitPrice) || 0,
            ...(row.compareAtPrice.trim()
              ? { compareAtPrice: Number(row.compareAtPrice) || 0 }
              : {}),
          })),
      });
      setNotice(t("mer.pim.priceListCreated"));
      setName("");
      void load();
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotCreateThePriceList")));
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await deletePriceList(orgId, id);
      setNotice(t("mer.pim.priceListDeleted"));
      void load();
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotDeleteThePriceList")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.pim.priceListsByChannelBranchSegment")}</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.priceListName")}</Label>
                <Input value={name} onChange={e => setName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.priority")}</Label>
                <Input type="number" value={priority} onChange={e => setPriority(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.scopeChannel")}</Label>
                <Input value={scopeChannel} onChange={e => setScopeChannel(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.scopeBranch")}</Label>
                <Input value={scopeBranch} onChange={e => setScopeBranch(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.scopeSegment")}</Label>
                <Input value={scopeSegment} onChange={e => setScopeSegment(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!name}>
                
                {t("mer.pim.createPriceList")}
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3">
            <Label>{t("mer.pim.priceRows")}</Label>
            <PriceEntriesEditor rows={entryRows} onChange={setEntryRows} />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.pim.name")}</th>
                  <th>{t("mer.pim.priority")}</th>
                  <th>{t("mer.pim.scope")}</th>
                  <th>{t("mer.pim.priceRows")}</th>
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
                        .join(" · ") || t("mer.pim.all")}
                    </td>
                    <td>
                      {l.entries.map(e => `${e.sku}: ${fmtVnd(e.unitPrice)}`).join("; ")}
                    </td>
                    <td>
                      <Button size="sm" color="danger" outline onClick={() => void remove(l.id)}>
                        
                        {t("mer.pim.delete")}
                      </Button>
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      
                      {t("mer.pim.noPriceListsYet")}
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
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.pim.couldNotLookUpThePrice")));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.pim.effectivePriceLookup")}</h5>
          <p className="text-muted fs-13">
            
            {t("mer.pim.theEffectivePriceIsDecidedByThe")}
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
                <Label>{t("mer.pim.channel")}</Label>
                <Input value={channel} onChange={e => setChannel(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.branch")}</Label>
                <Input value={branchId} onChange={e => setBranchId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.segment")}</Label>
                <Input value={segmentId} onChange={e => setSegmentId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={() => void run()} disabled={!sku || loading}>
                
                {t("mer.pim.lookUp")}
              </Button>
            </Col>
          </Row>
          {result && (
            <div className="alert alert-success py-2 mb-0">
              SKU <strong>{result.sku}</strong>{t("mer.pim.sellingPrice")} <strong>{fmtVnd(result.unitPrice)}</strong>
              {result.compareAtPrice ? t("mer.pim.compareAtPriceValue", { v0: fmtVnd(result.compareAtPrice) }) : ""}  {t("mer.pim.fromPriceList")}{result.priceListName}{t("mer.pim.priority9b22")} {result.priority}{t("mer.pim.lookedUpAt")}{" "}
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
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.pim.couldNotLoadChannelRules")));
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
      setNotice(t("mer.pim.channelPublishingRuleSaved"));
      void load();
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotSaveTheChannelRule")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.pim.publishingRulesByChannel")}</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.channel")}</Label>
                <Input value={channel} onChange={e => setChannel(e.target.value)} placeholder="shopee…" />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.requiredFields")}</Label>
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
                <Label>{t("mer.pim.minimumMediaCount")}</Label>
                <Input type="number" value={minMedia} onChange={e => setMinMedia(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>{t("mer.pim.requiredAttributesCommaSeparated")}</Label>
                <Input value={requiredAttributes} onChange={e => setRequiredAttributes(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={save} disabled={!channel}>
                
                {t("mer.pim.saveChannelRule")}
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.pim.channel")}</th>
                  <th>{t("mer.pim.requiredFields")}</th>
                  <th>{t("mer.pim.minimumMedia")}</th>
                  <th>{t("mer.pim.requiredAttributes")}</th>
                </tr>
              </thead>
              <tbody>
                {rules.map(r => (
                  <tr key={r.id}>
                    <td>{enumLabel(t, r.channel)}</td>
                    <td>{r.requiredFields.join(", ") || "—"}</td>
                    <td>{r.minMedia}</td>
                    <td>{r.requiredAttributes.join(", ") || "—"}</td>
                  </tr>
                ))}
                {rules.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      
                      {t("mer.pim.noChannelRulesYet")}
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
  const { t } = useTranslation();
  const orgId = pimOrgId();
  const [itemRows, setItemRows] = useState<PublishItemInput[]>([
    { productId: "", sku: "IP15-128-BLK", channel: "shopee" },
  ]);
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
      setError(errText(e, t("mer.pim.couldNotLoadPublishBatches")));
    } finally {
      setLoading(false);
    }
  }, [orgId, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const items = (): PublishItemInput[] =>
    itemRows.filter(row => row.productId.trim() || row.sku.trim());

  const runPreview = async () => {
    setError(null);
    try {
      setPreview(await previewPublish(orgId, items()));
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotPreviewThePublishBatch")));
    }
  };

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      const batch = await createPublishBatch(orgId, { items: items() });
      setNotice(t("mer.pim.publishBatchCreatedValue", { v0: batch.number }));
      setSelected(batch);
      void load();
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotCreateThePublishBatch")));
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
      setError(errText(e, t("mer.pim.publishingActionFailed")));
    }
  };

  const openBatch = async (id: string) => {
    try {
      setSelected(await getPublishBatch(orgId, id));
    } catch (e) {
      setError(errText(e, t("mer.pim.couldNotLoadPublishBatchDetails")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.pim.bulkPublishingToChannels")}</h5>
          <p className="text-muted fs-13">
            
            {t("mer.pim.onlyApprovedProfilesCanBePublishedEach")}
          </p>
          <FormGroup className="mb-3">
            <Label>{t("mer.pim.publishItems")}</Label>
            <PublishItemsEditor rows={itemRows} onChange={setItemRows} />
          </FormGroup>
          <div className="d-flex gap-2 mb-3">
            <Button color="info" onClick={() => void runPreview()}>
              
              {t("mer.pim.previewValidate")}
            </Button>
            <Button color="primary" onClick={() => void create()}>
              
              {t("mer.pim.createPublishBatch")}
            </Button>
          </div>
          {preview && (
            <div className="alert alert-info py-2">
              
              {t("mer.pim.preview")} {preview.validCount}  {t("mer.pim.validItems")} {preview.errorCount}  {t("mer.pim.errors")}{" "}
              {preview.items
                .flatMap(i => i.errors.map(er => `${i.sku}/${enumLabel(t, i.channel)}: ${localizeRecordText(t, er, "message")}`))
                .join(" · ")}
            </div>
          )}
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.pim.batchCount")}</th>
                  <th>{t("mer.pim.status")}</th>
                  <th>{t("mer.pim.itemCount")}</th>
                  <th>{t("mer.pim.published")}</th>
                  <th>{t("mer.pim.error")}</th>
                  <th>{t("mer.pim.createdAt")}</th>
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
                        {enumLabel(t, b.status)}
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
                      
                      {t("mer.pim.noPublishBatchesYet")}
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
            <h5 className="card-title mb-3">{t("mer.pim.batch")} {selected.number}</h5>
            <div className="d-flex gap-2 mb-3">
              <Button
                color="success"
                onClick={() => void act(() => publishBatch(orgId, selected.id), t("mer.pim.publishingRunCompleted"))}
              >
                
                {t("mer.pim.publishPendingItems")}
              </Button>
              <Button
                color="warning"
                onClick={() => void act(() => resendPublishBatch(orgId, selected.id), t("mer.pim.failedItemsResent"))}
              >
                
                {t("mer.pim.resendFailedItems")}
              </Button>
            </div>
            <Table responsive className="align-middle mb-3">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>{t("mer.pim.channel")}</th>
                  <th>{t("mer.pim.status")}</th>
                  <th>{t("mer.pim.errorsWarnings")}</th>
                  <th>{t("mer.pim.attempts")}</th>
                </tr>
              </thead>
              <tbody>
                {selected.items.map((i, idx) => (
                  <tr key={idx}>
                    <td>{i.sku}</td>
                    <td>{enumLabel(t, i.channel)}</td>
                    <td>
                      <Badge color={i.status === "published" ? "success" : i.status === "failed" ? "danger" : "secondary"}>
                        {enumLabel(t, i.status)}
                      </Badge>
                    </td>
                    <td>
                      {[...i.errors, ...i.warnings].map(e => localizeRecordText(t, e, "message")).join(" · ") || "—"}
                    </td>
                    <td>{i.attempts}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <h6>{t("mer.pim.runs")}</h6>
            <p className="text-muted fs-13 mb-0">
              {selected.runs.length === 0
                ? t("mer.pim.noRunsYet")
                : selected.runs
                    .map(
                      r =>
                        t("mer.pim.valueAtValueValueSucceededValueErrors", { v0: r.kind, v1: fmtTime(r.createdAt), v2: r.publishedCount, v3: r.failedCount, v4: r.skippedCount })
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
  const { t } = useTranslation();
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title={t("mer.pim.productInformationPim")} pageTitle={t("mer.pim.productsInventory")} />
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
