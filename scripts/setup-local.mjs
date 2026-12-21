#!/usr/bin/env node
/**
 * Laptop one-command setup — the ONLY prerequisite is Node 22
 * (installed via nvm / nvm-windows, see .nvmrc). No Docker and no
 * database on the laptop: the apps run locally and connect to the
 * isolated dev database `mer_dev` in Docker on the VPS
 * (db.mercms.shop:15432, TLS — ARCH-28/29).
 *
 *   node scripts/setup-local.mjs            # first run after clone
 *   node scripts/setup-local.mjs --skip-install
 *   node scripts/setup-local.mjs --skip-migrate
 *
 * What it does, in order:
 *   1. checks the Node major version against .nvmrc;
 *   2. creates .env.local and frontend/.env.local from the committed
 *      examples when missing (never overwrites an existing file);
 *   3. syncs the template_admin binary assets into frontend/
 *      (Node equivalent of frontend/scripts/sync-template-assets.sh,
 *      so Windows needs no Git Bash);
 *   4. activates the pinned pnpm through Corepack (ships with Node)
 *      and installs root + frontend dependencies;
 *   5. runs migrations against the VPS dev database — unless
 *      .env.local still contains CHANGE_ME, in which case it stops
 *      and tells you exactly what to fill in, then re-run.
 *
 * Afterwards:  pnpm dev
 *   storefront http://localhost:13000
 *   API        http://localhost:13001/api/v1/health
 *   admin      http://localhost:13002/
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const skipInstall = process.argv.includes("--skip-install");
const skipMigrate = process.argv.includes("--skip-migrate");

function fail(message) {
	console.error(`[setup] ${message}`);
	process.exit(1);
}

function run(command, args, options = {}) {
	console.log(`[setup] > ${command} ${args.join(" ")}`);
	const result = spawnSync(command, args, {
		cwd: options.cwd ?? root,
		stdio: "inherit",
		shell: isWindows, // .cmd shims for npm/pnpm/corepack on Windows
	});
	if (result.error) fail(`không chạy được "${command}": ${result.error.message}`);
	if (result.status !== 0) fail(`"${command} ${args.join(" ")}" lỗi (mã ${result.status}).`);
}

// 1. Node version vs .nvmrc -------------------------------------------
const wanted = readFileSync(join(root, ".nvmrc"), "utf8").trim();
const wantedMajor = wanted.split(".")[0];
const currentMajor = process.versions.node.split(".")[0];
if (currentMajor !== wantedMajor) {
	fail(
		`Node hiện tại là v${process.versions.node}, dự án cần Node ${wanted} (.nvmrc).\n` +
			`[setup] Chạy:  nvm install ${wantedMajor}  rồi  nvm use ${wantedMajor}  (mở terminal mới trên Windows), sau đó chạy lại lệnh này.`,
	);
}
console.log(`[setup] Node v${process.versions.node} OK (cần ${wanted}).`);

// 2. Env files (create once, never overwrite) -------------------------
for (const [example, target] of [
	[".env.local.example", ".env.local"],
	[join("frontend", ".env.local.example"), join("frontend", ".env.local")],
]) {
	if (existsSync(join(root, target))) {
		console.log(`[setup] ${target} đã có — giữ nguyên.`);
	} else {
		copyFileSync(join(root, example), join(root, target));
		console.log(`[setup] Đã tạo ${target} từ ${example}.`);
	}
}

// 3. Template binary assets (fonts/images/favicon) --------------------
const templateDir = join(root, "template_admin");
if (!existsSync(templateDir)) fail("Không thấy template_admin/ — hãy chạy trong repo MER.");
for (const rel of [
	join("public", "fonts"),
	join("public", "images"),
	join("src", "assets", "fonts"),
	join("src", "assets", "images"),
]) {
	const from = join(templateDir, rel);
	if (existsSync(from)) {
		cpSync(from, join(root, "frontend", rel), { recursive: true, force: false, errorOnExist: false });
	}
}
const favicon = join(templateDir, "src", "app", "favicon.ico");
if (existsSync(favicon)) {
	cpSync(favicon, join(root, "frontend", "src", "app", "favicon.ico"), { force: false, errorOnExist: false });
}
console.log("[setup] Đã đồng bộ assets template_admin -> frontend/.");

// 4. Dependencies ------------------------------------------------------
if (!skipInstall) {
	// pnpm is pinned in package.json (packageManager); Corepack ships
	// with Node, so the laptop needs nothing beyond Node/nvm.
	run("corepack", ["enable"]);
	run("corepack", ["prepare", "pnpm@10.28.2", "--activate"]);
	run("pnpm", ["install"]);
	// Admin console is a separate npm project outside the workspace.
	run("npm", ["install", "--legacy-peer-deps"], { cwd: join(root, "frontend") });
} else {
	console.log("[setup] Bỏ qua cài dependencies (--skip-install).");
}

// 5. Migrate the VPS dev database --------------------------------------
const envLocal = readFileSync(join(root, ".env.local"), "utf8");
if (envLocal.includes("CHANGE_ME")) {
	console.log(
		"\n[setup] Còn một bước thủ công duy nhất:\n" +
			"[setup] Mở .env.local, thay CHANGE_ME trong DATABASE_URL bằng MER_DEV_DB_PASSWORD\n" +
			"[setup] lấy từ file .env trên VPS (không gửi mật khẩu qua chat). Xong chạy lại:\n" +
			"[setup]   node scripts/setup-local.mjs --skip-install\n" +
			"[setup] rồi khởi động hệ thống bằng:  pnpm dev",
	);
	process.exit(0);
}
if (!skipMigrate) {
	run("pnpm", ["migrate:local"]);
} else {
	console.log("[setup] Bỏ qua migrate (--skip-migrate).");
}

console.log(
	"\n[setup] Xong. Khởi động toàn bộ hệ thống trên laptop bằng:\n" +
		"[setup]   pnpm dev\n" +
		"[setup]   Storefront  http://localhost:13000\n" +
		"[setup]   API         http://localhost:13001/api/v1/health\n" +
		"[setup]   Admin       http://localhost:13002/\n" +
		"[setup] Database: mer_dev trong Docker trên VPS (db.mercms.shop:15432, TLS) — laptop không cần Docker/DB.",
);
