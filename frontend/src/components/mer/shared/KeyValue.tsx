"use client";

import React from "react";
import { Button, Col, FormGroup, Input, Label, Row, Table } from "reactstrap";
import { useTranslation } from "react-i18next";
import {
  containsTechnicalText,
  fieldLabel,
  normalizeLegacySystemText,
  scrubTechnicalText,
  type TranslateFn,
} from "@/lib/mer/systemLabels";

// ─────────────────────────────────────────────────────────────────────────────
// Readable label/value rendering + name/value field builder (Velzon table and
// form patterns from template_admin). Admin users never see or type raw JSON:
// structured data renders as labelled rows, and free-form payloads are built
// from real input/number/select fields.
// ─────────────────────────────────────────────────────────────────────────────

const TECHNICAL_KEYS = new Set([
  "id",
  "orgId",
  "tenantId",
  "organizationId",
  "actorId",
  "objectId",
  "correlationId",
  "requestId",
  "summaryKey",
  "summaryParams",
  "createdAt",
  "updatedAt",
]);

/** "botHits" -> "Bot hits", "@type" -> "Type", "unit_price" -> "Unit price". */
export function humanizeKey(key: string): string {
  const cleaned = key
    .replace(/^[@_]+/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!cleaned) return key;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

function primitiveText(value: unknown, t: Translate): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean")
    return value ? t("mer.common.yes") : t("mer.common.no");
  if (typeof value === "number") return value.toLocaleString();
  const text = String(value);
  if (containsTechnicalText(text)) {
    const rendered = normalizeLegacySystemText(
      t as unknown as TranslateFn,
      text
    );
    return rendered && rendered !== text
      ? rendered
      : scrubTechnicalText(text) || "—";
  }
  return text;
}

/**
 * One-line readable summary of an operation result: primitive fields only,
 * technical identifiers dropped. Used for success notices that previously
 * printed the raw response object.
 */
export function resultSummaryText(value: unknown, t: Translate): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return primitiveText(value, t);
  if (Array.isArray(value)) return String(value.length);
  const parts: string[] = [];
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (TECHNICAL_KEYS.has(key) || entry === null || entry === undefined)
      continue;
    if (Array.isArray(entry)) {
      parts.push(`${fieldLabel(t as unknown as TranslateFn, key)}: ${entry.length}`);
    } else if (typeof entry !== "object") {
      parts.push(
        `${fieldLabel(t as unknown as TranslateFn, key)}: ${primitiveText(entry, t)}`
      );
    }
    if (parts.length >= 6) break;
  }
  return parts.join(" · ");
}

/** Recursive readable value: primitives as text, arrays as lists, objects as labelled rows. */
export function ReadableValue({ value, depth = 0 }: { value: unknown; depth?: number }) {
  const { t } = useTranslation();
  if (value === null || value === undefined || typeof value !== "object") {
    return <React.Fragment>{primitiveText(value, t)}</React.Fragment>;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <React.Fragment>—</React.Fragment>;
    if (value.every(entry => entry === null || typeof entry !== "object")) {
      return (
        <React.Fragment>
          {value.map(entry => primitiveText(entry, t)).join(", ")}
        </React.Fragment>
      );
    }
    return (
      <div className="d-flex flex-column gap-2">
        {value.map((entry, index) => (
          <div key={index} className="border rounded p-2 bg-light">
            <ReadableValue value={entry} depth={depth + 1} />
          </div>
        ))}
      </div>
    );
  }
  const entries = Object.entries(value as Record<string, unknown>).filter(
    ([key, entry]) =>
      entry !== undefined && entry !== null && entry !== "" &&
      !TECHNICAL_KEYS.has(key)
  );
  if (entries.length === 0) return <React.Fragment>—</React.Fragment>;
  return (
    <Table size="sm" responsive className="align-middle mb-0">
      <tbody>
        {entries.map(([key, entry]) => (
          <tr key={key}>
            <th
              scope="row"
              className="fw-medium text-muted fs-13"
              style={{ width: "32%", verticalAlign: "top" }}
            >
              {fieldLabel(t as unknown as TranslateFn, key)}
            </th>
            <td className="fs-13 text-break">
              <ReadableValue value={entry} depth={depth + 1} />
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

// ── Name/value field builder ─────────────────────────────────────────────────

export type KeyValueFieldType = "text" | "number" | "boolean";

export interface KeyValueRow {
  name: string;
  type: KeyValueFieldType;
  value: string;
}

export const emptyKeyValueRow = (): KeyValueRow => ({
  name: "",
  type: "text",
  value: "",
});

/** Rows -> plain object for the API. Empty-name rows are skipped. */
export function keyValueRowsToObject(
  rows: KeyValueRow[]
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const row of rows) {
    const name = row.name.trim();
    if (!name) continue;
    if (row.type === "number") {
      const parsed = Number(row.value);
      out[name] = Number.isFinite(parsed) ? parsed : 0;
    } else if (row.type === "boolean") {
      out[name] = row.value === "true";
    } else {
      out[name] = row.value;
    }
  }
  return out;
}

/**
 * Repeatable name / type / value fields with inline validation (duplicate or
 * missing names, non-numeric numbers are flagged as the user types).
 */
export function KeyValueFieldsEditor({
  rows,
  onChange,
  namePlaceholder,
}: {
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  namePlaceholder?: string;
}) {
  const { t } = useTranslation();
  const names = rows.map(row => row.name.trim());
  const update = (index: number, patch: Partial<KeyValueRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const remove = (index: number) =>
    onChange(rows.length > 1 ? rows.filter((_, i) => i !== index) : [emptyKeyValueRow()]);

  return (
    <div>
      {rows.map((row, index) => {
        const name = row.name.trim();
        const duplicate = name !== "" && names.filter(n => n === name).length > 1;
        const badNumber =
          row.type === "number" &&
          row.value.trim() !== "" &&
          !Number.isFinite(Number(row.value));
        return (
          <Row className="g-2 mb-2" key={index}>
            <Col md={4}>
              <FormGroup className="mb-0">
                {index === 0 && <Label>{t("mer.common.fieldName")}</Label>}
                <Input
                  value={row.name}
                  invalid={duplicate}
                  placeholder={namePlaceholder}
                  onChange={e => update(index, { name: e.target.value })}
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
                {index === 0 && <Label>{t("mer.common.fieldType")}</Label>}
                <Input
                  type="select"
                  value={row.type}
                  onChange={e =>
                    update(index, {
                      type: e.target.value as KeyValueFieldType,
                      value:
                        e.target.value === "boolean"
                          ? "true"
                          : row.type === "boolean"
                            ? ""
                            : row.value,
                    })
                  }
                >
                  <option value="text">{t("mer.common.fieldTypeText")}</option>
                  <option value="number">{t("mer.common.fieldTypeNumber")}</option>
                  <option value="boolean">{t("mer.common.fieldTypeBoolean")}</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-0">
                {index === 0 && <Label>{t("mer.common.fieldValue")}</Label>}
                {row.type === "boolean" ? (
                  <Input
                    type="select"
                    value={row.value === "false" ? "false" : "true"}
                    onChange={e => update(index, { value: e.target.value })}
                  >
                    <option value="true">{t("mer.common.yes")}</option>
                    <option value="false">{t("mer.common.no")}</option>
                  </Input>
                ) : (
                  <Input
                    type={row.type === "number" ? "number" : "text"}
                    value={row.value}
                    invalid={badNumber}
                    onChange={e => update(index, { value: e.target.value })}
                  />
                )}
                {badNumber && (
                  <div className="invalid-feedback d-block">
                    {t("mer.common.mustBeNumber")}
                  </div>
                )}
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button
                color="light"
                size="sm"
                aria-label={t("mer.common.removeRow")}
                onClick={() => remove(index)}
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
        onClick={() => onChange([...rows, emptyKeyValueRow()])}
      >
        <i className="ri-add-line align-bottom me-1"></i>
        {t("mer.common.addField")}
      </Button>
    </div>
  );
}
