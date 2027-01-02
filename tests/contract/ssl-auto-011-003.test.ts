import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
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
	// timestamped backup before edit; restore on nginx -t / reload failure
	assert.match(fn, /\.mer-backup-\$\(date \+%Y%m%d%H%M%S\)/);
	assert.match(fn, /cp -a "\$vhost" "\$backup"/);
	assert.ok((fn.match(/cat "\$backup" > "\$vhost"/g) ?? []).length >= 2, "restore on -t and reload failure");
	assert.match(fn, /"\$PANEL_NGINX_BIN" -t -c "\$PANEL_NGINX_CONF"/);
	assert.match(fn, /"\$PANEL_NGINX_BIN" -s reload -c "\$PANEL_NGINX_CONF"/);
	// idempotent: all hosts present -> exit 3 path, no edit
	assert.match(fn, /sys\.exit\(0 if changed else 3\)/);
	assert.match(fn, /rc == 3/);
	assert.match(fn, /idempotent, không sửa/);
	// unknown flag rejected
	assert.match(manage, /ssl-auto: dùng \[--panel-install\]/);
});
