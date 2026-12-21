import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
	normalizeCsvHeader,
	parseCsv,
	toCsv,
} from "../../frontend/src/components/mer/shared/csv";

/**
 * Admin ops pages (21/12 continuation of the no-popup standard):
 * detail related data, inline pickers, bulk action page, import/export
 * pages, audit/history timeline and notification UI — all separate
 * entity pages or in-page sections, never modal/offcanvas/confirm.
 */

const read = (path: string) => readFileSync(path, "utf8");

test("csv: quoted commas/newlines, CRLF and BOM round-trip", () => {
	const parsed = parseCsv(
		'﻿name,phone,note\r\n"Nguyễn, Văn A",0901234567,"dòng 1\ndòng 2"\r\nB,0902,\r\n',
	);
	assert.deepEqual(parsed.headers, ["name", "phone", "note"]);
	assert.equal(parsed.rows.length, 2);
	assert.equal(parsed.rows[0]!.name, "Nguyễn, Văn A");
	assert.equal(parsed.rows[0]!.note, "dòng 1\ndòng 2");
	assert.equal(parsed.rows[1]!.note, "");
	const out = toCsv(["name", "note"], [['A "B"', "x,y"]]);
	assert.ok(out.startsWith("﻿"));
	assert.ok(out.includes('"A ""B""","x,y"'));
	assert.equal(normalizeCsvHeader("Số điện thoại"), "sodienthoai");
	assert.equal(normalizeCsvHeader(" Phone "), "phone");
});

test("shared ops components exist and render entity pages, not popups", () => {
	const shared = "frontend/src/components/mer/shared";
	for (const file of [
		"RelatedData.tsx",
		"EntityHistory.tsx",
		"BulkActionPage.tsx",
		"ImportExportPage.tsx",
		"csv.ts",
	]) {
		assert.ok(existsSync(`${shared}/${file}`), `${file} missing`);
	}
	for (const file of ["BulkActionPage.tsx", "ImportExportPage.tsx"]) {
		const source = read(`${shared}/${file}`);
		assert.match(source, /<EntityPage/);
		assert.doesNotMatch(source, /<Modal(?=[\s>])|window\.confirm\s*\(/);
	}
	// Viewer read-only: bulk/import execution goes through WriteButton.
	assert.match(read(`${shared}/BulkActionPage.tsx`), /WriteButton/);
	assert.match(read(`${shared}/ImportExportPage.tsx`), /WriteButton/);
	// History reads the real audit store by object.
	assert.match(read(`${shared}/EntityHistory.tsx`), /queryAuditLogs/);
	assert.match(read(`${shared}/EntityHistory.tsx`), /objectId/);
});

test("pickers expand inline inside the form, no nested entity page", () => {
	const shared = "frontend/src/components/mer/shared";
	for (const file of ["CatalogPicker.tsx", "MediaPicker.tsx"]) {
		const source = read(`${shared}/${file}`);
		assert.doesNotMatch(source, /EntityPage/, `${file} still a page`);
		assert.match(source, /mer\.adminOps\.pickerInlineHint/);
	}
});

test("entity routes cover bulk/import/export/history", () => {
	const entity = read("frontend/src/components/mer/shared/EntityPage.tsx");
	for (const mode of ['"bulk"', '"import"', '"export"', '"history"']) {
		assert.ok(entity.includes(mode), `mode ${mode} missing`);
	}
});

test("key modules wire detail related, bulk, import/export, history", () => {
	const expectations: [string, string[]][] = [
		[
			"frontend/src/components/mer/crm/CrmSection.tsx",
			["BulkActionPage", "ImportPage", "ExportPage", "EntityHistory", "selectable"],
		],
		[
			"frontend/src/components/mer/commerce/Orders.tsx",
			["BulkActionPage", "ExportPage", "EntityHistory", "selectable"],
		],
		[
			"frontend/src/components/mer/catalog/CatalogSection.tsx",
			["BulkActionPage", "ImportPage", "ExportPage", "selectable"],
		],
		[
			"frontend/src/components/mer/platform/PlatformCrudView.tsx",
			["BulkActionPage", "ExportPage", "EntityHistory", "selectable"],
		],
		[
			"frontend/src/components/mer/notifications/NotificationsSection.tsx",
			["BulkActionPage", "EntityHistory", "EntityPage"],
		],
		[
			"frontend/src/components/mer/audit/AuditSection.tsx",
			["ExportPage", "EntityHistory", "EntityPage"],
		],
		[
			"frontend/src/components/Common/NotificationDropdown.tsx",
			["mer-notification-bulk-ids", "mer.adminOps.bulkOpen"],
		],
	];
	for (const [file, needles] of expectations) {
		const source = read(file);
		for (const needle of needles) {
			assert.ok(source.includes(needle), `${file} missing ${needle}`);
		}
	}
});

test("adminOps i18n keys exist in vi and en with same shape", () => {
	const vi = JSON.parse(
		read("frontend/src/components/Common/locales/vi.json"),
	);
	const en = JSON.parse(
		read("frontend/src/components/Common/locales/en.json"),
	);
	const viKeys = Object.keys(vi).filter(k => k.startsWith("mer.adminOps."));
	const enKeys = Object.keys(en).filter(k => k.startsWith("mer.adminOps."));
	assert.deepEqual(viKeys.sort(), enKeys.sort());
	assert.ok(viKeys.length >= 40);
});
