#!/usr/bin/env node
/**
 * Sinh tài liệu module MER từ nguồn sự thật trong code:
 *   - packages/backend-modules/src/module-catalog.ts  (MODULE_CATALOG: slug, nhóm, tier, phụ thuộc, folder)
 *   - tests/contract/module-groups.test.ts            (ROUTE_INVENTORY: method + path từng module)
 *   - frontend/src/config/module-menus.ts             (menu admin + apiBase từng module)
 *   - scripts/module-docs-data.json                   (mô tả viết tay duy nhất: tên VI, nhiệm vụ,
 *                                                      chức năng chính, mục đích tài liệu ngoài module)
 *
 * Đầu ra (không sửa tay, sửa nguồn rồi chạy lại):
 *   - docs/index.md            cổng vào duy nhất, phân loại nhóm + mục lục mọi tài liệu
 *   - docs/modules/<slug>.md   đúng 1 file cho mỗi module trong catalog
 *   - docs/README.md           con trỏ ngắn về index.md
 *
 * Chạy:  node scripts/generate-module-docs.mjs           (ghi file, xoá file modules thừa)
 *        node scripts/generate-module-docs.mjs --check   (chỉ kiểm tra, exit 1 nếu stale/thiếu/thừa)
 * Idempotent: code không đổi thì chạy lại không đổi file nào.
 */
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const problems = [];

// ── Nguồn 1: MODULE_CATALOG ──────────────────────────────────────────────────
function parseCatalog() {
	const src = readFileSync(
		join(root, "packages/backend-modules/src/module-catalog.ts"),
		"utf8",
	);
	const body = src.slice(src.indexOf("MODULE_CATALOG"));
	const entries = [];
	const entryRe =
		/\{\s+slug: "([^"]+)",\s+name: "([^"]+)",([\s\S]*?)folder: "([^"]+)",\s+\}/g;
	for (const m of body.matchAll(entryRe)) {
		const [, slug, name, inner, folder] = m;
		const corePlatform = inner.includes("...CORE_PLATFORM");
		const group = inner.match(/group: "([A-Z])"/)?.[1] ?? (corePlatform ? "G" : null);
		const tier = inner.match(/tier: "([^"]+)"/)?.[1] ?? (corePlatform ? "core" : null);
		const pkgRaw = inner.match(/packageTiers: (\[[^\]]*\]|ALL_PACKAGE_TIERS)/)?.[1];
		const packageTiers =
			!pkgRaw || pkgRaw === "ALL_PACKAGE_TIERS"
				? ["starter", "growth", "business", "enterprise"]
				: [...pkgRaw.matchAll(/"([^"]+)"/g)].map((x) => x[1]);
		const depRaw = inner.match(/dependencies: \[([\s\S]*?)\]/)?.[1] ?? "";
		const dependencies = [...depRaw.matchAll(/"([^"]+)"/g)].map((x) => x[1]);
		if (!group || !tier) problems.push(`catalog: ${slug} thiếu group/tier`);
		entries.push({ slug, name, group, tier, packageTiers, dependencies, folder });
	}
	if (entries.length === 0) problems.push("catalog: không parse được module nào");
	return entries;
}

// ── Nguồn 2: ROUTE_INVENTORY ─────────────────────────────────────────────────
function parseRoutes() {
	const src = readFileSync(
		join(root, "tests/contract/module-groups.test.ts"),
		"utf8",
	);
	const body = src.slice(src.indexOf("ROUTE_INVENTORY"));
	const headers = [
		...body.matchAll(/(?:^|\],)\s{4}"?([a-z0-9-]+)"?:\s*\[/gm),
	].map((m) => ({ slug: m[1], at: m.index }));
	const routes = {};
	headers.forEach((h, i) => {
		const seg = body.slice(
			h.at,
			i + 1 < headers.length ? headers[i + 1].at : body.length,
		);
		routes[h.slug] = [
			...seg.matchAll(
				/route\(\s*"(GET|POST|PUT|PATCH|DELETE)",\s*"([^"]+)",\s*"([^"]+)"/g,
			),
		].map((m) => ({ method: m[1], path: m[2], permission: m[3] }));
	});
	return routes;
}

// ── Nguồn 3: menu admin (apiBase + đường dẫn màn hình đầu tiên) ─────────────
function parseMenus() {
	const path = join(root, "frontend/src/config/module-menus.ts");
	const menus = {};
	if (!existsSync(path)) return menus;
	const src = readFileSync(path, "utf8");
	for (const block of src.split(/"slug": "/).slice(1)) {
		const slug = block.slice(0, block.indexOf('"'));
		menus[slug] = {
			title: block.match(/"title": "([^"]+)"/)?.[1] ?? null,
			apiBase: block.match(/"apiBase": "([^"]+)"/)?.[1] ?? null,
			menuPath: block.match(/"path": "(\/modules\/[^"]+)"/)?.[1] ?? null,
		};
	}
	return menus;
}

// ── Nguồn 4: mô tả viết tay ──────────────────────────────────────────────────
const data = JSON.parse(
	readFileSync(join(root, "scripts/module-docs-data.json"), "utf8"),
);
const catalog = parseCatalog();
const routesBySlug = parseRoutes();
const menus = parseMenus();
const catalogSlugs = catalog.map((e) => e.slug);
const bySlug = new Map(catalog.map((e) => [e.slug, e]));

for (const slug of catalogSlugs) {
	if (!data.modules?.[slug])
		problems.push(
			`thiếu mô tả module "${slug}" trong scripts/module-docs-data.json (nameVi/mission/features)`,
		);
	if (!routesBySlug[slug]?.length)
		problems.push(`module "${slug}" không có route trong ROUTE_INVENTORY`);
}
for (const slug of Object.keys(data.modules ?? {}))
	if (!bySlug.has(slug))
		problems.push(`module-docs-data.json có module thừa không thuộc catalog: "${slug}"`);
for (const slug of Object.keys(routesBySlug))
	if (!bySlug.has(slug))
		problems.push(`ROUTE_INVENTORY có module không thuộc catalog: "${slug}"`);
for (const entry of catalog)
	if (!data.groups?.[entry.group])
		problems.push(`thiếu định nghĩa nhóm "${entry.group}" trong module-docs-data.json`);

// ── Tài liệu ngoài modules: tự quét để không file nào mồ côi ────────────────
function walkDocs(dir, out = []) {
	for (const name of readdirSync(dir).sort()) {
		const p = join(dir, name);
		if (statSync(p).isDirectory()) walkDocs(p, out);
		else if (name.endsWith(".md")) out.push(relative(join(root, "docs"), p));
	}
	return out;
}
const otherDocs = walkDocs(join(root, "docs")).filter(
	(p) => p !== "index.md" && p !== "README.md" && !p.startsWith("modules/"),
);
for (const p of Object.keys(data.otherDocs ?? {}))
	if (!otherDocs.includes(p))
		problems.push(`module-docs-data.json otherDocs có đường dẫn không còn tồn tại: "${p}"`);

if (problems.length > 0) {
	console.error("Không sinh được tài liệu module:\n- " + problems.join("\n- "));
	process.exit(1);
}

const totalRoutes = catalogSlugs.reduce((n, s) => n + routesBySlug[s].length, 0);
const groups = [...new Set(catalog.map((e) => e.group))].sort();
const esc = (s) => String(s).replace(/\|/g, "\\|");

function endpointGroups(routes) {
	const map = new Map();
	for (const r of routes) {
		const parts = r.path.split("/").filter(Boolean);
		const key =
			parts[0] === "orgs" ? (parts[3] ?? "(gốc)") : (parts[1] ?? parts[0] ?? "(gốc)");
		if (!map.has(key)) map.set(key, []);
		map.get(key).push(r);
	}
	return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

function renderModule(entry) {
	const desc = data.modules[entry.slug];
	const group = data.groups[entry.group];
	const routes = routesBySlug[entry.slug];
	const menu = menus[entry.slug] ?? {};
	const dependents = catalog
		.filter((e) => e.dependencies.includes(entry.slug))
		.map((e) => e.slug);
	const link = (slug) => `[${slug}](${slug}.md)`;
	const backendDir = `packages/backend-modules/src/groups/${entry.folder}/modules/${entry.slug}/`;
	const testDirs = [
		`tests/backend/modules/${entry.slug}/`,
		`tests/frontend-api/modules/${entry.slug}/`,
	].filter((d) => existsSync(join(root, d)));
	const lines = [
		`# ${entry.name} — ${desc.nameVi}`,
		"",
		`[← Mục lục tài liệu](../index.md) · Nhóm ${entry.group} — ${group.nameVi}`,
		"",
		"| Slug | Nhóm | Tier | Gói (package tiers) |",
		"| --- | --- | --- | --- |",
		`| \`${entry.slug}\` | ${entry.group} — ${esc(group.nameVi)} | ${entry.tier} | ${entry.packageTiers.join(", ")} |`,
		"",
		"## Nhiệm vụ",
		"",
		desc.mission,
		"",
		"## Chức năng chính",
		"",
		...desc.features.map((f) => `- ${f}`),
		"",
		"## API",
		"",
		`**${routes.length} route**${menu.apiBase ? `, base \`/api/v1${menu.apiBase}\`` : ""} (nguồn: \`ROUTE_INVENTORY\` trong \`tests/contract/module-groups.test.ts\`; đường dẫn dưới đây đã gồm tiền tố \`/api/v1\`).`,
		"",
		"| Nhóm endpoint | Số route | Ví dụ |",
		"| --- | ---: | --- |",
		...endpointGroups(routes).map(
			([key, rs]) =>
				`| \`${key}\` | ${rs.length} | \`${rs[0].method} /api/v1${rs[0].path}\` |`,
		),
		"",
		`<details><summary>Toàn bộ ${routes.length} route</summary>`,
		"",
		...routes.map((r) => `- \`${r.method} /api/v1${r.path}\``),
		"",
		"</details>",
		"",
		"## Phụ thuộc",
		"",
		`- Phụ thuộc: ${entry.dependencies.length ? entry.dependencies.map(link).join(", ") : "không có"}`,
		`- Module khác phụ thuộc vào module này: ${dependents.length ? dependents.map(link).join(", ") : "không có"}`,
		"",
		"## Vị trí code & test",
		"",
		`- Backend: \`${backendDir}\``,
		menu.menuPath
			? `- Admin: menu \`${menu.menuPath}\` (khai báo trong \`frontend/src/config/module-menus.ts\`)`
			: "- Admin: chưa có menu riêng trong `frontend/src/config/module-menus.ts`",
		`- Test: ${testDirs.length ? testDirs.map((d) => `\`${d}\``).join(", ") : "chưa có thư mục test riêng"}`,
		"",
		"[← Mục lục tài liệu](../index.md)",
		"",
	];
	return lines.join("\n");
}

const CATEGORY_ORDER = [
	"Kiến trúc & nền tảng",
	"Chuẩn kỹ thuật",
	"Runbook vận hành",
	"Bảo mật",
	"UX/UI",
	"ADR — quyết định kiến trúc",
	"Khác",
];

function renderIndex() {
	const lines = [
		"# MER — Mục lục tài liệu",
		"",
		"> Cổng vào duy nhất của `docs/`. File này và `docs/modules/*.md` được sinh tự động",
		"> bằng `node scripts/generate-module-docs.mjs` từ catalog + route inventory trong code;",
		"> mô tả viết tay nằm ở `scripts/module-docs-data.json`. Đừng sửa tay file đã sinh.",
		"",
		"## Tổng quan",
		"",
		`MER gồm hai mục tiêu trên cùng một nền tảng: **MER ERP** (phần mềm bán hàng/quản trị doanh nghiệp) và **MER Platform** (nền tảng dựng website cho khách theo CORE + pack ngành, không xây lại admin). Hiện có **${catalog.length} module** thuộc **${groups.length} nhóm (${groups[0]}–${groups[groups.length - 1]})**, tổng **${totalRoutes} API route** (nguồn: \`ROUTE_INVENTORY\`).`,
		"",
		"Cách đọc: xem bảng nhóm dưới đây để biết nhóm nào phục vụ việc gì → mở file module trong nhóm để xem nhiệm vụ, chức năng, API, phụ thuộc và vị trí code của đúng module đó → tài liệu vận hành/chuẩn/ADR nằm ở mục cuối trang.",
		"",
		"## Nhóm module",
		"",
		"| Nhóm | Tên nhóm | Phục vụ việc gì | Module | Route |",
		"| --- | --- | --- | ---: | ---: |",
		...groups.map((g) => {
			const mods = catalog.filter((e) => e.group === g);
			const nRoutes = mods.reduce((n, e) => n + routesBySlug[e.slug].length, 0);
			return `| ${g} | ${esc(data.groups[g].nameVi)} | ${esc(data.groups[g].purpose)} | ${mods.length} | ${nRoutes} |`;
		}),
		"",
	];
	for (const g of groups) {
		const mods = catalog
			.filter((e) => e.group === g)
			.sort((a, b) => a.slug.localeCompare(b.slug));
		lines.push(
			`### Nhóm ${g} — ${data.groups[g].nameVi} (${mods.length} module)`,
			"",
			data.groups[g].purpose,
			"",
			"| Module | Tier | Route | Nhiệm vụ |",
			"| --- | --- | ---: | --- |",
			...mods.map(
				(e) =>
					`| [${e.name} — ${esc(data.modules[e.slug].nameVi)}](modules/${e.slug}.md) | ${e.tier} | ${routesBySlug[e.slug].length} | ${esc(data.modules[e.slug].mission)} |`,
			),
			"",
		);
	}
	lines.push("## Tài liệu ngoài module", "");
	const byCategory = new Map();
	for (const p of otherDocs) {
		const meta = data.otherDocs?.[p];
		const category = meta?.category ?? "Khác";
		let purpose = meta?.purpose;
		if (!purpose) {
			const firstHeading = readFileSync(join(root, "docs", p), "utf8").match(
				/^#\s+(.+)$/m,
			)?.[1];
			purpose = firstHeading ?? p;
		}
		if (!byCategory.has(category)) byCategory.set(category, []);
		byCategory.get(category).push({ path: p, purpose });
	}
	const categories = [...byCategory.keys()].sort(
		(a, b) =>
			(CATEGORY_ORDER.indexOf(a) + 99 * (CATEGORY_ORDER.indexOf(a) < 0)) -
			(CATEGORY_ORDER.indexOf(b) + 99 * (CATEGORY_ORDER.indexOf(b) < 0)),
	);
	for (const category of categories) {
		lines.push(
			`### ${category}`,
			"",
			"| Tài liệu | Dùng khi nào |",
			"| --- | --- |",
			...byCategory
				.get(category)
				.map((d) => `| [${d.path}](${d.path}) | ${esc(d.purpose)} |`),
			"",
		);
	}
	lines.push(
		"## Cập nhật tài liệu",
		"",
		"Thêm/đổi module hoặc route: cập nhật code (catalog, `ROUTE_INVENTORY`), bổ sung mô tả module mới vào `scripts/module-docs-data.json`, rồi chạy:",
		"",
		"```bash",
		"node scripts/generate-module-docs.mjs",
		"```",
		"",
		"Test gate `tests/contract/module-docs.test.ts` fail khi module trong catalog thiếu file docs, có file `docs/modules/` thừa, index thiếu link module/tài liệu, hoặc file module thiếu mục Nhiệm vụ/Chức năng chính/API/Nhóm. Kiểm tra nhanh không ghi file: `node scripts/generate-module-docs.mjs --check`.",
		"",
		"Nguồn sự thật: `packages/backend-modules/src/module-catalog.ts` (module/nhóm/tier/phụ thuộc), `tests/contract/module-groups.test.ts` (`ROUTE_INVENTORY`), `frontend/src/config/module-menus.ts` (menu admin), `scripts/module-docs-data.json` (mô tả viết tay).",
		"",
	);
	return lines.join("\n");
}

const outputs = new Map();
outputs.set("docs/index.md", renderIndex());
outputs.set(
	"docs/README.md",
	"# MER — Tài liệu\n\nMục lục duy nhất: **[index.md](index.md)** (tổng quan, phân loại nhóm module, link từng module và mọi tài liệu còn lại).\n",
);
for (const entry of catalog)
	outputs.set(`docs/modules/${entry.slug}.md`, renderModule(entry));

const modulesDir = join(root, "docs/modules");
const existingModuleFiles = existsSync(modulesDir)
	? readdirSync(modulesDir).filter((f) => f.endsWith(".md"))
	: [];
const extraModuleFiles = existingModuleFiles.filter(
	(f) => !outputs.has(`docs/modules/${f}`),
);

if (checkOnly) {
	const stale = [];
	for (const [rel, content] of outputs) {
		const p = join(root, rel);
		if (!existsSync(p)) stale.push(`thiếu ${rel}`);
		else if (readFileSync(p, "utf8") !== content) stale.push(`stale ${rel}`);
	}
	for (const f of extraModuleFiles) stale.push(`thừa docs/modules/${f}`);
	if (stale.length > 0) {
		console.error(
			"Tài liệu module chưa khớp code (chạy node scripts/generate-module-docs.mjs):\n- " +
				stale.join("\n- "),
		);
		process.exit(1);
	}
	console.log(
		`OK: ${catalog.length} module, ${totalRoutes} route, docs/index.md + docs/modules khớp code.`,
	);
} else {
	mkdirSync(modulesDir, { recursive: true });
	let changed = 0;
	for (const [rel, content] of outputs) {
		const p = join(root, rel);
		if (!existsSync(p) || readFileSync(p, "utf8") !== content) {
			writeFileSync(p, content);
			changed += 1;
		}
	}
	for (const f of extraModuleFiles) rmSync(join(modulesDir, f));
	console.log(
		`Đã sinh docs/index.md + ${catalog.length} file docs/modules (${totalRoutes} route); ${changed} file thay đổi, xoá ${extraModuleFiles.length} file thừa${extraModuleFiles.length ? ": " + extraModuleFiles.join(", ") : ""}.`,
	);
}
