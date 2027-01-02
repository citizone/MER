import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * MER-011-009 realtime service wiring: dedicated compose service +
 * localhost port, ws.* nginx vhosts on both domains (alias block
 * stripped until the .com cert exists), ssl-auto/panel-install host
 * lists cover ws.*, health checks realtime + ws hosts.
 */
const compose = readFileSync("compose.yaml", "utf8");
const composeProd = readFileSync("compose.prod.yaml", "utf8");
const nginx = readFileSync("infra/nginx/templates/mer.conf.template", "utf8");
const manage = readFileSync("scripts/manage.sh", "utf8");
const menu = readFileSync("menu.sh", "utf8");

test("shell scripts parse", () => {
	for (const file of ["menu.sh", "scripts/manage.sh"]) {
		execFileSync("bash", ["-n", file]);
	}
});

test("compose: dedicated realtime service, own localhost port, healthcheck", () => {
	assert.match(compose, /\n  realtime:\n/);
	assert.match(compose, /container_name: mer-cms-realtime/);
	assert.match(compose, /apps\/api\/src\/realtime-main\.ts/);
	assert.match(compose, /127\.0\.0\.1:\$\{REALTIME_HOST_PORT:-13003\}:3003/);
	assert.match(compose, /127\.0\.0\.1:3003\/healthz/);
	// Always-on: no opt-in profile on the realtime service block.
	const block = compose.slice(
		compose.indexOf("\n  realtime:\n"),
		compose.indexOf("\n  worker:\n"),
	);
	assert.ok(!block.includes("profiles:"), "realtime must not be opt-in");
	assert.match(block, /<<: \*app-env/);
	// Prod: restart + resource limits + localhost-only port.
	assert.match(composeProd, /\n  realtime:\n    restart: unless-stopped/);
	assert.match(composeProd, /MER_REALTIME_CPU/);
	assert.match(composeProd, /MER_REALTIME_MEM/);
});

test("nginx: ws vhosts both domains, alias stripped without .com cert", () => {
	assert.match(nginx, /server_name ws\.\$\{DOMAIN\};/);
	assert.match(nginx, /server_name ws\.\$\{DOMAIN_ALIAS\};/);
	assert.match(nginx, /http:\/\/realtime:3003/);
	assert.match(nginx, /ws\.\$\{DOMAIN\} ws\.\$\{DOMAIN_ALIAS\}/);
	// Alias ws block sits inside MER-ALIAS markers (strip pattern).
	const aliasWs = nginx.indexOf("server_name ws.${DOMAIN_ALIAS};");
	const begin = nginx.lastIndexOf("# MER-ALIAS-BEGIN", aliasWs);
	const end = nginx.indexOf("# MER-ALIAS-END", aliasWs);
	assert.ok(begin !== -1 && end !== -1 && begin < aliasWs && aliasWs < end);
	// Static cert paths only (variable path = production outage).
	assert.ok(!/ssl_certificate\s+\$/.test(nginx));
	assert.match(
		nginx,
		/server_name ws\.\$\{DOMAIN_ALIAS\};[\s\S]*?live\/\$\{DOMAIN_ALIAS\}\/fullchain\.pem/,
	);
});

test("manage.sh: core/buildable/health/ssl host lists include realtime + ws", () => {
	assert.match(manage, /CORE_SERVICES=\(db migrate api realtime /);
	assert.match(manage, /BUILDABLE_SERVICES=\(api realtime /);
	assert.match(manage, /for svc in db api realtime /);
	assert.match(manage, /realtime 127\.0\.0\.1:/);
	assert.match(manage, /"ws\.\$DOMAIN\|\/healthz\|200\|warn"/);
	assert.match(manage, /"ws\.\$DOMAIN_ALIAS\|\/healthz\|200\|warn"/);
	assert.match(
		manage,
		/SSL_HOSTS_PREFIXES=\("" "www\." "admin\." "api\." "docs\." "dev\." "ws\."\)/,
	);
	// panel-install adds ws.$DOMAIN alongside dev.$DOMAIN.
	const panelHosts = manage.slice(
		manage.indexOf("panel_install_hosts()"),
		manage.indexOf("panel_install_manual()"),
	);
	assert.match(panelHosts, /printf 'ws\.%s\\n' "\$DOMAIN"/);
	assert.match(menu, /wss:\/\/ws\.\$DOMAIN\/ws/);
});

test("frontend seam: typed client + bell wiring with REST fallback kept", () => {
	const client = readFileSync("frontend/src/lib/mer/realtime.ts", "utf8");
	assert.match(client, /export function connectRealtime/);
	assert.match(client, /export function realtimeWsUrl/);
	assert.match(client, /NEXT_PUBLIC_MER_WS_URL/);
	const bell = readFileSync(
		"frontend/src/components/Common/NotificationDropdown.tsx",
		"utf8",
	);
	assert.match(bell, /connectRealtime/);
	assert.match(bell, /POLL_INTERVAL_MS = 60_000/);
});
