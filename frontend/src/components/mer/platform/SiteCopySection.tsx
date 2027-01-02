"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  FormFeedback,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  OrgSiteHeader,
  SuccessNotice,
  WriteButton,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import { entityIntentFromPathname } from "@/components/mer/shared/entityRoute";
import { getDefaultOrgId } from "@/lib/mer/auth";
import { merGet, merPatch, merPost } from "@/lib/mer/api";
import { matchesSearch } from "@/lib/mer/text";

// ─────────────────────────────────────────────────────────────────────────────
// Site-copy editor (Muse 010, task 006): the mer-platform "site-copy"
// items (slug + locale, e.g. landing vi/en with ~763 strings) edited
// string by string in the admin — labelled fields by key path, never
// a raw JSON box, no popup: list at /modules/mer-platform/site-copy,
// detail at /modules/mer-platform/site-copy/<id>/edit with breadcrumb.
//
// Data contract (existing mer-platform API, no new backend route):
//  - GET   /orgs/:orgId/mer-platform/items?kind=site-copy&pageSize=200
//  - GET   /orgs/:orgId/mer-platform/items/:itemId
//  - PATCH /orgs/:orgId/mer-platform/items/:itemId  { data: {version, copy} }
//    (backend re-validates the whole text tree, records audit
//    before/after, requires mer-platform.manage)
//  - POST  /orgs/:orgId/mer-platform/items/:itemId/transition { to }
//    draft <-> published editorial flow; only published reaches web.
// Editing a published item saves in place (the public site reads the
// new copy immediately); unpublish first to stage changes as draft.
// ─────────────────────────────────────────────────────────────────────────────

const MANAGE = "mer-platform.manage";
const LIST_PATH = "/modules/mer-platform/site-copy";
const PAGE_SIZE = 50;
const MAX_STRING_LENGTH = 4000;
// Mirror of the backend siteCopyTree guard so invalid text is flagged
// inline before the save round-trip; the backend stays authoritative.
const SCRIPT_PATTERN = /<\s*script|javascript\s*:|on\w+\s*=/i;

type ItemStatus = "draft" | "published" | "archived";

interface SiteCopyItem {
  id: string;
  kind: string;
  slug: string;
  locale: string;
  title: string;
  summary: string;
  data: { version?: number; copy?: unknown };
  status: ItemStatus;
  version: number;
  publishedAt?: number;
  createdAt: number;
  updatedAt: number;
}

interface CopyField {
  /** Key path segments from the copy root, e.g. ["landing", "seoTitle"]. */
  segments: (string | number)[];
  /** Dotted label shown to the admin, e.g. "landing.seoTitle". */
  path: string;
  value: string;
}

/** Flatten a copy tree into labelled string fields (arrays by index). */
function flattenCopy(value: unknown, segments: (string | number)[] = []): CopyField[] {
  if (typeof value === "string") {
    return [{ segments, path: segments.join("."), value }];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => flattenCopy(entry, [...segments, index]));
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) =>
      flattenCopy(entry, [...segments, key])
    );
  }
  return [];
}

/** Immutable set of one string leaf; every other leaf is preserved. */
function setCopyValue(tree: unknown, segments: (string | number)[], next: string): unknown {
  if (segments.length === 0) return next;
  const [head, ...rest] = segments;
  if (Array.isArray(tree)) {
    const copy = [...tree];
    copy[head as number] = setCopyValue(copy[head as number], rest, next);
    return copy;
  }
  const record = { ...((tree as Record<string, unknown>) ?? {}) };
  record[head as string] = setCopyValue(record[head as string], rest, next);
  return record;
}

function statusColor(status: ItemStatus): string {
  if (status === "published") return "success";
  if (status === "draft") return "warning";
  return "secondary";
}

function StatusBadge({ status }: { status: ItemStatus }) {
  const { t } = useTranslation();
  return <Badge color={statusColor(status)}>{t(`mer.siteCopy.status.${status}`)}</Badge>;
}

async function transition(orgId: string, itemId: string, to: ItemStatus): Promise<SiteCopyItem> {
  return merPost<SiteCopyItem>(
    `/orgs/${encodeURIComponent(orgId)}/mer-platform/items/${encodeURIComponent(itemId)}/transition`,
    { to }
  );
}

function SiteCopyList() {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [items, setItems] = useState<SiteCopyItem[] | null>(null);
  const [search, setSearch] = useState("");
  const [localeFilter, setLocaleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      const page = await merGet<{ items: SiteCopyItem[] }>(
        `/orgs/${encodeURIComponent(orgId)}/mer-platform/items`,
        { params: { kind: "site-copy", page: 1, pageSize: 200 } }
      );
      setItems(page.items ?? []);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () =>
      (items ?? []).filter(
        item =>
          (!localeFilter || item.locale === localeFilter) &&
          (!statusFilter || item.status === statusFilter) &&
          (!search || matchesSearch(search, item.slug, item.title, item.locale, item.status))
      ),
    [items, search, localeFilter, statusFilter]
  );

  const act = async (item: SiteCopyItem, to: ItemStatus) => {
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await transition(orgId, item.id, to);
      setNotice(t(to === "published" ? "mer.siteCopy.publishedOk" : "mer.siteCopy.unpublishedOk"));
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={t("mer.siteCopy.title")}
          pageTitle="MER Platform"
          trail={[
            { label: "MER Platform", href: "/modules/mer-platform/dashboard" },
            { label: t("mer.siteCopy.title") },
          ]}
        />
        <OrgSiteHeader orgId={orgId} />
        <p className="text-muted">{t("mer.siteCopy.hint")}</p>
        <ErrorNotice error={error} />
        <SuccessNotice message={notice} />
        <Card>
          <CardHeader>
            <Row className="g-2">
              <Col md={6}>
                <Input
                  type="search"
                  placeholder={t("mer.siteCopy.searchItems")}
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                />
              </Col>
              <Col md={3}>
                <Input
                  type="select"
                  value={localeFilter}
                  onChange={event => setLocaleFilter(event.target.value)}
                  aria-label={t("mer.siteCopy.locale")}
                >
                  <option value="">{t("mer.siteCopy.allLocales")}</option>
                  <option value="vi">vi</option>
                  <option value="en">en</option>
                </Input>
              </Col>
              <Col md={3}>
                <Input
                  type="select"
                  value={statusFilter}
                  onChange={event => setStatusFilter(event.target.value)}
                  aria-label={t("mer.siteCopy.statusLabel")}
                >
                  <option value="">{t("mer.siteCopy.allStatuses")}</option>
                  <option value="draft">{t("mer.siteCopy.status.draft")}</option>
                  <option value="published">{t("mer.siteCopy.status.published")}</option>
                  <option value="archived">{t("mer.siteCopy.status.archived")}</option>
                </Input>
              </Col>
            </Row>
          </CardHeader>
          <CardBody>
            {!items && !error ? (
              <div className="text-center py-5">
                <Spinner />
              </div>
            ) : (
              <>
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.siteCopy.item")}</th>
                      <th>{t("mer.siteCopy.locale")}</th>
                      <th>{t("mer.siteCopy.statusLabel")}</th>
                      <th>{t("mer.siteCopy.stringCount")}</th>
                      <th>{t("mer.siteCopy.version")}</th>
                      <th>{t("mer.siteCopy.updated")}</th>
                      <th>{t("mer.common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map(item => (
                      <tr key={item.id}>
                        <td>
                          <Link href={`${LIST_PATH}/${encodeURIComponent(item.id)}/edit`}>
                            {item.title || item.slug}
                          </Link>
                          <div>
                            <small className="text-muted">{item.slug}</small>
                          </div>
                        </td>
                        <td>
                          <Badge color="light" className="text-dark">
                            {item.locale}
                          </Badge>
                        </td>
                        <td>
                          <StatusBadge status={item.status} />
                        </td>
                        <td>{flattenCopy(item.data?.copy).length}</td>
                        <td>{item.version}</td>
                        <td>{fmtTime(item.updatedAt)}</td>
                        <td>
                          <div className="d-flex gap-2 flex-wrap">
                            <Link
                              href={`${LIST_PATH}/${encodeURIComponent(item.id)}/edit`}
                              className="btn btn-sm btn-primary"
                            >
                              <i className="ri-edit-line me-1" aria-hidden="true" />
                              {t("mer.siteCopy.editStrings")}
                            </Link>
                            {item.status !== "published" ? (
                              <WriteButton
                                permission={MANAGE}
                                color="success"
                                size="sm"
                                disabled={busyId === item.id}
                                onClick={() => void act(item, "published")}
                              >
                                {t("mer.siteCopy.publish")}
                              </WriteButton>
                            ) : (
                              <WriteButton
                                permission={MANAGE}
                                color="light"
                                size="sm"
                                disabled={busyId === item.id}
                                onClick={() => void act(item, "draft")}
                              >
                                {t("mer.siteCopy.unpublish")}
                              </WriteButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                {visible.length === 0 ? (
                  <p className="text-muted mt-3 mb-0">{t("mer.siteCopy.emptyItems")}</p>
                ) : null}
              </>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function SiteCopyDetail({ itemId }: { itemId: string }) {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const router = useRouter();
  const [item, setItem] = useState<SiteCopyItem | null>(null);
  const [draftCopy, setDraftCopy] = useState<unknown>(null);
  const [search, setSearch] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      const loaded = await merGet<SiteCopyItem>(
        `/orgs/${encodeURIComponent(orgId)}/mer-platform/items/${encodeURIComponent(itemId)}`
      );
      if (loaded.kind !== "site-copy") {
        setError(t("mer.siteCopy.notSiteCopy"));
        return;
      }
      setItem(loaded);
      setDraftCopy(loaded.data?.copy ?? {});
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, itemId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const originalFields = useMemo(
    () => flattenCopy(item?.data?.copy),
    [item]
  );
  const originalByPath = useMemo(
    () => new Map(originalFields.map(field => [field.path, field.value])),
    [originalFields]
  );
  const draftFields = useMemo(() => flattenCopy(draftCopy), [draftCopy]);
  const changedPaths = useMemo(
    () =>
      new Set(
        draftFields
          .filter(field => originalByPath.get(field.path) !== field.value)
          .map(field => field.path)
      ),
    [draftFields, originalByPath]
  );
  const invalidPaths = useMemo(
    () =>
      new Set(
        draftFields
          .filter(
            field =>
              field.value.length > MAX_STRING_LENGTH || SCRIPT_PATTERN.test(field.value)
          )
          .map(field => field.path)
      ),
    [draftFields]
  );
  const visible = useMemo(
    () =>
      draftFields.filter(
        field =>
          (!onlyChanged || changedPaths.has(field.path)) &&
          (!search || matchesSearch(search, field.path, field.value))
      ),
    [draftFields, search, onlyChanged, changedPaths]
  );
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageFields = visible.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, onlyChanged]);

  const save = async () => {
    if (!item || changedPaths.size === 0 || invalidPaths.size > 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await merPatch<SiteCopyItem>(
        `/orgs/${encodeURIComponent(orgId)}/mer-platform/items/${encodeURIComponent(item.id)}`,
        { data: { version: item.data?.version ?? 1, copy: draftCopy } }
      );
      setItem(saved);
      setDraftCopy(saved.data?.copy ?? {});
      setNotice(
        t(
          saved.status === "published"
            ? "mer.siteCopy.savedPublished"
            : "mer.siteCopy.savedDraft"
        )
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const act = async (to: ItemStatus) => {
    if (!item) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const next = await transition(orgId, item.id, to);
      setItem(next);
      setNotice(t(to === "published" ? "mer.siteCopy.publishedOk" : "mer.siteCopy.unpublishedOk"));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={item ? `${item.slug} · ${item.locale}` : t("mer.siteCopy.title")}
          pageTitle="MER Platform"
          trail={[
            { label: "MER Platform", href: "/modules/mer-platform/dashboard" },
            { label: t("mer.siteCopy.title"), href: LIST_PATH },
            { label: item ? `${item.slug} · ${item.locale}` : itemId },
          ]}
        />
        <OrgSiteHeader orgId={orgId} />
        <ErrorNotice error={error} />
        <SuccessNotice message={notice} />
        {!item && !error ? (
          <div className="text-center py-5">
            <Spinner />
          </div>
        ) : item ? (
          <>
            <Card>
              <CardHeader className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                <div>
                  <h5 className="mb-0">{item.title || item.slug}</h5>
                  <small className="text-muted">
                    {item.slug} · {item.locale} · {t("mer.siteCopy.version")} {item.version}
                  </small>
                </div>
                <div className="d-flex gap-2 flex-wrap align-items-center">
                  <StatusBadge status={item.status} />
                  <Button color="light" onClick={() => router.push(LIST_PATH)}>
                    {t("mer.common.back")}
                  </Button>
                  {item.status !== "published" ? (
                    <WriteButton
                      permission={MANAGE}
                      color="success"
                      disabled={busy || changedPaths.size > 0}
                      onClick={() => void act("published")}
                    >
                      {t("mer.siteCopy.publish")}
                    </WriteButton>
                  ) : (
                    <WriteButton
                      permission={MANAGE}
                      color="light"
                      disabled={busy}
                      onClick={() => void act("draft")}
                    >
                      {t("mer.siteCopy.unpublish")}
                    </WriteButton>
                  )}
                  <WriteButton
                    permission={MANAGE}
                    color="primary"
                    disabled={busy || changedPaths.size === 0 || invalidPaths.size > 0}
                    onClick={() => void save()}
                  >
                    {t("mer.siteCopy.save", { count: changedPaths.size })}
                  </WriteButton>
                </div>
              </CardHeader>
              <CardBody>
                {item.summary ? <p className="text-muted">{item.summary}</p> : null}
                <Row className="text-muted small">
                  <Col md={3}>
                    {t("mer.siteCopy.stringCount")}: {draftFields.length}
                  </Col>
                  <Col md={3}>
                    {t("mer.siteCopy.changedCount")}: {changedPaths.size}
                  </Col>
                  <Col md={3}>
                    {t("mer.siteCopy.updated")}: {fmtTime(item.updatedAt)}
                  </Col>
                  <Col md={3}>
                    {t("mer.siteCopy.publishedAt")}:{" "}
                    {item.publishedAt ? fmtTime(item.publishedAt) : "—"}
                  </Col>
                </Row>
                {item.status === "published" ? (
                  <Alert color="info" className="mt-3 mb-0">
                    {t("mer.siteCopy.publishedHint")}
                  </Alert>
                ) : (
                  <Alert color="warning" className="mt-3 mb-0">
                    {t("mer.siteCopy.draftHint")}
                  </Alert>
                )}
                {changedPaths.size > 0 && item.status !== "published" ? (
                  <p className="text-muted small mt-2 mb-0">
                    {t("mer.siteCopy.saveBeforePublish")}
                  </p>
                ) : null}
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <Row className="g-2 align-items-center">
                  <Col md={7}>
                    <Input
                      type="search"
                      placeholder={t("mer.siteCopy.searchKeys")}
                      value={search}
                      onChange={event => setSearch(event.target.value)}
                    />
                  </Col>
                  <Col md={3}>
                    <div className="form-check">
                      <Input
                        type="checkbox"
                        id="site-copy-only-changed"
                        checked={onlyChanged}
                        onChange={event => setOnlyChanged(event.target.checked)}
                      />
                      <Label className="form-check-label" htmlFor="site-copy-only-changed">
                        {t("mer.siteCopy.onlyChanged")}
                      </Label>
                    </div>
                  </Col>
                  <Col md={2} className="text-md-end text-muted small">
                    {t("mer.siteCopy.showing", {
                      shown: pageFields.length,
                      total: visible.length,
                    })}
                  </Col>
                </Row>
              </CardHeader>
              <CardBody>
                {pageFields.map(field => {
                  const changed = changedPaths.has(field.path);
                  const invalid = invalidPaths.has(field.path);
                  return (
                    <Row key={field.path} className="mb-3">
                      <Col md={4}>
                        <Label className="form-label small mb-1" htmlFor={`copy-${field.path}`}>
                          {field.path}
                        </Label>
                        <div className="d-flex gap-2 align-items-center">
                          {changed ? (
                            <Badge color="warning">{t("mer.siteCopy.changed")}</Badge>
                          ) : null}
                          <small className="text-muted">
                            {field.value.length}/{MAX_STRING_LENGTH}
                          </small>
                          {changed ? (
                            <Button
                              color="link"
                              size="sm"
                              className="p-0"
                              onClick={() =>
                                setDraftCopy((current: unknown) =>
                                  setCopyValue(
                                    current,
                                    field.segments,
                                    originalByPath.get(field.path) ?? ""
                                  )
                                )
                              }
                            >
                              {t("mer.siteCopy.revertField")}
                            </Button>
                          ) : null}
                        </div>
                      </Col>
                      <Col md={8}>
                        <Input
                          id={`copy-${field.path}`}
                          type="textarea"
                          rows={field.value.length > 160 ? 4 : field.value.length > 70 ? 2 : 1}
                          value={field.value}
                          invalid={invalid}
                          onChange={event =>
                            setDraftCopy((current: unknown) =>
                              setCopyValue(current, field.segments, event.target.value)
                            )
                          }
                        />
                        {invalid ? (
                          <FormFeedback>{t("mer.siteCopy.invalidString")}</FormFeedback>
                        ) : null}
                      </Col>
                    </Row>
                  );
                })}
                {visible.length === 0 ? (
                  <p className="text-muted mb-0">{t("mer.siteCopy.emptyKeys")}</p>
                ) : null}
                {totalPages > 1 ? (
                  <div className="d-flex gap-2 align-items-center justify-content-between mt-3">
                    <Button
                      color="light"
                      size="sm"
                      disabled={safePage <= 1}
                      onClick={() => setPage(safePage - 1)}
                    >
                      {t("mer.siteCopy.prevPage")}
                    </Button>
                    <span className="text-muted small">
                      {t("mer.siteCopy.pageOf", { page: safePage, total: totalPages })}
                    </span>
                    <Button
                      color="light"
                      size="sm"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage(safePage + 1)}
                    >
                      {t("mer.siteCopy.nextPage")}
                    </Button>
                  </div>
                ) : null}
                <div className="d-flex gap-2 mt-3">
                  <WriteButton
                    permission={MANAGE}
                    color="primary"
                    disabled={busy || changedPaths.size === 0 || invalidPaths.size > 0}
                    onClick={() => void save()}
                  >
                    {t("mer.siteCopy.save", { count: changedPaths.size })}
                  </WriteButton>
                  <Button
                    color="light"
                    disabled={busy || changedPaths.size === 0}
                    onClick={() => setDraftCopy(item.data?.copy ?? {})}
                  >
                    {t("mer.siteCopy.revertAll")}
                  </Button>
                </div>
              </CardBody>
            </Card>
          </>
        ) : null}
      </div>
    </div>
  );
}

export default function SiteCopySection() {
  const pathname = usePathname() ?? LIST_PATH;
  const intent = entityIntentFromPathname(pathname);
  if (intent?.entityId) {
    return <SiteCopyDetail itemId={intent.entityId} />;
  }
  return <SiteCopyList />;
}
