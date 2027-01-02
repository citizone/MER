import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
	// Deploy VPS tự sinh khi thiếu/rỗng/CHANGE_ME, không ghi đè khoá thật.
	assert.match(manage, /ensure_encryption_secret_keys\(\)/);
	assert.match(manage, /openssl rand -base64 32/);
	assert.match(menu, /openssl rand -base64 32/);
	assert.match(menu, /không xoay khoá đang dùng/);
});

test("ensure_encryption_secret_keys fills only missing keys, once", () => {
	const dir = mkdtempSync(join(tmpdir(), "mer-env-secret-"));
	const envFile = join(dir, ".env");
	const existing = `${"A".repeat(43)}=`;
	writeFileSync(
		envFile,
		[
			"DOMAIN=example.test",
			`MER_MFA_SECRET_KEY=${existing}`,
			"MER_WEBHOOK_SECRET_KEY=",
			"MER_PAYMENTS_SECRET_KEY=CHANGE_ME_GENERATE_32_BYTE_KEY",
			"",
		].join("\n"),
		{ mode: 0o644 },
	);
	// Trích đúng các hàm thật từ scripts/manage.sh (env_get..ensure_*)
	// rồi chạy trên .env tạm — không đụng .env thật, không in giá trị.
	const start = manage.indexOf("env_get() {");
	const end = manage.indexOf('DOMAIN="$(env_get DOMAIN)"');
	assert.ok(start >= 0 && end > start, "extract env helpers");
	const harness = [
		"set -uo pipefail",
		`ENV_FILE=${JSON.stringify(envFile)}`,
		'MER_ENV="vps"',
		'info() { printf "%s\\n" "$*"; }',
		'ok() { printf "OK %s\\n" "$*"; }',
		'warn() { printf "WARN %s\\n" "$*" >&2; }',
		manage.slice(start, end),
		"ensure_encryption_secret_keys",
		"ensure_encryption_secret_keys",
	].join("\n");
	const out = execFileSync("bash", ["-c", harness], { encoding: "utf8" });
	const lines = readFileSync(envFile, "utf8").trim().split("\n");
	const value = (key: string) =>
		lines.filter((l) => l.startsWith(`${key}=`)).map((l) => l.slice(key.length + 1));
	assert.deepEqual(value("MER_MFA_SECRET_KEY"), [existing], "existing key untouched");
	for (const key of ["MER_WEBHOOK_SECRET_KEY", "MER_PAYMENTS_SECRET_KEY"]) {
		const values = value(key);
		assert.equal(values.length, 1, `${key} exactly one line after two runs`);
		assert.match(values[0], /^[A-Za-z0-9+/]{43}=$/, `${key} is 32-byte base64`);
		assert.ok(!out.includes(values[0]), `${key} value never logged`);
	}
	assert.equal(statSync(envFile).mode & 0o777, 0o600, ".env chmod 600");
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

test("nginx template/compose changes force-recreate nginx on update paths", () => {
	// Sự cố 2027-01-02: template đổi không đổi compose hash, up thường
	// không tạo lại nginx -> config cũ. Mapping + helper + mọi đường
	// up toàn stack trong update/deploy phải recreate riêng nginx.
	assert.match(manage, /infra\/nginx\/\*\) echo nginx/);
	assert.match(manage, /compose\.yaml\|compose\.prod\.yaml\|compose\.db-access\.yaml\) echo __ALL__/);
	assert.match(
		manage,
		/recreate_nginx\(\) \{[^}]*dc up -d --force-recreate nginx[^}]*wait_nginx/s,
	);
	// 011-016: nginx chỉ recreate khi fingerprint template/compose đổi
	// (maybe_recreate_nginx), không còn recreate mọi lần update.
	assert.match(manage, /maybe_recreate_nginx\(\) \{[\s\S]*?PLAN_NGINX == 1[\s\S]*?recreate_nginx/);
	const calls = manage.match(/^\s+maybe_recreate_nginx$/gm) ?? [];
	assert.ok(calls.length >= 3, `maybe_recreate_nginx wired on deploy/update paths (${calls.length})`);
	// Sự cố việc 005+006: đường diff rỗng (chỉ scripts/tests) và diff
	// không chứa nginx bỏ sót recreate -> health kỳ vọng mới, nginx cũ.
	// cmd_update phải recreate đúng một lần sau mọi nhánh diff/marker
	// thiếu, trước health; marker chỉ ghi sau health đạt.
	const upd = manage.slice(manage.indexOf("cmd_update() {"));
	const fn = upd.slice(0, upd.indexOf("\n}\n"));
	assert.match(fn, /\[\[ "\$target" == "nginx" \]\] \|\| recreate_nginx/);
	assert.match(fn, /smart_plan/);
	const tail = fn.slice(fn.lastIndexOf("\n    fi\n"));
	assert.match(tail, /maybe_recreate_nginx\n    wait_healthy 240 \|\| true\n    health_or_die/);
	assert.ok(
		tail.indexOf("maybe_recreate_nginx") < tail.indexOf("write_deployed_revision"),
		"marker written only after nginx decision + health",
	);
	// Không recreate thừa db ở helper.
	const helper = manage.slice(manage.indexOf("recreate_nginx() {"));
	assert.doesNotMatch(helper.slice(0, helper.indexOf("\n}\n")), /force-recreate (db|api|web)/);
});

test("update/deploy paths create missing core services (realtime incident 011-009)", () => {
	// Sự cố: service lõi mới realtime không có container sau update,
	// health lớp 1 đỏ 000. ensure_core_services phải up -d đúng phần
	// thiếu (kể cả realtime), không đụng dịch vụ đang chạy, loại
	// migrate (one-shot) + nginx (recreate_nginx lo đúng một lần).
	const start = manage.indexOf("ensure_core_services() {");
	assert.ok(start >= 0, "ensure_core_services exists");
	const fn = manage.slice(start, manage.indexOf("\n}\n", start));
	assert.match(fn, /for svc in "\$\{CORE_SERVICES\[@\]\}"/);
	assert.match(fn, /"migrate" \|\| "\$svc" == "nginx"/);
	assert.match(fn, /dc up -d "\$\{missing\[@\]\}"/);
	assert.doesNotMatch(fn, /--force-recreate/);
	// Wiring: cmd_deploy + cmd_update (target/marker-khớp/đuôi chung)
	// đều ensure trước recreate_nginx/health.
	const calls = manage.match(/^\s+ensure_core_services$/gm) ?? [];
	assert.equal(calls.length, 4, "ensure wired on deploy + 3 update paths");
	const upd = manage.slice(manage.indexOf("cmd_update() {"));
	const updFn = upd.slice(0, upd.indexOf("\n}\n"));
	assert.equal((updFn.match(/^\s+ensure_core_services$/gm) ?? []).length, 3);
	const tail = updFn.slice(updFn.lastIndexOf("\n    fi\n"));
	assert.match(
		tail,
		/ensure_core_services\n    maybe_recreate_nginx\n    wait_healthy 240 \|\| true\n    health_or_die/,
	);
	// Health gợi ý đúng lệnh khi container realtime chưa được tạo.
	assert.match(manage, /container realtime chưa được tạo/);
	assert.match(manage, /up -d realtime/);

	// Chạy thật helper với stub: realtime thiếu container, nginx +
	// migrate cũng thiếu (phải bị loại), còn lại healthy -> chỉ
	// build + up -d realtime. Chạy lại khi đủ -> không gọi dc nữa.
	const harness = [
		"set -uo pipefail",
		"CORE_SERVICES=(db migrate api realtime web worker frontend nginx certbot)",
		"BUILDABLE_SERVICES=(api realtime worker web frontend)",
		'is_buildable() { local s; for s in "${BUILDABLE_SERVICES[@]}"; do [[ "$s" == "$1" ]] && return 0; done; return 1; }',
		'warn() { printf "WARN %s\\n" "$*"; }',
		'die() { printf "DIE %s\\n" "$*" >&2; exit 1; }',
		'up_or_die() { local label="$1"; shift; printf "UP_OR_DIE %s :: %s\\n" "$label" "$*"; "$@"; }',
		'dc() { printf "DC %s\\n" "$*"; }',
		'container_state() { case "$1" in realtime|nginx|migrate) printf "" ;; *) printf "running/healthy" ;; esac; }',
		manage.slice(start, manage.indexOf("\n}\n", start) + 3),
		"ensure_core_services",
		'container_state() { printf "running/healthy"; }',
		// 011-018: image ID của container đang chạy (stub docker inspect).
		'docker() { local n="${@: -1}"; printf "sha256:img-%s" "${n#mer-cms-}"; }',
		"ensure_core_services",
		'printf "DONE\\n"',
	].join("\n");
	const out = execFileSync("bash", ["-c", harness], { encoding: "utf8" });
	assert.match(out, /DC build realtime/);
	assert.match(out, /DC up -d realtime/);
	assert.doesNotMatch(out, /DC (build|up -d) (db|api|web|worker|frontend|nginx|certbot|migrate)\b/);
	assert.equal((out.match(/^DC /gm) ?? []).length, 2, "second run is a no-op");
	assert.match(out, /DONE/);
});


test("smart reuse: fingerprint plan builds only changed services, force builds all (011-016)", () => {
	assert.match(manage, /service_fingerprint\(\)/);
	assert.match(manage, /compose_service_hash\(\)/);
	assert.match(manage, /MER_FORCE_REBUILD/);
	assert.match(menu, /vps auto \[--force\]/);
	assert.match(manage, /dc build --no-cache/);
	assert.match(manage, /up -d --no-deps/);
	// Shared package fan-out mapping giữ nguyên: packages/* -> backend,
	// packages/ui -> web, compose -> __ALL__ (fingerprint lọc tiếp).
	assert.match(manage, /packages\/ui\/\*\|packages\/api-client\/\*\|packages\/i18n\/\*/);

	const dir = mkdtempSync(join(tmpdir(), "mer-smart-"));
	const fpFile = join(dir, "fingerprints");
	const start = manage.indexOf("services_for_changes() {");
	const end = manage.indexOf("# Chờ các dịch vụ lõi khoẻ");
	assert.ok(start >= 0 && end > start, "extract smart helpers");
	const harness = [
		"set -uo pipefail",
		'CORE_SERVICES=(db migrate api realtime web worker frontend nginx certbot)',
		'BUILDABLE_SERVICES=(api realtime worker web frontend)',
		`SERVICE_FINGERPRINT_FILE=${JSON.stringify(fpFile)}`,
		'FORCE_REBUILD=0',
		'info() { printf "%s\\n" "$*"; }',
		'ok() { printf "OK %s\\n" "$*"; }',
		'warn() { printf "WARN %s\\n" "$*" >&2; }',
		'sect() { printf "== %s\\n" "$*"; }',
		'die() { printf "DIE %s\\n" "$*" >&2; exit 1; }',
		'env_get() { printf ""; }',
		'container_state() { printf "running/healthy"; }',
		// 011-018: image ID của container đang chạy (stub docker inspect).
		'docker() { local n="${@: -1}"; printf "sha256:img-%s" "${n#mer-cms-}"; }',
		'recreate_nginx() { printf "RECREATE_NGINX\\n"; }',
		'up_or_die() { shift; printf "UP %s\\n" "$*"; }',
		'dc() { printf "DC %s\\n" "$*"; }',
		manage.slice(start, end),
		'write_service_fingerprints',
		'echo "--- unchanged"',
		'smart_plan "__ALL__"; apply_plan; maybe_recreate_nginx',
		'echo "--- api changed"',
		'sed -i "s/^api=.*/api=deadbeefdeadbeef/" "$SERVICE_FINGERPRINT_FILE"',
		'smart_plan "api"; apply_plan',
		'write_service_fingerprints',
		'echo "--- stale image"',
		// Fingerprint khớp nhưng image container khác bằng chứng đã ghi
		// (web cũ 7 giờ tuổi thiếu GTM): phải rebuild đúng web.
		'sed -i "s|^web=\\([^:]*\\):.*|web=\\1:sha256:img-cu|" "$SERVICE_FINGERPRINT_FILE"',
		'smart_plan "__ALL__"; apply_plan',
		'write_service_fingerprints',
		'echo "--- old format no image proof"',
		// File fingerprint cũ 011-016 chỉ có fp, không image: rebuild.
		'sed -i "s|^frontend=\\([^:]*\\):.*|frontend=\\1|" "$SERVICE_FINGERPRINT_FILE"',
		'smart_plan "__ALL__"; apply_plan',
		'echo "--- force"',
		'FORCE_REBUILD=1; smart_plan "__ALL__"; apply_plan; maybe_recreate_nginx',
		'echo "--- shared mapping"',
		'services_for_changes "packages/backend-core/src/x.ts"',
		'services_for_changes "apps/web/app/page.tsx"',
	].join("\n");
	const out = execFileSync("bash", ["-c", harness], { encoding: "utf8" });
	const unchanged = out.split("--- unchanged")[1].split("--- api changed")[0];
	assert.match(unchanged, /api\s+reuse/);
	assert.doesNotMatch(unchanged, /DC build|UP dc up/, "unchanged: no build/up calls");
	assert.match(unchanged, /nginx: fingerprint không đổi/);
	const apiChanged = out.split("--- api changed")[1].split("--- stale image")[0];
	assert.match(apiChanged, /DC build api/);
	assert.doesNotMatch(apiChanged, /DC build .*web|DC build .*frontend/, "only api builds");
	assert.match(apiChanged, /web\s+reuse/);
	const stale = out.split("--- stale image")[1].split("--- old format")[0];
	assert.match(stale, /web\s+rebuild/);
	assert.match(stale, /image container không có bằng chứng/);
	assert.match(stale, /DC build web/);
	assert.doesNotMatch(stale, /DC build .*api/, "only stale web rebuilds");
	const oldFormat = out.split("--- old format no image proof")[1].split("--- force")[0];
	assert.match(oldFormat, /frontend\s+rebuild/);
	assert.match(oldFormat, /DC build frontend/);
	const force = out.split("--- force")[1].split("--- shared mapping")[0];
	assert.match(force, /DC build --no-cache api realtime web worker frontend/);
	assert.match(force, /RECREATE_NGINX/);
	const shared = out.split("--- shared mapping")[1];
	assert.match(shared, /api\nrealtime\nworker/);
	assert.match(shared, /\nweb\n?$/);
});

test("marker==HEAD still image-proof checks; stale web rebuilds (011-020)", () => {
	// Sự cố 20:07: marker khớp nhưng web container 7 giờ tuổi thiếu GTM.
	// Đường marker-khớp phải smart_plan + apply trước health/ghi
	// fingerprint, không short-circuit bỏ qua kiểm chứng image.
	const upd = manage.slice(manage.indexOf("cmd_update() {"));
	const fn = upd.slice(0, upd.indexOf("\n}\n"));
	const markerPath = fn.slice(fn.indexOf('"$deployed" == "$head"'));
	assert.ok(markerPath.indexOf('smart_plan ""') >= 0, "marker path runs smart_plan");
	assert.ok(markerPath.indexOf('smart_plan ""') < markerPath.indexOf("apply_plan"));
	assert.ok(markerPath.indexOf("apply_plan") < markerPath.indexOf("health_or_die"));
	assert.ok(markerPath.indexOf("health_or_die") < markerPath.indexOf("write_service_fingerprints"));
	assert.match(manage, /PLAN_PROVEN/);
	assert.match(menu, /UPDATE THẤT BẠI — container VẪN ĐANG CHẠY BẢN CŨ/);

	const dir = mkdtempSync(join(tmpdir(), "mer-marker-"));
	const fpFile = join(dir, "fingerprints");
	const start = manage.indexOf("services_for_changes() {");
	const end = manage.indexOf("# Chờ các dịch vụ lõi khoẻ");
	const harness = [
		"set -uo pipefail",
		"CORE_SERVICES=(db migrate api realtime web worker frontend nginx certbot)",
		"BUILDABLE_SERVICES=(api realtime worker web frontend)",
		`SERVICE_FINGERPRINT_FILE=${JSON.stringify(fpFile)}`,
		"FORCE_REBUILD=0",
		'info() { printf "%s\\n" "$*"; }',
		'ok() { printf "OK %s\\n" "$*"; }',
		'warn() { printf "WARN %s\\n" "$*" >&2; }',
		'sect() { printf "== %s\\n" "$*"; }',
		'die() { printf "DIE %s\\n" "$*" >&2; exit 1; }',
		'env_get() { printf ""; }',
		'container_state() { printf "running/healthy"; }',
		'docker() { local n="${@: -1}"; printf "sha256:img-%s" "${n#mer-cms-}"; }',
		'recreate_nginx() { printf "RECREATE_NGINX\\n"; }',
		'up_or_die() { shift; printf "UP %s\\n" "$*"; }',
		'dc() { printf "DC %s\\n" "$*"; }',
		manage.slice(start, end),
		"write_service_fingerprints",
		'echo "--- marker proven"',
		// marker==HEAD + mọi service có proof: không build gì.
		'smart_plan ""; apply_plan',
		'echo "--- marker stale web"',
		'sed -i "s|^web=\\([^:]*\\):.*|web=\\1:sha256:img-cu|" "$SERVICE_FINGERPRINT_FILE"',
		// marker==HEAD nhưng web thiếu proof: chỉ rebuild web.
		'smart_plan ""; apply_plan',
	].join("\n");
	const out = execFileSync("bash", ["-c", harness], { encoding: "utf8" });
	const proven = out.split("--- marker proven")[1].split("--- marker stale web")[0];
	assert.doesNotMatch(proven, /DC build|UP dc up/, "all proven: no build");
	assert.match(proven, /web\s+reuse/);
	const stale = out.split("--- marker stale web")[1];
	assert.match(stale, /web\s+rebuild/);
	assert.match(stale, /DC build web/);
	assert.doesNotMatch(stale, /DC build .*api/, "only stale web rebuilds");
});
