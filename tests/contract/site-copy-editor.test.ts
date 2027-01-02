import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { InMemoryMerPlatformStore } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform-store";
import { MerPlatformService } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service";

/**
 * MER-010 việc 006: site-copy editor in the admin. The section lists
 * site-copy items by slug + locale and edits every string as a
 * labelled field by key path (no JSON box, no popup; detail page at
 * /modules/mer-platform/site-copy/<id>/edit), saving through the
 * existing mer-platform items API (PATCH data + transition), so
 * backend validation, permission and audit stay authoritative.
 */

const read = (path: string) => readFileSync(path, "utf8");

test("admin section is wired: menu, renderer, detail URL, search", () => {
	const menus = read("frontend/src/config/module-menus.ts");
	assert.match(menus, /"id": "site-copy"/);
	assert.match(menus, /"path": "\/modules\/mer-platform\/site-copy"/);
	assert.match(menus, /"labelKey": "mer\.menu\.section\.mer-platform\.site-copy"/);

	const section = read("frontend/src/components/mer/platform/MerPlatformSection.tsx");
	assert.match(section, /section === "site-copy"/);
	assert.match(section, /<SiteCopySection \/>/);

	const editor = read("frontend/src/components/mer/platform/SiteCopySection.tsx");
	// Detail page by URL + breadcrumb, never a popup or a JSON box.
	assert.match(editor, /entityIntentFromPathname/);
	assert.match(editor, /BreadCrumb/);
	assert.ok(!/JsonFields|JSON\.stringify|JSON\.parse/.test(editor), "no raw JSON editor");
	assert.ok(!/Modal/.test(editor), "no popup");
	// Existing API only: list/get/PATCH/transition on mer-platform items.
	assert.match(editor, /mer-platform\/items/);
	assert.match(editor, /kind: "site-copy"/);
	assert.match(editor, /merPatch/);
	assert.match(editor, /\/transition/);
	assert.match(editor, /mer-platform\.manage/);
	// Search normalizes diacritics/case/whitespace via the shared helper.
	assert.match(editor, /matchesSearch\(search, field\.path, field\.value\)/);
	// Draft/published state is visible and actionable.
	assert.match(editor, /status\.draft|StatusBadge/);
	assert.match(editor, /"published"/);
	assert.match(editor, /"draft"/);
});

test("i18n: every mer.siteCopy key exists in en and vi", () => {
	const editor = read("frontend/src/components/mer/platform/SiteCopySection.tsx");
	const used = new Set(
		[...editor.matchAll(/mer\.siteCopy\.([A-Za-z.]+)/g)].map((m) => `mer.siteCopy.${m[1]}`),
	);
	// Dynamic status keys are built from the item status.
	for (const status of ["draft", "published", "archived"]) {
		used.add(`mer.siteCopy.status.${status}`);
	}
	used.delete("mer.siteCopy.status.");
	const en = JSON.parse(read("frontend/src/components/Common/locales/en.json")) as Record<string, string>;
	const vi = JSON.parse(read("frontend/src/components/Common/locales/vi.json")) as Record<string, string>;
	for (const key of used) {
		assert.ok(en[key], `en missing ${key}`);
		assert.ok(vi[key], `vi missing ${key}`);
	}
	assert.ok(en["mer.menu.section.mer-platform.site-copy"]);
	assert.ok(vi["mer.menu.section.mer-platform.site-copy"]);
});

test("editing one string through the items API preserves the rest of the tree", () => {
	const svc = new MerPlatformService(new InMemoryMerPlatformStore());
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	const page = svc.listItems(org, { kind: "site-copy", locale: "vi", page: "1", pageSize: "50" });
	assert.ok(page.total >= 11, `all site-copy slugs listed (${page.total})`);
	const item = page.items.find((entry) => entry.slug === "landing")!;
	assert.equal(item.slug, "landing");
	assert.equal(item.status, "published");

	const data = structuredClone(item.data) as {
		version: number;
		copy: { landing: Record<string, string> };
	};
	const before = { ...data.copy.landing };
	data.copy.landing.seoTitle = "Tiêu đề mới từ editor";
	const saved = svc.updateItem(org, item.id, { data }, { actorId: "admin-1" });
	const after = (saved.data as typeof data).copy.landing;
	assert.equal(after.seoTitle, "Tiêu đề mới từ editor");
	for (const [key, value] of Object.entries(before)) {
		if (key !== "seoTitle") assert.equal(after[key], value, `preserved ${key}`);
	}
	assert.equal(saved.version, item.version + 1);

	// Unpublish -> draft (web falls back), publish -> live again.
	assert.equal(svc.transitionItem(org, item.id, "draft", { actorId: "admin-1" }).status, "draft");
	assert.equal(
		svc.transitionItem(org, item.id, "published", { actorId: "admin-1" }).status,
		"published",
	);
});
