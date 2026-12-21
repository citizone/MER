"use client";

import React from "react";
import {
  Button,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
} from "reactstrap";
import { useTranslation } from "react-i18next";

// ─────────────────────────────────────────────────────────────────────────────
// SEO box shared by the product and blog editors (Botble style): live
// search-result preview, SEO title/description with character counters
// against the usual 60/160 guidance, social image and Index/Noindex.
// Empty fields fall back to the record title/excerpt in the preview,
// exactly like the storefront renders them.
// ─────────────────────────────────────────────────────────────────────────────

export interface SeoValue {
  title?: string;
  description?: string;
  image?: string;
  index?: boolean;
}

export interface SeoBoxProps {
  value: SeoValue;
  onChange: (value: SeoValue) => void;
  fallbackTitle: string;
  fallbackDescription: string;
  /** Permalink path shown in the preview, e.g. /san-pham/ao-thun. */
  permalinkPath: string;
  onPickImage: () => void;
}

const stripHtml = (html: string): string =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const counterClass = (length: number, limit: number): string =>
  length === 0
    ? "text-muted"
    : length <= limit
      ? "text-success"
      : "text-warning";

export default function SeoBox({
  value,
  onChange,
  fallbackTitle,
  fallbackDescription,
  permalinkPath,
  onPickImage,
}: SeoBoxProps) {
  const { t } = useTranslation();
  const previewTitle = (value.title?.trim() || fallbackTitle).slice(0, 70);
  const previewDescription = (
    value.description?.trim() || stripHtml(fallbackDescription)
  ).slice(0, 170);
  const titleLength = value.title?.length ?? 0;
  const descriptionLength = value.description?.length ?? 0;

  return (
    <div>
      <div className="border rounded p-3 mb-3 bg-white">
        <div className="text-muted fs-12 text-truncate">{permalinkPath}</div>
        <div
          className="fs-16 text-truncate"
          style={{ color: "#1a0dab" }}
          title={previewTitle}
        >
          {previewTitle || t("mer.seoBox.previewTitlePlaceholder")}
        </div>
        <div className="fs-13 text-muted" style={{ minHeight: 36 }}>
          {previewDescription || t("mer.seoBox.previewDescriptionPlaceholder")}
        </div>
        {value.index === false && (
          <span className="badge bg-warning text-dark mt-1">noindex</span>
        )}
      </div>
      <Row>
        <Col md={12}>
          <FormGroup>
            <Label className="d-flex justify-content-between">
              <span>{t("mer.seoBox.seoTitle")}</span>
              <span className={`fs-12 ${counterClass(titleLength, 60)}`}>
                {titleLength}/60
              </span>
            </Label>
            <Input
              value={value.title ?? ""}
              maxLength={255}
              onChange={e => onChange({ ...value, title: e.target.value })}
              placeholder={fallbackTitle}
            />
          </FormGroup>
        </Col>
        <Col md={12}>
          <FormGroup>
            <Label className="d-flex justify-content-between">
              <span>{t("mer.seoBox.seoDescription")}</span>
              <span
                className={`fs-12 ${counterClass(descriptionLength, 160)}`}
              >
                {descriptionLength}/160
              </span>
            </Label>
            <Input
              type="textarea"
              rows={3}
              value={value.description ?? ""}
              maxLength={500}
              onChange={e =>
                onChange({ ...value, description: e.target.value })
              }
              placeholder={stripHtml(fallbackDescription).slice(0, 160)}
            />
          </FormGroup>
        </Col>
        <Col md={8}>
          <FormGroup>
            <Label>{t("mer.seoBox.seoImage")}</Label>
            <div className="d-flex gap-2">
              <Input
                value={value.image ?? ""}
                onChange={e => onChange({ ...value, image: e.target.value })}
                placeholder="https://"
              />
              <Button color="light" onClick={onPickImage}>
                <i className="ri-image-line me-1" />
                {t("mer.seoBox.chooseImage")}
              </Button>
            </div>
            {value.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={value.image}
                alt=""
                className="rounded mt-2"
                style={{ maxHeight: 90, maxWidth: "100%", objectFit: "cover" }}
              />
            )}
          </FormGroup>
        </Col>
        <Col md={4}>
          <FormGroup>
            <Label>{t("mer.seoBox.indexing")}</Label>
            <Input
              type="select"
              value={value.index === false ? "noindex" : "index"}
              onChange={e =>
                onChange({ ...value, index: e.target.value !== "noindex" })
              }
            >
              <option value="index">{t("mer.seoBox.index")}</option>
              <option value="noindex">{t("mer.seoBox.noindex")}</option>
            </Input>
          </FormGroup>
        </Col>
      </Row>
    </div>
  );
}
