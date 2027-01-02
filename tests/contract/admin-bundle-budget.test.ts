import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

/**
 * MER-017 admin performance budgets.
 *
 * The admin has one dynamic route for every module screen
 * (/modules/[module]/[section]). ModuleSectionRenderer used to import
 * all ~65 dedicated sections statically, so that single route bundle
 * carried every module in the ERP: measured by static import graph
 * (source bytes reachable through static imports only, dynamic
 * import() excluded as lazy chunks) it was 198 files / 5,020,197 B of
 * code before, and 4 files / 513,343 B after switching each section to
 * next/dynamic. The dashboard route dropped 856,855 B -> 284,695 B the
 * same way. These tests pin the ceilings so a new static import cannot
 * silently re-bloat the initial chunk; raise a ceiling only with a
 * measured reason in the commit message.
 *
 * Note: config/module-menus.ts (484,151 B, generated registry) is the
 * bulk of what remains in the module route graph; it is read on the
 * server by the renderer and by the sidebar shell. Slimming it belongs
 * to the menu generator, not to a hand edit here.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = join(ROOT, "frontend/src");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

const ALIASES: [string, string][] = [
  ["@/", ""],
  ["@components/", "components/"],
  ["@common/", "components/Common/"],
  ["@assets/", "assets/"],
  ["@slices/", "slices/"],
  ["@layouts/", "layouts/"],
  ["@utils/", "utils/"],
  ["@hooks/", "hooks/"],
];
const EXTS = [".tsx", ".ts", ".jsx", ".js", ".json", ".css", ".scss"];
const IMPORT_RE =
  /(?:^|\n)\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?["']([^"']+)["']/g;

function resolveSpec(spec: string, fromFile: string): string | null {
  let base: string | null = null;
  for (const [prefix, target] of ALIASES) {
    if (spec.startsWith(prefix)) {
      base = join(SRC, target, spec.slice(prefix.length));
      break;
    }
  }
  if (base === null && spec.startsWith(".")) {
    base = resolve(dirname(fromFile), spec);
  }
  if (base === null) return null; // external package
  const candidates = [
    base,
    ...EXTS.map((ext) => base + ext),
    ...EXTS.map((ext) => join(base, `index${ext}`)),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

/** Source bytes reachable from an entry through static imports only. */
function staticGraph(entry: string): { files: number; codeBytes: number } {
  const seen = new Set<string>();
  const stack = [join(SRC, entry)];
  let codeBytes = 0;
  while (stack.length > 0) {
    const file = stack.pop() as string;
    if (seen.has(file) || !existsSync(file)) continue;
    seen.add(file);
    if (!/\.(json|css|scss)$/.test(file)) codeBytes += statSync(file).size;
    if (/\.(json|css|scss)$/.test(file)) continue;
    // Dynamic import() is a lazy chunk, never initial bundle.
    const text = readFileSync(file, "utf8").replace(
      /import\s*\([^)]*\)/g,
      "",
    );
    for (const match of text.matchAll(IMPORT_RE)) {
      const target = resolveSpec(match[1] ?? "", file);
      if (target && !seen.has(target)) stack.push(target);
    }
  }
  return { files: seen.size, codeBytes };
}

test("admin bundle: module route loads one section chunk, not every module", () => {
  const renderer = read("frontend/src/components/mer/ModuleSectionRenderer.tsx");
  const dynamicSections = [
    ...renderer.matchAll(
      /const (\w+) = lazySection\(\(\) => import\("@\/components\/mer\/[^"]+"\)\);/g,
    ),
  ];
  assert.ok(
    dynamicSections.length >= 64,
    `lazy sections: ${dynamicSections.length}`,
  );
  assert.doesNotMatch(
    renderer,
    /^import \w+ from "@\/components\/mer\/(?!GenericSectionView)/m,
    "a dedicated section is statically imported again",
  );

  const graph = staticGraph(
    "app/(with-layout)/modules/[module]/[section]/page.tsx",
  );
  assert.ok(
    graph.codeBytes <= 600_000,
    `module route static code ${graph.codeBytes} B over 600,000 B ceiling (${graph.files} files)`,
  );
});

test("admin bundle: dashboard widgets are lazy chunks", () => {
  const page = read("frontend/src/app/(with-layout)/dashboard/page.tsx");
  for (const widget of ["CeoDashboard", "WorkQueueWidget", "OnboardingChecklist"]) {
    assert.match(
      page,
      new RegExp(`const ${widget} = dynamic\\(`),
      `${widget} is not lazy`,
    );
    assert.doesNotMatch(
      page,
      new RegExp(`^import ${widget} from`, "m"),
      `${widget} is statically imported again`,
    );
  }
  const graph = staticGraph("app/(with-layout)/dashboard/page.tsx");
  assert.ok(
    graph.codeBytes <= 400_000,
    `dashboard static code ${graph.codeBytes} B over 400,000 B ceiling (${graph.files} files)`,
  );
});

test("admin bundle: root layout ships no chart/slider CSS", () => {
  const layout = read("frontend/src/app/layout.tsx");
  assert.doesNotMatch(layout, /swiper\/css|apexcharts\.css/);
  // Chart styles travel with the lazy chart wrapper instead.
  assert.match(
    read("frontend/src/lib/react-apexcharts-safe.tsx"),
    /import "apexcharts\/dist\/apexcharts\.css";/,
  );
  assert.match(
    read("frontend/src/lib/react-apexcharts-safe.tsx"),
    /dynamic\(\(\) => import\("react-apexcharts-original"\), \{ ssr: false \}\)/,
  );
});

test("admin bundle: heavy libraries are never statically imported", () => {
  const heavy =
    /from\s+["'](chart\.js|react-chartjs-2|echarts|echarts-for-react|@ckeditor\/[^"']+|quill|react-quilljs|@fullcalendar\/[^"']+|firebase\/[^"']+|gridjs|gridjs-react|swiper|moment|lodash)["']/;
  // firebase_helper is the one place allowed to name firebase; it must
  // itself only ever be reached through a dynamic import.
  const allowed = new Set(["helpers/firebase_helper.ts"]);
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        const rel = path.slice(SRC.length + 1);
        if (!allowed.has(rel) && heavy.test(readFileSync(path, "utf8"))) {
          offenders.push(rel);
        }
      }
    }
  };
  walk(SRC);
  assert.deepEqual(offenders, []);

  const thunk = read("frontend/src/slices/auth/login/thunk.ts");
  assert.match(thunk, /await import\(\s*"\.\.\/\.\.\/\.\.\/helpers\/firebase_helper"/);
  assert.doesNotMatch(thunk, /^import .*firebase_helper/m);
  // The CKEditor build stays behind the editor's dynamic import.
  const editor = read("frontend/src/components/mer/shared/RichTextEditor.tsx");
  assert.match(editor, /import\(\s*"@ckeditor\/ckeditor5-build-classic"/);
  assert.doesNotMatch(editor, /^import .*@ckeditor/m);
});

test("admin bundle: shared list stays paginated with O(1) selection", () => {
  const table = read("frontend/src/components/mer/shared/CrudDataTable.tsx");
  assert.match(table, /pageSize = 20/);
  assert.match(table, /<Pagination[\s>]/);
  assert.match(table, /new Set\(selectedKeys\)/);
  assert.doesNotMatch(table, /selectedKeys\.includes\(/);
});
