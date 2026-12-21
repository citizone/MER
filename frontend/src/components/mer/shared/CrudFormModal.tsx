"use client";

import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Col,
  Form,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
} from "reactstrap";
import { userFacingErrorText } from "@/lib/mer/api";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { WriteButton } from "@/components/mer/shared";

// ─────────────────────────────────────────────────────────────────────────────
// WS-D shared create/edit modal, following the Velzon template_admin form
// modals (apps-crm-contacts / apps-ecommerce-products): labelled fields in
// a grid, inline validation feedback under each field, and a footer with
// Cancel / Save. Client validation runs before submit; server errors are
// shown localized (never raw backend English) and the modal stays open.
// ─────────────────────────────────────────────────────────────────────────────

export type CrudFieldType =
  | "text"
  | "email"
  | "tel"
  | "number"
  | "select"
  | "textarea"
  | "date"
  | "password"
  | "checkbox"
  | "custom";

export interface CrudField {
  name: string;
  label: string;
  type?: CrudFieldType;
  required?: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  /** Bootstrap column width (1–12) inside the form grid. Default 12. */
  col?: number;
  min?: number;
  max?: number;
  step?: string;
  helpText?: string;
  disabled?: boolean;
  pattern?: RegExp;
  patternMessage?: string;
  /** Extra validation; return a localised message or null when valid. */
  validate?: (value: string, values: CrudFormValues) => string | null;
  /** Show this field only when the predicate passes for the current
   *  form values (e.g. fields that depend on a selected kind/type).
   *  Hidden fields are neither rendered nor validated; their values
   *  stay in the submitted values object, so body builders must only
   *  read the fields relevant to the selected kind/type. */
  visibleWhen?: (values: CrudFormValues) => boolean;
  /** Custom editor (type "custom"), e.g. a row builder. The value
   *  stays a string in form state; the editor owns its shape. */
  render?: (ctx: {
    value: string;
    onChange: (value: string) => void;
    values: CrudFormValues;
    error?: string;
    disabled?: boolean;
  }) => React.ReactNode;
}

export type CrudFormValues = Record<string, string | boolean>;

export interface CrudFormModalProps {
  isOpen: boolean;
  title: string;
  fields: CrudField[];
  initialValues: CrudFormValues;
  submitLabel?: string;
  size?: "sm" | "lg" | "xl";
  onClose: () => void;
  /** Throw to keep the modal open with a localized error message. */
  onSubmit: (values: CrudFormValues) => Promise<void>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateField(
  field: CrudField,
  values: CrudFormValues
): string | null {
  const raw = values[field.name];
  const value = typeof raw === "string" ? raw.trim() : "";
  if (field.type === "checkbox") return null;
  if (field.required && value === "") {
    return i18n.t("mer.shared.validation.required", {
      field: field.label.toLowerCase(),
    });
  }
  if (value !== "") {
    if (field.type === "email" && !EMAIL_RE.test(value)) {
      return i18n.t("mer.shared.validation.email");
    }
    if (field.type === "number") {
      const num = Number(value);
      if (Number.isNaN(num))
        return i18n.t("mer.shared.validation.number", { field: field.label });
      if (field.min !== undefined && num < field.min)
        return i18n.t("mer.shared.validation.min", {
          field: field.label,
          min: field.min,
        });
      if (field.max !== undefined && num > field.max)
        return i18n.t("mer.shared.validation.max", {
          field: field.label,
          max: field.max,
        });
    }
    if (field.pattern && !field.pattern.test(value)) {
      return (
        field.patternMessage ??
        i18n.t("mer.shared.validation.pattern", { field: field.label })
      );
    }
  }
  return field.validate ? field.validate(value, values) : null;
}

export function CrudFormModal({
  isOpen,
  title,
  fields,
  initialValues,
  submitLabel,
  size,
  onClose,
  onSubmit,
}: CrudFormModalProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<CrudFormValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reset the form every time the modal opens (create vs edit of a row).
  useEffect(() => {
    if (isOpen) {
      setValues(initialValues);
      setErrors({});
      setServerError(null);
      setBusy(false);
    }
    // initialValues is rebuilt by the caller per open; keying on isOpen
    // alone avoids wiping in-progress typing on parent re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const setValue = (name: string, value: string | boolean) => {
    setValues(prev => ({ ...prev, [name]: value }));
    setErrors(prev => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    for (const field of fields) {
      if (field.visibleWhen && !field.visibleWhen(values)) continue;
      const message = validateField(field, values);
      if (message) nextErrors[field.name] = message;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusy(true);
    setServerError(null);
    try {
      const trimmed: CrudFormValues = {};
      for (const [key, value] of Object.entries(values)) {
        trimmed[key] = typeof value === "string" ? value.trim() : value;
      }
      await onSubmit(trimmed);
      onClose();
    } catch (err) {
      setServerError(userFacingErrorText(err, t("mer.shared.saveFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      toggle={busy ? undefined : onClose}
      centered
      size={size}
    >
      <ModalHeader toggle={busy ? undefined : onClose}>{title}</ModalHeader>
      <Form onSubmit={handleSubmit} noValidate>
        <ModalBody>
          {serverError && (
            <Alert color="danger" className="py-2">
              {serverError}
            </Alert>
          )}
          <Row>
            {fields
              .filter(field => !field.visibleWhen || field.visibleWhen(values))
              .map(field => {
              const value = values[field.name];
              const error = errors[field.name];
              const inputId = `crud-field-${field.name}`;
              return (
                <Col md={field.col ?? 12} key={field.name}>
                  {field.type === "checkbox" ? (
                    <FormGroup className="mb-3">
                      <div className="form-check form-switch form-switch-md">
                        <Input
                          type="checkbox"
                          className="form-check-input"
                          id={inputId}
                          checked={value === true}
                          disabled={field.disabled || busy}
                          onChange={e => setValue(field.name, e.target.checked)}
                        />
                        <Label className="form-check-label" for={inputId}>
                          {field.label}
                        </Label>
                      </div>
                      {field.helpText && (
                        <div className="text-muted fs-12 mt-1">
                          {field.helpText}
                        </div>
                      )}
                    </FormGroup>
                  ) : (
                    <FormGroup className="mb-3">
                      <Label for={inputId}>
                        {field.label}
                        {field.required && (
                          <span className="text-danger"> *</span>
                        )}
                      </Label>
                      {field.type === "custom" && field.render ? (
                        field.render({
                          value: typeof value === "string" ? value : "",
                          onChange: next => setValue(field.name, next),
                          values,
                          error,
                          disabled: field.disabled || busy,
                        })
                      ) : field.type === "select" ? (
                        <Input
                          type="select"
                          id={inputId}
                          value={typeof value === "string" ? value : ""}
                          invalid={!!error}
                          disabled={field.disabled || busy}
                          onChange={e => setValue(field.name, e.target.value)}
                        >
                          {(field.options ?? []).map(option => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </Input>
                      ) : field.type === "textarea" ? (
                        <Input
                          type="textarea"
                          rows={3}
                          id={inputId}
                          placeholder={field.placeholder}
                          value={typeof value === "string" ? value : ""}
                          invalid={!!error}
                          disabled={field.disabled || busy}
                          onChange={e => setValue(field.name, e.target.value)}
                        />
                      ) : (
                        <Input
                          type={
                            field.type === "number"
                              ? "number"
                              : field.type === "email"
                                ? "email"
                                : field.type === "tel"
                                  ? "tel"
                                  : field.type === "date"
                                    ? "date"
                                    : field.type === "password"
                                      ? "password"
                                      : "text"
                          }
                          id={inputId}
                          placeholder={field.placeholder}
                          value={typeof value === "string" ? value : ""}
                          invalid={!!error}
                          disabled={field.disabled || busy}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          onChange={e => setValue(field.name, e.target.value)}
                        />
                      )}
                      {error && <FormFeedback>{error}</FormFeedback>}
                      {!error && field.helpText && (
                        <div className="text-muted fs-12 mt-1">
                          {field.helpText}
                        </div>
                      )}
                    </FormGroup>
                  )}
                </Col>
              );
            })}
          </Row>
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={onClose} disabled={busy}>
            {t("mer.common.cancel")}
          </Button>
          <WriteButton color="primary" type="submit" disabled={busy}>
            {busy ? (
              <Spinner size="sm" />
            ) : (
              (submitLabel ?? t("mer.common.save"))
            )}
          </WriteButton>
        </ModalFooter>
      </Form>
    </Modal>
  );
}
