import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

/**
 * MER-011-003 SSL/domain/subdomain đầy đủ .shop + .com một lệnh:
 * `./menu.sh vps ssl-auto` — DNS 14 host, probe ACME qua panel, cấp
 * cert HTTP-01 webroot idempotent, sinh vhost panel khi chưa forward,
 * health đủ 14 host + hạn cert từng lineage.
 */
const manage = readFileSync("scripts/manage.sh", "utf8");
const menu = readFileSync("menu.sh", "utf8");

test("shell scripts parse", () => {
	for (const f of ["menu.sh", "scripts/manage.sh"]) execFileSync("bash", ["-n", f]);
});

test("ssl-auto wired through menu and manage dispatch", () => {
	assert.match(menu, /ssl-auto\) shift; run env MER_ENV=vps bash manage\.sh ssl-auto "\$@"/);
	assert.match(manage, /ssl-auto\) cmd_ssl_auto "\$@"/);
	assert.match(manage, /auto\) cmd_ssl_auto "\$@"/);
});

test("14 hosts: apex/www/admin/api/docs/dev/ws x both domains", () => {
	assert.match(manage, /SSL_HOSTS_PREFIXES=\("" "www\." "admin\." "api\." "docs\." "dev\." "ws\."\)/);
	assert.match(manage, /ssl_all_hosts\(\)/);
	for (const spec of [
		'"$DOMAIN|/|$legacy_expect|fail"',
		'"www.$DOMAIN|/|301|fail"',
		'"admin.$DOMAIN|/login|200|fail"',
		'"api.$DOMAIN|/api/v1/health|200|fail"',
		'"docs.$DOMAIN|/|200|warn"',
		'"dev.$DOMAIN|/dev-console|200,302|warn"',
		'"ws.$DOMAIN|/healthz|200|warn"',
		'"$DOMAIN_ALIAS|/|200|warn"',
		'"www.$DOMAIN_ALIAS|/|301|warn"',
		'"admin.$DOMAIN_ALIAS|/login|200|warn"',
		'"api.$DOMAIN_ALIAS|/api/v1/health|200|warn"',
		'"docs.$DOMAIN_ALIAS|/|200|warn"',
		'"dev.$DOMAIN_ALIAS|/dev-console|200,302|warn"',
		'"ws.$DOMAIN_ALIAS|/healthz|200|warn"',
	]) assert.ok(manage.includes(spec), `health spec ${spec}`);
});

test("idempotent issuance: >30 days skipped, keep-until-expiring, no volume deletion", () => {
	assert.match(manage, /days > 30/);
	assert.match(manage, /--keep-until-expiring/);
	assert.match(manage, /certonly --webroot -w \/var\/www\/certbot/);
	assert.match(manage, /--cert-name "\$domain"/);
	const auto = manage.slice(manage.indexOf("cmd_ssl_auto()"), manage.indexOf("cmd_ssl()"));
	assert.ok(!/volume (rm|prune)|down -v/.test(auto), "ssl-auto never deletes volumes");
	assert.match(auto, /recreate_nginx/);
	assert.match(auto, /reload_panel_nginx/);
	assert.match(auto, /cmd_health/);
});

test("panel not forwarding: generates paste-ready vhost; panel writes only via --panel-install", () => {
	assert.match(manage, /write_panel_vhost\(\)/);
	assert.match(manage, /panel-vhost-\$\{DOMAIN_ALIAS\}\.conf/);
	assert.match(manage, /proxy_pass https:\/\/127\.0\.0\.1:\$\{HTTPS_PORT\}/);
	assert.match(manage, /proxy_ssl_server_name on/);
	assert.match(manage, /acme-challenge/);
	// 011-008: panel vhost dir is only touched by panel_install, opt-in
	// via --panel-install; the default ssl-auto path never writes there.
	const auto = manage.slice(manage.indexOf("cmd_ssl_auto()"), manage.indexOf("cmd_ssl()"));
	assert.match(auto, /--panel-install/);
	assert.match(auto, /panel_install \|\| warn/);
});

test("health reports cert expiry per lineage", () => {
	assert.match(manage, /Hạn cert từng lineage/);
	assert.match(manage, /cert_days_left\(\)/);
	assert.match(manage, /for lineage in "\$DOMAIN" "\$DOMAIN_ALIAS"/);
});

test("panel-install: backup, nginx -t gate, restore, idempotent, no blind edits (011-008)", () => {
	const fn = manage.slice(manage.indexOf("panel_install_hosts()"), manage.indexOf("cmd_ssl_auto()"));
	// 9 missing hosts: 7 alias + dev.$DOMAIN + ws.$DOMAIN (011-009)
	assert.match(fn, /printf 'dev\.%s\\n' "\$DOMAIN"/);
	assert.match(manage, /PANEL_VHOST_DIR="\$\{MER_PANEL_VHOST_DIR:-\/www\/server\/panel\/vhost\/nginx\}"/);
	// exactly one candidate vhost (apex + MER proxy) or manual fallback
	assert.match(fn, /\$\{#candidates\[@\]\} != 1/);
	assert.match(fn, /proxy_pass\[\[:space:\]\]\+https\?/);
	assert.match(fn, /panel_install_manual/);
	// host owned by another vhost -> abort, never steal
	assert.match(fn, /đã có trong vhost khác/);
	// timestamped backup before edit; restore ONLY on nginx -t failure
	// (011-011: -t passes but reload fails -> keep new vhost, never restore)
	assert.match(fn, /\.mer-backup-\$\(date \+%Y%m%d%H%M%S\)/);
	assert.match(fn, /cp -a "\$vhost" "\$backup"/);
	assert.equal((fn.match(/cat "\$backup" > "\$vhost"/g) ?? []).length, 1, "restore only on -t failure");
	assert.match(fn, /panel_nginx_test/);
	assert.match(fn, /panel_nginx_reload_try/);
	assert.match(fn, /GIỮ vhost mới/);
	// idempotent: all hosts present -> exit 3 path, no edit
	assert.match(fn, /sys\.exit\(0 if changed else 3\)/);
	assert.match(fn, /rc == 3/);
	assert.match(fn, /idempotent, không sửa/);
	// unknown flag rejected
	assert.match(manage, /ssl-auto: dùng \[--panel-install\]/);
});

test("panel nginx reload: stderr shown, fallbacks, keep vhost on reload failure (011-011)", () => {
	// shared helper: -s reload, -p prefix, HUP verified pid, init.d
	assert.match(manage, /panel_nginx_reload_try\(\)/);
	assert.match(manage, /-s reload -p "\$PANEL_NGINX_PREFIX"/);
	assert.match(manage, /kill -HUP "\$pid"/);
	assert.match(manage, /không phải tiến trình nginx/);
	assert.match(manage, /"\$PANEL_NGINX_INITD" reload/);
	assert.ok(!/PANEL_NGINX_BIN" -s reload[^\n]*>\/dev\/null/.test(manage), "reload stderr never swallowed");
	assert.ok(!/PANEL_NGINX_BIN" -t[^\n]*>\/dev\/null/.test(manage), "-t stderr never swallowed");

	const dir = mkdtempSync(join(tmpdir(), "mer-panel-"));
	const vhostDir = join(dir, "vhost");
	execFileSync("mkdir", ["-p", vhostDir]);
	const vhost = join(vhostDir, "mercms.shop.conf");
	writeFileSync(vhost, "server {\n  server_name mercms.shop www.mercms.shop;\n  location / { proxy_pass https://127.0.0.1:18443; }\n}\n");
	const conf = join(dir, "nginx.conf");
	writeFileSync(conf, "events {}\nhttp {}\n");
	// stub panel nginx: -t ok unless STUB_T_FAIL; reload fails unless
	// STUB_RELOAD_OK=1 or (STUB_RELOAD_PREFIX_OK=1 and -p present)
	const stub = join(dir, "nginx");
	writeFileSync(stub, `#!/usr/bin/env bash
for a in "$@"; do
  if [[ "$a" == "-t" ]]; then
    if [[ -n "$STUB_T_FAIL" ]]; then echo "nginx: [emerg] stub config error" >&2; exit 1; fi
    echo "nginx: configuration file test is successful" >&2; exit 0
  fi
done
if [[ -n "$STUB_RELOAD_OK" ]]; then exit 0; fi
for a in "$@"; do if [[ "$a" == "-p" && -n "$STUB_RELOAD_PREFIX_OK" ]]; then exit 0; fi; done
echo "nginx: [error] stub reload failed: no master process" >&2; exit 1
`);
	chmodSync(stub, 0o755);
	const harness = join(dir, "harness.sh");
	writeFileSync(harness, `#!/usr/bin/env bash
C_OK= C_OFF= C_WARN= C_ERR= C_BOLD=
info() { printf '%s\n' "$*"; }
ok() { printf 'OK %s\n' "$*"; }
warn() { printf 'WARN %s\n' "$*" >&2; }
sect() { printf '== %s\n' "$*"; }
DOMAIN=mercms.shop DOMAIN_ALIAS=mercms.com HTTPS_PORT=18443 HTTP_PORT=18080
SSL_HOSTS_PREFIXES=("" "www." "admin." "api." "docs." "dev." "ws.")
PANEL_NGINX_BIN="${stub}" PANEL_NGINX_CONF="${conf}" PANEL_NGINX_PREFIX="${dir}/"
PANEL_NGINX_PID_FILES="${dir}/no.pid" PANEL_NGINX_INITD="${dir}/no-initd"
PANEL_VHOST_DIR="${vhostDir}"
eval "$(sed -n '/^panel_nginx_run()/,/^reload_panel_nginx()/p' scripts/manage.sh | sed '$d')"
eval "$(sed -n '/^panel_install_hosts()/,/^cmd_ssl_auto()/p' scripts/manage.sh | sed '$d')"
panel_install
echo "RC=$?"
`);
	const run = (env: Record<string, string>) => {
		try {
			return execFileSync("bash", ["-c", `exec bash "${harness}" 2>&1`], { encoding: "utf8", env: { ...process.env, ...env } });
		} catch (e) {
			const err = e as { stdout?: string; stderr?: string };
			return `${err.stdout ?? ""}${err.stderr ?? ""}`;
		}
	};
	// A: reload fails plain, succeeds via -p prefix fallback; stderr visible
	let out = run({ STUB_RELOAD_PREFIX_OK: "1" });
	assert.match(out, /stub reload failed/);
	assert.match(out, /Đã reload panel nginx/);
	assert.match(out, /RC=0/);
	assert.match(readFileSync(vhost, "utf8"), /dev\.mercms\.com/);
	assert.match(readFileSync(vhost, "utf8"), /ws\.mercms\.shop/);
	// B: all reload methods fail -> vhost KEPT (hosts remain), stderr shown
	writeFileSync(vhost, "server {\n  server_name mercms.shop www.mercms.shop;\n  location / { proxy_pass https://127.0.0.1:18443; }\n}\n");
	out = run({});
	assert.match(out, /stub reload failed/);
	assert.match(out, /GIỮ vhost mới/);
	assert.match(out, /RC=1/);
	assert.match(readFileSync(vhost, "utf8"), /dev\.mercms\.com/, "new hosts kept despite reload failure");
	assert.ok(readdirSync(vhostDir).some((f) => f.includes(".mer-backup-")), "backup exists");
	// C: nginx -t fails -> backup restored, hosts gone, stderr shown
	writeFileSync(vhost, "server {\n  server_name mercms.shop www.mercms.shop;\n  location / { proxy_pass https://127.0.0.1:18443; }\n}\n");
	out = run({ STUB_T_FAIL: "1" });
	assert.match(out, /stub config error/);
	assert.match(out, /đã khôi phục backup/);
	assert.ok(!readFileSync(vhost, "utf8").includes("dev.mercms.com"), "restored on -t failure");
});
