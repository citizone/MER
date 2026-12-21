/**
 * Safe arithmetic formula parser/evaluator (CUST-05).
 *
 * Computed fields and formula defaults are configuration, never code:
 * this is a hand-written recursive-descent parser for numbers, field
 * references, + - * / , unary minus and parentheses only. There is
 * no eval, no function calls, no property access — anything outside
 * the grammar is rejected when the field is defined, so a tenant
 * formula can never execute arbitrary code or touch the core.
 *
 * Field references are bare identifiers (`so-luong` would read as a
 * subtraction, so hyphenated keys use brace syntax: `{so-luong}`).
 */

export type FormulaNode =
	| { kind: "number"; value: number }
	| { kind: "ref"; key: string }
	| { kind: "negate"; operand: FormulaNode }
	| {
			kind: "binary";
			operator: "+" | "-" | "*" | "/";
			left: FormulaNode;
			right: FormulaNode;
	  };

export interface ParsedFormula {
	source: string;
	ast: FormulaNode;
	/** Field keys the formula reads, in first-seen order. */
	references: string[];
}

const MAX_FORMULA_LENGTH = 500;

interface Token {
	type: "number" | "ref" | "operator" | "open" | "close";
	value: string;
}

function tokenize(source: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;
	while (i < source.length) {
		const char = source[i]!;
		if (char === " " || char === "\t" || char === "\n") {
			i += 1;
			continue;
		}
		if ("+-*/".includes(char)) {
			tokens.push({ type: "operator", value: char });
			i += 1;
			continue;
		}
		if (char === "(" || char === ")") {
			tokens.push({ type: char === "(" ? "open" : "close", value: char });
			i += 1;
			continue;
		}
		if (char === "{") {
			const end = source.indexOf("}", i + 1);
			if (end < 0) throw new Error("missing closing } for field reference");
			const key = source.slice(i + 1, end).trim();
			if (!/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(key)) {
				throw new Error(`field reference {${key}} is invalid`);
			}
			tokens.push({ type: "ref", value: key });
			i = end + 1;
			continue;
		}
		if (
			/[0-9]/.test(char) ||
			(char === "." && /[0-9]/.test(source[i + 1] ?? ""))
		) {
			let j = i;
			let dots = 0;
			while (j < source.length && /[0-9.]/.test(source[j]!)) {
				if (source[j] === ".") dots += 1;
				j += 1;
			}
			const raw = source.slice(i, j);
			if (dots > 1 || !Number.isFinite(Number(raw))) {
				throw new Error(`number "${raw}" is invalid`);
			}
			tokens.push({ type: "number", value: raw });
			i = j;
			continue;
		}
		if (/[a-z]/.test(char)) {
			let j = i;
			while (j < source.length && /[a-z0-9_]/.test(source[j]!)) j += 1;
			tokens.push({ type: "ref", value: source.slice(i, j) });
			i = j;
			continue;
		}
		throw new Error(`character "${char}" is not allowed in a formula`);
	}
	return tokens;
}

/** Parses a formula or throws Error with a Vietnamese reason. */
export function parseFormula(source: unknown): ParsedFormula {
	if (typeof source !== "string" || !source.trim()) {
		throw new Error("formula is required");
	}
	const trimmed = source.trim();
	if (trimmed.length > MAX_FORMULA_LENGTH) {
		throw new Error(`formula is longer than ${MAX_FORMULA_LENGTH} character`);
	}
	const tokens = tokenize(trimmed);
	if (tokens.length === 0) throw new Error("formula is empty");
	let position = 0;
	const references: string[] = [];

	const peek = (): Token | undefined => tokens[position];

	function parseExpression(): FormulaNode {
		let left = parseTerm();
		while (
			peek()?.type === "operator" &&
			(peek()!.value === "+" || peek()!.value === "-")
		) {
			const operator = tokens[position++]!.value as "+" | "-";
			left = { kind: "binary", operator, left, right: parseTerm() };
		}
		return left;
	}
	function parseTerm(): FormulaNode {
		let left = parseFactor();
		while (
			peek()?.type === "operator" &&
			(peek()!.value === "*" || peek()!.value === "/")
		) {
			const operator = tokens[position++]!.value as "*" | "/";
			left = { kind: "binary", operator, left, right: parseFactor() };
		}
		return left;
	}
	function parseFactor(): FormulaNode {
		const token = peek();
		if (!token) throw new Error("formula ended unexpectedly");
		if (token.type === "operator" && token.value === "-") {
			position += 1;
			return { kind: "negate", operand: parseFactor() };
		}
		if (token.type === "operator" && token.value === "+") {
			position += 1;
			return parseFactor();
		}
		if (token.type === "number") {
			position += 1;
			return { kind: "number", value: Number(token.value) };
		}
		if (token.type === "ref") {
			position += 1;
			if (!references.includes(token.value)) references.push(token.value);
			return { kind: "ref", key: token.value };
		}
		if (token.type === "open") {
			position += 1;
			const inner = parseExpression();
			if (peek()?.type !== "close")
				throw new Error("missing closing parenthesis )");
			position += 1;
			return inner;
		}
		throw new Error(
			`"${token.value}" is invalid at this position in the formula`,
		);
	}

	const ast = parseExpression();
	if (position !== tokens.length) {
		throw new Error(`unexpected trailing part "${tokens[position]!.value}" after the formula`);
	}
	return { source: trimmed, ast, references };
}

/**
 * Evaluates a parsed formula against record values. Returns null
 * when a referenced value is missing/non-numeric or on division by
 * zero — a computed field is simply empty then, never an exception
 * leaking into reads.
 */
export function evaluateFormula(
	formula: ParsedFormula,
	values: Record<string, unknown>,
): number | null {
	const walk = (node: FormulaNode): number | null => {
		switch (node.kind) {
			case "number":
				return node.value;
			case "ref": {
				const value = values[node.key];
				return typeof value === "number" && Number.isFinite(value)
					? value
					: null;
			}
			case "negate": {
				const operand = walk(node.operand);
				return operand === null ? null : -operand;
			}
			case "binary": {
				const left = walk(node.left);
				const right = walk(node.right);
				if (left === null || right === null) return null;
				switch (node.operator) {
					case "+":
						return left + right;
					case "-":
						return left - right;
					case "*":
						return left * right;
					case "/":
						return right === 0 ? null : left / right;
				}
			}
		}
	};
	const result = walk(formula.ast);
	return result !== null && Number.isFinite(result) ? result : null;
}

/** Convenience: parse + evaluate; null when the formula is invalid. */
export function evaluateFormulaSource(
	source: string,
	values: Record<string, unknown>,
): number | null {
	try {
		return evaluateFormula(parseFormula(source), values);
	} catch {
		return null;
	}
}
