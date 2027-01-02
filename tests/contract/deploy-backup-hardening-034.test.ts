import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
	chmodSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

/**
 * Muse 034 deploy/backup hardening contract:
 * - smart deploy proves reuse/rebuild against real container+image IDs
 *   after health, before fingerprints/marker are written;
 * - runtime .env changes invalidate fingerprints (no silent reuse with
 *   stale env);
 * - health counts pass/fail/warn, checks core container states, keeps
 *   curl failure reasons, and never claims "healthy" with warnings;
 * - backup-verify restores into a unique throwaway DB (never the real
 *   one), with timeout, real stderr, table-count proof, uploads tar
 *   integrity, and .incomplete backups are never selected.
 */

const manage = readFileSync("scripts/manage.sh", "utf8");
const menu = readFileSync("menu.sh", "utf8");

test("034 smart deploy: proof table gates fingerprints and marker", () => {
	assert.match(manage, /verify_plan_proof\(\)/);
	assert.match(manage, /PLAN_ROWS\+=/);
	// reuse must keep the exact container+image; rebuild must be a new
	// container running the current image tag.
	assert.match(manage, /reuse nhưng container\/image đã đổi/);
	assert.match(manage, /container cũ vẫn nguyên \(chưa recreate\)/);
	assert.match(manage, /không chạy image tag/);
	// record order: verify -> fingerprints -> marker, marker skipped
	// when fingerprint write fails.
	const record = manage.slice(
		manage.indexOf("record_deploy_proof() {"),
		manage.indexOf("record_deploy_proof() {") + 900,
	);
	assert.ok(record.indexOf("verify_plan_proof") < record.indexOf("write_service_fingerprints"));
	assert.ok(record.indexOf("write_service_fingerprints") < record.indexOf("write_deployed_revision"));
	assert.match(record, /KHÔNG ghi marker deploy/);
	// Empty proof plan must never bless every service.
	assert.match(manage, /không có kế hoạch đã chứng minh/);
	assert.doesNotMatch(manage, /\[\[ -z "\$PLAN_PROVEN" \|\|/);
	// Targeted update force-recreates like the smart path (011-018 bug class).
	assert.match(
		manage,
		/up_or_die "\$\{build_list\[\*\]\}" dc up -d --no-deps --force-recreate/,
	);
});

test("034 smart deploy: runtime .env change invalidates fingerprints", () => {
	assert.match(manage, /env_file_hash\(\)/);
	assert.match(manage, /\[\[ "\$svc" == "db" \]\] \|\| printf 'env:%s\\n' "\$\(env_file_hash\)"/);
});

test("034 health: counts, container states, curl reasons, honest verdict", () => {
	assert.match(manage, /pass=\$pass fail=\$fails warn=\$warns/);
	assert.match(manage, /for svc in db api realtime web frontend worker nginx certbot/);
	assert.match(manage, /HTTP_CODE_ERR/);
	assert.match(manage, /Lớp chặn khoẻ nhưng còn \$warns cảnh báo không chặn/);
	assert.match(manage, /layer1_fail/);
	assert.match(manage, /layer2_fail/);
	assert.match(manage, /cert_fail/);
});

test("034 backup: unique drill DB, guards, timeout, incomplete excluded", () => {
	assert.match(manage, /mer_restore_test_\$\(date \+%s\)_\$\$_\$RANDOM/);
	assert.match(manage, /PG_DB.*trùng mẫu DB drill/);
	assert.match(manage, /trap cleanup_drill_db EXIT INT TERM/);
	assert.match(manage, /MER_BACKUP_VERIFY_TIMEOUT_S:-1800/);
	assert.match(manage, /timeout "\$timeout_s" env COMPOSE_BAKE=true docker compose/);
	assert.match(manage, /latest_full_backup_dir\(\)/);
	assert.match(manage, /\[\[ "\$d" == \*\.incomplete \]\] && continue/);
	assert.match(manage, /verify_uploads_tar\(\)/);
	assert.match(manage, /path traversal|đường dẫn nguy hiểm/);
	// Restore failures keep real stderr instead of /dev/null.
	assert.doesNotMatch(manage, /mer_restore_test >/);
	assert.match(menu, /backup-verify\|restore-drill/);
	assert.match(menu, /vps backup-verify/);
});

// --- Functional: run manage.sh health / backup-verify with stubbed
// docker+curl in a temp project (no real containers touched). ---

function makeHarness(envOverrides: Record<string, string> = {}) {
	const root = mkdtempSync(join(tmpdir(), "mer-034-"));
	const proj = join(root, "proj");
	const bin = join(root, "bin");
	mkdirSync(proj, { recursive: true });
	mkdirSync(bin, { recursive: true });
	writeFileSync(join(proj, "compose.yaml"), "services: {}\n");
	writeFileSync(
		join(proj, ".env"),
		[
			"DOMAIN=mercms.shop",
			"DOMAIN_ALIAS=mercms.com",
			`POSTGRES_DB=${envOverrides.POSTGRES_DB ?? "mer"}`,
			"POSTGRES_USER=mer",
			"",
		].join("\n"),
	);
	const log = join(root, "stub.log");
	writeFileSync(log, "");
	writeFileSync(
		join(bin, "docker"),
		`#!/usr/bin/env bash
echo "docker $*" >> "$STUB_LOG"
args=" $* "
case "$args" in
  *" compose version "*) exit 0 ;;
  *" info "*) exit 0 ;;
  *" volume inspect "*) exit 1 ;;
esac
if [[ "$1" == "inspect" ]]; then
  fmt="$3"; name="\${@: -1}"; svc="\${name#mer-cms-}"
  var="STUB_STATE_$svc"; state="\${!var:-}"
  if [[ -z "$state" ]]; then
    case "$svc" in nginx|certbot) state="running" ;; *) state="running/healthy" ;; esac
  fi
  case "$fmt" in
    *State.Status*) printf '%s' "$state" ;;
    *StartedAt*) printf '2027-01-02T00:00:00Z' ;;
    *".Image"*) printf 'sha256:img-%s' "$svc" ;;
    *".Id"*) printf 'cid-%s-1' "$svc" ;;
  esac
  exit 0
fi
if [[ "$1" == "image" ]]; then printf 'sha256:img-tag'; exit 0; fi
if [[ "$1" == "exec" ]]; then exit "\${STUB_ALIAS_CERT:-0}"; fi
# compose ... exec -T db <cmd>
if [[ "$args" == *" pg_isready "* ]]; then exit 0; fi
if [[ "$args" == *" psql "* ]]; then
  if [[ "$args" == *"count(*)"* ]]; then echo "\${STUB_TABLES:-42}"; exit 0; fi
  if [[ "$args" == *"CREATE DATABASE"* || "$args" == *"DROP DATABASE"* || "$args" == *"pg_terminate_backend"* ]]; then exit 0; fi
  cat >/dev/null
  if [[ "\${STUB_RESTORE_FAIL:-0}" == "1" ]]; then echo "ERROR: stub restore boom" >&2; exit 3; fi
  exit 0
fi
exit 0
`,
	);
	writeFileSync(
		join(bin, "curl"),
		`#!/usr/bin/env bash
url="\${@: -1}"
host="$(printf '%s' "$url" | sed -E 's#https?://([^/:]+).*#\\1#')"
if [[ -n "\${STUB_PUBLIC_FAIL_HOST:-}" && "$host" == "$STUB_PUBLIC_FAIL_HOST" ]]; then
  echo "curl: (6) Could not resolve host: $host" >&2; printf '000'; exit 6
fi
case "$url" in
  *://www.*) printf '301' ;;
  *://mercms.shop/*|*://mercms.shop:*) printf '301' ;;
  *dev.*/dev-console*) printf '302' ;;
  *) printf '200' ;;
esac
`,
	);
	chmodSync(join(bin, "docker"), 0o755);
	chmodSync(join(bin, "curl"), 0o755);
	const run = (argv: string[], extraEnv: Record<string, string> = {}) =>
		spawnSync("bash", ["scripts/manage.sh", ...argv], {
			encoding: "utf8",
			env: {
				...process.env,
				PATH: `${bin}:${process.env.PATH}`,
				MER_PROJECT_DIR: proj,
				MER_ENV: "vps",
				MER_BACKUP_DIR: join(root, "backups"),
				STUB_LOG: log,
				...extraEnv,
			},
		});
	return { root, proj, log, run };
}

function makeFullBackup(root: string, name = "mer-full-20270102-010101") {
	const dir = join(root, "backups", "full", name);
	mkdirSync(join(dir, "uploads"), { recursive: true });
	writeFileSync(join(dir, "uploads", "a.txt"), "hello\n");
	execFileSync("tar", ["-czf", join(dir, "uploads.tar.gz"), "-C", dir, "uploads"]);
	execFileSync("rm", ["-rf", join(dir, "uploads")]);
	const dump = "-- PostgreSQL database dump\nCREATE TABLE t (id int);\n";
	execFileSync("bash", ["-c", `printf '%s' "$1" | gzip -c > "$2"`, "bash", dump, join(dir, "db.sql.gz")]);
	writeFileSync(join(dir, "manifest.txt"), "git_commit=809ba7fa\n");
	execFileSync("bash", [
		"-c",
		`cd "$1" && sha256sum db.sql.gz uploads.tar.gz manifest.txt > SHA256SUMS`,
		"bash",
		dir,
	]);
	return dir;
}

test("034 functional health: warnings are counted, not claimed healthy", () => {
	const h = makeHarness();
	const r = h.run(["health"]);
	assert.equal(r.status, 0, r.stdout + r.stderr);
	assert.match(r.stdout, /pass=\d+ fail=0 warn=[1-9]/);
	assert.match(r.stdout + r.stderr, /cảnh báo không chặn/);
	assert.doesNotMatch(r.stdout, /Cả 2 lớp đều khoẻ \(pass=/);
});

test("034 functional health: dead worker fails layer 1 with nonzero exit", () => {
	const h = makeHarness();
	const r = h.run(["health"], { STUB_STATE_worker: "exited" });
	assert.equal(r.status, 1, r.stdout + r.stderr);
	assert.match(r.stdout + r.stderr, /container worker -> exited/);
	assert.match(r.stdout + r.stderr, /Hỏng ở LỚP 1/);
	assert.match(r.stdout, /fail=[1-9]/);
});

test("034 functional backup-verify: unique drill DB, cleaned up, prod untouched", () => {
	const h = makeHarness();
	const dir = makeFullBackup(h.root);
	const r = h.run(["backup-verify", dir]);
	assert.equal(r.status, 0, r.stdout + r.stderr);
	assert.match(r.stdout, /Khôi phục thử THÀNH CÔNG: 42 bảng/);
	assert.match(r.stdout, /uploads\.tar\.gz toàn vẹn/);
	const log = readFileSync(h.log, "utf8");
	assert.match(log, /CREATE DATABASE "mer_restore_test_\d+_\d+_\d+"/);
	assert.match(log, /DROP DATABASE IF EXISTS "mer_restore_test_/);
	assert.doesNotMatch(log, /DROP DATABASE IF EXISTS "?mer"?(\s|$)/);
});

test("034 functional backup-verify: restore failure keeps stderr and cleans drill", () => {
	const h = makeHarness();
	const dir = makeFullBackup(h.root);
	const r = h.run(["backup-verify", dir], { STUB_RESTORE_FAIL: "1" });
	assert.notEqual(r.status, 0);
	assert.match(r.stdout + r.stderr, /stub restore boom/);
	assert.match(readFileSync(h.log, "utf8"), /DROP DATABASE IF EXISTS "mer_restore_test_/);
});

test("034 functional backup-verify: zero tables and incomplete dir fail closed", () => {
	const h = makeHarness();
	const dir = makeFullBackup(h.root);
	const zero = h.run(["backup-verify", dir], { STUB_TABLES: "0" });
	assert.notEqual(zero.status, 0);
	assert.match(zero.stdout + zero.stderr, /không đếm được bảng/);

	const incomplete = makeFullBackup(h.root, "mer-full-20270102-020202.incomplete");
	const r = h.run(["backup-verify", incomplete]);
	assert.notEqual(r.status, 0);
	assert.match(r.stdout + r.stderr, /incomplete/);
});

test("034 functional backup-verify: PG_DB matching drill pattern is refused", () => {
	const h = makeHarness({ POSTGRES_DB: "mer_restore_test_prod" });
	const dir = makeFullBackup(h.root);
	const r = h.run(["backup-verify", dir]);
	assert.notEqual(r.status, 0);
	assert.match(r.stdout + r.stderr, /trùng mẫu DB drill/);
	assert.doesNotMatch(readFileSync(h.log, "utf8"), /CREATE DATABASE/);
});
