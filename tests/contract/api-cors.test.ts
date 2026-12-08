import assert from "node:assert/strict";
import test from "node:test";
import {
	allowedOriginsFromEnv,
	buildCorsOptions,
	isOriginAllowed,
} from "../../apps/api/src/cors-options";

const PROD_ENV = { DOMAIN: "mercms.shop", NODE_ENV: "production" };

test("cors: defaults derive from DOMAIN — apex + admin subdomain only", () => {
	assert.deepEqual(allowedOriginsFromEnv(PROD_ENV), [
		"https://mercms.shop",
		"https://admin.mercms.shop",
	]);
	assert.equal(isOriginAllowed("https://mercms.shop", PROD_ENV), true);
	assert.equal(isOriginAllowed("https://admin.mercms.shop", PROD_ENV), true);
	// The API host itself is not a browser origin that needs access,
	// and lookalike hosts never match.
	assert.equal(isOriginAllowed("https://api.mercms.shop", PROD_ENV), false);
	assert.equal(isOriginAllowed("https://evilmercms.shop", PROD_ENV), false);
	assert.equal(
		isOriginAllowed("https://mercms.shop.evil.example", PROD_ENV),
		false,
	);
	assert.equal(isOriginAllowed("http://mercms.shop", PROD_ENV), false);
});

test("cors: explicit origin list wins over the DOMAIN default", () => {
	const env = {
		...PROD_ENV,
		CORS_ALLOWED_ORIGINS:
			"https://shop.example.com, https://pos.example.com",
	};
	assert.deepEqual(allowedOriginsFromEnv(env), [
		"https://shop.example.com",
		"https://pos.example.com",
	]);
	assert.equal(isOriginAllowed("https://mercms.shop", env), false);
	assert.equal(isOriginAllowed("https://shop.example.com", env), true);
});

test("cors: tenant suffixes match https hostnames only", () => {
	const env = {
		...PROD_ENV,
		CORS_ALLOWED_ORIGIN_SUFFIXES: ".tenants.example.com",
	};
	assert.equal(
		isOriginAllowed("https://shop-a.tenants.example.com", env),
		true,
	);
	assert.equal(isOriginAllowed("https://tenants.example.com", env), true);
	assert.equal(
		isOriginAllowed("http://shop-a.tenants.example.com", env),
		false,
	);
	assert.equal(
		isOriginAllowed("https://tenants.example.com.evil.io", env),
		false,
	);
});

test("cors: no Origin header passes; production without config fails closed", () => {
	assert.equal(isOriginAllowed(undefined, PROD_ENV), true);
	assert.equal(isOriginAllowed("", PROD_ENV), true);
	const bare = { NODE_ENV: "production" };
	assert.deepEqual(allowedOriginsFromEnv(bare), []);
	assert.equal(isOriginAllowed("https://anything.example", bare), false);
	const dev = { NODE_ENV: "development" };
	assert.equal(isOriginAllowed("http://localhost:3000", dev), true);
	// Laptop local-dev ports (ARCH-29): storefront + admin console.
	assert.equal(isOriginAllowed("http://localhost:13000", dev), true);
	assert.equal(isOriginAllowed("http://localhost:13002", dev), true);
	assert.equal(isOriginAllowed("http://127.0.0.1:13002", dev), true);
	// An arbitrary localhost port is still not an allowed origin.
	assert.equal(isOriginAllowed("http://localhost:9999", dev), false);
});

test("cors: built options carry credentials + ARCH-03 headers", () => {
	const options = buildCorsOptions(PROD_ENV);
	assert.equal(options.credentials, true);
	assert.ok(options.allowedHeaders.includes("x-correlation-id"));
	assert.ok(options.allowedHeaders.includes("idempotency-key"));
	assert.ok(options.exposedHeaders.includes("x-request-id"));

	let allowed: boolean | undefined;
	options.origin("https://admin.mercms.shop", (error, allow) => {
		assert.equal(error, null);
		allowed = allow;
	});
	assert.equal(allowed, true);

	let blocked = false;
	options.origin("https://phishing.example", (error) => {
		blocked = error instanceof Error;
	});
	assert.equal(blocked, true);
});
