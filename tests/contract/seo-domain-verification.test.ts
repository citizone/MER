import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { PlatformSeoService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";
import { InMemoryPlatformSeoStore } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-store";
import { MockSearchProvider } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/search-provider";
import type { DnsTxtResolver } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/dns-txt-resolver";

const ACTOR = "seo-operator-1";

/**
 * Fake DNS: hostname -> TXT records (each record = string chunks,
 * mirroring dns.resolveTxt). Tests publish/remove records by
 * mutating the map; `failWith` simulates resolver errors.
 */
function makeService(options?: {
  ttlMs?: number;
  timeoutMs?: number;
  now?: () => number;
}) {
  const txt = new Map<string, string[][]>();
  const state = { failWith: undefined as Error | undefined, hang: false };
  const resolver: DnsTxtResolver = async (hostname) => {
    if (state.hang) return new Promise<string[][]>(() => {});
    if (state.failWith) throw state.failWith;
    return txt.get(hostname) ?? [];
  };
  const audit = new AuditStore();
  const store = new InMemoryPlatformSeoStore();
  const service = new PlatformSeoService(
    store,
    audit,
    new OutboxStore(),
    new MockSearchProvider(),
    undefined,
    {
      dnsTxtResolver: resolver,
      verificationTokenTtlMs: options?.ttlMs,
      dnsTimeoutMs: options?.timeoutMs,
      now: options?.now,
    },
  );
  return { service, store, audit, txt, state };
}

function registerDomain(
  service: PlatformSeoService,
  tenantId: string,
  domain = "shop.example.com",
) {
  const settings = service.updateSettings(ACTOR, tenantId, {
    siteName: "MER Shop",
    defaultLocale: "vi",
    locales: ["vi"],
    domains: [{ domain, isPrimary: true }],
  });
  return settings.domains[0]!;
}

async function rejectsCode(promise: Promise<unknown>, code: string) {
  await assert.rejects(
    promise,
    (error: unknown) => error instanceof ApiError && error.code === code,
  );
}

function throwsCode(fn: () => unknown, code: string) {
  assert.throws(
    fn,
    (error: unknown) => error instanceof ApiError && error.code === code,
  );
}

test("registration issues a random token once and persists only its hash", () => {
  const { service, store } = makeService();
  const domain = registerDomain(service, "org-1");
  assert.ok(domain.verificationToken?.startsWith("mer-seo-site-verification="));
  // 32 random bytes, base64url — not derivable from tenant/domain.
  assert.ok((domain.verificationToken?.length ?? 0) > 60);
  assert.equal(domain.verificationStatus, "pending");
  assert.ok((domain.verificationTokenExpiresAt ?? 0) > Date.now());

  const stored = store.getSettings("org-1")!.domains[0]!;
  assert.equal(stored.verificationToken, undefined);
  assert.equal(
    stored.verificationTokenHash,
    createHash("sha256").update(domain.verificationToken!).digest("hex"),
  );
  // getSettings never re-exposes the plaintext.
  assert.equal(
    service.getSettings("org-1").domains[0]!.verificationToken,
    undefined,
  );

  // A second tenant registering a different domain gets a different
  // token even though the deterministic legacy token would collide
  // in structure.
  const other = registerDomain(service, "org-2", "other.example.com");
  assert.notEqual(other.verificationToken, domain.verificationToken);
});

test("a domain belongs to exactly one tenant across the system", () => {
  const { service } = makeService();
  registerDomain(service, "org-1");
  // Same tenant re-registering via addDomain: conflict.
  throwsCode(
    () => service.addDomain(ACTOR, "org-1", { domain: "shop.example.com" }),
    "CONFLICT",
  );
  // Another tenant claiming the same host (any case / scheme): 409.
  throwsCode(
    () => registerDomain(service, "org-2", "https://SHOP.example.com/"),
    "CONFLICT",
  );
  service.updateSettings(ACTOR, "org-2", {
    siteName: "Other",
    domains: [{ domain: "other.example.com", isPrimary: true }],
  });
  throwsCode(
    () => service.addDomain(ACTOR, "org-2", { domain: "shop.example.com" }),
    "CONFLICT",
  );
  // Duplicates inside one settings payload are refused too.
  throwsCode(
    () =>
      service.updateSettings(ACTOR, "org-3", {
        domains: [
          { domain: "dup.example.com", isPrimary: true },
          { domain: "dup.example.com" },
        ],
      }),
    "CONFLICT",
  );
  // Unlisted platform subdomains cannot be claimed as tenant domains.
  throwsCode(
    () => registerDomain(service, "org-4", "staging.mercms.shop"),
    "VALIDATION_FAILED",
  );
});

test("verifyDomain succeeds only when DNS TXT carries the issued token", async () => {
  const { service, txt, audit } = makeService();
  const domain = registerDomain(service, "org-1");
  const token = domain.verificationToken!;

  // No TXT record yet: not verified, recorded as failed, no 500.
  await rejectsCode(
    service.verifyDomain(ACTOR, "org-1", "shop.example.com"),
    "VALIDATION_FAILED",
  );
  let config = service.getSettings("org-1").domains[0]!;
  assert.equal(config.verificationStatus, "failed");
  assert.equal(config.verificationFailureReason, "txt-record-mismatch");

  // Wrong TXT value: still refused.
  txt.set("shop.example.com", [["mer-seo-site-verification=wrong"]]);
  await rejectsCode(
    service.verifyDomain(ACTOR, "org-1", "shop.example.com"),
    "VALIDATION_FAILED",
  );

  // Correct token, split into DNS chunks and quoted: verified.
  const half = Math.floor(token.length / 2);
  txt.set("shop.example.com", [
    ["v=spf1 -all"],
    [`"${token.slice(0, half)}`, `${token.slice(half)}"`],
  ]);
  const verified = await service.verifyDomain(
    ACTOR,
    "org-1",
    "shop.example.com",
  );
  assert.equal(verified.verificationStatus, "verified");
  assert.ok(verified.verifiedAt !== undefined);
  // Hash remains as the proof marker; re-verifying is idempotent.
  config = service.getSettings("org-1").domains[0]!;
  assert.ok(config.verificationTokenHash !== undefined);
  const again = await service.verifyDomain(ACTOR, "org-1", "shop.example.com");
  assert.equal(again.verificationStatus, "verified");

  const actions = audit
    .query("org-1")
    .items.map((entry) => entry.action);
  assert.ok(actions.includes("platform-seo.domain-verification-failed"));
  assert.ok(actions.includes("platform-seo.domain-verified"));
});

test("DNS errors and timeouts mean not verified, never a 500", async () => {
  const { service, state } = makeService({ timeoutMs: 20 });
  registerDomain(service, "org-1");

  state.failWith = Object.assign(new Error("queryTxt ENOTFOUND"), {
    code: "ENOTFOUND",
  });
  await rejectsCode(
    service.verifyDomain(ACTOR, "org-1", "shop.example.com"),
    "VALIDATION_FAILED",
  );
  assert.equal(
    service.getSettings("org-1").domains[0]!.verificationFailureReason,
    "dns-lookup-failed",
  );

  state.failWith = undefined;
  state.hang = true;
  await rejectsCode(
    service.verifyDomain(ACTOR, "org-1", "shop.example.com"),
    "VALIDATION_FAILED",
  );
  assert.equal(
    service.getSettings("org-1").domains[0]!.verificationFailureReason,
    "dns-timeout",
  );
});

test("unverified tenant domain cannot serve canonical, sitemap or robots", async () => {
  const { service, txt } = makeService();
  const domain = registerDomain(service, "org-1");
  service.registerEntity(ACTOR, "org-1", {
    entityType: "page",
    entityId: "home",
    module: "platform-seo",
    pageType: "home",
    path: "/",
    vars: { name: "Trang chủ" },
  });

  throwsCode(
    () =>
      service.resolveMetadataFor("org-1", { pageType: "home", path: "/" }),
    "DOMAIN_NOT_VERIFIED",
  );
  throwsCode(() => service.sitemapIndex("org-1"), "DOMAIN_NOT_VERIFIED");
  throwsCode(() => service.robotsTxt("org-1"), "DOMAIN_NOT_VERIFIED");
  throwsCode(
    () => service.verifiedSeoDomain("org-1", "shop.example.com"),
    "DOMAIN_NOT_VERIFIED",
  );

  service.registerSitemapProvider(ACTOR, "org-1", {
    module: "platform-seo",
    type: "pages",
    urls: [{ path: "/" }],
  });
  txt.set("shop.example.com", [[domain.verificationToken!]]);
  await service.verifyDomain(ACTOR, "org-1", "shop.example.com");

  const metadata = service.resolveMetadataFor("org-1", {
    pageType: "home",
    path: "/",
  });
  assert.equal(metadata.canonicalUrl, "https://shop.example.com/");
  assert.ok(service.robotsTxt("org-1").includes("https://shop.example.com/"));
  assert.ok(
    service
      .sitemapIndex("org-1")
      .indexXml.includes("https://shop.example.com/"),
  );
});

test("expired token cannot verify; reissue invalidates the old token", async () => {
  let now = 1_700_000_000_000;
  const { service, txt } = makeService({
    ttlMs: 60_000,
    now: () => now,
  });
  const domain = registerDomain(service, "org-1");
  const oldToken = domain.verificationToken!;
  txt.set("shop.example.com", [[oldToken]]);

  now += 61_000;
  await rejectsCode(
    service.verifyDomain(ACTOR, "org-1", "shop.example.com"),
    "DOMAIN_VERIFICATION_EXPIRED",
  );

  const reissued = service.reissueDomainVerificationToken(
    ACTOR,
    "org-1",
    "shop.example.com",
  );
  assert.ok(reissued.verificationToken);
  assert.notEqual(reissued.verificationToken, oldToken);
  assert.equal(reissued.verificationStatus, "pending");

  // Old TXT value no longer verifies.
  await rejectsCode(
    service.verifyDomain(ACTOR, "org-1", "shop.example.com"),
    "VALIDATION_FAILED",
  );
  // New TXT value does.
  txt.set("shop.example.com", [[reissued.verificationToken!]]);
  const verified = await service.verifyDomain(
    ACTOR,
    "org-1",
    "shop.example.com",
  );
  assert.equal(verified.verificationStatus, "verified");
});

test("legacy deterministic-token records are downgraded until re-proven", async () => {
  const { service, store, txt } = makeService();
  // Simulate a pre-hardening persisted record: plaintext deterministic
  // token, marked verified without any DNS proof.
  store.saveSettings({
    tenantId: "org-legacy",
    siteName: "Legacy",
    titleSeparator: "|",
    defaultLocale: "vi",
    locales: ["vi"],
    domains: [
      {
        domain: "legacy.example.com",
        isPrimary: true,
        defaultLocale: "vi",
        locales: ["vi"],
        verificationToken: "mer-seo-site-verification=deadbeefdeadbeef",
        verificationStatus: "verified",
        verifiedAt: 1,
        extraDisallow: [],
      },
    ],
    gate: { minHealthScore: 80, maxCriticalFindings: 0, maxCwvBreaches: 0 },
    version: 1,
    updatedAt: 1,
  });
  const settings = service.getSettings("org-legacy");
  assert.equal(settings.domains[0]!.verificationStatus, "pending");
  assert.equal(settings.domains[0]!.verificationToken, undefined);
  throwsCode(
    () => service.verifiedSeoDomain("org-legacy"),
    "DOMAIN_NOT_VERIFIED",
  );

  const reissued = service.reissueDomainVerificationToken(
    ACTOR,
    "org-legacy",
    "legacy.example.com",
  );
  txt.set("legacy.example.com", [[reissued.verificationToken!]]);
  const verified = await service.verifyDomain(
    ACTOR,
    "org-legacy",
    "legacy.example.com",
  );
  assert.equal(verified.verificationStatus, "verified");
});

test("platform hosts need no tenant token and stay canonical-eligible", async () => {
  const { service } = makeService();
  const settings = service.updateSettings(ACTOR, "org-mer", {
    siteName: "MER",
    domains: [
      { domain: "mercms.shop", isPrimary: true },
      { domain: "admin.mercms.shop" },
    ],
  });
  assert.equal(settings.domains[0]!.verificationStatus, "verified");
  assert.equal(settings.domains[0]!.verificationToken, undefined);
  assert.equal(service.verifiedSeoDomain("org-mer"), "mercms.shop");
  assert.ok(service.robotsTxt("org-mer", "admin.mercms.shop").includes("Disallow: /"));
  const verified = await service.verifyDomain(ACTOR, "org-mer", "mercms.shop");
  assert.equal(verified.verificationStatus, "verified");
});
