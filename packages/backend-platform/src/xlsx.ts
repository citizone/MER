/**
 * Minimal dependency-free XLSX (OOXML) writer for spreadsheet exports.
 *
 * No xlsx/exceljs library exists in the workspace deps and audit
 * export does not justify a heavy dependency: an .xlsx is a ZIP of
 * XML parts, so we emit the five required parts with stored (method
 * 0) entries and inline-string cells. Inline strings are never
 * interpreted as formulas by Excel/LibreOffice, which also keeps
 * formula-injection values (leading = + - @) inert. Numbers stay
 * numeric; everything else renders as text. Verified by unzipping
 * the output in tests and asserting sheet XML content.
 */

const CRC_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n += 1) {
		let c = n;
		for (let k = 0; k < 8; k += 1)
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		table[n] = c >>> 0;
	}
	return table;
})();

function crc32(data: Buffer): number {
	let crc = 0xffffffff;
	for (const byte of data)
		crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
	return (crc ^ 0xffffffff) >>> 0;
}

/** Stored-entry ZIP archive (no compression, fixed 1980 timestamp). */
function zipStore(
	entries: ReadonlyArray<{ name: string; data: Buffer }>,
): Buffer {
	const locals: Buffer[] = [];
	const centrals: Buffer[] = [];
	let offset = 0;
	for (const entry of entries) {
		const name = Buffer.from(entry.name, "utf8");
		const crc = crc32(entry.data);
		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(20, 4);
		local.writeUInt16LE(0x0800, 6); // UTF-8 filenames
		local.writeUInt16LE(0, 8); // stored
		local.writeUInt16LE(0, 10); // time
		local.writeUInt16LE(0x21, 12); // date 1980-01-01
		local.writeUInt32LE(crc, 14);
		local.writeUInt32LE(entry.data.length, 18);
		local.writeUInt32LE(entry.data.length, 22);
		local.writeUInt16LE(name.length, 26);
		local.writeUInt16LE(0, 28);
		locals.push(local, name, entry.data);

		const central = Buffer.alloc(46);
		central.writeUInt32LE(0x02014b50, 0);
		central.writeUInt16LE(20, 4);
		central.writeUInt16LE(20, 6);
		central.writeUInt16LE(0x0800, 8);
		central.writeUInt16LE(0, 10);
		central.writeUInt16LE(0, 12);
		central.writeUInt16LE(0x21, 14);
		central.writeUInt32LE(crc, 16);
		central.writeUInt32LE(entry.data.length, 20);
		central.writeUInt32LE(entry.data.length, 24);
		central.writeUInt16LE(name.length, 28);
		central.writeUInt32LE(offset, 42);
		centrals.push(central, name);
		offset += local.length + name.length + entry.data.length;
	}
	const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(entries.length, 8);
	end.writeUInt16LE(entries.length, 10);
	end.writeUInt32LE(centralSize, 12);
	end.writeUInt32LE(offset, 16);
	return Buffer.concat([...locals, ...centrals, end]);
}

function escapeXml(text: string): string {
	return (
		text
			// Strip characters XML 1.0 forbids (keep tab/newline/CR).
			.replace(
				/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,
				"",
			)
			.replace(/&/g, "&amp;")
			.replace(/</g, "&lt;")
			.replace(/>/g, "&gt;")
			.replace(/"/g, "&quot;")
	);
}

function columnName(index: number): string {
	let name = "";
	let n = index;
	do {
		name = String.fromCharCode(65 + (n % 26)) + name;
		n = Math.floor(n / 26) - 1;
	} while (n >= 0);
	return name;
}

function cellXml(ref: string, value: unknown): string {
	if (value === undefined || value === null || value === "")
		return `<c r="${ref}"/>`;
	if (typeof value === "number" && Number.isFinite(value))
		return `<c r="${ref}"><v>${value}</v></c>`;
	const text =
		value instanceof Date
			? value.toISOString()
			: typeof value === "object"
				? JSON.stringify(value)
				: String(value);
	return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
}

export function toXlsx(
	header: readonly string[],
	rows: readonly (readonly unknown[])[],
	sheetName = "Sheet1",
): Buffer {
	const safeSheet = escapeXml(sheetName.slice(0, 31) || "Sheet1");
	const allRows = [header, ...rows];
	const sheetRows = allRows
		.map((row, rowIndex) => {
			const cells = row
				.map((value, colIndex) =>
					cellXml(`${columnName(colIndex)}${rowIndex + 1}`, value),
				)
				.join("");
			return `<row r="${rowIndex + 1}">${cells}</row>`;
		})
		.join("");
	const parts: Array<{ name: string; data: Buffer }> = [
		{
			name: "[Content_Types].xml",
			data: Buffer.from(
				`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
				"utf8",
			),
		},
		{
			name: "_rels/.rels",
			data: Buffer.from(
				`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
				"utf8",
			),
		},
		{
			name: "xl/workbook.xml",
			data: Buffer.from(
				`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${safeSheet}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
				"utf8",
			),
		},
		{
			name: "xl/_rels/workbook.xml.rels",
			data: Buffer.from(
				`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
				"utf8",
			),
		},
		{
			name: "xl/worksheets/sheet1.xml",
			data: Buffer.from(
				`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`,
				"utf8",
			),
		},
	];
	return zipStore(parts);
}
