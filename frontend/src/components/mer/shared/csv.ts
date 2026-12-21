// Pure CSV helpers for the admin import/export entity pages.
// No DOM, no React — unit-tested in tests/contract/admin-ops-pages.test.ts.
// Handles quoted fields, embedded commas/newlines, CRLF, and the UTF-8
// BOM Excel needs for Vietnamese text.

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

/** Parse CSV text (first row = headers) into header-keyed records. */
export function parseCsv(text: string): ParsedCsv {
  const source = text.replace(/^﻿/, "");
  const table: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      table.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    table.push(row);
  }
  const nonEmpty = table.filter(cells =>
    cells.some(value => value.trim() !== "")
  );
  if (nonEmpty.length === 0) return { headers: [], rows: [] };
  const headers = nonEmpty[0]!.map(header => header.trim());
  const rows = nonEmpty.slice(1).map(cells => {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header] = (cells[index] ?? "").trim();
    });
    return record;
  });
  return { headers, rows };
}

const escapeCell = (value: string | number | null | undefined): string => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Serialize records to CSV text with a UTF-8 BOM (Excel + Vietnamese). */
export function toCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][]
): string {
  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map(cells => cells.map(escapeCell).join(",")),
  ];
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** Accent/case-insensitive header key so a Vietnamese phone header matches a column. */
export function normalizeCsvHeader(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0111/g, "d")
    .replace(/\u0110/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}
