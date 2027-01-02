import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Dev Console must serve identically on dev.<DOMAIN> and
// dev.<DOMAIN_ALIAS>: root redirects into the console, the UI comes
// from the admin frontend upstream, /api/ from the main api service
// (no opt-in profile), noindex + WebSocket upgrade on both hosts.
const template = readFileSync(
	"infra/nginx/templates/mer.conf.template",
	"utf8",
);
const rendered = template
	.replaceAll("${DOMAIN_ALIAS}", "mercms.com")
	.replaceAll("${DOMAIN}", "mercms.shop");

function serverBlock(host: string): string {
	const start = rendered.indexOf(`server_name ${host};`);
	assert.notEqual(start, -1, `vhost ${host} missing`);
	const end = rendered.indexOf("\nserver {", start);
	return rendered.slice(start, end === -1 ? undefined : end);
}

for (const host of ["dev.mercms.shop", "dev.mercms.com"]) {
	test(`dev console vhost ${host}: UI + api + noindex`, () => {
		const block = serverBlock(host);
		assert.match(block, /location = \/ \{\s*return 302 \/dev-console;/);
		assert.match(block, /http:\/\/frontend:3000/);
		assert.doesNotMatch(block, /http:\/\/web:3000/);
		assert.match(block, /location \/api\/ \{[^}]*http:\/\/api:3001/s);
		assert.doesNotMatch(block, /dev-console:3001/);
		assert.match(block, /X-Robots-Tag "noindex, nofollow"/);
		assert.match(block, /proxy_set_header Upgrade \$http_upgrade;/);
		assert.match(block, /proxy_read_timeout 3600s;/);
	});
}

test("dev console certs: static wildcard lineage per domain", () => {
	assert.match(
		serverBlock("dev.mercms.shop"),
		/ssl_certificate\s+\/etc\/letsencrypt\/live\/mercms\.shop\/fullchain\.pem;/,
	);
	assert.match(
		serverBlock("dev.mercms.com"),
		/ssl_certificate\s+\/etc\/letsencrypt\/live\/mercms\.com\/fullchain\.pem;/,
	);
	// Alias block is strippable until its cert exists.
	assert.match(template, /MER-ALIAS-BEGIN/);
	assert.match(template, /MER-ALIAS-END/);
	const compose = readFileSync("compose.prod.yaml", "utf8");
	assert.match(compose, /DOMAIN_ALIAS: \$\{DOMAIN_ALIAS:-mercms\.com\}/);
	assert.match(compose, /MER-ALIAS-BEGIN.*MER-ALIAS-END/s);
	assert.match(compose, /envsubst '\$\$\{DOMAIN\} \$\$\{DOMAIN_ALIAS\}'/);
});

test("dev console health + env example cover both domains", () => {
	const manage = readFileSync("scripts/manage.sh", "utf8");
	assert.match(manage, /DOMAIN_ALIAS="\$\(env_get DOMAIN_ALIAS\)"/);
	// Health layer 2 is a 12-host spec table (011-003): both dev hosts
	// are warn-level entries expecting the console (200/302).
	assert.match(manage, /"dev\.\$DOMAIN\|\/dev-console\|200,302\|warn"/);
	assert.match(manage, /"dev\.\$DOMAIN_ALIAS\|\/dev-console\|200,302\|warn"/);
	const envExample = readFileSync(".env.production.example", "utf8");
	assert.match(envExample, /^DOMAIN_ALIAS=mercms\.com$/m);
});
