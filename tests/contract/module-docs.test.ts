import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import test from "node:test";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";

/**
 * Gate chống sót tài liệu module: docs/index.md là cổng vào duy nhất,
 * docs/modules/ có đúng 1 file cho mỗi module trong MODULE_CATALOG,
 * và nội dung đã sinh khớp code (generator --check).
 * Sinh lại: node scripts/generate-module-docs.mjs
 */
function findRepoRoot(): string {
	let dir = process.cwd();
	for (let i = 0; i < 8; i++) {
		try {
			const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
			if (pkg.name === "mer-erp") return dir;
		} catch {
			/* keep walking */
		}
		dir = join(dir, "..");
	}
	return process.cwd();
}
const ROOT = findRepoRoot();
const DOCS = join(ROOT, "docs");
const slugs = MODULE_CATALOG.map((entry) => entry.slug).sort();

function walkMarkdown(dir: string, out: string[] = []): string[] {
	for (const name of readdirSync(dir).sort()) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) walkMarkdown(path, out);
		else if (name.endsWith(".md")) out.push(relative(DOCS, path));
	}
	return out;
}

test("docs/modules has exactly one file per catalog module", () => {
	const files = readdirSync(join(DOCS, "modules"))
		.filter((name) => name.endsWith(".md"))
		.map((name) => name.replace(/\.md$/, ""))
		.sort();
	assert.deepEqual(
		files,
		slugs,
		"docs/modules/*.md must match MODULE_CATALOG slugs exactly (run node scripts/generate-module-docs.mjs)",
	);
});

test("docs/index.md links every module and every other doc (no orphans)", () => {
	const index = readFileSync(join(DOCS, "index.md"), "utf8");
	for (const slug of slugs)
		assert.ok(
			index.includes(`](modules/${slug}.md)`),
			`docs/index.md missing link to modules/${slug}.md`,
		);
	for (const doc of walkMarkdown(DOCS)) {
		if (doc === "index.md" || doc === "README.md" || doc.startsWith("modules/"))
			continue;
		assert.ok(index.includes(`](${doc})`), `docs/index.md missing link to ${doc}`);
	}
});

test("every module doc has group, mission, features, API and back-link", () => {
	for (const entry of MODULE_CATALOG) {
		const content = readFileSync(
			join(DOCS, "modules", `${entry.slug}.md`),
			"utf8",
		);
		assert.ok(content.includes(`Nhóm ${entry.group}`), `${entry.slug}: group`);
		for (const heading of ["## Nhiệm vụ", "## Chức năng chính", "## API"])
			assert.ok(content.includes(heading), `${entry.slug}: missing ${heading}`);
		assert.ok(
			/\*\*\d+ route\*\*/.test(content),
			`${entry.slug}: API route count`,
		);
		assert.ok(
			content.includes("](../index.md)"),
			`${entry.slug}: back-link to ../index.md`,
		);
	}
});

test("generated docs match code (generator --check) and links resolve", () => {
	execFileSync(
		process.execPath,
		[join(ROOT, "scripts/generate-module-docs.mjs"), "--check"],
		{ cwd: ROOT, encoding: "utf8" },
	);
	for (const doc of ["index.md", ...slugs.map((slug) => `modules/${slug}.md`)]) {
		const content = readFileSync(join(DOCS, doc), "utf8");
		for (const match of content.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
			const target = match[1]!;
			if (/^(https?:|mailto:)/.test(target)) continue;
			assert.ok(
				existsSync(join(DOCS, dirname(doc), target)),
				`${doc}: broken link ${target}`,
			);
		}
	}
});
