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
	assert.match(manage, /proxy_pass\[\[:space:\]\]\+https\?/);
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
	assert.match(manage, /-s reload -p "\$GW_PREFIX"/);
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
ssl_all_hosts() { local d pre; for d in "$DOMAIN" "$DOMAIN_ALIAS"; do for pre in "\${SSL_HOSTS_PREFIXES[@]}"; do printf '%s%s\n' "$pre" "$d"; done; done; }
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

test("panel-install ACME HTTP block: appended, idempotent, regenerated, conflict-safe (011-012)", () => {
	// probe diagnostics: HTTP status printed on mismatch
	assert.match(manage, /probe ACME HTTP \$status/);
	assert.match(manage, /%\{http_code\}/);
	assert.match(manage, /MER-ACME-HTTP-BEGIN/);

	const dir = mkdtempSync(join(tmpdir(), "mer-acme-"));
	const vhostDir = join(dir, "vhost");
	execFileSync("mkdir", ["-p", vhostDir]);
	const vhost = join(vhostDir, "00_mer_gateway.conf");
	const conf = join(dir, "nginx.conf");
	writeFileSync(conf, "events {}\nhttp {}\n");
	const stub = join(dir, "nginx");
	writeFileSync(stub, "#!/usr/bin/env bash\nexit 0\n");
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
ssl_all_hosts() { local d pre; for d in "$DOMAIN" "$DOMAIN_ALIAS"; do for pre in "\${SSL_HOSTS_PREFIXES[@]}"; do printf '%s%s\n' "$pre" "$d"; done; done; }
PANEL_NGINX_BIN="${stub}" PANEL_NGINX_CONF="${conf}" PANEL_NGINX_PREFIX="${dir}/"
PANEL_NGINX_PID_FILES="${dir}/no.pid" PANEL_NGINX_INITD="${dir}/no-initd"
PANEL_VHOST_DIR="${vhostDir}"
eval "$(sed -n '/^panel_nginx_run()/,/^reload_panel_nginx()/p' scripts/manage.sh | sed '$d')"
eval "$(sed -n '/^panel_install_hosts()/,/^cmd_ssl_auto()/p' scripts/manage.sh | sed '$d')"
panel_install
echo "RC=$?"
`);
	const run = () => {
		try {
			return execFileSync("bash", ["-c", `exec bash "${harness}" 2>&1`], { encoding: "utf8" });
		} catch (e) {
			const err = e as { stdout?: string; stderr?: string };
			return `${err.stdout ?? ""}${err.stderr ?? ""}`;
		}
	};
	const allHosts = "mercms.shop www.mercms.shop admin.mercms.shop api.mercms.shop docs.mercms.shop dev.mercms.shop ws.mercms.shop mercms.com www.mercms.com admin.mercms.com api.mercms.com docs.mercms.com dev.mercms.com ws.mercms.com";
	// A: 443-only vhost, all 9 hosts already present, NO listen 80 block
	// (exact VPS state) -> ACME block still appended, not early-return
	writeFileSync(vhost, `server {\n  listen 443 ssl;\n  server_name mercms.shop www.mercms.shop admin.mercms.shop api.mercms.shop docs.mercms.shop dev.mercms.shop ws.mercms.shop mercms.com www.mercms.com admin.mercms.com api.mercms.com docs.mercms.com dev.mercms.com ws.mercms.com;\n  location / { proxy_pass https://127.0.0.1:18443; }\n}\n`);
	let out = run();
	assert.match(out, /RC=0/);
	let content = readFileSync(vhost, "utf8");
	assert.match(content, /# MER-ACME-HTTP-BEGIN/);
	assert.ok(content.includes(`server_name ${allHosts};`), "ACME block covers all 14 hosts");
	assert.match(content, /listen 80;/);
	assert.match(content, /location \/.well-known\/acme-challenge\/ \{\n\s+proxy_pass http:\/\/127\.0\.0\.1:18080;/);
	assert.match(content, /return 301 https:\/\/\$host\$request_uri;/);
	// B: rerun idempotent, file unchanged
	out = run();
	assert.match(out, /idempotent, không sửa/);
	assert.match(out, /RC=0/);
	assert.equal(readFileSync(vhost, "utf8"), content, "second run changes nothing");
	// C: stale marker block regenerated in place (wrong port/hosts)
	writeFileSync(vhost, content.replace("127.0.0.1:18080", "127.0.0.1:9999"));
	out = run();
	assert.match(out, /RC=0/);
	assert.equal(readFileSync(vhost, "utf8"), content, "marker block regenerated to canonical");
	// D: another vhost file already has listen 80 + target host -> no edit
	const other = join(vhostDir, "other.conf");
	writeFileSync(other, "server {\n  listen 80;\n  server_name www.mercms.shop;\n  location / { return 301 https://$host$request_uri; }\n}\n");
	const before = readFileSync(vhost, "utf8");
	out = run();
	assert.match(out, /conflicting server name/);
	assert.match(out, /RC=1/);
	assert.equal(readFileSync(vhost, "utf8"), before, "conflict -> gateway vhost untouched");
});

test("gateway-install targets system nginx sites-enabled, alias 443 after cert (011-013)", () => {
	assert.match(manage, /SYSTEM_NGINX_SITES_DIR="\$\{MER_SYSTEM_NGINX_SITES_DIR:-\/etc\/nginx\/sites-enabled\}"/);
	assert.match(manage, /gateway_candidates\(\)/);
	assert.match(manage, /MER-ALIAS-443-BEGIN/);
	assert.match(manage, /Gateway pha 2/);

	const dir = mkdtempSync(join(tmpdir(), "mer-gw-"));
	const sitesEnabled = join(dir, "sites-enabled");
	const sitesAvailable = join(dir, "sites-available");
	const panelDir = join(dir, "panel-vhost");
	execFileSync("mkdir", ["-p", sitesEnabled, sitesAvailable, panelDir]);
	const shop5 = "mercms.shop www.mercms.shop admin.mercms.shop api.mercms.shop docs.mercms.shop";
	const gwFile = join(sitesAvailable, "mercms.shop.conf");
	writeFileSync(gwFile, `server {\n    listen 80;\n    server_name ${shop5};\n    location / { return 301 https://$host$request_uri; }\n}\nserver {\n    listen 443 ssl http2;\n    server_name ${shop5};\n    ssl_certificate /var/lib/docker/volumes/mer-cms_mer-letsencrypt/_data/live/mercms.shop/fullchain.pem;\n    ssl_certificate_key /var/lib/docker/volumes/mer-cms_mer-letsencrypt/_data/live/mercms.shop/privkey.pem;\n    location / {\n        proxy_pass https://127.0.0.1:18443;\n        proxy_ssl_server_name on;\n    }\n}\n`);
	execFileSync("ln", ["-s", gwFile, join(sitesEnabled, "mercms.shop.conf")]);
	const otherSite = join(sitesEnabled, "sencibio.shop.conf");
	const otherContent = "server {\n    listen 80;\n    server_name sencibio.shop www.sencibio.shop;\n    location / { return 301 https://$host$request_uri; }\n}\nserver {\n    listen 443 ssl http2;\n    server_name sencibio.shop www.sencibio.shop;\n    location / { proxy_pass https://127.0.0.1:18443; }\n}\n";
	writeFileSync(otherSite, otherContent);
	// aaPanel candidate also exists -> system must win, panel untouched
	const panelFile = join(panelDir, "00_mer_gateway.conf");
	const panelContent = `server {\n    listen 443 ssl;\n    server_name ${shop5};\n    location / { proxy_pass https://127.0.0.1:18443; }\n}\n`;
	writeFileSync(panelFile, panelContent);
	const conf = join(dir, "nginx.conf");
	writeFileSync(conf, "events {}\nhttp {}\n");
	const sysStub = join(dir, "system-nginx");
	const panelStub = join(dir, "panel-nginx");
	writeFileSync(sysStub, `#!/usr/bin/env bash\necho "system $*" >> "${dir}/calls.log"\nexit 0\n`);
	writeFileSync(panelStub, `#!/usr/bin/env bash\necho "panel $*" >> "${dir}/calls.log"\nexit 0\n`);
	chmodSync(sysStub, 0o755);
	chmodSync(panelStub, 0o755);
	const harness = join(dir, "harness.sh");
	writeFileSync(harness, `#!/usr/bin/env bash
C_OK= C_OFF= C_WARN= C_ERR= C_BOLD=
info() { printf '%s\n' "$*"; }
ok() { printf 'OK %s\n' "$*"; }
warn() { printf 'WARN %s\n' "$*" >&2; }
sect() { printf '== %s\n' "$*"; }
DOMAIN=mercms.shop DOMAIN_ALIAS=mercms.com HTTPS_PORT=18443 HTTP_PORT=18080
LE_VOLUME=mer-cms_mer-letsencrypt
SSL_HOSTS_PREFIXES=("" "www." "admin." "api." "docs." "dev." "ws.")
ssl_all_hosts() { local d pre; for d in "$DOMAIN" "$DOMAIN_ALIAS"; do for pre in "\${SSL_HOSTS_PREFIXES[@]}"; do printf '%s%s\n' "$pre" "$d"; done; done; }
cert_days_left() { if [[ "$1" == "$DOMAIN_ALIAS" && -n "$CERT_ALIAS_DAYS" ]]; then printf '%s' "$CERT_ALIAS_DAYS"; else printf ''; fi; }
PANEL_NGINX_BIN="${panelStub}" PANEL_NGINX_CONF="${conf}" PANEL_NGINX_PREFIX="${dir}/"
PANEL_NGINX_PID_FILES="${dir}/no.pid" PANEL_NGINX_INITD="${dir}/no-initd"
PANEL_VHOST_DIR="${panelDir}"
SYSTEM_NGINX_BIN="${sysStub}" SYSTEM_NGINX_CONF="${conf}"
SYSTEM_NGINX_SITES_DIR="${sitesEnabled}" SYSTEM_NGINX_PID_FILES="${dir}/no.pid"
eval "$(sed -n '/^panel_nginx_run()/,/^reload_panel_nginx()/p' scripts/manage.sh | sed '$d')"
eval "$(sed -n '/^panel_install_hosts()/,/^cmd_ssl_auto()/p' scripts/manage.sh | sed '$d')"
panel_install
echo "RC=$?"
`);
	const run = (env: Record<string, string> = {}) => {
		try {
			return execFileSync("bash", ["-c", `exec bash "${harness}" 2>&1`], { encoding: "utf8", env: { ...process.env, ...env } });
		} catch (e) {
			const err = e as { stdout?: string; stderr?: string };
			return `${err.stdout ?? ""}${err.stderr ?? ""}`;
		}
	};
	const allHosts = "mercms.shop www.mercms.shop admin.mercms.shop api.mercms.shop docs.mercms.shop dev.mercms.shop ws.mercms.shop mercms.com www.mercms.com admin.mercms.com api.mercms.com docs.mercms.com dev.mercms.com ws.mercms.com";
	// A: no .com cert yet -> system file edited via symlink target
	let out = run();
	assert.match(out, /Gateway public thật: .*mercms\.shop\.conf \(nginx hệ thống/);
	assert.match(out, /RC=0/);
	let content = readFileSync(gwFile, "utf8");
	assert.ok(content.includes(`server_name ${allHosts};`), "listen 80 covers all 14 hosts");
	assert.match(content, /# MER-ACME-LOC-BEGIN/);
	assert.match(content, /location \/.well-known\/acme-challenge\/ \{\n\s+proxy_pass http:\/\/127\.0\.0\.1:18080;/);
	const block443 = content.slice(content.indexOf("listen 443"));
	assert.ok(block443.includes("dev.mercms.shop ws.mercms.shop"), "443 .shop gains dev/ws");
	assert.ok(!block443.includes("mercms.com"), ".com hosts NOT in .shop-cert 443 block");
	assert.ok(!content.includes("MER-ALIAS-443"), "no alias 443 before cert exists");
	assert.equal(readFileSync(panelFile, "utf8"), panelContent, "panel vhost untouched when system wins");
	assert.equal(readFileSync(otherSite, "utf8"), otherContent, "sencibio site untouched");
	const calls = readFileSync(join(dir, "calls.log"), "utf8");
	assert.match(calls, /system -t/);
	assert.ok(!calls.includes("panel "), "panel nginx binary never invoked");
	// B: cert issued -> phase 2 adds alias 443 marker block
	out = run({ CERT_ALIAS_DAYS: "90" });
	assert.match(out, /RC=0/);
	content = readFileSync(gwFile, "utf8");
	assert.match(content, /# MER-ALIAS-443-BEGIN/);
	assert.ok(content.includes("server_name mercms.com www.mercms.com admin.mercms.com api.mercms.com docs.mercms.com dev.mercms.com ws.mercms.com;"), "alias 443 covers 7 .com hosts");
	assert.match(content, /ssl_certificate\s+\/var\/lib\/docker\/volumes\/mer-cms_mer-letsencrypt\/_data\/live\/mercms\.com\/fullchain\.pem;/);
	assert.match(content, /listen 443 ssl http2;/);
	assert.equal(readFileSync(otherSite, "utf8"), otherContent, "sencibio still untouched");
	// C: rerun idempotent
	out = run({ CERT_ALIAS_DAYS: "90" });
	assert.match(out, /idempotent, không sửa/);
	assert.match(out, /RC=0/);
	assert.equal(readFileSync(gwFile, "utf8"), content, "second phase-2 run changes nothing");
});

test("011-014: every listen-80 block in MER nginx template serves ACME challenge", () => {
	const tpl = readFileSync("infra/nginx/templates/mer.conf.template", "utf8");
	const blocks = tpl.split(/^server \{/m).slice(1);
	const httpBlocks = blocks.filter((b) => /^\s*listen 80;/m.test(b));
	assert.ok(httpBlocks.length >= 2, "template has apex + www port-80 blocks");
	for (const block of httpBlocks) {
		const name = block.match(/server_name ([^;]+);/)?.[1] ?? "?";
		assert.match(block, /location \/\.well-known\/acme-challenge\/ \{/, `acme location missing for ${name}`);
		assert.match(block, /root \/var\/www\/certbot;/, `acme root missing for ${name}`);
	}
	const www = httpBlocks.find((b) => b.includes("www.${DOMAIN} www.${DOMAIN_ALIAS}"));
	assert.ok(www, "www port-80 block exists");
	assert.match(www, /location \/\.well-known\/acme-challenge\/ \{[\s\S]*?root \/var\/www\/certbot;/);
	// acme location must precede the catch-all redirect in www block
	assert.ok(www.indexOf("/.well-known/acme-challenge/") < www.indexOf("location / {"), "acme before redirect");
});
