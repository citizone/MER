/**
 * MER core — the one shared frame for the whole project (work 011-019).
 *
 * Why this file lives in `@mer/i18n`: it is the only dependency-free
 * workspace package already declared + transpiled for the Next.js web
 * app, so backend, web and (via a byte-identical mirror guarded by
 * `tests/contract/mer-core.test.ts`) the standalone admin frontend all
 * run the exact same code with no new dependency and no lockfile edit.
 * Backend code imports it through `@mer/backend-platform`, web code
 * through `@mer/i18n`, admin code through `frontend/src/lib/mer/core`.
 *
 * The pattern everywhere is JSON in, one standard result out:
 *
 *   calc({ op: "percent", a: 1290000, b: 10 })
 *     // { ok: true, value: { value: "129000", number: 129000 } }
 *   calc({ op: "split", a: 100000, parts: 3 })
 *     // { ok: true, value: { value: "100000", parts: [33334, 33333, 33333] } }
 *   parseParams(
 *     { qty: { type: "int", required: true, min: 1 },
 *       price: { type: "money", default: 0 } },
 *     { qty: "2", price: "1.290.000 ₫" },
 *   ) // { ok: true, value: { qty: 2, price: 1290000 } }
 *
 * Money/decimal math is scaled-integer (BigInt) arithmetic, never
 * binary floats: `0.1 + 0.2` is `0.3`, `1.005` rounds half-up to
 * `1.01`, and a split always sums back to the original total.
 * Pure module: no imports, no Node/browser APIs beyond ES2022.
 */

// ---------------------------------------------------------------- Result

export interface CoreError {
	code: string;
	message: string;
	details?: unknown;
}

export type Result<T> =
	| { ok: true; value: T }
	| { ok: false; error: CoreError };

export function ok<T>(value: T): Result<T> {
	return { ok: true, value };
}

export function err<T = never>(
	code: string,
	message: string,
	details?: unknown,
): Result<T> {
	const error: CoreError = { code, message };
	if (details !== undefined) error.details = details;
	return { ok: false, error };
}

export function isOk<T>(result: Result<T>): result is { ok: true; value: T } {
	return result.ok;
}

export function mapResult<T, U>(result: Result<T>, fn: (value: T) => U): Result<U> {
	return result.ok ? ok(fn(result.value)) : result;
}

export function flatMapResult<T, U>(
	result: Result<T>,
	fn: (value: T) => Result<U>,
): Result<U> {
	return result.ok ? fn(result.value) : result;
}

export function unwrapOr<T>(result: Result<T>, fallback: T): T {
	return result.ok ? result.value : fallback;
}

/** Runs `fn`, turning any throw into one standard error result. */
export function tryResult<T>(fn: () => T, code = "INTERNAL_ERROR"): Result<T> {
	try {
		return ok(fn());
	} catch (error) {
		return err(code, error instanceof Error ? error.message : String(error));
	}
}

export async function tryResultAsync<T>(
	fn: () => Promise<T>,
	code = "INTERNAL_ERROR",
): Promise<Result<T>> {
	try {
		return ok(await fn());
	} catch (error) {
		return err(code, error instanceof Error ? error.message : String(error));
	}
}

/** All-or-nothing: first error wins, values keep their order. */
export function collectResults<T>(results: readonly Result<T>[]): Result<T[]> {
	const values: T[] = [];
	for (const result of results) {
		if (!result.ok) return result;
		values.push(result.value);
	}
	return ok(values);
}

// ---------------------------------------------------------------- Decimal

export type RoundingMode =
	| "half-up" // 1.5 -> 2, -1.5 -> -2 (away from zero; money default)
	| "half-even" // banker's rounding: 2.5 -> 2, 3.5 -> 4
	| "down" // toward zero (truncate)
	| "up" // away from zero
	| "floor" // toward -Infinity
	| "ceil"; // toward +Infinity

/** Exact decimal: value = units / 10^scale. */
export interface Decimal {
	units: bigint;
	scale: number;
}

export type DecimalInput = string | number | bigint | Decimal;

const MAX_SCALE = 30;
const DECIMAL_PATTERN = /^[+-]?(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/;

function isDecimal(value: unknown): value is Decimal {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof (value as Decimal).units === "bigint" &&
		Number.isInteger((value as Decimal).scale)
	);
}

/**
 * Parses a decimal exactly. Numbers go through their shortest string
 * form, so `1.005` means the decimal 1.005 (not the float behind it).
 * Strings must be plain decimal notation (`-12.340`, `1e3`); grouped
 * money text belongs to {@link parseMoney}.
 */
export function parseDecimal(input: DecimalInput): Result<Decimal> {
	if (isDecimal(input)) {
		if (input.scale < 0 || input.scale > MAX_SCALE)
			return err("INVALID_DECIMAL", `scale must be 0..${MAX_SCALE}`);
		return ok({ units: input.units, scale: input.scale });
	}
	if (typeof input === "bigint") return ok({ units: input, scale: 0 });
	if (typeof input === "number" && !Number.isFinite(input))
		return err("INVALID_DECIMAL", "number must be finite");
	const text = String(input).trim();
	const match = DECIMAL_PATTERN.exec(text);
	if (!match) return err("INVALID_DECIMAL", `not a decimal: ${text.slice(0, 64)}`);
	const [, intPart = "0", fracPart = "", expPart] = match;
	let units = BigInt(intPart + fracPart);
	if (text.startsWith("-")) units = -units;
	let scale = fracPart.length - (expPart ? Number.parseInt(expPart, 10) : 0);
	if (scale < 0) {
		units *= 10n ** BigInt(-scale);
		scale = 0;
	}
	if (scale > MAX_SCALE) return err("INVALID_DECIMAL", `scale must be 0..${MAX_SCALE}`);
	return ok({ units, scale });
}

/** Canonical string form: no exponent, no trailing fraction zeros. */
export function decimalToString(decimal: Decimal): string {
	const negative = decimal.units < 0n;
	const digits = (negative ? -decimal.units : decimal.units)
		.toString()
		.padStart(decimal.scale + 1, "0");
	const intPart = digits.slice(0, digits.length - decimal.scale) || "0";
	const fracPart =
		decimal.scale > 0
			? digits.slice(digits.length - decimal.scale).replace(/0+$/, "")
			: "";
	return `${negative ? "-" : ""}${intPart}${fracPart ? `.${fracPart}` : ""}`;
}

/** Number form, or an error when it cannot be represented safely. */
export function decimalToNumber(decimal: Decimal): Result<number> {
	const value = Number(decimalToString(decimal));
	if (!Number.isFinite(value))
		return err("OUT_OF_RANGE", "decimal exceeds the finite number range");
	if (decimal.scale === 0 && !Number.isSafeInteger(value))
		return err("OUT_OF_RANGE", "integer exceeds Number.MAX_SAFE_INTEGER");
	return ok(value);
}

function rescale(decimal: Decimal, scale: number): Decimal {
	if (decimal.scale === scale) return decimal;
	if (decimal.scale < scale)
		return { units: decimal.units * 10n ** BigInt(scale - decimal.scale), scale };
	return { units: decimal.units / 10n ** BigInt(decimal.scale - scale), scale };
}

/** Rounds a scaled integer quotient `units / divisor` (divisor > 0). */
function divideRounded(units: bigint, divisor: bigint, mode: RoundingMode): bigint {
	const quotient = units / divisor; // BigInt division truncates toward zero
	const remainder = units % divisor;
	if (remainder === 0n) return quotient;
	const sign = units < 0n ? -1n : 1n;
	const twice = (remainder < 0n ? -remainder : remainder) * 2n;
	switch (mode) {
		case "down":
			return quotient;
		case "up":
			return quotient + sign;
		case "floor":
			return sign < 0n ? quotient - 1n : quotient;
		case "ceil":
			return sign > 0n ? quotient + 1n : quotient;
		case "half-up":
			return twice >= divisor ? quotient + sign : quotient;
		case "half-even":
			if (twice > divisor) return quotient + sign;
			if (twice === divisor && quotient % 2n !== 0n) return quotient + sign;
			return quotient;
	}
}

/** Rounds to `scale` fraction digits (default 0) with an explicit mode. */
export function roundDecimal(
	input: DecimalInput,
	scale = 0,
	mode: RoundingMode = "half-up",
): Result<Decimal> {
	if (!Number.isInteger(scale) || scale < 0 || scale > MAX_SCALE)
		return err("INVALID_SCALE", `scale must be an integer 0..${MAX_SCALE}`);
	const parsed = parseDecimal(input);
	if (!parsed.ok) return parsed;
	const decimal = parsed.value;
	if (decimal.scale <= scale) return ok(rescale(decimal, scale));
	const divisor = 10n ** BigInt(decimal.scale - scale);
	return ok({ units: divideRounded(decimal.units, divisor, mode), scale });
}

function binaryDecimal<T>(
	a: DecimalInput,
	b: DecimalInput,
	op: (x: Decimal, y: Decimal) => Result<T>,
): Result<T> {
	const left = parseDecimal(a);
	if (!left.ok) return left;
	const right = parseDecimal(b);
	if (!right.ok) return right;
	return op(left.value, right.value);
}

export function addDecimal(a: DecimalInput, b: DecimalInput): Result<Decimal> {
	return binaryDecimal(a, b, (x, y) => {
		const scale = Math.max(x.scale, y.scale);
		return ok({ units: rescale(x, scale).units + rescale(y, scale).units, scale });
	});
}

export function subtractDecimal(a: DecimalInput, b: DecimalInput): Result<Decimal> {
	return binaryDecimal(a, b, (x, y) => {
		const scale = Math.max(x.scale, y.scale);
		return ok({ units: rescale(x, scale).units - rescale(y, scale).units, scale });
	});
}

export function multiplyDecimal(a: DecimalInput, b: DecimalInput): Result<Decimal> {
	return binaryDecimal(a, b, (x, y) => {
		const scale = x.scale + y.scale;
		if (scale > MAX_SCALE) return err("INVALID_SCALE", `scale must be 0..${MAX_SCALE}`);
		return ok({ units: x.units * y.units, scale });
	});
}

/** `a / b` rounded to `scale` fraction digits (default 6, half-up). */
export function divideDecimal(
	a: DecimalInput,
	b: DecimalInput,
	scale = 6,
	mode: RoundingMode = "half-up",
): Result<Decimal> {
	if (!Number.isInteger(scale) || scale < 0 || scale > MAX_SCALE)
		return err("INVALID_SCALE", `scale must be an integer 0..${MAX_SCALE}`);
	return binaryDecimal(a, b, (x, y) => {
		if (y.units === 0n) return err("DIVIDE_BY_ZERO", "cannot divide by zero");
		// value = x.units/y.units * 10^(y.scale-x.scale); want units at `scale`.
		const shift = y.scale - x.scale + scale;
		const numerator = shift >= 0 ? x.units * 10n ** BigInt(shift) : x.units;
		const denominator =
			shift >= 0 ? y.units : y.units * 10n ** BigInt(-shift);
		const sign = denominator < 0n ? -1n : 1n;
		return ok({
			units: divideRounded(numerator * sign, denominator * sign, mode),
			scale,
		});
	});
}

/** Compares two decimals: -1, 0 or 1 (error result when unparsable). */
export function compareDecimal(a: DecimalInput, b: DecimalInput): Result<number> {
	return binaryDecimal(a, b, (x, y) => {
		const scale = Math.max(x.scale, y.scale);
		const left = rescale(x, scale).units;
		const right = rescale(y, scale).units;
		return ok(left < right ? -1 : left > right ? 1 : 0);
	});
}

// ------------------------------------------------------- money convenience
// Total functions for existing call sites: like Math.round they return
// NaN/Infinity for non-finite input instead of throwing, but the math
// itself is exact decimal, so float traps cannot leak into money.

function decimalOrNaN(result: Result<Decimal>): number {
	if (!result.ok) return Number.NaN;
	const value = decimalToNumber(result.value);
	return value.ok ? value.value : Number.NaN;
}

/** Exact replacement for `Math.round(value * 10**scale) / 10**scale`. */
export function roundTo(
	value: DecimalInput,
	scale = 0,
	mode: RoundingMode = "half-up",
): number {
	if (typeof value === "number" && !Number.isFinite(value)) return value;
	return decimalOrNaN(roundDecimal(value, scale, mode));
}

/** `amount * percent / 100`, rounded to whole units (VND) by default. */
export function percentOf(
	amount: DecimalInput,
	percent: DecimalInput,
	scale = 0,
	mode: RoundingMode = "half-up",
): number {
	const product = multiplyDecimal(amount, percent);
	if (!product.ok) return Number.NaN;
	return decimalOrNaN(
		flatMapResult(divideDecimal(product.value, 100, scale + 10, mode), (d) =>
			roundDecimal(d, scale, mode),
		),
	);
}

/** `amount * rate` (rate as a fraction, e.g. VAT 0.1), whole units. */
export function applyRate(
	amount: DecimalInput,
	rate: DecimalInput,
	scale = 0,
	mode: RoundingMode = "half-up",
): number {
	const product = multiplyDecimal(amount, rate);
	if (!product.ok) return Number.NaN;
	return decimalOrNaN(roundDecimal(product.value, scale, mode));
}

/** Exact `a / b` rounded to `scale` digits; NaN on divide-by-zero. */
export function divideTo(
	a: DecimalInput,
	b: DecimalInput,
	scale = 0,
	mode: RoundingMode = "half-up",
): number {
	return decimalOrNaN(divideDecimal(a, b, scale, mode));
}

/**
 * Splits a total into `parts` shares at `scale` digits. The remainder
 * goes one unit at a time to the earliest shares, deterministically,
 * and the shares always sum back to the (rounded) total:
 * splitAmount(100000, 3) -> [33334, 33333, 33333].
 */
export function splitAmount(
	total: DecimalInput,
	parts: number,
	scale = 0,
): Result<number[]> {
	if (!Number.isInteger(parts) || parts < 1 || parts > 100_000)
		return err("INVALID_PARTS", "parts must be an integer 1..100000");
	const rounded = roundDecimal(total, scale);
	if (!rounded.ok) return rounded;
	const units = rounded.value.units;
	const count = BigInt(parts);
	const base = units / count; // truncates toward zero
	let remainder = units - base * count;
	const step = remainder > 0n ? 1n : -1n;
	const shares: number[] = [];
	for (let i = 0; i < parts; i++) {
		let share = base;
		if (remainder !== 0n) {
			share += step;
			remainder -= step;
		}
		const value = decimalToNumber({ units: share, scale });
		if (!value.ok) return value;
		shares.push(value.value);
	}
	return ok(shares);
}

/**
 * Allocates a total by weights (largest-remainder method, ties broken
 * by earliest index). Shares sum exactly to the total; zero-weight
 * entries receive zero.
 */
export function allocateAmount(
	total: DecimalInput,
	weights: readonly DecimalInput[],
	scale = 0,
): Result<number[]> {
	if (!Array.isArray(weights) || weights.length === 0 || weights.length > 100_000)
		return err("INVALID_WEIGHTS", "weights must be a non-empty array");
	const parsedWeights: Decimal[] = [];
	for (const weight of weights) {
		const parsed = parseDecimal(weight);
		if (!parsed.ok) return parsed;
		if (parsed.value.units < 0n)
			return err("INVALID_WEIGHTS", "weights must not be negative");
		parsedWeights.push(parsed.value);
	}
	const weightScale = Math.max(...parsedWeights.map((w) => w.scale));
	const weightUnits = parsedWeights.map((w) => rescale(w, weightScale).units);
	const weightTotal = weightUnits.reduce((sum, w) => sum + w, 0n);
	if (weightTotal === 0n)
		return err("INVALID_WEIGHTS", "at least one weight must be positive");
	const rounded = roundDecimal(total, scale);
	if (!rounded.ok) return rounded;
	const totalUnits = rounded.value.units;
	const sign = totalUnits < 0n ? -1n : 1n;
	const magnitude = totalUnits < 0n ? -totalUnits : totalUnits;
	const shares = weightUnits.map((w) => (magnitude * w) / weightTotal);
	const remainders = weightUnits.map((w, i) => ({
		index: i,
		remainder: magnitude * w - (shares[i] ?? 0n) * weightTotal,
	}));
	let leftover = magnitude - shares.reduce((sum, s) => sum + s, 0n);
	remainders.sort((x, y) =>
		x.remainder === y.remainder
			? x.index - y.index
			: x.remainder > y.remainder
				? -1
				: 1,
	);
	for (const entry of remainders) {
		if (leftover === 0n) break;
		if ((weightUnits[entry.index] ?? 0n) === 0n) continue;
		shares[entry.index] = (shares[entry.index] ?? 0n) + 1n;
		leftover -= 1n;
	}
	const values: number[] = [];
	for (const share of shares) {
		const value = decimalToNumber({ units: share * sign, scale });
		if (!value.ok) return value;
		values.push(value.value);
	}
	return ok(values);
}

export type CoreLocale = "vi" | "en";

export interface FormatMoneyOptions {
	locale?: CoreLocale;
	/** Fraction digits shown (default 0 — VND has no minor unit in MER). */
	scale?: number;
	/** Currency suffix; pass "" for a bare grouped number. Default "₫". */
	currency?: string;
	rounding?: RoundingMode;
}

/**
 * Deterministic money text, identical on server/browser/Node builds
 * (no Intl variance): vi `1.290.000 ₫`, en `1,290,000 ₫`.
 * Non-finite input formats as "" so a broken value never renders.
 */
export function formatMoney(
	amount: DecimalInput,
	options: FormatMoneyOptions = {},
): string {
	const locale = options.locale ?? "vi";
	const scale = options.scale ?? 0;
	const currency = options.currency ?? "₫";
	const rounded = roundDecimal(amount, scale, options.rounding ?? "half-up");
	if (!rounded.ok) return "";
	const text = decimalToString(rescale(rounded.value, scale));
	const negative = text.startsWith("-");
	const [intPart = "0", fracPart = ""] = (negative ? text.slice(1) : text).split(".");
	const groupSep = locale === "vi" ? "." : ",";
	const decimalSep = locale === "vi" ? "," : ".";
	const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, groupSep);
	const fraction = scale > 0 ? decimalSep + fracPart.padEnd(scale, "0") : "";
	return `${negative ? "-" : ""}${grouped}${fraction}${currency ? ` ${currency}` : ""}`;
}

/**
 * Parses human money text in vi/en form: `1.290.000 VND`, `1,290,000`,
 * `1.290.000,50` (vi), `1,290.50` (en), plain `1290000.5`.
 * With no locale, the last separator wins as the decimal mark and a
 * single separator followed by 3-digit groups reads as thousands.
 */
export function parseMoney(
	input: unknown,
	locale?: CoreLocale,
): Result<number> {
	if (typeof input === "number")
		return Number.isFinite(input)
			? ok(input)
			: err("INVALID_MONEY", "amount must be finite");
	if (typeof input !== "string")
		return err("INVALID_MONEY", "amount must be a number or text");
	// Currency suffix/prefix accepted in vi/en input: dong sign
	// (U+20AB), "vnd", or d-stroke (U+0111); escapes keep source ASCII.
	const text = input
		.trim()
		.replace(/(?:\u20ab|vnd|vn\u0111|\u0111)\s*$/i, "")
		.replace(/^(?:\u20ab|vnd|vn\u0111|\u0111)\s*/i, "")
		.replace(/[\s_]/g, "");
	if (!/^[+-]?[\d.,]+$/.test(text) || !/\d/.test(text))
		return err("INVALID_MONEY", `not an amount: ${input.slice(0, 64)}`);
	const sign = text.startsWith("-") ? "-" : "";
	const body = text.replace(/^[+-]/, "");
	const lastDot = body.lastIndexOf(".");
	const lastComma = body.lastIndexOf(",");
	let decimalSep: string | null = null;
	if (locale === "vi") decimalSep = lastComma >= 0 ? "," : null;
	else if (locale === "en") decimalSep = lastDot >= 0 ? "." : null;
	else if (lastDot >= 0 && lastComma >= 0)
		decimalSep = lastDot > lastComma ? "." : ",";
	else if (lastDot >= 0 || lastComma >= 0) {
		const sep = lastDot >= 0 ? "." : ",";
		const tail = body.slice(body.lastIndexOf(sep) + 1);
		// "1.290" / "1,290" reads as thousands; "1.5" as a decimal.
		decimalSep = tail.length === 3 && body.indexOf(sep) === body.lastIndexOf(sep)
			? null
			: sep;
		if (tail.length === 3 && body.split(sep).length > 2) decimalSep = null;
	}
	let normalized: string;
	if (decimalSep) {
		const groupSep = decimalSep === "." ? "," : ".";
		const [intPart = "", fracPart = ""] = body.split(decimalSep);
		if (fracPart.includes(groupSep) || fracPart.includes(decimalSep))
			return err("INVALID_MONEY", `not an amount: ${input.slice(0, 64)}`);
		normalized = `${intPart.split(groupSep).join("")}.${fracPart}`;
	} else {
		normalized = body.replace(/[.,]/g, "");
	}
	const parsed = parseDecimal(sign + normalized);
	if (!parsed.ok) return err("INVALID_MONEY", `not an amount: ${input.slice(0, 64)}`);
	return decimalToNumber(parsed.value);
}

// ------------------------------------------------------------- calc (JSON)

export type CalcOp =
	| "add"
	| "sub"
	| "mul"
	| "div"
	| "percent" // a * b / 100
	| "rate" // a * b
	| "round" // round a
	| "split" // split a into `parts`
	| "allocate"; // allocate a by `weights`

export interface CalcRequest {
	op: CalcOp;
	a: DecimalInput;
	b?: DecimalInput;
	parts?: number;
	weights?: readonly DecimalInput[];
	scale?: number;
	rounding?: RoundingMode;
}

export interface CalcValue {
	/** Exact decimal string of the result (the split/allocate total). */
	value: string;
	/** Number form when safely representable. */
	number?: number;
	/** Present for split/allocate. */
	parts?: number[];
}

/**
 * The one numeric entry point: pass a JSON request `{op, a, b, ...}`,
 * get one standard result back. No module re-derives rounding again.
 */
export function calc(request: CalcRequest): Result<CalcValue> {
	if (!isRecord(request) || typeof request.op !== "string")
		return err("INVALID_REQUEST", "request must be an object with an op");
	const scale = request.scale ?? (request.op === "div" ? 6 : 0);
	const mode = request.rounding ?? "half-up";
	const finish = (decimal: Result<Decimal>): Result<CalcValue> =>
		flatMapResult(decimal, (value) => {
			const number = decimalToNumber(value);
			const out: CalcValue = { value: decimalToString(value) };
			if (number.ok) out.number = number.value;
			return ok(out);
		});
	switch (request.op) {
		case "add":
			return finish(flatMapResult(addDecimal(request.a, needB(request)), (d) => roundDecimal(d, scale, mode)));
		case "sub":
			return finish(flatMapResult(subtractDecimal(request.a, needB(request)), (d) => roundDecimal(d, scale, mode)));
		case "mul":
			return finish(flatMapResult(multiplyDecimal(request.a, needB(request)), (d) => roundDecimal(d, scale, mode)));
		case "div":
			return finish(divideDecimal(request.a, needB(request), scale, mode));
		case "percent":
			return finish(
				flatMapResult(multiplyDecimal(request.a, needB(request)), (d) =>
					flatMapResult(divideDecimal(d, 100, scale + 10, mode), (q) =>
						roundDecimal(q, scale, mode),
					),
				),
			);
		case "rate":
			return finish(
				flatMapResult(multiplyDecimal(request.a, needB(request)), (d) =>
					roundDecimal(d, scale, mode),
				),
			);
		case "round":
			return finish(roundDecimal(request.a, scale, mode));
		case "split": {
			const parts = splitAmount(request.a, request.parts ?? 0, scale);
			if (!parts.ok) return parts;
			const total = roundDecimal(request.a, scale, mode);
			if (!total.ok) return total;
			return ok({ value: decimalToString(total.value), parts: parts.value });
		}
		case "allocate": {
			const parts = allocateAmount(request.a, request.weights ?? [], scale);
			if (!parts.ok) return parts;
			const total = roundDecimal(request.a, scale, mode);
			if (!total.ok) return total;
			return ok({ value: decimalToString(total.value), parts: parts.value });
		}
		default:
			return err("INVALID_REQUEST", `unknown op: ${String(request.op)}`);
	}
}

function needB(request: CalcRequest): DecimalInput {
	// Missing b parses as an invalid decimal, yielding one error result.
	return request.b ?? "";
}

// ------------------------------------------------------- text / search

/**
 * Canonical search form (MER i18n standard): trim, collapse
 * whitespace, lowercase, strip Vietnamese diacritics (d-stroke -> d) and
 * turn punctuation into spaces. Arrays join their items, so
 * `matchesSearch(q, [sku, name])` works as callers expect;
 * null/undefined/objects normalize to "".
 */
export function normalizeSearchText(value: unknown): string {
	if (Array.isArray(value))
		return normalizeSearchText(value.map((item) => normalizeSearchText(item)).join(" "));
	const text =
		typeof value === "string"
			? value
			: typeof value === "number" ||
				  typeof value === "bigint" ||
				  typeof value === "boolean"
				? String(value)
				: "";
	if (text.length === 0) return "";
	return text
		.replace(/[\u0111\u0110]/g, "d")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim()
		.replace(/\s+/g, " ");
}

/**
 * True when `query` matches any field under {@link normalizeSearchText}.
 * Empty query matches everything; a space-free comparison is also
 * tried so "0901 234 567" finds "0901234567".
 */
export function matchesSearch(query: unknown, ...fields: unknown[]): boolean {
	const needle = normalizeSearchText(query);
	if (needle.length === 0) return true;
	const compactNeedle = needle.replace(/ /g, "");
	return fields.some((field) => {
		const haystack = normalizeSearchText(field);
		if (haystack.length === 0) return false;
		return (
			haystack.includes(needle) ||
			haystack.replace(/ /g, "").includes(compactNeedle)
		);
	});
}

/** URL slug from any vi/en title, diacritics stripped: "Dien Thoai Xin!" -> "dien-thoai-xin". */
export function slugify(value: unknown, maxLength = 200): string {
	const slug = normalizeSearchText(value)
		.replace(/[^a-z0-9 ]+/g, "")
		.trim()
		.replace(/ +/g, "-");
	if (slug.length <= maxLength) return slug;
	return slug.slice(0, maxLength).replace(/-+$/, "");
}

// ------------------------------------------------------------ JSON utils

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseJson<T = unknown>(text: unknown): Result<T> {
	if (typeof text !== "string") return err("INVALID_JSON", "input must be text");
	try {
		return ok(JSON.parse(text) as T);
	} catch (error) {
		return err(
			"INVALID_JSON",
			error instanceof Error ? error.message : "invalid JSON",
		);
	}
}

export function stringifyJson(value: unknown): Result<string> {
	try {
		const text = JSON.stringify(value) as string | undefined;
		return text === undefined
			? err("INVALID_JSON", "value is not JSON-serializable")
			: ok(text);
	} catch (error) {
		return err(
			"INVALID_JSON",
			error instanceof Error ? error.message : "not JSON-serializable",
		);
	}
}

/** Deep clone through JSON; non-JSON values yield one error result. */
export function deepCloneJson<T>(value: T): Result<T> {
	return flatMapResult(stringifyJson(value), (text) => parseJson<T>(text));
}

export function pick<T extends Record<string, unknown>, K extends keyof T>(
	source: T,
	keys: readonly K[],
): Pick<T, K> {
	const out = {} as Pick<T, K>;
	for (const key of keys) if (key in source) out[key] = source[key];
	return out;
}

export function omit<T extends Record<string, unknown>, K extends keyof T>(
	source: T,
	keys: readonly K[],
): Omit<T, K> {
	const skip = new Set<keyof T>(keys);
	const out: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(source))
		if (!skip.has(key)) out[key] = value;
	return out as Omit<T, K>;
}

export function clamp(value: number, min: number, max: number): number {
	if (!Number.isFinite(value)) return min;
	return Math.min(max, Math.max(min, value));
}

// ------------------------------------------------- parameter spec parsing

export type ParamType =
	| "string"
	| "int"
	| "number"
	| "money"
	| "bool"
	| "date"
	| "enum"
	| "array";

export interface ParamSpec {
	type: ParamType;
	required?: boolean;
	default?: unknown;
	min?: number;
	max?: number;
	minLength?: number;
	maxLength?: number;
	/** Allowed values for type "enum". */
	values?: readonly string[];
	/** Element type for type "array" (default "string"). */
	items?: Exclude<ParamType, "array">;
	locale?: CoreLocale;
}

export type ParamSpecMap = Record<string, ParamSpec>;

type ParamValue<S extends ParamSpec> = S["type"] extends "string" | "date" | "enum"
	? string
	: S["type"] extends "bool"
		? boolean
		: S["type"] extends "array"
			? unknown[]
			: number;

export type ParsedParams<S extends ParamSpecMap> = {
	[K in keyof S]: ParamValue<S[K]> | undefined;
};

export interface ParamFieldError {
	field: string;
	code: string;
	message: string;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: unknown): value is string {
	if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
	const [year = 0, month = 0, day = 0] = value.split("-").map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	return (
		date.getUTCFullYear() === year &&
		date.getUTCMonth() === month - 1 &&
		date.getUTCDate() === day
	);
}

/** Adds days to an ISO date (UTC, DST-free): one result, no surprises. */
export function addDaysIso(isoDate: string, days: number): Result<string> {
	if (!isValidIsoDate(isoDate)) return err("INVALID_DATE", `not an ISO date: ${isoDate}`);
	if (!Number.isInteger(days)) return err("INVALID_DATE", "days must be an integer");
	const [year = 0, month = 0, day = 0] = isoDate.split("-").map(Number);
	const date = new Date(Date.UTC(year, month - 1, day + days));
	return ok(date.toISOString().slice(0, 10));
}

function parseScalar(
	spec: ParamSpec,
	raw: unknown,
): { value: unknown } | { error: string } {
	switch (spec.type) {
		case "string": {
			if (typeof raw !== "string") return { error: "must be text" };
			const value = raw.trim();
			if (spec.minLength !== undefined && value.length < spec.minLength)
				return { error: `must have at least ${spec.minLength} characters` };
			if (spec.maxLength !== undefined && value.length > spec.maxLength)
				return { error: `must have at most ${spec.maxLength} characters` };
			return { value };
		}
		case "int":
		case "number": {
			const value =
				typeof raw === "number"
					? raw
					: typeof raw === "string" && /^[+-]?\d+(?:\.\d+)?$/.test(raw.trim())
						? Number(raw.trim())
						: Number.NaN;
			if (!Number.isFinite(value)) return { error: "must be a number" };
			if (spec.type === "int" && !Number.isInteger(value))
				return { error: "must be an integer" };
			if (spec.min !== undefined && value < spec.min)
				return { error: `must be >= ${spec.min}` };
			if (spec.max !== undefined && value > spec.max)
				return { error: `must be <= ${spec.max}` };
			return { value };
		}
		case "money": {
			const parsed = parseMoney(raw, spec.locale);
			if (!parsed.ok) return { error: "must be an amount" };
			if (spec.min !== undefined && parsed.value < spec.min)
				return { error: `must be >= ${spec.min}` };
			if (spec.max !== undefined && parsed.value > spec.max)
				return { error: `must be <= ${spec.max}` };
			return { value: parsed.value };
		}
		case "bool": {
			if (typeof raw === "boolean") return { value: raw };
			if (raw === "true" || raw === "1" || raw === 1) return { value: true };
			if (raw === "false" || raw === "0" || raw === 0) return { value: false };
			return { error: "must be a boolean" };
		}
		case "date":
			return isValidIsoDate(raw)
				? { value: raw }
				: { error: "must be an ISO date (YYYY-MM-DD)" };
		case "enum":
			return typeof raw === "string" && (spec.values ?? []).includes(raw)
				? { value: raw }
				: { error: `must be one of: ${(spec.values ?? []).join(", ")}` };
		case "array":
			return { error: "nested arrays are not supported" };
	}
}

/**
 * Spec-driven parameter parsing — the JSON-in/result-out frame for
 * query strings, form bodies and JSON payloads alike. Every field
 * error is collected (never first-only); unknown input keys are
 * stripped unless `strictUnknown` is set.
 */
export function parseParams<S extends ParamSpecMap>(
	spec: S,
	input: unknown,
	options: { strictUnknown?: boolean } = {},
): Result<ParsedParams<S>> {
	if (!isRecord(spec)) return err("INVALID_SPEC", "spec must be an object");
	const source = isRecord(input) ? input : {};
	const errors: ParamFieldError[] = [];
	const out: Record<string, unknown> = {};
	if (options.strictUnknown) {
		for (const key of Object.keys(source))
			if (!(key in spec))
				errors.push({ field: key, code: "UNKNOWN_FIELD", message: `${key} is not allowed` });
	}
	for (const [field, fieldSpec] of Object.entries(spec)) {
		const raw = source[field];
		const missing =
			raw === undefined ||
			raw === null ||
			(typeof raw === "string" && raw.trim() === "");
		if (missing) {
			if (fieldSpec.default !== undefined) out[field] = fieldSpec.default;
			else if (fieldSpec.required)
				errors.push({ field, code: "REQUIRED", message: `${field} is required` });
			else out[field] = undefined;
			continue;
		}
		if (fieldSpec.type === "array") {
			const items = Array.isArray(raw)
				? raw
				: typeof raw === "string"
					? raw.split(",").map((item) => item.trim()).filter(Boolean)
					: null;
			if (!items) {
				errors.push({ field, code: "INVALID_ARRAY", message: `${field} must be an array` });
				continue;
			}
			if (fieldSpec.maxLength !== undefined && items.length > fieldSpec.maxLength) {
				errors.push({
					field,
					code: "TOO_MANY_ITEMS",
					message: `${field} must have at most ${fieldSpec.maxLength} items`,
				});
				continue;
			}
			const itemSpec: ParamSpec = { ...fieldSpec, type: fieldSpec.items ?? "string" };
			const values: unknown[] = [];
			let failed = false;
			items.forEach((item, index) => {
				const parsed = parseScalar(itemSpec, item);
				if ("error" in parsed) {
					failed = true;
					errors.push({
						field: `${field}[${index}]`,
						code: "INVALID_ITEM",
						message: `${field}[${index}] ${parsed.error}`,
					});
				} else values.push(parsed.value);
			});
			if (!failed) out[field] = values;
			continue;
		}
		const parsed = parseScalar(fieldSpec, raw);
		if ("error" in parsed)
			errors.push({ field, code: "INVALID", message: `${field} ${parsed.error}` });
		else out[field] = parsed.value;
	}
	if (errors.length > 0)
		return err("VALIDATION_FAILED", errors.map((e) => e.message).join("; "), {
			fields: errors,
		});
	return ok(out as ParsedParams<S>);
}

export interface Pagination {
	page: number;
	pageSize: number;
	offset: number;
}

/**
 * Pagination parameters with the MER clamping standard: plain digit
 * strings or finite numbers only ("3abc" is garbage, not page 3),
 * page >= 1, pageSize within 1..maxPageSize.
 */
export function parsePagination(
	input: { page?: unknown; pageSize?: unknown } | null | undefined,
	options: { defaultPageSize?: number; maxPageSize?: number; maxPage?: number } = {},
): Pagination {
	const positiveInt = (value: unknown, fallback: number): number => {
		const parsed =
			typeof value === "string"
				? /^\d{1,15}$/.test(value)
					? Number.parseInt(value, 10)
					: Number.NaN
				: typeof value === "number" && Number.isFinite(value)
					? Math.trunc(value)
					: Number.NaN;
		return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
	};
	const page = Math.min(positiveInt(input?.page, 1), options.maxPage ?? 1_000_000);
	const pageSize = Math.min(
		positiveInt(input?.pageSize, options.defaultPageSize ?? 50),
		options.maxPageSize ?? 200,
	);
	return { page, pageSize, offset: (page - 1) * pageSize };
}

export interface SortSpec {
	field: string;
	direction: "asc" | "desc";
}

/** Sort parameter against an allow-list: "createdAt:desc" / "-createdAt". */
export function parseSort(
	input: unknown,
	allowedFields: readonly string[],
	fallback: SortSpec,
): Result<SortSpec> {
	if (input === undefined || input === null || input === "") return ok(fallback);
	if (typeof input !== "string") return err("INVALID_SORT", "sort must be text");
	const text = input.trim();
	const [rawField = "", rawDirection] = text.startsWith("-")
		? [text.slice(1), "desc"]
		: text.split(":");
	const field = rawField.trim();
	if (!allowedFields.includes(field))
		return err("INVALID_SORT", `sort field must be one of: ${allowedFields.join(", ")}`);
	const direction = (rawDirection ?? "asc").trim().toLowerCase();
	if (direction !== "asc" && direction !== "desc")
		return err("INVALID_SORT", "sort direction must be asc or desc");
	return ok({ field, direction });
}
