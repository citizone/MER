"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Col,
  Input,
  Label,
  Row,
  Spinner,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import { MER_API_URL } from "@/lib/mer/api";
import { getDefaultOrgId } from "@/lib/mer/auth";
import {
  platformCreate,
  platformList,
  type PlatformRow,
} from "@/lib/mer/platform";
import { matchesSearch } from "@/lib/mer/text";
import { errText, useOrgId } from "@/components/mer/shared";

// ─────────────────────────────────────────────────────────────────────────────
// Media picker ("Add media") for the product/blog editors, expanding
// inline inside the editor form (no popup, no overlay page): browse the
// real MER Platform image library (accent-insensitive search), upload
// a new image into it, or paste an image URL. Selection returns
// absolute URLs the storefront can serve.
// ─────────────────────────────────────────────────────────────────────────────

const MEDIA_MAX_BYTES = 2 * 1024 * 1024;
const MEDIA_MIMES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

const rowStr = (row: PlatformRow, ...keys: string[]): string => {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return "";
};

const mediaUrl = (row: PlatformRow): string => {
  const publicPath = rowStr(row, "publicPath");
  if (publicPath) return `${MER_API_URL.replace(/\/$/, "")}${publicPath}`;
  return rowStr(row, "publicUrl", "url", "dataUrl");
};

const mediaName = (row: PlatformRow): string =>
  rowStr(row, "filename", "fileName", "name", "altVi", "altEn");

export interface MediaPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (urls: string[]) => void;
  /** Allow picking several images (gallery) instead of one. */
  multiple?: boolean;
}

export default function MediaPicker({
  isOpen,
  onClose,
  onSelect,
  multiple = false,
}: MediaPickerProps) {
  const { t } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [rows, setRows] = useState<PlatformRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const data = await platformList(orgId, "mer-platform", "/media");
      const stamp = (row: PlatformRow) =>
        Number(row.createdAt ?? row.updatedAt ?? 0);
      setRows([...data].sort((a, b) => stamp(b) - stamp(a)));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.mediaPicker.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    if (isOpen) {
      setPicked([]);
      setUrlInput("");
      setSearch("");
      void load();
    }
  }, [isOpen, load]);

  const filtered = useMemo(
    () =>
      rows.filter(row =>
        matchesSearch(
          search,
          mediaName(row),
          rowStr(row, "altVi"),
          rowStr(row, "altEn"),
          mediaUrl(row)
        )
      ),
    [rows, search]
  );

  const toggle = (url: string) => {
    if (!multiple) {
      setPicked([url]);
      return;
    }
    setPicked(prev =>
      prev.includes(url) ? prev.filter(entry => entry !== url) : [...prev, url]
    );
  };

  const onFile = (selected: File | undefined) => {
    if (!selected) return;
    if (!MEDIA_MIMES.includes(selected.type)) {
      setError(t("mer.mediaPicker.invalidImage"));
      return;
    }
    if (selected.size > MEDIA_MAX_BYTES) {
      setError(t("mer.mediaPicker.imageTooLarge"));
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setUploading(true);
      try {
        const created = await platformCreate<PlatformRow>(
          orgId,
          "mer-platform",
          "/media",
          {
            filename: selected.name,
            dataUrl: String(reader.result ?? ""),
            altVi: "",
            altEn: "",
          }
        );
        await load();
        const url = created ? mediaUrl(created) : "";
        if (url) toggle(url);
        setError(null);
      } catch (e) {
        setError(errText(e, t("mer.mediaPicker.uploadFailed")));
      } finally {
        setUploading(false);
      }
    };
    reader.onerror = () => setError(t("mer.mediaPicker.invalidImage"));
    reader.readAsDataURL(selected);
  };

  const confirm = () => {
    const urls = [...picked];
    const pasted = urlInput.trim();
    if (pasted && !urls.includes(pasted)) urls.push(pasted);
    if (urls.length === 0) return;
    onSelect(multiple ? urls : urls.slice(0, 1));
    onClose();
  };

  if (!isOpen) return null;
  return (
    <div className="border rounded p-3 mt-2 mb-3 bg-light-subtle">
      <div className="d-flex align-items-center gap-2 mb-3">
        <h6 className="mb-0 flex-grow-1">{t("mer.mediaPicker.title")}</h6>
        <span className="text-muted fs-12">
          {t("mer.adminOps.pickerInlineHint")}
        </span>
        <Button type="button" size="sm" color="light" onClick={onClose}>
          <i className="ri-arrow-up-s-line align-bottom me-1" />
          {t("mer.adminOps.pickerClose")}
        </Button>
      </div>
        {error && (
          <Alert color="danger" className="py-2">
            {error}
          </Alert>
        )}
        <Row className="g-2 mb-3">
          <Col md={6}>
            <Label htmlFor="media-picker-search">
              {t("mer.mediaPicker.search")}
            </Label>
            <Input
              id="media-picker-search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t("mer.mediaPicker.searchPlaceholder")}
            />
          </Col>
          <Col md={6}>
            <Label htmlFor="media-picker-upload">
              {t("mer.mediaPicker.upload")}
            </Label>
            <Input
              id="media-picker-upload"
              type="file"
              accept={MEDIA_MIMES.join(",")}
              disabled={uploading}
              onChange={e => onFile(e.target.files?.[0])}
            />
          </Col>
          <Col md={12}>
            <Label htmlFor="media-picker-url">
              {t("mer.mediaPicker.orPasteUrl")}
            </Label>
            <Input
              id="media-picker-url"
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              placeholder="https://"
            />
          </Col>
        </Row>
        {loading ? (
          <div className="text-center py-4">
            <Spinner />
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-muted text-center py-4 mb-0">
            {t("mer.mediaPicker.empty")}
          </p>
        ) : (
          <Row className="g-2">
            {filtered.map(row => {
              const url = mediaUrl(row);
              if (!url) return null;
              const active = picked.includes(url);
              return (
                <Col xl={3} md={4} sm={6} key={String(row.id ?? url)}>
                  <button
                    type="button"
                    onClick={() => toggle(url)}
                    className={`w-100 border rounded p-1 bg-white text-start ${
                      active ? "border-primary border-2" : ""
                    }`}
                    aria-pressed={active}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={mediaName(row)}
                      className="w-100 rounded"
                      style={{ height: 110, objectFit: "cover" }}
                    />
                    <span className="d-block text-truncate fs-12 mt-1">
                      {mediaName(row) || url}
                    </span>
                    {active && (
                      <span className="badge bg-primary">
                        {t("mer.mediaPicker.selected")}
                      </span>
                    )}
                  </button>
                </Col>
              );
            })}
          </Row>
        )}
      <div className="d-flex gap-2 justify-content-end mt-3 pt-3 border-top flex-wrap">
        <Button color="light" onClick={onClose}>
          {t("mer.mediaPicker.cancel")}
        </Button>
        <Button
          color="primary"
          disabled={picked.length === 0 && urlInput.trim() === ""}
          onClick={confirm}
        >
          {t("mer.mediaPicker.useSelected", { v1: picked.length })}
        </Button>
      </div>
    </div>
  );
}
