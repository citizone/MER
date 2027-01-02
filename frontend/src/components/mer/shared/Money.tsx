"use client";

// Shared money display + input for MER admin (Velzon/reactstrap, same
// shape as the module screens), built on the MER core via
// @/lib/mer/money (formatMoney/parseMoney). Labels and validation text
// are passed in by the caller from the existing mer.* i18n keys — this
// component adds no locale keys of its own. Amounts are whole VND:
// MoneyInput stores the plain digit string existing forms submit with
// Number(...), while showing vi/en grouping ("1.290.000") on blur.

import React, { useEffect, useRef, useState } from "react";
import { Input, InputGroup, InputGroupText, Label } from "reactstrap";
import { useTranslation } from "react-i18next";
import {
  formatVndAmount,
  moneyInputDisplay,
  parseMoneyInputText,
} from "@/lib/mer/money";

export interface MoneyTextProps {
  value?: number | null;
  /** BCP-47 tag ("vi-VN"/"en-US"); defaults to the UI language. */
  locale?: string;
  currency?: string;
  /** Shown for null/undefined/non-finite values. */
  fallback?: string;
  className?: string;
}

export function MoneyText({
  value,
  locale,
  currency = "₫",
  fallback = "—",
  className,
}: MoneyTextProps) {
  const { i18n } = useTranslation();
  const text =
    value === undefined || value === null || !Number.isFinite(value)
      ? fallback
      : formatVndAmount(value, locale ?? i18n.language, currency);
  return <span className={className}>{text}</span>;
}

export interface MoneyInputProps {
  /** Plain whole-VND string the form stores ("" = empty). */
  value: string;
  /** Receives the plain whole-VND string, never grouped text. */
  onChange: (raw: string) => void;
  label?: string;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  /** Caller-side validation state (e.g. required / minimum). */
  invalid?: boolean;
  /** Message for caller-side invalid state, from mer.* i18n keys. */
  error?: string;
  /** Message shown when typed text is not an amount (mer.* key text). */
  invalidMessage?: string;
  /** Notified when typed text becomes (in)valid, for form state. */
  onInvalidChange?: (invalid: boolean) => void;
  locale?: string;
  currencySuffix?: string;
}

export function MoneyInput({
  value,
  onChange,
  label,
  id,
  placeholder,
  disabled,
  required,
  invalid,
  error,
  invalidMessage,
  onInvalidChange,
  locale,
  currencySuffix = "₫",
}: MoneyInputProps) {
  const { i18n } = useTranslation();
  const localeTag = locale ?? i18n.language;
  const [text, setText] = useState(() => moneyInputDisplay(value, localeTag));
  const [parseInvalid, setParseInvalid] = useState(false);
  const focused = useRef(false);

  // Reflect external value changes (form reset / record load) without
  // fighting the user's typing while the field is focused.
  useEffect(() => {
    if (!focused.current) setText(moneyInputDisplay(value, localeTag));
  }, [value, localeTag]);

  const showInvalid = Boolean(invalid || parseInvalid);
  const message = parseInvalid ? invalidMessage : error;

  return (
    <React.Fragment>
      {label && (
        <Label htmlFor={id}>
          {label}
          {required ? " *" : ""}
        </Label>
      )}
      <InputGroup>
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          disabled={disabled}
          invalid={showInvalid}
          aria-invalid={showInvalid || undefined}
          onFocus={() => {
            focused.current = true;
          }}
          onChange={e => {
            const next = e.target.value;
            setText(next);
            const parsed = parseMoneyInputText(next, localeTag);
            setParseInvalid(!parsed.valid);
            onInvalidChange?.(!parsed.valid);
            if (parsed.valid) onChange(parsed.raw);
          }}
          onBlur={() => {
            focused.current = false;
            if (!parseInvalid) setText(moneyInputDisplay(value, localeTag));
          }}
        />
        {currencySuffix && <InputGroupText>{currencySuffix}</InputGroupText>}
      </InputGroup>
      {showInvalid && message && (
        <div className="invalid-feedback d-block">{message}</div>
      )}
    </React.Fragment>
  );
}
