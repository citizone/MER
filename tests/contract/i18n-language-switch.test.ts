import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import test from "node:test";
import ts from "typescript";

/**
 * Language-switch reactivity guard.
 *
 * Switching vi/en in-session must re-render every user-facing label
 * without a reload. react-i18next already re-renders components that
 * call useTranslation(); labels still freeze when they are resolved
 * ONCE and stored: t() at module load, t() inside a useMemo whose
 * deps ignore the language, or t() baked into useState initial
 * values. This guard scans the frontend AST for those patterns.
 *
 * The fix patterns it enforces:
 *  - module-level label maps store i18n KEYS, resolved with t() at
 *    render time (e.g. STATUS_LABEL_KEYS);
 *  - section configs are factories invoked during render by a
 *    subscribing wrapper (platform/configs.tsx);
 *  - chart useMemo deps include the language (en / i18n.language);
 *  - number/date formatting follows the UI language, never a
 *    hardcoded "vi-VN" locale.
 */

const FRONTEND_FILES = execFileSync(
	"git",
	["ls-files", "frontend/src"],
	{ encoding: "utf8" },
)
	.split("\n")
	.filter((f) => /\.(ts|tsx)$/.test(f));

function parse(file: string): ts.SourceFile {
	return ts.createSourceFile(
		file,
		readFileSync(file, "utf8"),
		ts.ScriptTarget.Latest,
		true,
		file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
	);
}

function lineOf(sf: ts.SourceFile, node: ts.Node): number {
	return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
}

const isFunctionLike = (node: ts.Node): boolean =>
	ts.isFunctionDeclaration(node) ||
	ts.isFunctionExpression(node) ||
	ts.isArrowFunction(node) ||
	ts.isMethodDeclaration(node) ||
	ts.isGetAccessorDeclaration(node) ||
	ts.isSetAccessorDeclaration(node) ||
	ts.isConstructorDeclaration(node);

function isTranslationCall(node: ts.CallExpression): boolean {
	const callee = node.expression;
	if (ts.isIdentifier(callee)) return callee.text === "t";
	return (
		ts.isPropertyAccessExpression(callee) &&
		callee.name.text === "t" &&
		ts.isIdentifier(callee.expression) &&
		callee.expression.text === "i18n"
	);
}

/**
 * useState(t(...)) allowlist: editable sample/default CONTENT, not
 * labels. Re-translating on switch would clobber user edits, so the
 * initial value intentionally stays in the language it was seeded in.
 */
const STATE_T_ALLOWLIST: Record<string, string> = {
	"frontend/src/components/mer/pim/PimSection.tsx":
		"attributes JSON template the user edits before submitting",
	"frontend/src/components/mer/platformSeo/PlatformSeoSection.tsx":
		"JSON-LD example payload the user edits before validating",
};

test("language switch: no t() resolved at module load", () => {
	const offenders: string[] = [];
	for (const file of FRONTEND_FILES) {
		const sf = parse(file);
		// `atModuleLoad` stays true only for code evaluated when the
		// module is first imported: top-level statements, class static
		// initializers/blocks, and immediately-invoked functions.
		const visit = (node: ts.Node, atModuleLoad: boolean): void => {
			if (
				atModuleLoad &&
				ts.isCallExpression(node) &&
				isTranslationCall(node)
			) {
				offenders.push(`${file}:${lineOf(sf, node)}`);
			}
			node.forEachChild((child) => {
				let childAtModuleLoad = atModuleLoad;
				if (isFunctionLike(child)) {
					childAtModuleLoad =
						atModuleLoad &&
						ts.isCallExpression(node) &&
						node.expression === child;
				}
				visit(child, childAtModuleLoad);
			});
		};
		visit(sf, true);
	}
	assert.deepEqual(
		offenders,
		[],
		"t() at module load freezes the label in the startup language; " +
			"store the i18n key and resolve it at render time, or make " +
			"the config a factory invoked during render",
	);
});

test("language switch: useMemo with t() depends on the language", () => {
	const offenders: string[] = [];
	for (const file of FRONTEND_FILES) {
		const sf = parse(file);
		const visit = (node: ts.Node): void => {
			if (
				ts.isCallExpression(node) &&
				ts.isIdentifier(node.expression) &&
				node.expression.text === "useMemo"
			) {
				const [callback, deps] = node.arguments;
				const body = callback?.getText(sf) ?? "";
				const usesTranslation =
					/\bt\s*\(/.test(body) || /i18n\.t\s*\(/.test(body);
				const depText = deps?.getText(sf) ?? "";
				const dependsOnLanguage =
					/\b(t|i18n|language|lng|en|locale|lang)\b/.test(depText);
				if (usesTranslation && !dependsOnLanguage) {
					offenders.push(`${file}:${lineOf(sf, node)} deps=${depText}`);
				}
			}
			node.forEachChild(visit);
		};
		visit(sf);
	}
	assert.deepEqual(
		offenders,
		[],
		"useMemo result would keep labels from the previous language",
	);
});

test("language switch: no t() baked into useState initial values", () => {
	const offenders: string[] = [];
	const seenAllowlisted = new Set<string>();
	for (const file of FRONTEND_FILES) {
		const sf = parse(file);
		const visit = (node: ts.Node): void => {
			if (
				ts.isCallExpression(node) &&
				ts.isIdentifier(node.expression) &&
				node.expression.text === "useState" &&
				node.arguments[0] &&
				/\bt\s*\(|i18n\.t\s*\(/.test(node.arguments[0].getText(sf))
			) {
				if (file in STATE_T_ALLOWLIST) {
					seenAllowlisted.add(file);
				} else {
					offenders.push(`${file}:${lineOf(sf, node)}`);
				}
			}
			node.forEachChild(visit);
		};
		visit(sf);
	}
	assert.deepEqual(offenders, []);
	// Allowlist must not go stale: every entry still matches a real
	// useState(t(...)) and carries its justification above.
	assert.deepEqual(
		[...seenAllowlisted].sort(),
		Object.keys(STATE_T_ALLOWLIST).sort(),
	);
});

test("language switch: formatting follows the UI language", () => {
	const offenders: string[] = [];
	for (const file of FRONTEND_FILES) {
		readFileSync(file, "utf8")
			.split("\n")
			.forEach((line, i) => {
				if (/\.toLocale(?:String|DateString)\(\s*"vi-VN"/.test(line)) {
					offenders.push(`${file}:${i + 1}`);
				}
			});
	}
	assert.deepEqual(
		offenders,
		[],
		'hardcoded "vi-VN" formatting stays Vietnamese in English UI; ' +
			"use numberLocale() from components/mer/shared",
	);
});

test("language switch: platform configs are render-time factories", () => {
	const configsPath = "frontend/src/components/mer/platform/configs.tsx";
	const sf = parse(configsPath);
	const factories: string[] = [];
	for (const statement of sf.statements) {
		if (!ts.isVariableStatement(statement)) continue;
		const exported = statement.modifiers?.some(
			(m) => m.kind === ts.SyntaxKind.ExportKeyword,
		);
		if (!exported) continue;
		for (const declaration of statement.declarationList.declarations) {
			const name = declaration.name.getText(sf);
			assert.ok(
				declaration.initializer &&
					(ts.isArrowFunction(declaration.initializer) ||
						ts.isFunctionExpression(declaration.initializer)),
				`${name} must be a factory invoked during render, not a ` +
					"module-level config object with frozen labels",
			);
			factories.push(name);
		}
	}
	assert.ok(factories.length >= 11, `expected section factories, got ${factories}`);

	// Every wrapper that consumes a factory must subscribe to language
	// changes itself, otherwise it never re-invokes the factory.
	for (const file of FRONTEND_FILES) {
		const source = readFileSync(file, "utf8");
		const match = source.match(/import \{ (\w+Sections) \} from "\.\/configs";/);
		if (!match) continue;
		assert.match(
			source,
			/useTranslation\(\)/,
			`${file} must subscribe via useTranslation()`,
		);
		assert.ok(
			source.includes(`${match[1]}()[`),
			`${file} must invoke ${match[1]}() during render`,
		);
	}

	// Runtime simulation of a switch: resolving the config keys under
	// vi, then re-resolving the SAME keys under en (what re-invoking
	// the factory does), yields the English labels.
	const en = JSON.parse(
		readFileSync("frontend/src/components/Common/locales/en.json", "utf8"),
	) as Record<string, string>;
	const vi = JSON.parse(
		readFileSync("frontend/src/components/Common/locales/vi.json", "utf8"),
	) as Record<string, string>;
	const keys = [
		...new Set(
			[...readFileSync(configsPath, "utf8").matchAll(/"(mer\.platform\.[\w.]+)"/g)].map(
				(m) => m[1]!,
			),
		),
	];
	assert.ok(keys.length > 100, `expected platform keys, got ${keys.length}`);
	let changed = 0;
	for (const key of keys) {
		assert.ok(en[key] && vi[key], `missing locale entry for ${key}`);
		if (en[key] !== vi[key]) changed += 1;
	}
	assert.ok(
		changed > 100,
		`re-resolving after a switch must change labels (changed=${changed})`,
	);
});

test("language switch: stale-language toasts are cleared", () => {
	// Toast messages are resolved when raised and cannot re-translate
	// in place; both toast surfaces dismiss on languageChanged.
	for (const file of [
		"frontend/src/components/mer/shared/CrudToast.tsx",
		"frontend/src/components/ClientProviders.tsx",
	]) {
		const source = readFileSync(file, "utf8");
		assert.match(source, /languageChanged/, file);
		assert.match(source, /toast\.dismiss\(\)/, file);
	}
	// The stock document title follows an in-session switch too.
	const i18nSource = readFileSync(
		"frontend/src/components/Common/data/i18n.ts",
		"utf8",
	);
	assert.match(i18nSource, /document\.title/);
	assert.match(i18nSource, /mer\.app\.title/);
});
