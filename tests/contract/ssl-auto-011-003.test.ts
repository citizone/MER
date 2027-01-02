import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * MER-011-003 SSL/domain/subdomain đầy đủ .shop + .com một lệnh:
 * `./menu.sh vps ssl-auto` — DNS 12 host, probe ACME qua panel, cấp
 * cert HTTP-01 webroot idempotent, sinh vhost panel khi chưa forward,
 * health đủ 12 host + hạn cert từng lineage.
 */
const manage = readFileSync("scripts/manage.sh", "utf8");
const menu = readFileSync("menu.sh", "utf8");

test("shell scripts parse", () => {
	for (const f of ["menu.sh", "scripts/manage.sh"]) execFileSync("bash", ["-n", f]);
});

test("ssl-auto wired through menu and manage dispatch", () => {
	assert.match(menu, /ssl-auto\) run env MER_ENV=vps bash manage\.sh ssl-auto/);
	assert.match(manage, /ssl-auto\) cmd_ssl_auto/);
	assert.match(manage, /auto\) cmd_ssl_auto/);
});

test("12 hosts: apex/www/admin/api/docs/dev x both domains", () => {
	assert.match(manage, /SSL_HOSTS_PREFIXES=\("" "www\." "admin\." "api\." "docs\." "dev\."\)/);
	assert.match(manage, /ssl_all_hosts\(\)/);
	for (const spec of [
		'"$DOMAIN|/|$legacy_expect|fail"',
		'"www.$DOMAIN|/|301|fail"',
		'"admin.$DOMAIN|/login|200|fail"',
		'"api.$DOMAIN|/api/v1/health|200|fail"',
		'"docs.$DOMAIN|/|200|warn"',
		'"dev.$DOMAIN|/dev-console|200,302|warn"',
		'"$DOMAIN_ALIAS|/|200|warn"',
		'"www.$DOMAIN_ALIAS|/|301|warn"',
		'"admin.$DOMAIN_ALIAS|/login|200|warn"',
		'"api.$DOMAIN_ALIAS|/api/v1/health|200|warn"',
		'"docs.$DOMAIN_ALIAS|/|200|warn"',
		'"dev.$DOMAIN_ALIAS|/dev-console|200,302|warn"',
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

test("panel not forwarding: generates paste-ready vhost, never writes panel dirs", () => {
	assert.match(manage, /write_panel_vhost\(\)/);
	assert.match(manage, /panel-vhost-\$\{DOMAIN_ALIAS\}\.conf/);
	assert.match(manage, /proxy_pass https:\/\/127\.0\.0\.1:\$\{HTTPS_PORT\}/);
	assert.match(manage, /proxy_ssl_server_name on/);
	assert.match(manage, /acme-challenge/);
	assert.ok(!manage.includes("/www/server/panel/vhost"), "no direct panel vhost writes");
});

test("health reports cert expiry per lineage", () => {
	assert.match(manage, /Hạn cert từng lineage/);
	assert.match(manage, /cert_days_left\(\)/);
	assert.match(manage, /for lineage in "\$DOMAIN" "\$DOMAIN_ALIAS"/);
});
