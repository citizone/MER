"use client";

// Shared money display + input for the public MER site, built on the
// MER core via ./money (formatMoney/parseMoney from @mer/i18n).
// Labels/validation text are passed in by the caller (pick({vi,en}))
// — this component carries no copy of its own. Amounts are whole
// VND: MoneyInput stores the plain digit string forms submit, while
// showing vi/en grouping ("1.290.000") on blur.

import React, { useEffect, useRef, useState } from "react";
import {
	formatVndAmount,
	moneyInputDisplay,
	parseMoneyInputText,
} from "./money";

export interface MoneyTextProps {
	value?: number | null;
	/** "vi" | "en" (or a BCP-47 tag); defaults to vi. */
	locale?: string;
	currency?: string;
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
	const text =
		value === undefined || value === null || !Number.isFinite(value)
			? fallback
			: formatVndAmount(value, locale, currency);
	return <span className={className}>{text}</span>;
}

export interface MoneyInputProps {
	/** Plain whole-VND string the form stores ("" = empty). */
	value: string;
	/** Receives the plain whole-VND string, never grouped text. */
	onChange: (raw: string) => void;
	id?: string;
	placeholder?: string;
	disabled?: boolean;
	required?: boolean;
	className?: string;
	invalid?: boolean;
	/** Message shown when typed text is not an amount. */
	invalidMessage?: string;
	onInvalidChange?: (invalid: boolean) => void;
	locale?: string;
	ariaLabel?: string;
}

export function MoneyInput({
	value,
	onChange,
	id,
	placeholder,
	disabled,
	required,
	className,
	invalid,
	invalidMessage,
	onInvalidChange,
	locale,
	ariaLabel,
}: MoneyInputProps) {
	const [text, setText] = useState(() => moneyInputDisplay(value, locale));
	const [parseInvalid, setParseInvalid] = useState(false);
	const focused = useRef(false);

	useEffect(() => {
		if (!focused.current) setText(moneyInputDisplay(value, locale));
	}, [value, locale]);

	const showInvalid = Boolean(invalid || parseInvalid);
	return (
		<React.Fragment>
			<input
				type="text"
				inputMode="numeric"
				autoComplete="off"
				id={id}
				className={className}
				value={text}
				placeholder={placeholder}
				disabled={disabled}
				required={required}
				aria-label={ariaLabel}
				aria-invalid={showInvalid || undefined}
				onFocus={() => {
					focused.current = true;
				}}
				onChange={(e) => {
					const next = e.target.value;
					setText(next);
					const parsed = parseMoneyInputText(next, locale);
					setParseInvalid(!parsed.valid);
					onInvalidChange?.(!parsed.valid);
					if (parsed.valid) onChange(parsed.raw);
				}}
				onBlur={() => {
					focused.current = false;
					if (!parseInvalid)
						setText(moneyInputDisplay(value, locale));
				}}
			/>
			{showInvalid && invalidMessage ? (
				<p role="alert">{invalidMessage}</p>
			) : null}
		</React.Fragment>
	);
}
