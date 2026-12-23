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
import { useTranslation } from "react-i18next";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import {
  ErrorNotice,
  Pager,
  PanelErrorNotice,
  SuccessNotice,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import RichTextEditor from "@/components/mer/shared/RichTextEditor";
import MediaPicker from "@/components/mer/shared/MediaPicker";
import CatalogPicker from "@/components/mer/shared/CatalogPicker";
import SeoBox, { type SeoValue } from "@/components/mer/shared/SeoBox";
import {
  CheckList,
  EditorCard,
  QuickAdd,
} from "@/components/mer/catalog/ProductEditor";
import { slugifyName } from "@/lib/mer/catalog";
import { matchesSearch } from "@/lib/mer/text";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";
import {
  blogOrgId,
  createBlogCategory,
  createBlogEntry,
  createBlogTag,
  deleteBlogCategory,
  deleteBlogTag,
  getBlogEntry,
  listBlogCategories,
  listBlogEntries,
  listBlogTags,
  listContentTypes,
  transitionBlogEntry,
  updateBlogCategory,
  updateBlogEntry,
  updateBlogTag,
  type BlogCategory,
  type BlogEntry,
  type BlogTag,
  type ContentType,
  type EntryStatus,
} from "@/lib/mer/blog";
import type { PageResult } from "@/lib/mer/api";

// ─────────────────────────────────────────────────────────────────────────────
// Blog admin (BLOG-01, Botble style): Posts / Categories / Tags tabs
// over content-cms. The post editor is a full page — title, permalink
// preview, excerpt, schema fields rendered by type (richtext gets the
// CKEditor + Add media), featured image, categories/tags assignment,
// featured flag, SEO box, and the editorial workflow transitions.
// Published/archived posts must return to draft before editing
// (backend rule), which the publish card surfaces honestly.
// ─────────────────────────────────────────────────────────────────────────────

const statusColor = (status: EntryStatus): string =>
  status === "published"
    ? "success"
    : status === "in_review"
      ? "warning"
      : status === "archived"
        ? "dark"
        : "secondary";

const NEXT_TRANSITIONS: Record<EntryStatus, EntryStatus[]> = {
  draft: ["in_review", "archived"],
  in_review: ["draft", "published"],
  published: ["draft", "archived"],
  archived: [],
};

export default function BlogSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(blogOrgId);
  const [tab, setTab] = useState<"posts" | "categories" | "tags">("posts");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  if (creating || editingId) {
    return (
      <PostEditor
        orgId={orgId}
        entryId={editingId}
        onExit={() => {
          setCreating(false);
          setEditingId(null);
        }}
      />
    );
  }

  return (
    <div>
      <div className="d-flex gap-2 mb-3 flex-wrap">
        {(
          [
            ["posts", t("mer.blog.tabPosts")],
            ["categories", t("mer.blog.tabCategories")],
            ["tags", t("mer.blog.tabTags")],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            color={tab === key ? "primary" : "light"}
            onClick={() => setTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>
      {tab === "posts" && (
        <PostList
          orgId={orgId}
          onCreate={() => setCreating(true)}
          onEdit={id => setEditingId(id)}
        />
      )}
      {tab === "categories" && <CategoryManager orgId={orgId} />}
      {tab === "tags" && <TagManager orgId={orgId} />}
    </div>
  );
}

function PostList({
  orgId,
  onCreate,
  onEdit,
}: {
  orgId: string;
  onCreate: () => void;
  onEdit: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState<PageResult<BlogEntry> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [tags, setTags] = useState<BlogTag[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([
      listBlogCategories(orgId).catch(() => []),
      listBlogTags(orgId).catch(() => []),
    ]).then(([categoryRows, tagRows]) => {
      setCategories(categoryRows);
      setTags(tagRows);
    });
  }, [orgId]);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(
        await listBlogEntries(
          orgId,
          {
            search: q.trim().replace(/\s+/g, " ") || undefined,
            status: (status || undefined) as EntryStatus | undefined,
            categoryId: categoryId || undefined,
          },
          pageNum,
          20
        )
      );
      setError(null);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, q, status, categoryId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const categoryName = (id: string) =>
    categories.find(category => category.id === id)?.name ?? id;
  const tagName = (id: string) => tags.find(tag => tag.id === id)?.name ?? id;

  return (
    <Card>
      <CardBody>
        <ErrorNotice error={error} />
        <Row className="g-2 mb-3">
          <Col md={5}>
            <Input
              value={q}
              onChange={e => {
                setQ(e.target.value);
                setPageNum(1);
              }}
              placeholder={t("mer.blog.searchPosts")}
            />
          </Col>
          <Col md={2}>
            <Input
              type="select"
              value={status}
              onChange={e => {
                setStatus(e.target.value);
                setPageNum(1);
              }}
            >
              <option value="">{t("mer.blog.allStatuses")}</option>
              {(["draft", "in_review", "published", "archived"] as const).map(
                entryStatus => (
                  <option key={entryStatus} value={entryStatus}>
                    {t(`mer.blog.status.${entryStatus}`)}
                  </option>
                )
              )}
            </Input>
          </Col>
          <Col md={3}>
            <Input
              type="select"
              value={categoryId}
              onChange={e => {
                setCategoryId(e.target.value);
                setPageNum(1);
              }}
            >
              <option value="">{t("mer.blog.allCategories")}</option>
              {categories.map(category => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Input>
          </Col>
          <Col md={2} className="text-end">
            <Button color="primary" onClick={onCreate}>
              <i className="ri-add-line me-1" />
              {t("mer.blog.addPost")}
            </Button>
          </Col>
        </Row>
        {!page ? (
          <div className="text-center py-4">
            <Spinner />
          </div>
        ) : page.items.length === 0 ? (
          <p className="text-muted text-center py-4 mb-0">
            {t("mer.blog.noPosts")}
          </p>
        ) : (
          <div className="table-responsive">
            <Table className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("mer.blog.title")}</th>
                  <th>{t("mer.blog.categories")}</th>
                  <th>{t("mer.blog.tags")}</th>
                  <th>{t("mer.blog.status")}</th>
                  <th>{t("mer.blog.updatedAt")}</th>
                  <th className="text-end">{t("mer.catalog.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {page.items.map(entry => (
                  <tr key={entry.id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        {entry.featuredImage && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={entry.featuredImage}
                            alt=""
                            className="rounded"
                            style={{
                              width: 48,
                              height: 36,
                              objectFit: "cover",
                            }}
                          />
                        )}
                        <div>
                          <div className="fw-medium">
                            {entry.title}
                            {entry.isFeatured && (
                              <i className="ri-star-fill text-warning ms-1" />
                            )}
                          </div>
                          <div className="text-muted fs-12 font-monospace">
                            /bai-viet/{entry.slug}/ · {entry.typeCode} ·{" "}
                            {entry.locale}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="fs-13">
                      {(entry.categoryIds ?? []).map(categoryName).join(", ") ||
                        "—"}
                    </td>
                    <td className="fs-13">
                      {(entry.tagIds ?? []).map(tagName).join(", ") || "—"}
                    </td>
                    <td>
                      <Badge color={statusColor(entry.status)}>
                        {t(`mer.blog.status.${entry.status}`)}
                      </Badge>
                    </td>
                    <td className="fs-13">{fmtTime(entry.updatedAt)}</td>
                    <td className="text-end">
                      <Button
                        size="sm"
                        color="light"
                        onClick={() => onEdit(entry.id)}
                      >
                        <i className="ri-pencil-fill me-1" />
                        {t("mer.catalog.edit")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        <Pager page={page} onChange={setPageNum} />
      </CardBody>
    </Card>
  );
}

type MediaTarget = "featured" | "seo" | `field:${string}` | null;

function PostEditor({
  orgId,
  entryId,
  onExit,
}: {
  orgId: string;
  entryId: string | null;
  onExit: () => void;
}) {
  const { t } = useTranslation();
  const [entry, setEntry] = useState<BlogEntry | null>(null);
  const [types, setTypes] = useState<ContentType[]>([]);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [tags, setTags] = useState<BlogTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [mediaTarget, setMediaTarget] = useState<MediaTarget>(null);

  const [typeCode, setTypeCode] = useState("");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [locale, setLocale] = useState("vi");
  const [excerpt, setExcerpt] = useState("");
  const [fields, setFields] = useState<Record<string, unknown>>({});
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [relatedProductIds, setRelatedProductIds] = useState<string[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [featuredImage, setFeaturedImage] = useState("");
  const [seo, setSeo] = useState<SeoValue>({});

  const applyEntry = useCallback((record: BlogEntry) => {
    setEntry(record);
    setTypeCode(record.typeCode);
    setTitle(record.title);
    setSlug(record.slug);
    setSlugTouched(true);
    setLocale(record.locale);
    setExcerpt(record.excerpt ?? "");
    setFields(record.fields ?? {});
    setCategoryIds(record.categoryIds ?? []);
    setTagIds(record.tagIds ?? []);
    setRelatedProductIds(record.relatedProductIds ?? []);
    setIsFeatured(record.isFeatured === true);
    setFeaturedImage(record.featuredImage ?? "");
    setSeo(record.seo ?? {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const relatedLoad = settlePanelLoads([
        {
          key: "types",
          load: () => listContentTypes(orgId),
          apply: rows => {
            if (cancelled) return;
            const typeRows = rows as ContentType[];
            setTypes(typeRows);
            if (!entryId && typeRows.length > 0) {
              setTypeCode(typeRows[0].code);
            }
          },
        },
        {
          key: "categories",
          load: () => listBlogCategories(orgId),
          apply: rows => {
            if (!cancelled) setCategories(rows as BlogCategory[]);
          },
        },
        {
          key: "tags",
          load: () => listBlogTags(orgId),
          apply: rows => {
            if (!cancelled) setTags(rows as BlogTag[]);
          },
        },
      ]).then(result => {
        if (!cancelled) {
          setPanelErrors(panelErrorTexts(result.errors, errText));
        }
      });
      try {
        if (entryId) {
          applyEntry(await getBlogEntry(orgId, entryId));
        }
        if (!cancelled) setError(null);
      } catch (e) {
        if (!cancelled) setError(errText(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
      await relatedLoad;
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [orgId, entryId, applyEntry]);

  const activeType = types.find(type => type.code === typeCode);
  const permalinkSlug = slugTouched ? slugifyName(slug) : slugifyName(title);
  const editable = !entry || entry.status === "draft" || entry.status === "in_review";

  const save = async (): Promise<BlogEntry | null> => {
    if (title.trim() === "") {
      setError(t("mer.blog.titleRequired"));
      return null;
    }
    if (!typeCode) {
      setError(t("mer.blog.noContentType"));
      return null;
    }
    // Drop empty optional field values so schema validation sees a
    // clean payload (required fields still error server-side).
    const cleanFields: Record<string, unknown> = {};
    for (const field of activeType?.fields ?? []) {
      const value = fields[field.key];
      if (value === undefined || value === null || value === "") continue;
      cleanFields[field.key] =
        field.type === "number" ? Number(value) : value;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body = {
        slug: permalinkSlug || undefined,
        title: title.trim(),
        locale,
        fields: cleanFields,
        categoryIds,
        tagIds,
        relatedProductIds,
        isFeatured,
        featuredImage: featuredImage || undefined,
        excerpt: excerpt.trim() || undefined,
        seo: {
          title: seo.title?.trim() || undefined,
          description: seo.description?.trim() || undefined,
          image: seo.image?.trim() || undefined,
          index: seo.index,
        },
      };
      const saved = entry
        ? await updateBlogEntry(orgId, entry.id, body)
        : await createBlogEntry(orgId, { ...body, typeCode });
      applyEntry(saved);
      setNotice(t("mer.blog.saved"));
      return saved;
    } catch (e) {
      setError(errText(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const transition = async (to: EntryStatus) => {
    if (!entry) return;
    setBusy(true);
    setError(null);
    try {
      applyEntry(await transitionBlogEntry(orgId, entry.id, to));
      setNotice(t("mer.blog.transitioned", { v1: t(`mer.blog.status.${to}`) }));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const onMediaSelect = (urls: string[]) => {
    if (urls.length === 0 || !mediaTarget) return;
    if (mediaTarget === "featured") setFeaturedImage(urls[0]);
    else if (mediaTarget === "seo") setSeo(prev => ({ ...prev, image: urls[0] }));
    else if (mediaTarget.startsWith("field:")) {
      const key = mediaTarget.slice("field:".length);
      const field = activeType?.fields.find(entry => entry.key === key);
      if (field?.type === "media") {
        setFields(prev => ({ ...prev, [key]: urls[0] }));
      } else {
        const images = urls
          .map(url => `<p><img src="${url}" alt="" /></p>`)
          .join("");
        setFields(prev => ({
          ...prev,
          [key]: `${String(prev[key] ?? "")}${images}`,
        }));
      }
    }
  };

  const toggle = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => (id: string) =>
    setter(list.includes(id) ? list.filter(entry => entry !== id) : [...list, id]);

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner />
      </div>
    );
  }

  return (
    <div>
      <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
        <Button color="light" size="sm" onClick={onExit}>
          <i className="ri-arrow-left-line me-1" />
          {t("mer.blog.backToList")}
        </Button>
        <h4 className="mb-0 flex-grow-1">
          {entry ? t("mer.blog.editPost") : t("mer.blog.createPost")}
        </h4>
        {entry && (
          <Badge color={statusColor(entry.status)}>
            {t(`mer.blog.status.${entry.status}`)}
          </Badge>
        )}
        <Button
          color="primary"
          disabled={busy || !editable}
          onClick={() => void save()}
        >
          <i className="ri-save-line me-1" />
          {t("mer.productEditor.save")}
        </Button>
        <Button
          color="success"
          disabled={busy || !editable}
          onClick={async () => {
            if (await save()) onExit();
          }}
        >
          {t("mer.productEditor.saveAndExit")}
        </Button>
      </div>
      <ErrorNotice error={error} />
      {Object.entries(panelErrors).map(([key, message]) => (
        <PanelErrorNotice key={key} error={message} />
      ))}
      <SuccessNotice message={notice} />
      {entry && !editable && (
        <Alert color="warning" className="py-2">
          {t("mer.blog.notEditableHint")}
        </Alert>
      )}
      {types.length === 0 && (
        <Alert color="warning" className="py-2">
          {t("mer.blog.noContentType")}
        </Alert>
      )}
      <Row>
        <Col xl={8}>
          <EditorCard title={t("mer.blog.basicInfo")}>
            <Row>
              <Col md={8}>
                <FormGroup>
                  <Label htmlFor="blog-title">
                    {t("mer.blog.title")} <span className="text-danger">*</span>
                  </Label>
                  <Input
                    id="blog-title"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder={t("mer.blog.titlePlaceholder")}
                  />
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label htmlFor="blog-type">{t("mer.blog.contentType")}</Label>
                  <Input
                    id="blog-type"
                    type="select"
                    value={typeCode}
                    disabled={Boolean(entry)}
                    onChange={e => {
                      setTypeCode(e.target.value);
                      setFields({});
                    }}
                  >
                    {types.map(type => (
                      <option key={type.code} value={type.code}>
                        {type.name} ({type.code})
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
            </Row>
            <FormGroup>
              <Label htmlFor="blog-slug">{t("mer.productEditor.permalink")}</Label>
              <div className="d-flex align-items-center gap-1 flex-wrap">
                <span className="text-muted fs-13">/bai-viet/</span>
                <Input
                  id="blog-slug"
                  bsSize="sm"
                  style={{ maxWidth: 320 }}
                  value={slugTouched ? slug : permalinkSlug}
                  onChange={e => {
                    setSlug(e.target.value);
                    setSlugTouched(true);
                  }}
                />
                <span className="text-muted fs-13">/</span>
              </div>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label htmlFor="blog-excerpt">{t("mer.blog.excerpt")}</Label>
              <Input
                id="blog-excerpt"
                type="textarea"
                rows={3}
                value={excerpt}
                onChange={e => setExcerpt(e.target.value)}
                placeholder={t("mer.blog.excerptPlaceholder")}
              />
              <div className="text-muted fs-12 mt-1 text-end">
                {excerpt.length}/1000
              </div>
            </FormGroup>
          </EditorCard>

          {(activeType?.fields ?? []).map(field => (
            <EditorCard
              key={field.key}
              title={`${field.label}${field.required ? " *" : ""}`}
              headerExtra={
                field.type === "richtext" || field.type === "media" ? (
                  <Button
                    size="sm"
                    color="light"
                    onClick={() => setMediaTarget(`field:${field.key}`)}
                  >
                    <i className="ri-image-add-line me-1" />
                    {t("mer.productEditor.addMedia")}
                  </Button>
                ) : undefined
              }
            >
              {field.type === "richtext" ? (
                <RichTextEditor
                  value={String(fields[field.key] ?? "")}
                  onChange={html =>
                    setFields(prev => ({ ...prev, [field.key]: html }))
                  }
                  minHeight={260}
                  ariaLabel={field.label}
                />
              ) : field.type === "select" ? (
                <Input
                  type="select"
                  value={String(fields[field.key] ?? "")}
                  onChange={e =>
                    setFields(prev => ({ ...prev, [field.key]: e.target.value }))
                  }
                >
                  <option value="">—</option>
                  {(field.options ?? []).map(option => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Input>
              ) : field.type === "boolean" ? (
                <div className="form-check form-switch">
                  <Input
                    type="checkbox"
                    className="form-check-input"
                    id={`blog-field-${field.key}`}
                    checked={fields[field.key] === true}
                    onChange={e =>
                      setFields(prev => ({
                        ...prev,
                        [field.key]: e.target.checked,
                      }))
                    }
                  />
                  <Label
                    className="form-check-label"
                    htmlFor={`blog-field-${field.key}`}
                  >
                    {field.label}
                  </Label>
                </div>
              ) : field.type === "media" ? (
                <div>
                  {typeof fields[field.key] === "string" &&
                    fields[field.key] !== "" && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={String(fields[field.key])}
                        alt=""
                        className="rounded mb-2"
                        style={{ maxHeight: 160, maxWidth: "100%" }}
                      />
                    )}
                  <Input
                    value={String(fields[field.key] ?? "")}
                    onChange={e =>
                      setFields(prev => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    placeholder="https://"
                  />
                </div>
              ) : (
                <Input
                  type={
                    field.type === "number"
                      ? "number"
                      : field.type === "date"
                        ? "date"
                        : "text"
                  }
                  value={String(fields[field.key] ?? "")}
                  onChange={e =>
                    setFields(prev => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                />
              )}
            </EditorCard>
          ))}

          <EditorCard title={t("mer.blog.relatedProducts")}>
            <p className="text-muted small">
              {t("mer.blog.relatedProductsHint")}
            </p>
            <CatalogPicker
              mode="product"
              value={relatedProductIds}
              disabled={!editable}
              onChange={refs => setRelatedProductIds(refs)}
            />
          </EditorCard>

          <EditorCard title={t("mer.productEditor.seo")}>
            <SeoBox
              value={seo}
              onChange={setSeo}
              fallbackTitle={title}
              fallbackDescription={excerpt}
              permalinkPath={`/bai-viet/${permalinkSlug || "…"}/`}
              onPickImage={() => setMediaTarget("seo")}
            />
          </EditorCard>
        </Col>

        <Col xl={4}>
          <EditorCard title={t("mer.productEditor.publish")}>
            <FormGroup>
              <Label htmlFor="blog-locale">{t("mer.blog.locale")}</Label>
              <Input
                id="blog-locale"
                type="select"
                value={locale}
                onChange={e => setLocale(e.target.value)}
              >
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
              </Input>
            </FormGroup>
            <div className="form-check form-switch mb-3">
              <Input
                type="checkbox"
                className="form-check-input"
                id="blog-featured"
                checked={isFeatured}
                onChange={e => setIsFeatured(e.target.checked)}
              />
              <Label className="form-check-label" htmlFor="blog-featured">
                {t("mer.blog.isFeatured")}
              </Label>
            </div>
            {entry && (
              <div className="text-muted fs-12 mb-3">
                <div>
                  {t("mer.productEditor.createdAt")}: {fmtTime(entry.createdAt)}
                </div>
                <div>
                  {t("mer.productEditor.updatedAt")}: {fmtTime(entry.updatedAt)}
                </div>
                {entry.publishedAt && (
                  <div>
                    {t("mer.blog.publishedAt")}: {fmtTime(entry.publishedAt)}
                  </div>
                )}
              </div>
            )}
            <div className="d-grid gap-2">
              <Button
                color="primary"
                disabled={busy || !editable}
                onClick={() => void save()}
              >
                <i className="ri-save-line me-1" />
                {t("mer.productEditor.save")}
              </Button>
              <Button
                color="success"
                disabled={busy || !editable}
                onClick={async () => {
                  if (await save()) onExit();
                }}
              >
                {t("mer.productEditor.saveAndExit")}
              </Button>
              {entry &&
                NEXT_TRANSITIONS[entry.status].map(to => (
                  <Button
                    key={to}
                    color="light"
                    disabled={busy}
                    onClick={() => void transition(to)}
                  >
                    {t("mer.blog.moveTo", {
                      v1: t(`mer.blog.status.${to}`),
                    })}
                  </Button>
                ))}
            </div>
          </EditorCard>

          <EditorCard title={t("mer.blog.featuredImage")}>
            {featuredImage ? (
              <div className="position-relative mb-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={featuredImage}
                  alt=""
                  className="w-100 rounded"
                  style={{ maxHeight: 200, objectFit: "cover" }}
                />
                <Button
                  size="sm"
                  color="danger"
                  className="position-absolute top-0 end-0 m-2"
                  onClick={() => setFeaturedImage("")}
                >
                  <i className="ri-close-line" />
                </Button>
              </div>
            ) : (
              <div
                className="border rounded bg-light d-flex align-items-center justify-content-center text-muted mb-2"
                style={{ height: 120 }}
              >
                <i className="ri-image-line fs-24" />
              </div>
            )}
            <Button
              size="sm"
              color="light"
              className="w-100"
              onClick={() => setMediaTarget("featured")}
            >
              <i className="ri-image-add-line me-1" />
              {t("mer.productEditor.chooseImage")}
            </Button>
          </EditorCard>

          <EditorCard title={t("mer.blog.categories")}>
            <CheckList
              items={categories.map(category => ({
                id: category.id,
                label: category.parentId
                  ? `— ${category.name}`
                  : category.name,
              }))}
              selected={categoryIds}
              onToggle={toggle(categoryIds, setCategoryIds)}
              searchPlaceholder={t("mer.productEditor.searchCategories")}
              emptyText={t("mer.blog.noCategories")}
            />
            <QuickAdd
              placeholder={t("mer.productEditor.newCategory")}
              buttonLabel={t("mer.productEditor.add")}
              onAdd={async name => {
                try {
                  const created = await createBlogCategory(orgId, {
                    name,
                    slug: slugifyName(name),
                  });
                  setCategories(prev => [created, ...prev]);
                  setCategoryIds(prev => [...prev, created.id]);
                } catch (e) {
                  setError(errText(e));
                }
              }}
            />
          </EditorCard>

          <EditorCard title={t("mer.blog.tags")}>
            <CheckList
              items={tags.map(tag => ({ id: tag.id, label: tag.name }))}
              selected={tagIds}
              onToggle={toggle(tagIds, setTagIds)}
              searchPlaceholder={t("mer.productEditor.searchTags")}
              emptyText={t("mer.blog.noTags")}
            />
            <QuickAdd
              placeholder={t("mer.productEditor.newTag")}
              buttonLabel={t("mer.productEditor.add")}
              onAdd={async name => {
                try {
                  const created = await createBlogTag(orgId, {
                    name,
                    slug: slugifyName(name),
                  });
                  setTags(prev => [created, ...prev]);
                  setTagIds(prev => [...prev, created.id]);
                } catch (e) {
                  setError(errText(e));
                }
              }}
            />
          </EditorCard>
        </Col>
      </Row>

      <MediaPicker
        isOpen={mediaTarget !== null}
        onClose={() => setMediaTarget(null)}
        onSelect={onMediaSelect}
        multiple={Boolean(
          mediaTarget?.startsWith("field:") &&
            activeType?.fields.find(
              field => `field:${field.key}` === mediaTarget
            )?.type === "richtext"
        )}
      />
    </div>
  );
}

interface BlogTaxonomyRow {
  id: string;
  name: string;
  slug: string;
  parentId?: string;
  description?: string;
  image?: string;
  seo?: SeoValue;
}

function BlogTaxonomyManager({
  orgId,
  kind,
}: {
  orgId: string;
  kind: "categories" | "tags";
}) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<BlogTaxonomyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteRow, setDeleteRow] = useState<BlogTaxonomyRow | null>(null);
  const [draft, setDraft] = useState<{
    id?: string;
    name: string;
    slug: string;
    parentId: string;
    description: string;
    image: string;
    seoTitle: string;
    seoDescription: string;
    seoIndex: boolean;
  }>({
    name: "",
    slug: "",
    parentId: "",
    description: "",
    image: "",
    seoTitle: "",
    seoDescription: "",
    seoIndex: true,
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      setRows(
        kind === "categories"
          ? await listBlogCategories(orgId)
          : await listBlogTags(orgId)
      );
      setError(null);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, kind]);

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

  const save = () =>
    act(async () => {
      const body = {
        name: draft.name.trim(),
        slug: draft.slug.trim() || slugifyName(draft.name),
        parentId: kind === "categories" ? draft.parentId || null : undefined,
        description: draft.description.trim() || undefined,
        image: draft.image || undefined,
        seo: {
          title: draft.seoTitle.trim() || undefined,
          description: draft.seoDescription.trim() || undefined,
          index: draft.seoIndex,
        },
      };
      if (kind === "categories") {
        if (draft.id) await updateBlogCategory(orgId, draft.id, body);
        else await createBlogCategory(orgId, body);
      } else {
        if (draft.id) await updateBlogTag(orgId, draft.id, body);
        else await createBlogTag(orgId, body);
      }
      setDraft({
        name: "",
        slug: "",
        parentId: "",
        description: "",
        image: "",
        seoTitle: "",
        seoDescription: "",
        seoIndex: true,
      });
    }, t("mer.blog.saved"));

  const visible = rows.filter(row =>
    matchesSearch(search, row.name, row.slug, row.description)
  );
  const parentName = (id?: string) =>
    rows.find(row => row.id === id)?.name ?? "";

  return (
    <Row>
      <Col xl={7}>
        <Card>
          <CardBody>
            <ErrorNotice error={error} />
            <SuccessNotice message={notice} />
            <Input
              className="mb-3"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t("mer.blog.searchTaxonomy")}
            />
            {loading ? (
              <div className="text-center py-4">
                <Spinner />
              </div>
            ) : visible.length === 0 ? (
              <p className="text-muted text-center py-4 mb-0">
                {kind === "categories"
                  ? t("mer.blog.noCategories")
                  : t("mer.blog.noTags")}
              </p>
            ) : (
              <Table responsive size="sm" className="align-middle mb-0">
                <tbody>
                  {visible.map(row => (
                    <tr key={row.id}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          {row.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={row.image}
                              alt=""
                              className="rounded"
                              style={{
                                width: 40,
                                height: 30,
                                objectFit: "cover",
                              }}
                            />
                          )}
                          <div>
                            <span className="fw-medium">{row.name}</span>
                            {row.parentId && (
                              <span className="text-muted fs-12">
                                {" "}
                                · {parentName(row.parentId)}
                              </span>
                            )}
                            <div className="text-muted fs-12 font-monospace">
                              /{kind === "categories" ? "danh-muc" : "the"}/
                              {row.slug}/
                            </div>
                            {row.description && (
                              <div className="text-muted fs-12">
                                {row.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-end text-nowrap">
                        <Button
                          size="sm"
                          color="light"
                          className="me-1"
                          onClick={() =>
                            setDraft({
                              id: row.id,
                              name: row.name,
                              slug: row.slug,
                              parentId: row.parentId ?? "",
                              description: row.description ?? "",
                              image: row.image ?? "",
                              seoTitle: row.seo?.title ?? "",
                              seoDescription: row.seo?.description ?? "",
                              seoIndex: row.seo?.index !== false,
                            })
                          }
                        >
                          <i className="ri-pencil-fill" />
                        </Button>
                        <Button
                          size="sm"
                          color="danger"
                          outline
                          onClick={() => setDeleteRow(row)}
                        >
                          <i className="ri-delete-bin-line" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardBody>
        </Card>
      </Col>
      <Col xl={5}>
        <EditorCard
          title={
            draft.id
              ? t("mer.blog.editTaxonomy")
              : kind === "categories"
                ? t("mer.blog.addCategory")
                : t("mer.blog.addTag")
          }
        >
          <FormGroup>
            <Label>{t("mer.optionsTaxonomy.name")}</Label>
            <Input
              value={draft.name}
              onChange={e => setDraft({ ...draft, name: e.target.value })}
            />
          </FormGroup>
          <FormGroup>
            <Label>{t("mer.productEditor.permalink")}</Label>
            <Input
              value={draft.slug}
              onChange={e => setDraft({ ...draft, slug: e.target.value })}
              placeholder={slugifyName(draft.name)}
            />
          </FormGroup>
          {kind === "categories" && (
            <FormGroup>
              <Label>{t("mer.blog.parentCategory")}</Label>
              <Input
                type="select"
                value={draft.parentId}
                onChange={e =>
                  setDraft({ ...draft, parentId: e.target.value })
                }
              >
                <option value="">{t("mer.blog.noParent")}</option>
                {rows
                  .filter(row => row.id !== draft.id)
                  .map(row => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
              </Input>
            </FormGroup>
          )}
          <FormGroup>
            <Label>{t("mer.blog.description")}</Label>
            <Input
              type="textarea"
              rows={2}
              value={draft.description}
              onChange={e =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
          </FormGroup>
          <FormGroup>
            <Label>{t("mer.blog.image")}</Label>
            {draft.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={draft.image}
                alt=""
                className="rounded mb-2 d-block"
                style={{ maxHeight: 120, maxWidth: "100%", objectFit: "cover" }}
              />
            )}
            <div className="d-flex gap-2">
              <Input
                value={draft.image}
                onChange={e => setDraft({ ...draft, image: e.target.value })}
                placeholder="https://"
              />
              <Button color="light" onClick={() => setMediaOpen(true)}>
                <i className="ri-image-line me-1" />
                {t("mer.productEditor.chooseImage")}
              </Button>
            </div>
          </FormGroup>
          <FormGroup>
            <Label className="d-flex justify-content-between">
              <span>{t("mer.seoBox.seoTitle")}</span>
              <span className="fs-12 text-muted">
                {draft.seoTitle.length}/60
              </span>
            </Label>
            <Input
              value={draft.seoTitle}
              maxLength={255}
              onChange={e => setDraft({ ...draft, seoTitle: e.target.value })}
            />
          </FormGroup>
          <FormGroup>
            <Label className="d-flex justify-content-between">
              <span>{t("mer.seoBox.seoDescription")}</span>
              <span className="fs-12 text-muted">
                {draft.seoDescription.length}/160
              </span>
            </Label>
            <Input
              type="textarea"
              rows={2}
              value={draft.seoDescription}
              maxLength={500}
              onChange={e =>
                setDraft({ ...draft, seoDescription: e.target.value })
              }
            />
          </FormGroup>
          <FormGroup>
            <Label>{t("mer.seoBox.indexing")}</Label>
            <Input
              type="select"
              value={draft.seoIndex ? "index" : "noindex"}
              onChange={e =>
                setDraft({ ...draft, seoIndex: e.target.value === "index" })
              }
            >
              <option value="index">{t("mer.seoBox.index")}</option>
              <option value="noindex">{t("mer.seoBox.noindex")}</option>
            </Input>
          </FormGroup>
          <Button
            color="primary"
            className="w-100"
            disabled={draft.name.trim() === ""}
            onClick={() => void save()}
          >
            {draft.id ? t("mer.optionsTaxonomy.save") : t("mer.optionsTaxonomy.add")}
          </Button>
        </EditorCard>
      </Col>
      <EntityPage
        isOpen={deleteRow !== null}
        title={t("mer.blog.deleteTaxonomyConfirm")}
        mode="delete"
        entityId={deleteRow?.id}
        onClose={() => setDeleteRow(null)}
        footer={
          <>
            <Button color="light" onClick={() => setDeleteRow(null)}>
              {t("mer.common.cancel")}
            </Button>
            <Button
              color="danger"
              onClick={() => {
                const row = deleteRow;
                if (!row) return;
                setDeleteRow(null);
                void act(
                  () =>
                    kind === "categories"
                      ? deleteBlogCategory(orgId, row.id)
                      : deleteBlogTag(orgId, row.id),
                  t("mer.blog.deleted")
                );
              }}
            >
              {t("mer.common.delete")}
            </Button>
          </>
        }
      >
        {deleteRow && (
          <p className="mb-0">
            <span className="fw-medium">{deleteRow.name}</span>{" "}
            <span className="text-muted font-monospace">
              /{kind === "categories" ? "danh-muc" : "the"}/{deleteRow.slug}/
            </span>
          </p>
        )}
      </EntityPage>
      <MediaPicker
        isOpen={mediaOpen}
        onClose={() => setMediaOpen(false)}
        onSelect={urls => {
          if (urls[0]) setDraft(prev => ({ ...prev, image: urls[0] }));
        }}
      />
    </Row>
  );
}

function CategoryManager({ orgId }: { orgId: string }) {
  return <BlogTaxonomyManager orgId={orgId} kind="categories" />;
}

function TagManager({ orgId }: { orgId: string }) {
  return <BlogTaxonomyManager orgId={orgId} kind="tags" />;
}
