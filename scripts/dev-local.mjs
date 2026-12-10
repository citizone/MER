#!/usr/bin/env node
/**
 * Laptop local-dev orchestration (ARCH-29) — `pnpm dev` at the repo
 * root. Starts the three apps directly under Node (no Docker, no
 * WAMP) on the project's deliberately unusual localhost ports:
 *
 *   web storefront   http://localhost:13000
 *   API              http://localhost:13001  (PORT env; /api/v1/...)
 *   admin frontend   http://localhost:13002  (served at root, no basePath)
 *
 * All three talk to the ISOLATED dev database on the VPS (ARCH-28)
 * through the DATABASE_URL in .env.local — never to production.
 *
 * Why a small script instead of a process-manager dependency: the
 * frontend is an npm project outside the pnpm workspace, so no
 * single workspace command covers all three; this file has zero
 * dependencies, prefixes each child's output, and stops the whole
 * group on Ctrl+C (including the process tree on Windows).
 *
 * Environment: values from .env.local (repo root) are loaded for
 * every child; variables already set in the shell win. Children get
 * their local-dev overrides (ports, API URLs) forced on top.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";

const WEB_PORT = "13000";
const API_PORT = "13001";
const ADMIN_PORT = "13002";

// --- Load .env.local (tiny KEY=VALUE parser; shell env wins) -------
const envFile = join(root, ".env.local");
const fileEnv = {};
if (existsSync(envFile)) {
	for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
		const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
		if (!match || line.trimStart().startsWith("#")) continue;
		const [, key, rawValue] = match;
		fileEnv[key] = rawValue.replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
	}
}
if (!fileEnv.DATABASE_URL && !process.env.DATABASE_URL) {
	console.error(
		"[dev] .env.local is missing or has no DATABASE_URL.\n" +
			"[dev] Copy .env.local.example to .env.local and fill in the dev-database password first\n" +
			"[dev] (see docs/runbooks/local-dev-laptop.md).",
	);
	process.exit(1);
}
const databaseUrl = process.env.DATABASE_URL ?? fileEnv.DATABASE_URL;
if (databaseUrl.includes("CHANGE_ME")) {
	console.error(
		"[dev] .env.local still contains CHANGE_ME.\n" +
			"[dev] Replace it with MER_DEV_DB_PASSWORD from the VPS .env, then run:\n" +
			"[dev]   node scripts/setup-local.mjs --skip-install",
	);
	process.exit(1);
}
try {
	const parsed = new URL(databaseUrl);
	// Safety rail: laptop mode must only ever touch the isolated dev
	// database on the VPS, never the production database.
	if (parsed.hostname.endsWith("mercms.shop") && parsed.pathname !== "/mer_dev") {
		console.error(
			`[dev] Refusing to start: DATABASE_URL points at "${parsed.pathname.slice(1)}" on ${parsed.hostname}, not the dev database "mer_dev".\n` +
				"[dev] Laptop mode must never connect to the production database (see .env.local.example).",
		);
		process.exit(1);
	}
} catch {
	console.error("[dev] DATABASE_URL in .env.local is not a valid URL — see .env.local.example.");
	process.exit(1);
}
const baseEnv = { ...fileEnv, ...process.env };

if (!existsSync(join(root, "frontend", "node_modules"))) {
	console.warn(
		"[dev] WARNING: frontend/node_modules not found — the admin console will fail to start.\n" +
			"[dev] Run the frontend install once:  cd frontend && npm install --legacy-peer-deps",
	);
}

// --- Child definitions ----------------------------------------------
const children = [
	{
		name: "api",
		command: "node",
		args: ["--import", "tsx", "apps/api/src/main.ts"],
		env: { ...baseEnv, NODE_ENV: baseEnv.NODE_ENV ?? "development", PORT: API_PORT },
	},
	{
		name: "web",
		command: "pnpm",
		args: ["--filter", "@mer/web", "exec", "next", "dev", "-p", WEB_PORT],
		env: { ...baseEnv, API_ORIGIN: `http://127.0.0.1:${API_PORT}` },
	},
	{
		name: "admin",
		command: "npm",
		args: ["--prefix", "frontend", "run", "dev", "--", "-p", ADMIN_PORT],
		env: {
			...baseEnv,
			NEXT_PUBLIC_MER_API_URL: `http://localhost:${API_PORT}/api/v1`,
			NEXT_PUBLIC_USE_MOCK: "false",
		},
	},
];

const running = new Map();
let shuttingDown = false;

function prefixLines(name, chunk, write) {
	for (const line of String(chunk).split(/\r?\n/)) {
		if (line.length > 0) write(`[${name}] ${line}\n`);
	}
}

for (const child of children) {
	const proc = spawn(child.command, child.args, {
		cwd: root,
		env: child.env,
		shell: isWindows, // .cmd shims for pnpm/npm on Windows
	});
	running.set(child.name, proc);
	proc.stdout.on("data", (chunk) => prefixLines(child.name, chunk, (s) => process.stdout.write(s)));
	proc.stderr.on("data", (chunk) => prefixLines(child.name, chunk, (s) => process.stderr.write(s)));
	proc.on("exit", (code, signal) => {
		running.delete(child.name);
		if (!shuttingDown) {
			console.log(`[dev] ${child.name} exited (code ${code ?? signal ?? "?"}). Others keep running; Ctrl+C stops everything.`);
		}
		if (running.size === 0) process.exit(code ?? 0);
	});
}

console.log(
	`[dev] storefront http://localhost:${WEB_PORT} · API http://localhost:${API_PORT}/api/v1/health · admin http://localhost:${ADMIN_PORT}/admin/\n` +
		"[dev] Ctrl+C stops all three.",
);

function shutdown() {
	if (shuttingDown) return;
	shuttingDown = true;
	for (const [name, proc] of running) {
		if (isWindows) {
			// Kill the whole tree: pnpm/npm spawn grandchildren.
			spawn("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { shell: true });
		} else {
			proc.kill("SIGTERM");
		}
		running.delete(name);
	}
	setTimeout(() => process.exit(0), 500).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
