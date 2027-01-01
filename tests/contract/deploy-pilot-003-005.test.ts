import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * MER-003-005 deploy/pilot readiness regressions (script-level):
 * secret check reports names only, restore/verify fail closed on
 * incomplete backup-full, pilot-check is read-only, bootstrap
 * timeout cannot re-block listen.
 */
const manage = readFileSync("scripts/manage.sh", "utf8");
const menu = readFileSync("menu.sh", "utf8");
const main = readFileSync("apps/api/src/main.ts", "utf8");

test("shell scripts parse", () => {
	for (const f of ["menu.sh", "manage.sh", "scripts/manage.sh"]) {
		execFileSync("bash", ["-n", f]);
	}
});

test("secret check names the three encryption keys, never rotates", () => {
	for (const key of [
		"MER_MFA_SECRET_KEY",
		"MER_WEBHOOK_SECRET_KEY",
		"MER_PAYMENTS_SECRET_KEY",
	]) {
		assert.ok(manage.includes(key), `manage.sh checks ${key}`);
		assert.ok(menu.includes(key), `menu.sh checks ${key}`);
	}
	assert.match(manage, /không tự sinh\/xoay khoá/);
	assert.match(menu, /không xoay khoá đang dùng/);
});

test("restore-full and backup-verify fail closed without SHA256SUMS", () => {
	assert.match(manage, /thiếu SHA256SUMS — coi như dở dang\/hỏng, KHÔNG khôi phục/);
	assert.match(manage, /backup-verify: \$file thiếu SHA256SUMS/);
	assert.match(manage, /\.incomplete/);
	assert.match(manage, /nhãn chỉ gồm chữ\/số/);
});

test("pilot-check is wired and read-only", () => {
	assert.match(manage, /cmd_pilot_check\(\)/);
	assert.match(manage, /pilot-check\) cmd_pilot_check ;;/);
	assert.match(menu, /pilot-check\) run env MER_ENV=/);
	const body = manage.slice(manage.indexOf("cmd_pilot_check()"));
	const fn = body.slice(0, body.indexOf("\n}\n"));
	assert.doesNotMatch(fn, /dc (up|build|down)|git (pull|merge|checkout)|rm -rf/);
});

test("bootstrap timeout is validated and clamped before listen", () => {
	assert.match(main, /Number\.isFinite\(rawBootstrapTimeoutMs\)/);
	assert.match(main, /Math\.min\(Math\.max\(rawBootstrapTimeoutMs, 1_000\), 120_000\)/);
	assert.ok(main.indexOf("bootstrapTimeoutMs") < main.indexOf("app.listen"));
});
