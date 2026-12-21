"use client";

// Row builders replacing the raw JSON textareas in the MER Platform
// admin (field definitions, entry values, rule conditions/actions,
// category attributes). Velzon form classes only (bordered row cards,
// btn-soft add/delete buttons, form-switch toggles, reactstrap inputs)
// following template_admin forms; the serialized value stays inside
// the form state and is parsed back to the exact backend shape by
// PlatformCrudView (kind: "builder") — users never see JSON.

import React, { useEffect, useState } from "react";
import { Button, Col, Input, Label, Row } from "reactstrap";
import { useTranslation } from "react-i18next";
import i18n from "@/components/Common/data/i18n";
import { useOrgId } from "@/components/mer/shared";
import { getDefaultOrgId } from "@/lib/mer/auth";
import { platformList } from "@/lib/mer/platform";
import type { PlatformField } from "./PlatformCrudView";

const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

const FIELD_KEY = /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/;

function parseValue<T>(value: string, fallback: T): T {
  try {
    const parsed = JSON.parse(value) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

type RowRecord = Record<string, unknown>;

function RowCard({
  title,
  onRemove,
  removeLabel,
  children,
}: {
  title: string;
  onRemove: () => void;
  removeLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border rounded p-3 mb-2">
      <div className="d-flex align-items-center justify-content-between mb-2">
        <span className="fw-medium fs-13">{title}</span>
        <Button
          type="button"
          color="danger"
          className="btn-soft-danger btn-sm"
          onClick={onRemove}
          aria-label={removeLabel}
        >
          <i className="ri-delete-bin-line align-bottom"></i>
        </Button>
      </div>
      <Row>{children}</Row>
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      color="primary"
      className="btn-soft-primary btn-sm"
      onClick={onClick}
    >
      <i className="ri-add-line align-bottom me-1"></i>
      {label}
    </Button>
  );
}

function Switch({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="form-check form-switch form-switch-md mt-4">
      <Input
        type="checkbox"
        className="form-check-input"
        id={id}
        checked={checked}
        onChange={e => onChange(e.target.checked)}
      />
      <Label className="form-check-label" for={id}>
        {label}
      </Label>
    </div>
  );
}

// ── Field definitions (content type fields / custom object fields /
//    classified category attributes) ──────────────────────────────────

export interface FieldTypeOption {
  value: string;
  label: string;
}

interface DefinitionRow {
  key: string;
  label: string;
  type: string;
  required: boolean;
  optionsText: string;
  formula: string;
  section: string;
  showInList: boolean;
  order: string;
}

const emptyDefinition = (type: string): DefinitionRow => ({
  key: "",
  label: "",
  type,
  required: false,
  optionsText: "",
  formula: "",
  section: "",
  showInList: false,
  order: "",
});

function definitionRows(value: string, defaultType: string): DefinitionRow[] {
  const raw = parseValue<RowRecord[]>(value, []);
  if (!Array.isArray(raw)) return [];
  return raw.map(entry => ({
    ...emptyDefinition(defaultType),
    key: String(entry.key ?? ""),
    label: String(entry.label ?? ""),
    type: String(entry.type ?? defaultType),
    required: entry.required === true,
    optionsText: Array.isArray(entry.options)
      ? entry.options.map(String).join("\n")
      : "",
    formula: String(entry.formula ?? ""),
    section: String(entry.section ?? ""),
    showInList: entry.showInList === true,
    order:
      typeof entry.order === "number" && entry.order !== 0
        ? String(entry.order)
        : "",
  }));
}

function serializeDefinitions(
  rows: DefinitionRow[],
  customObject: boolean
): string {
  return JSON.stringify(
    rows.map((row, index) => ({
      key: row.key.trim(),
      label: row.label.trim(),
      type: row.type,
      required: row.type === "computed" ? false : row.required,
      ...(row.type === "select"
        ? {
            options: row.optionsText
              .split("\n")
              .map(option => option.trim())
              .filter(Boolean),
          }
        : {}),
      ...(customObject && row.type === "computed" && row.formula.trim()
        ? { formula: row.formula.trim() }
        : {}),
      ...(customObject && row.section.trim()
        ? { section: row.section.trim() }
        : {}),
      ...(customObject
        ? {
            showInList: row.showInList,
            showInForm: true,
            order: row.order.trim() === "" ? index + 1 : Number(row.order),
          }
        : {}),
    }))
  );
}

function validateDefinitions(
  value: string,
  required: boolean,
  customObject: boolean
): string | null {
  const rows = parseValue<RowRecord[]>(value, []);
  const list = Array.isArray(rows) ? rows : [];
  if (required && list.length === 0)
    return t("mer.platform.builder.atLeastOneField");
  const seen = new Set<string>();
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    const at = i + 1;
    const key = String(row.key ?? "").trim();
    if (!FIELD_KEY.test(key))
      return t("mer.platform.builder.rowKeyInvalid", { v0: at });
    if (seen.has(key))
      return t("mer.platform.builder.duplicateKey", { v0: key });
    seen.add(key);
    if (!String(row.label ?? "").trim())
      return t("mer.platform.builder.rowLabelRequired", { v0: at });
    if (row.type === "select") {
      const options = Array.isArray(row.options) ? row.options.map(String) : [];
      if (options.length === 0 || new Set(options).size !== options.length)
        return t("mer.platform.builder.selectNeedsChoices", { v0: at });
    }
    if (customObject && row.type === "computed" && !String(row.formula ?? "").trim())
      return t("mer.platform.builder.computedNeedsFormula", { v0: at });
  }
  return null;
}

function FieldDefinitionsBuilder({
  value,
  onChange,
  types,
  customObject,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  types: FieldTypeOption[];
  customObject: boolean;
  disabled?: boolean;
}) {
  const { t: tr } = useTranslation();
  const [rows, setRows] = useState<DefinitionRow[]>(() =>
    definitionRows(value, types[0]?.value ?? "text")
  );
  const commit = (next: DefinitionRow[]) => {
    setRows(next);
    onChange(serializeDefinitions(next, customObject));
  };
  const patch = (index: number, part: Partial<DefinitionRow>) =>
    commit(rows.map((row, i) => (i === index ? { ...row, ...part } : row)));

  return (
    <div>
      {rows.map((row, index) => (
        <RowCard
          key={index}
          title={tr("mer.platform.builder.fieldNumber", { v0: index + 1 })}
          removeLabel={tr("mer.platform.delete")}
          onRemove={() => commit(rows.filter((_, i) => i !== index))}
        >
          <Col md={4}>
            <Label>{tr("mer.platform.fieldKey")}</Label>
            <Input
              value={row.key}
              disabled={disabled}
              placeholder="tom-tat"
              invalid={row.key !== "" && !FIELD_KEY.test(row.key.trim())}
              onChange={e => patch(index, { key: e.target.value })}
            />
          </Col>
          <Col md={4}>
            <Label>{tr("mer.platform.displayLabel")}</Label>
            <Input
              value={row.label}
              disabled={disabled}
              onChange={e => patch(index, { label: e.target.value })}
            />
          </Col>
          <Col md={4}>
            <Label>{tr("mer.platform.fieldType")}</Label>
            <Input
              type="select"
              value={row.type}
              disabled={disabled}
              onChange={e => patch(index, { type: e.target.value })}
            >
              {types.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Input>
          </Col>
          {row.type === "select" && (
            <Col md={8} className="mt-2">
              <Label>{tr("mer.platform.builder.choicesOnePerLine")}</Label>
              <Input
                type="textarea"
                rows={3}
                value={row.optionsText}
                disabled={disabled}
                onChange={e => patch(index, { optionsText: e.target.value })}
              />
            </Col>
          )}
          {customObject && row.type === "computed" && (
            <Col md={8} className="mt-2">
              <Label>{tr("mer.platform.formulaForComputedField")}</Label>
              <Input
                value={row.formula}
                disabled={disabled}
                placeholder="gia * so-luong"
                onChange={e => patch(index, { formula: e.target.value })}
              />
            </Col>
          )}
          {customObject && (
            <>
              <Col md={4} className="mt-2">
                <Label>{tr("mer.platform.builder.sectionGroup")}</Label>
                <Input
                  value={row.section}
                  disabled={disabled}
                  onChange={e => patch(index, { section: e.target.value })}
                />
              </Col>
              <Col md={2} className="mt-2">
                <Label>{tr("mer.platform.displayOrder")}</Label>
                <Input
                  type="number"
                  value={row.order}
                  disabled={disabled}
                  onChange={e => patch(index, { order: e.target.value })}
                />
              </Col>
            </>
          )}
          <Col md={customObject ? 3 : 4}>
            <Switch
              id={`builder-required-${index}`}
              label={tr("mer.platform.requiredInput")}
              checked={row.required}
              onChange={checked => patch(index, { required: checked })}
            />
          </Col>
          {customObject && (
            <Col md={3}>
              <Switch
                id={`builder-showinlist-${index}`}
                label={tr("mer.platform.builder.showInList")}
                checked={row.showInList}
                onChange={checked => patch(index, { showInList: checked })}
              />
            </Col>
          )}
        </RowCard>
      ))}
      <AddButton
        label={tr("mer.platform.builder.addField")}
        onClick={() =>
          commit([...rows, emptyDefinition(types[0]?.value ?? "text")])
        }
      />
    </div>
  );
}

export function fieldDefinitionsField(
  name: string,
  label: string,
  options: {
    types: FieldTypeOption[];
    required?: boolean;
    customObject?: boolean;
    helpText?: string;
  }
): PlatformField {
  const required = options.required === true;
  const customObject = options.customObject === true;
  return {
    name,
    label,
    type: "custom",
    kind: "builder",
    emptyValue: "[]",
    required,
    col: 12,
    helpText: options.helpText ?? t("mer.platform.builder.fieldDefinitionsHint"),
    validate: value => validateDefinitions(value, required, customObject),
    render: ({ value, onChange, disabled }) => (
      <FieldDefinitionsBuilder
        value={value}
        onChange={onChange}
        types={options.types}
        customObject={customObject}
        disabled={disabled}
      />
    ),
  };
}

// ── Typed scalar value (rule condition / action / free entry value) ──

type ValueKind = "text" | "number" | "boolean" | "date";

interface TypedValue {
  kind: ValueKind;
  text: string;
}

function typedFromRaw(raw: unknown): TypedValue {
  if (typeof raw === "number") return { kind: "number", text: String(raw) };
  if (typeof raw === "boolean")
    return { kind: "boolean", text: raw ? "true" : "false" };
  return { kind: "text", text: raw === undefined || raw === null ? "" : String(raw) };
}

function rawFromTyped(value: TypedValue): unknown {
  if (value.kind === "number") return Number(value.text);
  if (value.kind === "boolean") return value.text === "true";
  return value.text;
}

function TypedValueInputs({
  value,
  onChange,
  disabled,
  allowDate,
}: {
  value: TypedValue;
  onChange: (value: TypedValue) => void;
  disabled?: boolean;
  allowDate?: boolean;
}) {
  const { t: tr } = useTranslation();
  const kinds: [ValueKind, string][] = [
    ["text", tr("mer.platform.text")],
    ["number", tr("mer.platform.number")],
    ["boolean", tr("mer.platform.trueFalse")],
    ...(allowDate ? [["date", tr("mer.platform.date")] as [ValueKind, string]] : []),
  ];
  return (
    <Row>
      <Col md={4}>
        <Label>{tr("mer.platform.builder.valueKind")}</Label>
        <Input
          type="select"
          value={value.kind}
          disabled={disabled}
          onChange={e =>
            onChange({
              kind: e.target.value as ValueKind,
              text: e.target.value === "boolean" ? "true" : "",
            })
          }
        >
          {kinds.map(([kind, label]) => (
            <option key={kind} value={kind}>
              {label}
            </option>
          ))}
        </Input>
      </Col>
      <Col md={8}>
        <Label>{tr("mer.platform.builder.value")}</Label>
        {value.kind === "boolean" ? (
          <Input
            type="select"
            value={value.text || "true"}
            disabled={disabled}
            onChange={e => onChange({ ...value, text: e.target.value })}
          >
            <option value="true">{tr("mer.platform.yes")}</option>
            <option value="false">{tr("mer.platform.no")}</option>
          </Input>
        ) : (
          <Input
            type={
              value.kind === "number"
                ? "number"
                : value.kind === "date"
                  ? "date"
                  : "text"
            }
            value={value.text}
            disabled={disabled}
            onChange={e => onChange({ ...value, text: e.target.value })}
          />
        )}
      </Col>
    </Row>
  );
}

// ── Rule conditions / actions ────────────────────────────────────────

const OPERATORS = [
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "contains",
  "empty",
  "notEmpty",
] as const;

interface ConditionRow {
  field: string;
  operator: string;
  value: TypedValue;
}

function ConditionsBuilder({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { t: tr } = useTranslation();
  const [rows, setRows] = useState<ConditionRow[]>(() => {
    const raw = parseValue<RowRecord[]>(value, []);
    return (Array.isArray(raw) ? raw : []).map(entry => ({
      field: String(entry.field ?? ""),
      operator: String(entry.operator ?? "eq"),
      value: typedFromRaw(entry.value),
    }));
  });
  const commit = (next: ConditionRow[]) => {
    setRows(next);
    onChange(
      JSON.stringify(
        next.map(row => ({
          field: row.field.trim(),
          operator: row.operator,
          ...(row.operator === "empty" || row.operator === "notEmpty"
            ? {}
            : { value: rawFromTyped(row.value) }),
        }))
      )
    );
  };
  const patch = (index: number, part: Partial<ConditionRow>) =>
    commit(rows.map((row, i) => (i === index ? { ...row, ...part } : row)));

  return (
    <div>
      {rows.map((row, index) => (
        <RowCard
          key={index}
          title={tr("mer.platform.builder.conditionNumber", { v0: index + 1 })}
          removeLabel={tr("mer.platform.delete")}
          onRemove={() => commit(rows.filter((_, i) => i !== index))}
        >
          <Col md={5}>
            <Label>{tr("mer.platform.fieldKey")}</Label>
            <Input
              value={row.field}
              disabled={disabled}
              placeholder={tr("mer.platform.builder.fieldKeyPlaceholder")}
              invalid={row.field !== "" && !FIELD_KEY.test(row.field.trim())}
              onChange={e => patch(index, { field: e.target.value })}
            />
          </Col>
          <Col md={7}>
            <Label>{tr("mer.platform.builder.operator")}</Label>
            <Input
              type="select"
              value={row.operator}
              disabled={disabled}
              onChange={e => patch(index, { operator: e.target.value })}
            >
              {OPERATORS.map(operator => (
                <option key={operator} value={operator}>
                  {tr(`mer.platform.builder.op.${operator}`)}
                </option>
              ))}
            </Input>
          </Col>
          {row.operator !== "empty" && row.operator !== "notEmpty" && (
            <Col md={12} className="mt-2">
              <TypedValueInputs
                value={row.value}
                disabled={disabled}
                onChange={next => patch(index, { value: next })}
              />
            </Col>
          )}
        </RowCard>
      ))}
      <AddButton
        label={tr("mer.platform.builder.addCondition")}
        onClick={() =>
          commit([
            ...rows,
            { field: "", operator: "eq", value: { kind: "text", text: "" } },
          ])
        }
      />
    </div>
  );
}

export function conditionsField(name: string, label: string): PlatformField {
  return {
    name,
    label,
    type: "custom",
    kind: "builder",
    emptyValue: "[]",
    required: true,
    col: 12,
    helpText: t("mer.platform.builder.conditionsHint"),
    validate: value => {
      const rows = parseValue<RowRecord[]>(value, []);
      const list = Array.isArray(rows) ? rows : [];
      if (list.length === 0) return t("mer.platform.builder.atLeastOneCondition");
      for (let i = 0; i < list.length; i++) {
        const row = list[i];
        if (!FIELD_KEY.test(String(row.field ?? "").trim()))
          return t("mer.platform.builder.conditionFieldRequired", { v0: i + 1 });
        if (
          row.operator !== "empty" &&
          row.operator !== "notEmpty" &&
          (row.value === undefined ||
            row.value === "" ||
            (typeof row.value === "number" && Number.isNaN(row.value)))
        )
          return t("mer.platform.builder.conditionValueRequired", { v0: i + 1 });
      }
      return null;
    },
    render: ({ value, onChange, disabled }) => (
      <ConditionsBuilder value={value} onChange={onChange} disabled={disabled} />
    ),
  };
}

const ACTION_TYPES = ["setField", "block", "requireField"] as const;

interface ActionRow {
  type: string;
  field: string;
  value: TypedValue;
  message: string;
}

function ActionsBuilder({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { t: tr } = useTranslation();
  const [rows, setRows] = useState<ActionRow[]>(() => {
    const raw = parseValue<RowRecord[]>(value, []);
    return (Array.isArray(raw) ? raw : []).map(entry => ({
      type: String(entry.type ?? "requireField"),
      field: String(entry.field ?? ""),
      value: typedFromRaw(entry.value),
      message: String(entry.message ?? ""),
    }));
  });
  const commit = (next: ActionRow[]) => {
    setRows(next);
    onChange(
      JSON.stringify(
        next.map(row => ({
          type: row.type,
          ...(row.type === "setField" || row.type === "requireField"
            ? { field: row.field.trim() }
            : {}),
          ...(row.type === "setField" ? { value: rawFromTyped(row.value) } : {}),
          ...(row.message.trim() ? { message: row.message.trim() } : {}),
        }))
      )
    );
  };
  const patch = (index: number, part: Partial<ActionRow>) =>
    commit(rows.map((row, i) => (i === index ? { ...row, ...part } : row)));

  return (
    <div>
      {rows.map((row, index) => (
        <RowCard
          key={index}
          title={tr("mer.platform.builder.actionNumber", { v0: index + 1 })}
          removeLabel={tr("mer.platform.delete")}
          onRemove={() => commit(rows.filter((_, i) => i !== index))}
        >
          <Col md={5}>
            <Label>{tr("mer.platform.builder.actionType")}</Label>
            <Input
              type="select"
              value={row.type}
              disabled={disabled}
              onChange={e => patch(index, { type: e.target.value })}
            >
              {ACTION_TYPES.map(type => (
                <option key={type} value={type}>
                  {tr(`mer.platform.builder.act.${type}`)}
                </option>
              ))}
            </Input>
          </Col>
          {(row.type === "setField" || row.type === "requireField") && (
            <Col md={7}>
              <Label>{tr("mer.platform.fieldKey")}</Label>
              <Input
                value={row.field}
                disabled={disabled}
                placeholder="so-dien-thoai"
                invalid={row.field !== "" && !FIELD_KEY.test(row.field.trim())}
                onChange={e => patch(index, { field: e.target.value })}
              />
            </Col>
          )}
          {row.type === "setField" && (
            <Col md={12} className="mt-2">
              <TypedValueInputs
                value={row.value}
                disabled={disabled}
                onChange={next => patch(index, { value: next })}
              />
            </Col>
          )}
          <Col md={12} className="mt-2">
            <Label>{tr("mer.platform.builder.message")}</Label>
            <Input
              value={row.message}
              disabled={disabled}
              onChange={e => patch(index, { message: e.target.value })}
            />
          </Col>
        </RowCard>
      ))}
      <AddButton
        label={tr("mer.platform.builder.addAction")}
        onClick={() =>
          commit([
            ...rows,
            {
              type: "requireField",
              field: "",
              value: { kind: "text", text: "" },
              message: "",
            },
          ])
        }
      />
    </div>
  );
}

export function actionsField(name: string, label: string): PlatformField {
  return {
    name,
    label,
    type: "custom",
    kind: "builder",
    emptyValue: "[]",
    required: true,
    col: 12,
    helpText: t("mer.platform.builder.actionsHint"),
    validate: value => {
      const rows = parseValue<RowRecord[]>(value, []);
      const list = Array.isArray(rows) ? rows : [];
      if (list.length === 0) return t("mer.platform.builder.atLeastOneAction");
      for (let i = 0; i < list.length; i++) {
        const row = list[i];
        if (
          (row.type === "setField" || row.type === "requireField") &&
          !FIELD_KEY.test(String(row.field ?? "").trim())
        )
          return t("mer.platform.builder.actionFieldRequired", { v0: i + 1 });
        if (
          row.type === "setField" &&
          (row.value === undefined ||
            row.value === "" ||
            (typeof row.value === "number" && Number.isNaN(row.value)))
        )
          return t("mer.platform.builder.actionValueRequired", { v0: i + 1 });
      }
      return null;
    },
    render: ({ value, onChange, disabled }) => (
      <ActionsBuilder value={value} onChange={onChange} disabled={disabled} />
    ),
  };
}

// ── Content entry values, driven by the selected content type ───────

interface SchemaField {
  key: string;
  label: string;
  type: string;
  required: boolean;
  options?: string[];
}

interface EntryValueRow {
  key: string;
  value: TypedValue;
}

function EntryFieldsBuilder({
  value,
  onChange,
  typeCode,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  typeCode: string;
  disabled?: boolean;
}) {
  const { t: tr } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [schema, setSchema] = useState<SchemaField[] | null>(null);
  const [values, setValues] = useState<RowRecord>(() =>
    parseValue<RowRecord>(value, {})
  );
  const [freeRows, setFreeRows] = useState<EntryValueRow[]>(() =>
    Object.entries(parseValue<RowRecord>(value, {})).map(([key, raw]) => ({
      key,
      value: typedFromRaw(raw),
    }))
  );

  // Load the real content-type schema; when the typed/selected type
  // code matches, values are edited per defined field instead of
  // free key/value rows.
  useEffect(() => {
    if (!orgId || !typeCode.trim()) {
      setSchema(null);
      return;
    }
    let cancelled = false;
    void platformList(orgId, "content-cms", "/types")
      .then(rows => {
        if (cancelled) return;
        const match = rows.find(row => row.code === typeCode.trim());
        const fields = match?.fields;
        setSchema(
          Array.isArray(fields)
            ? fields.map(entry => {
                const field = entry as RowRecord;
                return {
                  key: String(field.key ?? ""),
                  label: String(field.label ?? field.key ?? ""),
                  type: String(field.type ?? "text"),
                  required: field.required === true,
                  options: Array.isArray(field.options)
                    ? field.options.map(String)
                    : undefined,
                };
              })
            : null
        );
      })
      .catch(() => {
        if (!cancelled) setSchema(null);
      });
    return () => {
      cancelled = true;
    };
  }, [orgId, typeCode]);

  const commitValues = (next: RowRecord) => {
    setValues(next);
    const cleaned: RowRecord = {};
    for (const [key, raw] of Object.entries(next)) {
      if (raw !== undefined && raw !== "") cleaned[key] = raw;
    }
    onChange(JSON.stringify(cleaned));
  };

  if (schema && schema.length > 0) {
    return (
      <div className="border rounded p-3">
        <Row>
          {schema.map(field => {
            const raw = values[field.key];
            const set = (next: unknown) =>
              commitValues({ ...values, [field.key]: next });
            return (
              <Col md={field.type === "richtext" ? 12 : 6} key={field.key} className="mb-2">
                <Label>
                  {field.label}
                  {field.required && <span className="text-danger"> *</span>}
                </Label>
                {field.type === "boolean" ? (
                  <div className="form-check form-switch form-switch-md">
                    <Input
                      type="checkbox"
                      className="form-check-input"
                      id={`entry-field-${field.key}`}
                      checked={raw === true}
                      disabled={disabled}
                      onChange={e => set(e.target.checked)}
                    />
                    <Label className="form-check-label" for={`entry-field-${field.key}`}>
                      {raw === true ? tr("mer.platform.yes") : tr("mer.platform.no")}
                    </Label>
                  </div>
                ) : field.type === "select" ? (
                  <Input
                    type="select"
                    value={typeof raw === "string" ? raw : ""}
                    disabled={disabled}
                    onChange={e => set(e.target.value)}
                  >
                    <option value="">—</option>
                    {(field.options ?? []).map(option => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Input>
                ) : field.type === "richtext" ? (
                  <Input
                    type="textarea"
                    rows={4}
                    value={typeof raw === "string" ? raw : ""}
                    disabled={disabled}
                    onChange={e => set(e.target.value)}
                  />
                ) : (
                  <Input
                    type={
                      field.type === "number"
                        ? "number"
                        : field.type === "date"
                          ? "date"
                          : "text"
                    }
                    value={
                      raw === undefined || raw === null ? "" : String(raw)
                    }
                    disabled={disabled}
                    placeholder={
                      field.type === "media" ? "https://…" : undefined
                    }
                    onChange={e =>
                      set(
                        field.type === "number"
                          ? e.target.value === ""
                            ? undefined
                            : Number(e.target.value)
                          : e.target.value
                      )
                    }
                  />
                )}
              </Col>
            );
          })}
        </Row>
      </div>
    );
  }

  const commitRows = (next: EntryValueRow[]) => {
    setFreeRows(next);
    const object: RowRecord = {};
    for (const row of next) {
      if (row.key.trim()) object[row.key.trim()] = rawFromTyped(row.value);
    }
    setValues(object);
    onChange(JSON.stringify(object));
  };
  const patch = (index: number, part: Partial<EntryValueRow>) =>
    commitRows(freeRows.map((row, i) => (i === index ? { ...row, ...part } : row)));

  return (
    <div>
      <p className="text-muted fs-12">{tr("mer.platform.builder.entryTypeFirstHint")}</p>
      {freeRows.map((row, index) => (
        <RowCard
          key={index}
          title={tr("mer.platform.builder.valueNumber", { v0: index + 1 })}
          removeLabel={tr("mer.platform.delete")}
          onRemove={() => commitRows(freeRows.filter((_, i) => i !== index))}
        >
          <Col md={12}>
            <Label>{tr("mer.platform.fieldKey")}</Label>
            <Input
              value={row.key}
              disabled={disabled}
              placeholder="tom-tat"
              invalid={row.key !== "" && !FIELD_KEY.test(row.key.trim())}
              onChange={e => patch(index, { key: e.target.value })}
            />
          </Col>
          <Col md={12} className="mt-2">
            <TypedValueInputs
              value={row.value}
              disabled={disabled}
              allowDate
              onChange={next => patch(index, { value: next })}
            />
          </Col>
        </RowCard>
      ))}
      <AddButton
        label={tr("mer.platform.builder.addValue")}
        onClick={() =>
          commitRows([
            ...freeRows,
            { key: "", value: { kind: "text", text: "" } },
          ])
        }
      />
    </div>
  );
}

export function entryFieldsField(name: string, label: string): PlatformField {
  return {
    name,
    label,
    type: "custom",
    kind: "builder",
    emptyValue: "{}",
    col: 12,
    helpText: t("mer.platform.builder.entryFieldsHint"),
    validate: value => {
      const object = parseValue<RowRecord>(value, {});
      for (const key of Object.keys(object ?? {})) {
        if (!FIELD_KEY.test(key))
          return t("mer.platform.builder.entryKeyInvalid", { v0: key });
      }
      return null;
    },
    render: ({ value, onChange, values, disabled }) => (
      <EntryFieldsBuilder
        value={value}
        onChange={onChange}
        typeCode={typeof values.typeCode === "string" ? values.typeCode : ""}
        disabled={disabled}
      />
    ),
  };
}
