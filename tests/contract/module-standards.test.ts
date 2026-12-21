import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { escapeXml } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/xml";
import { validateMerchantItem } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/merchant-feed";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import type { PublishedProduct } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import { clampSeoDescription } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/metadata";
import { isValidPublicPath } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/domain/platform-seo";
import { PlatformCoreService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core.service";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";

/**
 * Module standards gate (hardening đợt 12/2026): every backend module
 * follows the same contract — permission metadata on every route,
 * no eval/Function, no Math.random for tokens, no empty catch, no
 * console logging of secrets. The scan below fails the suite the
 * moment a new module breaks the standard.
 */

const SRC = join(
	process.cwd(),
	"packages/backend-modules/src",
);

function walk(dir: string): string[] {
	return readdirSync(dir).flatMap((entry) => {
		const path = join(dir, entry);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});
}

const files = walk(SRC).filter((path) => path.endsWith(".ts"));
const controllers = files.filter((path) => path.endsWith(".controller.ts"));

test("standards: every controller route declares permission metadata or explicit public", () => {
	let routes = 0;
	const missing: string[] = [];
	for (const file of controllers) {
		const lines = readFileSync(file, "utf8").split("\n");
		for (let i = 0; i < lines.length; i++) {
			if (!/@(Get|Post|Put|Patch|Delete)\b/.test(lines[i]!)) continue;
			routes += 1;
			const block = lines.slice(i, i + 12).join("\n");
			const hasPermission =
				/@SetMetadata\([^)]*PERMISSION/.test(block) ||
				/@Require\w*Permission\(/.test(block);
			if (!hasPermission) missing.push(`${file}:${i + 1}`);
		}
	}
	assert.ok(routes >= 1200, `expected the full route surface, got ${routes}`);
	assert.deepEqual(missing, []);
});

test("standards: public routes are an explicit, reviewed allowlist", () => {
	const publicRoutes: string[] = [];
	for (const file of controllers) {
		const text = readFileSync(file, "utf8");
		const count = (text.match(/PUBLIC_ROUTE, true/g) ?? []).length;
		if (count > 0) publicRoutes.push(`${file.split("/modules/")[1]}:${count}`);
	}
	// guest commerce cart/checkout/order-track (rate-limited guest
	// scope, price authority + stock reserve server-side), headless
	// (api-key + rate limit), site-builder resolve,
	// product-seo public storefront, user-accounts pre-auth chain
	// (incl. the one-touch demo ticket + session exchange, luong Q),
	// payment webhooks/IPN (signature-verified in the service before
	// any state change), mer-platform published-content delivery
	// (drafts/tenant identity never exposed) + customer form intake
	// (honeypot + rate limit + strict validation) + raw media bytes
	// + MARK3 food delivery zones/quote/order/track (site-key scoped,
	// server-priced, honeypot + rate limit, code+phone tracking).
	assert.deepEqual(publicRoutes.sort(), [
		"bank-qr-payments/presentation/http/bank-qr-payments.controller.ts:1",
		"commerce-cart/presentation/http/commerce-cart.controller.ts:9", // merge is staff-only (QA-2112)
		"commerce-checkout/presentation/http/commerce-checkout.controller.ts:5",
		"commerce-orders/presentation/http/commerce-orders.controller.ts:1",
		"headless-api/presentation/http/headless-public.controller.ts:3",
		"mer-platform/presentation/http/mer-platform-public.controller.ts:45",
		"payment-gateways/presentation/http/payment-gateways.controller.ts:2",
		"product-seo/presentation/http/public-seo.controller.ts:9",
		"site-builder/presentation/http/public-site.controller.ts:1",
		"user-accounts/presentation/http/user-accounts.controller.ts:12",
		"wallet-payments/presentation/http/wallet-payments.controller.ts:1",
	]);
});

test("standards: no eval/Function, no Math.random, no empty catch, no console", () => {
	const violations: string[] = [];
	for (const file of files) {
		const text = readFileSync(file, "utf8");
		if (/\beval\s*\(|new Function\s*\(/.test(text))
			violations.push(`${file}: eval/Function`);
		if (/Math\.random\s*\(/.test(text))
			violations.push(`${file}: Math.random`);
		if (/catch\s*(\([^)]*\))?\s*\{\s*\}/.test(text))
			violations.push(`${file}: empty catch`);
		if (/console\.(log|warn|error|info|debug)\s*\(/.test(text))
			violations.push(`${file}: console`);
	}
	assert.deepEqual(violations, []);
});

test("standards: permission metadata key is the shared mer:required-permission", () => {
	for (const file of files.filter((path) => path.endsWith("permission.ts"))) {
		const text = readFileSync(file, "utf8");
		for (const match of text.matchAll(
			/export const (\w*PERMISSION\w*)\s*=\s*"([^"]+)"/g,
		)) {
			const [, name, value] = match;
			if (name!.endsWith("_READ") || name!.endsWith("_MANAGE")) continue;
			assert.equal(value, "mer:required-permission", `${file} ${name}`);
		}
	}
});

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function hasCode(code: string) {
	return (error: unknown) => error instanceof ApiError && error.code === code;
}

test("auth: public session issuance requires a fresh one-time login proof", async () => {
	const service = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
	);
	const { account, inviteToken } = service.inviteStaff(TENANT_A, {
		email: "staff@mer.example",
		displayName: "Staff One",
	});
	service.acceptInvite(TENANT_A, inviteToken, "Str0ng!Passw0rd");

	// Knowing orgId + accountId alone mints nothing.
	await assert.rejects(
		service.openSession(TENANT_A, account.id, {
			deviceLabel: "attacker",
			requireLoginProof: true,
		}),
		hasCode("LOGIN_PROOF_INVALID"),
	);
	await assert.rejects(
		service.openSession(TENANT_A, account.id, {
			deviceLabel: "attacker",
			loginProof: "deadbeef".repeat(8),
			requireLoginProof: true,
		}),
		hasCode("LOGIN_PROOF_INVALID"),
	);

	const verified = service.verifyCredentials(TENANT_A, {
		email: "staff@mer.example",
		password: "Str0ng!Passw0rd",
	});
	assert.ok(verified.loginProof.length >= 32);
	const session = await service.openSession(TENANT_A, account.id, {
		deviceLabel: "Chrome",
		loginProof: verified.loginProof,
		requireLoginProof: true,
	});
	assert.ok(session.id);
	// Single use: replaying the same proof fails.
	await assert.rejects(
		service.openSession(TENANT_A, account.id, {
			deviceLabel: "replay",
			loginProof: verified.loginProof,
			requireLoginProof: true,
		}),
		hasCode("LOGIN_PROOF_INVALID"),
	);
	// Null body credentials are a 401, never a 500.
	assert.throws(
		() =>
			service.verifyCredentials(
				TENANT_A,
				null as unknown as { email: string; password: string },
			),
		hasCode("INVALID_CREDENTIALS"),
	);
});

test("auth: enabled MFA cannot be silently re-enrolled/reset", () => {
	const service = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
	);
	const { account, inviteToken } = service.inviteStaff(TENANT_A, {
		email: "mfa@mer.example",
		displayName: "MFA One",
	});
	service.acceptInvite(TENANT_A, inviteToken, "Str0ng!Passw0rd");
	service.enrollMfa(TENANT_A, account.id);
	// Simulate enabled state through the public verify path is covered
	// elsewhere; here the guard itself: second enroll while pending is
	// allowed, but once enabled it must refuse.
	const store = (service as unknown as { store: InMemoryAccountStore }).store;
	const record = store.getAccountById(account.id)!;
	record.mfa.enabled = true;
	store.saveAccount(record);
	assert.throws(
		() => service.enrollMfa(TENANT_A, account.id),
		hasCode("MFA_ALREADY_ENABLED"),
	);
});

function makeSeo() {
	return new ProductSeoService(
		new InMemoryPublishedProductStore(),
		new InMemoryCategoryStore(),
		new InMemoryTagStore(),
		new RedirectRegistry(),
		() => 1_700_000_000_000,
	);
}

test("seo: storefront slug cannot be hijacked by another tenant; baseUrl validated", () => {
	const seo = makeSeo();
	seo.registerStorefront({
		slug: "shop-a",
		tenantId: TENANT_A,
		name: "Shop A",
		baseUrl: "https://a.example.com",
		defaultLocale: "vi",
		locales: ["vi"],
	});
	assert.throws(
		() =>
			seo.registerStorefront({
				slug: "shop-a",
				tenantId: TENANT_B,
				name: "Evil",
				baseUrl: "https://evil.example.com",
				defaultLocale: "vi",
				locales: ["vi"],
			}),
		hasCode("STOREFRONT_SLUG_TAKEN"),
	);
	for (const baseUrl of [
		"javascript:alert(1)",
		"https://a.example.com?x=1",
		"https://user:pass@a.example.com",
		"https://a.example.com\nDisallow: /",
		"not-a-url",
	]) {
		assert.throws(
			() =>
				seo.registerStorefront({
					slug: "shop-c",
					tenantId: TENANT_A,
					name: "C",
					baseUrl,
					defaultLocale: "vi",
					locales: ["vi"],
				}),
			hasCode("VALIDATION_FAILED"),
			baseUrl,
		);
	}
	assert.throws(
		() =>
			seo.registerStorefront({
				slug: "shop-c",
				tenantId: TENANT_A,
				name: "C",
				baseUrl: "https://c.example.com",
				defaultLocale: "vi",
				locales: ["../../evil"],
			}),
		hasCode("VALIDATION_FAILED"),
	);
});

test("seo: slug rename back to a historical slug works; xml/control chars safe", () => {
	const registry = new RedirectRegistry();
	registry.register(TENANT_A, "ao-thun", "ao-thun-dep");
	// Service rename-back drops the historical redirect first.
	registry.remove(TENANT_A, "ao-thun");
	const back = registry.register(TENANT_A, "ao-thun-dep", "ao-thun");
	assert.equal(back.to, "ao-thun");
	assert.equal(registry.resolveFinal(TENANT_A, "ao-thun-dep"), "ao-thun");

	assert.equal(escapeXml("a\u0000b\u000Bc</loc>"), "abc&lt;/loc&gt;");
	const clamped = clampSeoDescription(`${"x".repeat(158)}😀😀😀`);
	assert.ok(clamped && !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(clamped));
});

test("seo: merchant item rejects Infinity price, bad availability, missing sku", () => {
	const base = {
		id: "p1",
		tenantId: TENANT_A,
		sku: "SKU-1",
		slug: "ao-thun",
		name: "Áo thun",
		description: "Mô tả",
		images: [{ url: "https://a.example.com/x.jpg" }],
		price: { amount: 100000, currency: "VND" },
		availability: "in_stock",
		brand: "MER",
		gtin: "123",
		status: "published",
	} as unknown as PublishedProduct;
	assert.deepEqual(validateMerchantItem(base), []);
	assert.ok(
		validateMerchantItem({
			...base,
			price: { amount: Number.POSITIVE_INFINITY, currency: "VND" },
		}).some((error) => error.includes("finite")),
	);
	assert.ok(
		validateMerchantItem({
			...base,
			availability: "whatever" as PublishedProduct["availability"],
		}).some((error) => error.includes("availability")),
	);
	assert.ok(
		validateMerchantItem({ ...base, sku: "  " }).some((error) =>
			error.includes("sku"),
		),
	);
});

test("seo: public path validator blocks open-redirect and injection payloads", () => {
	for (const bad of [
		"//evil.com/phish",
		"/\\evil.com",
		"/x#frag",
		"/../admin",
		"/x y",
		"/x\ny",
		'/"<script>',
		"https://evil.com",
		"",
	]) {
		assert.equal(isValidPublicPath(bad), false, bad);
	}
	for (const good of ["/", "/products/ao-thun", "/tin-tuc/bai-1"]) {
		assert.equal(isValidPublicPath(good), true, good);
	}
});

test("flags: a tenant cannot change global rollout or another tenant's override", () => {
	const core = new PlatformCoreService(new InMemoryPlatformCoreStore(), {
		audit: new AuditStore(),
	});
	core.createFlag({ key: "beta", description: "Beta" });
	assert.throws(
		() =>
			core.updateFlag(
				"beta",
				{ rolloutPercent: 0 },
				{ callerTenantId: TENANT_A },
			),
		hasCode("FEATURE_FLAG_PLATFORM_ONLY"),
	);
	assert.throws(
		() =>
			core.updateFlag(
				"beta",
				{ tenantOverrides: { [TENANT_B]: false } },
				{ callerTenantId: TENANT_A },
			),
		hasCode("FEATURE_FLAG_OVERRIDE_FORBIDDEN"),
	);
	const own = core.updateFlag(
		"beta",
		{ tenantOverrides: { [TENANT_A]: true } },
		{ callerTenantId: TENANT_A },
	);
	assert.equal(own.tenantOverrides[TENANT_A], true);
	// Listing as tenant B must not reveal tenant A's override.
	const listed = core.listFlags(TENANT_B);
	assert.deepEqual(listed[0]?.tenantOverrides, {});
});
