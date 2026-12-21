/**
 * Spreadsheet-safe CSV rendering shared by every export endpoint
 * (CONT-BE-2112): BOM so Excel reads Vietnamese diacritics, CRLF rows,
 * RFC-4180 quoting, and formula-injection neutralisation — a cell
 * starting with = + - @ (or tab/CR) is prefixed with a quote so a
 * public-form value can never execute as a spreadsheet formula when
 * an admin opens the export.
 */
export function csvCell(value: unknown): string {
	let text =
		value === undefined || value === null
			? ""
			: value instanceof Date
				? value.toISOString()
				: typeof value === "object"
					? JSON.stringify(value)
					: String(value);
	if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
	return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(
	header: readonly string[],
	rows: readonly (readonly unknown[])[],
): string {
	const lines = [header.map(csvCell).join(",")];
	for (const row of rows) lines.push(row.map(csvCell).join(","));
	return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/**
 * Parse an import idempotency key supplied by an admin client:
 * optional, 8–128 chars of [A-Za-z0-9._:-]. Returns undefined when
 * absent; throws via the caller's validator shape is overkill here,
 * so invalid values return null and the caller reports the field.
 */
export function parseIdempotencyKey(value: unknown): string | undefined | null {
	if (value === undefined || value === null || value === "") return undefined;
	if (typeof value !== "string") return null;
	const key = value.trim();
	if (key.length < 8 || key.length > 128) return null;
	if (!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(key)) return null;
	return key;
}
