import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {
  ApiError,
  type AuditStore,
  type OutboxStore,
  type PaginatedResult,
  assertNonEmptyString,
  createCorrelationId,
  paginate,
  parsePageQuery,
  matchesSearch,
} from "@mer/backend-platform";
import type { ProductSeoService } from "../../../../ecommerce/modules/product-seo/application/product-seo.service";
import type {
  CwvBudget,
  CwvMeasurement,
  EntitySeoData,
  JsonLdTemplate,
  LocalBusinessConfig,
  MetadataTemplate,
  RedirectRule,
  SearchMetricRecord,
  SeoAuditRun,
  SeoDomainConfig,
  SeoGateThresholds,
  SeoPageType,
  SeoSettings,
  SitemapProviderRegistration,
  SlugRecord,
  UrlIndexRecord,
} from "../domain/platform-seo";
import {
  DEFAULT_GATE_THRESHOLDS,
  SEO_PAGE_TYPES,
  defaultCwvBudget,
  evaluateCwvMeasurement,
  isSeoPageType,
  isValidDomain,
  isValidLocaleCode,
  isValidPublicPath,
  DOMAIN_VERIFICATION_TOKEN_PREFIX,
  DOMAIN_VERIFICATION_TOKEN_TTL_MS,
  normalizeDomain,
} from "../domain/platform-seo";
import {
  defaultTemplateFor,
  resolveMetadata,
  type ResolvedMetadata,
} from "../domain/metadata";
import { analyseRedirect, decidePath } from "../domain/redirects";
import {
  PLATFORM_HOST_POLICIES,
  effectiveHostPolicy,
  isPlatformHost,
  platformHostPolicy,
  type HostIndexationPolicy,
} from "../domain/host-policy";
import {
  defaultDnsTxtResolver,
  type DnsTxtResolver,
} from "./dns-txt-resolver";
import {
  generateRobotsTxt,
  generateSitemapIndex,
  type GeneratedSitemapIndex,
} from "../domain/sitemap";
import {
  DEFAULT_SCHEMA_REGISTRY,
  buildBreadcrumbJsonLd,
  buildGenericJsonLd,
  buildLocalBusinessJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  entityDataForBreadcrumb,
  validateJsonLd,
  type JsonLdObject,
  type JsonLdValidationResult,
} from "../domain/json-ld";
import {
  contentHashOf,
  runSiteAudit,
  wordCountOf,
  type AuditEntityView,
} from "../domain/audit";
import {
  buildLinkGraph,
  suggestLinks,
  type LinkSuggestion,
} from "../domain/linking";
import type { PlatformSeoStore } from "./platform-seo-store";
import type { SearchProvider } from "./search-provider";

function notFound(message: string): ApiError {
  return new ApiError("NOT_FOUND", message, 404);
}

function conflict(message: string): ApiError {
  return new ApiError("CONFLICT", message, 409);
}

function validation(message: string): ApiError {
  return new ApiError("VALIDATION_FAILED", message, 422);
}

let sequence = 0;
function nextId(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${sequence.toString(36)}`;
}

export interface PageQueryInput {
  page?: unknown;
  pageSize?: unknown;
}

function pageOf<T>(items: T[], input: PageQueryInput): PaginatedResult<T> {
  const query = parsePageQuery(input);
  const start = (query.page - 1) * query.pageSize;
  return paginate(
    items.slice(start, start + query.pageSize),
    items.length,
    query,
  );
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function assertRecord(value: unknown, field = "body"): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw validation(`${field} must be an object`);
  return value as Record<string, unknown>;
}

function strictStringArray(
  value: unknown,
  field: string,
  maxItems = 500,
  maxLength = 2048,
): string[] {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length > maxItems ||
    value.some(
      (entry) =>
        typeof entry !== "string" || entry.trim().length > maxLength,
    )
  )
    throw validation(`${field} must be an array of strings`);
  return value.map((entry) => entry.trim()).filter(Boolean);
}

function boundedOptional(
  value: unknown,
  field: string,
  maxLength: number,
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length > maxLength)
    throw validation(`${field} must be a string up to ${maxLength} characters`);
  return optionalString(value);
}

function stringRecord(
  value: unknown,
  field: string,
): Record<string, string> {
  if (value === undefined) return {};
  const record = assertRecord(value, field);
  const entries = Object.entries(record);
  if (
    entries.length > 100 ||
    entries.some(
      ([key, entry]) =>
        key.length > 100 ||
        typeof entry !== "string" ||
        entry.length > 2048,
    )
  )
    throw validation(`${field} must be an object of string values`);
  return Object.fromEntries(entries) as Record<string, string>;
}

function unknownRecord(
  value: unknown,
  field: string,
): Record<string, unknown> {
  if (value === undefined) return {};
  const record = assertRecord(value, field);
  if (Object.keys(record).length > 100)
    throw validation(`${field} has too many entries`);
  return record;
}

function assertIsoDate(value: unknown, field: string): string {
  const text = assertNonEmptyString(value, field);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(`${text}T00:00:00Z`)))
    throw validation(`${field} must be an ISO date (yyyy-mm-dd)`);
  return text;
}

function newestFirst<T extends { createdAt?: number; updatedAt?: number; registeredAt?: number; ranAt?: number }>(
  items: T[],
): T[] {
  return [...items].sort(
    (a, b) =>
      (b.updatedAt ?? b.createdAt ?? b.registeredAt ?? b.ranAt ?? 0) -
      (a.updatedAt ?? a.createdAt ?? a.registeredAt ?? a.ranAt ?? 0),
  );
}

function matchesQuery(values: (string | undefined)[], q?: string): boolean {
  if (q !== undefined && q.trim().length > 200)
    throw validation("q must be at most 200 characters");
  return matchesSearch(q, ...values);
}

function assertPath(value: unknown, field = "path"): string {
  if (!isValidPublicPath(value))
    throw validation(
      `${field} must be a public path starting with "/" and without spaces or a query string`,
    );
  return value;
}

function assertLocale(value: unknown, field = "locale"): string {
  if (!isValidLocaleCode(value))
    throw validation(`${field} must be a locale code like "vi" or "en-US"`);
  return value.trim();
}

const SLUG_SEGMENT_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function assertSlugSegment(value: unknown): string {
  const segment = assertNonEmptyString(value, "slug").toLowerCase();
  if (!SLUG_SEGMENT_PATTERN.test(segment))
    throw validation(
      "slug must be lowercase letters, digits and single hyphens",
    );
  return segment;
}

function defaultSettings(tenantId: string): SeoSettings {
  return {
    tenantId,
    siteName: tenantId,
    titleSeparator: "|",
    defaultLocale: "vi",
    locales: ["vi"],
    domains: [],
    gate: { ...DEFAULT_GATE_THRESHOLDS },
    version: 1,
    updatedAt: Date.now(),
  };
}

export interface DomainInput {
  domain: string;
  isPrimary?: boolean;
  defaultLocale?: string;
  locales?: string[];
  gscProperty?: string;
  ga4PropertyId?: string;
  extraDisallow?: string[];
}

/**
 * Platform SEO service — the foundation every module's public pages
 * share. It owns tenant/domain SEO settings and the registries
 * (metadata templates, entity projections, slugs, redirects, sitemap
 * providers, JSON-LD schema templates, local profile, CWV budgets,
 * indexation records, search metrics, audit runs) and resolves them
 * into the artifacts public pages need: full meta sets, HTTP
 * decisions, sitemap XML, robots.txt, JSON-LD, link suggestions,
 * health scores and the SEO Gate verdict. Entity business data is
 * never copied: modules register public projections (PSEO-NC02), and
 * product data comes through ProductSeoService's public surface.
 */
export interface PlatformSeoServiceOptions {
  /**
   * DNS TXT resolver for domain-ownership verification. Defaults to
   * real DNS (`node:dns/promises`); tests inject a fake.
   */
  dnsTxtResolver?: DnsTxtResolver;
  /** DNS lookup budget per verification attempt (default 5s). */
  dnsTimeoutMs?: number;
  /** Verification token lifetime (default 7 days). */
  verificationTokenTtlMs?: number;
  /** Clock seam for token expiry tests. */
  now?: () => number;
}

export class PlatformSeoService {
  constructor(
    private readonly store: PlatformSeoStore,
    private readonly audit: AuditStore,
    private readonly outbox: OutboxStore,
    private readonly searchProvider: SearchProvider,
    private readonly productSeo?: ProductSeoService,
    private readonly options: PlatformSeoServiceOptions = {},
  ) {}

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  // ---------------------------------------------------------------
  // Settings (PSEO-01)
  // ---------------------------------------------------------------

  getSettings(tenantId: string): SeoSettings {
    return this.requireSettings(tenantId);
  }

  private requireSettings(tenantId: string): SeoSettings {
    const settings = this.store.getSettings(tenantId);
    if (!settings)
      throw notFound(
        `SEO settings are not configured for tenant ${tenantId}; save settings first`,
      );
    return this.migrateLegacyDomains(settings);
  }

  /**
   * Legacy records carried a deterministic plaintext verification
   * token and could be marked verified without any DNS proof (the
   * caller merely presented the token back). That proves nothing,
   * so on first read such domains are downgraded to pending, the
   * plaintext is dropped, and the operator must reissue a random
   * token and publish it in DNS to verify for real.
   */
  private migrateLegacyDomains(settings: SeoSettings): SeoSettings {
    const legacy = settings.domains.some(
      (domain) =>
        !platformHostPolicy(domain.domain) &&
        domain.verificationTokenHash === undefined &&
        (domain.verificationToken !== undefined ||
          domain.verificationStatus === "verified"),
    );
    if (!legacy) return settings;
    const migrated: SeoSettings = {
      ...settings,
      domains: settings.domains.map((domain) => {
        if (
          platformHostPolicy(domain.domain) ||
          domain.verificationTokenHash !== undefined ||
          (domain.verificationToken === undefined &&
            domain.verificationStatus !== "verified")
        ) {
          const { verificationToken: _transient, ...stored } = domain;
          return stored;
        }
        const {
          verificationToken: _legacy,
          verifiedAt: _verifiedAt,
          ...rest
        } = domain;
        return { ...rest, verificationStatus: "pending" as const };
      }),
      updatedAt: this.now(),
    };
    this.store.saveSettings(migrated);
    return migrated;
  }

  /**
   * A customer domain belongs to exactly one tenant across the
   * whole system: two tenants must never mint canonicals, sitemaps
   * or robots.txt for the same host. Platform-architecture hosts
   * (mercms.shop family) are system hosts, not tenant property, so
   * they are exempt; unlisted mercms.shop subdomains may not be
   * registered as tenant domains at all.
   */
  private assertDomainsGloballyUnique(
    tenantId: string,
    hosts: string[],
  ): void {
    const seen = new Set<string>();
    for (const host of hosts) {
      if (seen.has(host))
        throw conflict(`Domain ${host} is already registered`);
      seen.add(host);
      if (isPlatformHost(host)) {
        if (!PLATFORM_HOST_POLICIES.some((policy) => policy.host === host))
          throw validation(
            `"${host}" is a platform host and cannot be registered as a tenant domain`,
          );
        continue;
      }
      const owner = this.store
        .listSettings()
        .find(
          (settings) =>
            settings.tenantId !== tenantId &&
            settings.domains.some(
              (domain) => normalizeDomain(domain.domain) === host,
            ),
        );
      if (owner)
        throw conflict(
          `Domain ${host} is already registered to another tenant`,
        );
    }
  }

  /** Issues a fresh random verification token; only its hash is kept. */
  private issueVerificationToken(): {
    token: string;
    tokenHash: string;
    expiresAt: number;
  } {
    const token =
      DOMAIN_VERIFICATION_TOKEN_PREFIX +
      randomBytes(32).toString("base64url");
    return {
      token,
      tokenHash: createHash("sha256").update(token).digest("hex"),
      expiresAt:
        this.now() +
        (this.options.verificationTokenTtlMs ??
          DOMAIN_VERIFICATION_TOKEN_TTL_MS),
    };
  }

  updateSettings(
    actorId: string | undefined,
    tenantId: string,
    input: {
      siteName?: string;
      titleSeparator?: string;
      defaultLocale?: string;
      locales?: string[];
      domains?: DomainInput[];
      defaultOgImageUrl?: string;
      twitterHandle?: string;
      gateThresholds?: Partial<SeoGateThresholds>;
    },
  ): SeoSettings {
    assertRecord(input);
    if (input.locales !== undefined) strictStringArray(input.locales, "locales", 20, 20);
    if (input.domains !== undefined) {
      if (!Array.isArray(input.domains) || input.domains.length > 50)
        throw validation("domains must be an array of at most 50 domains");
      for (const domain of input.domains) assertRecord(domain, "domains[]");
    }
    if (input.gateThresholds !== undefined) {
      const gate = assertRecord(input.gateThresholds, "gateThresholds");
      for (const [key, value] of Object.entries(gate)) {
        if (
          !["minHealthScore", "maxCriticalFindings", "maxCwvBreaches"].includes(key) ||
          typeof value !== "number" ||
          !Number.isFinite(value) ||
          value < 0 ||
          value > 1000
        )
          throw validation(`gateThresholds.${key} is invalid`);
      }
      if (
        typeof gate.minHealthScore === "number" &&
        gate.minHealthScore > 100
      )
        throw validation("gateThresholds.minHealthScore must be at most 100");
    }
    const existing = this.store.getSettings(tenantId);
    const base = existing
      ? this.migrateLegacyDomains(existing)
      : defaultSettings(tenantId);
    const locales =
      input.locales && input.locales.length > 0
        ? [...new Set(input.locales.map((l) => assertLocale(l)))]
        : [...base.locales];
    const defaultLocale = input.defaultLocale
      ? assertLocale(input.defaultLocale, "defaultLocale")
      : base.defaultLocale;
    if (!locales.includes(defaultLocale)) locales.unshift(defaultLocale);
    const domains = (input.domains ?? base.domains).map((domain) =>
      this.normalizeDomainConfig(
        tenantId,
        base,
        domain,
        defaultLocale,
        locales,
      ),
    );
    this.assertDomainsGloballyUnique(
      tenantId,
      domains.map((domain) => domain.domain),
    );
    const settings: SeoSettings = {
      tenantId,
      siteName: boundedOptional(input.siteName, "siteName", 200) ?? base.siteName,
      titleSeparator:
        boundedOptional(input.titleSeparator, "titleSeparator", 10) ?? base.titleSeparator,
      defaultLocale,
      locales,
      domains,
      gate: { ...base.gate, ...(input.gateThresholds ?? {}) },
      version: base.version + (existing ? 1 : 0),
      updatedAt: Date.now(),
    };
    const ogImage = boundedOptional(input.defaultOgImageUrl, "defaultOgImageUrl", 2048);
    if (ogImage !== undefined) settings.defaultOgImageUrl = ogImage;
    else if (base.defaultOgImageUrl)
      settings.defaultOgImageUrl = base.defaultOgImageUrl;
    const handle = boundedOptional(input.twitterHandle, "twitterHandle", 100);
    if (handle !== undefined) settings.twitterHandle = handle;
    else if (base.twitterHandle) settings.twitterHandle = base.twitterHandle;
    this.store.saveSettings(settings);
    this.recordAudit(
      actorId,
      tenantId,
      "platform-seo.settings-updated",
      {
        domains: domains.map((d) => d.domain),
        defaultLocale,
        locales,
        siteName: settings.siteName,
        version: settings.version,
      },
      existing
        ? {
            domains: base.domains.map((d) => d.domain),
            defaultLocale: base.defaultLocale,
            locales: base.locales,
            siteName: base.siteName,
            version: base.version,
          }
        : undefined,
    );
    return settings;
  }

  private normalizeDomainConfig(
    tenantId: string,
    base: SeoSettings,
    input: DomainInput | SeoDomainConfig,
    defaultLocale: string,
    locales: string[],
  ): SeoDomainConfig {
    assertRecord(input, "domain");
    if (input.isPrimary !== undefined && typeof input.isPrimary !== "boolean")
      throw validation("isPrimary must be a boolean");
    if ((input as DomainInput).locales !== undefined)
      strictStringArray((input as DomainInput).locales, "locales", 20, 20);
    if ((input as DomainInput).defaultLocale !== undefined)
      assertLocale((input as DomainInput).defaultLocale, "defaultLocale");
    const host = normalizeDomain(assertNonEmptyString(input.domain, "domain"));
    if (!isValidDomain(host))
      throw validation(`"${host}" is not a valid domain name`);
    const found = base.domains.find((d) => d.domain === host);
    const config: SeoDomainConfig = {
      domain: host,
      isPrimary: input.isPrimary ?? found?.isPrimary ?? false,
      defaultLocale:
        (input as DomainInput).defaultLocale ??
        found?.defaultLocale ??
        defaultLocale,
      locales: (input as DomainInput).locales ?? found?.locales ?? locales,
      verificationStatus: found?.verificationStatus ?? "pending",
      extraDisallow: strictStringArray(
        (input as DomainInput).extraDisallow ?? found?.extraDisallow,
        "extraDisallow",
        100,
        2048,
      ).map((path) => {
        // robots.txt lines are emitted verbatim: an entry with a
        // newline would inject arbitrary directives.
        if (!isValidPublicPath(path))
          throw validation(`extraDisallow entry "${path}" is not a valid public path`);
        return path;
      }),
    };
    const gsc = boundedOptional(
      (input as DomainInput).gscProperty ?? found?.gscProperty,
      "gscProperty",
      500,
    );
    if (gsc !== undefined) config.gscProperty = gsc;
    const ga4 = boundedOptional(
      (input as DomainInput).ga4PropertyId ?? found?.ga4PropertyId,
      "ga4PropertyId",
      200,
    );
    if (ga4 !== undefined) config.ga4PropertyId = ga4;
    if (found?.verifiedAt !== undefined) config.verifiedAt = found.verifiedAt;
    if (found?.verificationLastAttemptAt !== undefined)
      config.verificationLastAttemptAt = found.verificationLastAttemptAt;
    if (found?.verificationFailureReason !== undefined)
      config.verificationFailureReason = found.verificationFailureReason;
    // Verification token lifecycle: an existing hash/expiry is kept
    // as-is (reissue is explicit); a brand-new or legacy-migrated
    // tenant domain gets a fresh random token whose plaintext rides
    // along on this returned config exactly once — saveSettings
    // strips it before storage. Platform hosts are system hosts and
    // never need a tenant token.
    if (platformHostPolicy(host)) {
      config.verificationStatus = "verified";
    } else if (found?.verificationTokenHash !== undefined) {
      config.verificationTokenHash = found.verificationTokenHash;
      if (found.verificationTokenExpiresAt !== undefined)
        config.verificationTokenExpiresAt = found.verificationTokenExpiresAt;
    } else if (config.verificationStatus !== "verified") {
      const issued = this.issueVerificationToken();
      config.verificationToken = issued.token;
      config.verificationTokenHash = issued.tokenHash;
      config.verificationTokenExpiresAt = issued.expiresAt;
      config.verificationStatus = "pending";
      delete config.verifiedAt;
    }
    // Domain architecture (PSEO-23): every registered domain carries
    // its architecture role + indexation decision in the settings
    // model. For mercms.shop hosts the platform policy wins over the
    // caller's input — admin/api can never be saved as indexable.
    const policy = platformHostPolicy(host);
    config.hostRole = policy ? policy.role : "tenant";
    config.indexation = policy
      ? policy.indexable
        ? "index"
        : "noindex"
      : (found?.indexation ?? "index");
    return config;
  }

  addDomain(
    actorId: string | undefined,
    tenantId: string,
    input: DomainInput,
  ): SeoDomainConfig {
    assertRecord(input);
    const settings = this.requireSettings(tenantId);
    const host = normalizeDomain(assertNonEmptyString(input.domain, "domain"));
    if (!isValidDomain(host))
      throw validation(`"${host}" is not a valid domain name`);
    if (settings.domains.some((d) => d.domain === host))
      throw conflict(`Domain ${host} is already registered`);
    this.assertDomainsGloballyUnique(tenantId, [host]);
    const config = this.normalizeDomainConfig(
      tenantId,
      settings,
      {
        ...input,
        isPrimary: input.isPrimary ?? settings.domains.length === 0,
      },
      settings.defaultLocale,
      settings.locales,
    );
    const domains = settings.domains.map((d) => ({
      ...d,
      isPrimary: config.isPrimary ? false : d.isPrimary,
    }));
    domains.push(config);
    this.store.saveSettings({
      ...settings,
      domains,
      version: settings.version + 1,
      updatedAt: Date.now(),
    });
    this.recordAudit(actorId, tenantId, "platform-seo.domain-added", {
      domain: host,
    });
    return config;
  }

  /**
   * Verifies domain ownership by looking up the real DNS TXT
   * records of the host and matching one against the issued token's
   * hash. The caller no longer presents a token — presenting the
   * token back proved nothing. DNS failures (NXDOMAIN, SERVFAIL,
   * timeout) mean "not verified yet", never a 500: the attempt is
   * recorded, audited, and answered with a validation error the
   * operator can retry after fixing DNS. `presentedToken` is kept
   * in the signature for call-site compatibility and ignored.
   */
  async verifyDomain(
    actorId: string | undefined,
    tenantId: string,
    domain: string,
    _presentedToken?: string,
  ): Promise<SeoDomainConfig> {
    const settings = this.requireSettings(tenantId);
    const host = normalizeDomain(domain);
    const config = settings.domains.find((d) => d.domain === host);
    if (!config) throw notFound(`Domain ${host} is not registered`);
    if (platformHostPolicy(host)) {
      // System host: ownership is the platform's, nothing to prove.
      return { ...config, verificationStatus: "verified" };
    }
    if (config.verificationStatus === "verified") return config;
    const now = this.now();
    const fail = (reason: string, message: string): never => {
      this.store.saveSettings({
        ...settings,
        domains: settings.domains.map((d) =>
          d.domain === host
            ? {
                ...d,
                verificationStatus: "failed" as const,
                verificationLastAttemptAt: now,
                verificationFailureReason: reason,
              }
            : d,
        ),
        updatedAt: now,
      });
      this.recordAudit(
        actorId,
        tenantId,
        "platform-seo.domain-verification-failed",
        { domain: host, method: "dns-txt", reason },
      );
      throw validation(message);
    };
    if (
      config.verificationTokenHash === undefined ||
      config.verificationTokenExpiresAt === undefined ||
      config.verificationTokenExpiresAt <= now
    ) {
      this.store.saveSettings({
        ...settings,
        domains: settings.domains.map((d) =>
          d.domain === host
            ? {
                ...d,
                verificationStatus: "failed" as const,
                verificationLastAttemptAt: now,
                verificationFailureReason: "token-expired",
              }
            : d,
        ),
        updatedAt: now,
      });
      this.recordAudit(
        actorId,
        tenantId,
        "platform-seo.domain-verification-failed",
        { domain: host, method: "dns-txt", reason: "token-expired" },
      );
      throw new ApiError(
        "DOMAIN_VERIFICATION_EXPIRED",
        `Verification token for ${host} has expired; reissue a token and publish it as a DNS TXT record`,
        422,
      );
    }
    let records: string[][] = [];
    let dnsError: string | undefined;
    try {
      records = await this.lookupTxtRecords(host);
    } catch (error) {
      dnsError =
        error instanceof Error && error.message === "dns-timeout"
          ? "dns-timeout"
          : "dns-lookup-failed";
    }
    if (dnsError !== undefined) {
      fail(
        dnsError,
        `Ownership verification failed for ${host}: DNS TXT lookup did not succeed (${dnsError}); check the TXT record and retry`,
      );
    }
    const expected = Buffer.from(config.verificationTokenHash, "hex");
    const matched = records.some((record) => {
      const candidate = (Array.isArray(record) ? record.join("") : record)
        .trim()
        .replace(/^"|"$/g, "");
      const digest = createHash("sha256").update(candidate).digest();
      return (
        digest.length === expected.length &&
        timingSafeEqual(digest, expected)
      );
    });
    if (!matched) {
      fail(
        "txt-record-mismatch",
        `Ownership verification failed for ${host}: no DNS TXT record matches the issued verification token`,
      );
    }
    const updated: SeoDomainConfig = {
      ...config,
      verificationStatus: "verified",
      verifiedAt: now,
      verificationLastAttemptAt: now,
    };
    delete updated.verificationToken;
    // The hash stays as the proof marker: a verified tenant domain
    // without one is a legacy record that never proved ownership.
    delete updated.verificationFailureReason;
    this.store.saveSettings({
      ...settings,
      domains: settings.domains.map((d) => (d.domain === host ? updated : d)),
      updatedAt: now,
    });
    this.recordAudit(actorId, tenantId, "platform-seo.domain-verified", {
      domain: host,
      method: "dns-txt",
    });
    return updated;
  }

  /** DNS TXT lookup with a hard budget; rejects on timeout. */
  private async lookupTxtRecords(host: string): Promise<string[][]> {
    const resolver = this.options.dnsTxtResolver ?? defaultDnsTxtResolver;
    const timeoutMs = this.options.dnsTimeoutMs ?? 5_000;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        resolver(host),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error("dns-timeout")), timeoutMs);
          timer.unref?.();
        }),
      ]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  /**
   * Reissues the verification token: the previous token stops
   * working immediately, the domain returns to pending, and the new
   * plaintext token is returned exactly once for DNS publication.
   */
  reissueDomainVerificationToken(
    actorId: string | undefined,
    tenantId: string,
    domain: string,
  ): SeoDomainConfig {
    const settings = this.requireSettings(tenantId);
    const host = normalizeDomain(domain);
    const config = settings.domains.find((d) => d.domain === host);
    if (!config) throw notFound(`Domain ${host} is not registered`);
    if (platformHostPolicy(host))
      throw validation(
        `${host} is a platform host and does not need a verification token`,
      );
    const issued = this.issueVerificationToken();
    const updated: SeoDomainConfig = {
      ...config,
      verificationToken: issued.token,
      verificationTokenHash: issued.tokenHash,
      verificationTokenExpiresAt: issued.expiresAt,
      verificationStatus: "pending",
    };
    delete updated.verifiedAt;
    delete updated.verificationFailureReason;
    this.store.saveSettings({
      ...settings,
      domains: settings.domains.map((d) => (d.domain === host ? updated : d)),
      updatedAt: this.now(),
    });
    this.recordAudit(
      actorId,
      tenantId,
      "platform-seo.domain-verification-token-reissued",
      { domain: host, expiresAt: issued.expiresAt },
    );
    return updated;
  }

  primaryDomain(tenantId: string): string {
    const settings = this.requireSettings(tenantId);
    const primary =
      settings.domains.find((d) => d.isPrimary) ?? settings.domains[0];
    if (!primary)
      throw validation(
        "No domain is registered for this tenant; add a domain to the SEO settings first",
      );
    return primary.domain;
  }

  /**
   * Domain for canonical/sitemap/robots/schema output. Only two
   * kinds of host may serve as the SEO host: a platform-architecture
   * host (mercms.shop family, whose canonical policy is fixed), or
   * a tenant domain whose ownership is verified via DNS TXT. An
   * unverified tenant domain is refused outright — no fallback —
   * so a tenant can never mint canonicals for a host it has not
   * proven it controls.
   */
  verifiedSeoDomain(tenantId: string, domain?: string): string {
    if (domain) {
      const host = normalizeDomain(domain);
      if (platformHostPolicy(host)) return host;
      const config = this.domainConfig(tenantId, host);
      if (config.verificationStatus !== "verified")
        throw new ApiError(
          "DOMAIN_NOT_VERIFIED",
          `Domain ${host} is not verified; publish the verification token as a DNS TXT record and verify it before using it for canonical, sitemap or robots output`,
          403,
        );
      return config.domain;
    }
    const config = this.domainConfig(tenantId);
    if (platformHostPolicy(config.domain)) return config.domain;
    if (config.verificationStatus !== "verified")
      throw new ApiError(
        "DOMAIN_NOT_VERIFIED",
        `Domain ${config.domain} is not verified; publish the verification token as a DNS TXT record and verify it before using it for canonical, sitemap or robots output`,
        403,
      );
    return config.domain;
  }

  private seoDomain(tenantId: string, domain?: string): string {
    return this.verifiedSeoDomain(tenantId, domain);
  }

  domainConfig(tenantId: string, domain?: string): SeoDomainConfig {
    const settings = this.requireSettings(tenantId);
    const host = domain
      ? normalizeDomain(domain)
      : this.primaryDomain(tenantId);
    const config = settings.domains.find((d) => d.domain === host);
    if (!config) throw notFound(`Domain ${host} is not registered`);
    return config;
  }

  // ---------------------------------------------------------------
  // Metadata framework (PSEO-02)
  // ---------------------------------------------------------------

  listTemplates(tenantId: string): MetadataTemplate[] {
    const overrides = new Map(
      this.store
        .listTemplates(tenantId)
        .map((template) => [template.pageType, template] as const),
    );
    return SEO_PAGE_TYPES.map(
      (pageType) => overrides.get(pageType) ?? defaultTemplateFor(pageType),
    );
  }

  upsertTemplate(
    actorId: string | undefined,
    tenantId: string,
    pageType: string,
    input: {
      titleTemplate: string;
      descriptionTemplate: string;
      ogType?: string;
      robots?: MetadataTemplate["robots"];
    },
  ): MetadataTemplate {
    assertRecord(input);
    if (!isSeoPageType(pageType))
      throw validation(`pageType must be one of ${SEO_PAGE_TYPES.join(", ")}`);
    const template: MetadataTemplate = {
      pageType,
      titleTemplate: assertNonEmptyString(input.titleTemplate, "titleTemplate").slice(0, 500),
      descriptionTemplate: assertNonEmptyString(
        input.descriptionTemplate,
        "descriptionTemplate",
      ).slice(0, 1000),
      ogType: boundedOptional(input.ogType, "ogType", 50) ?? "website",
      robots: (() => {
        const robots = input.robots ?? "index,follow";
        if (!["index,follow", "noindex,follow", "noindex,nofollow"].includes(robots))
          throw validation("robots is invalid");
        return robots;
      })(),
    };
    const previous = this.store
      .listTemplates(tenantId)
      .find((entry) => entry.pageType === pageType);
    this.store.saveTemplate(tenantId, template);
    this.recordAudit(
      actorId,
      tenantId,
      "platform-seo.template-updated",
      {
        pageType,
        titleTemplateLength: template.titleTemplate.length,
        descriptionTemplateLength: template.descriptionTemplate.length,
        ogType: template.ogType,
        robots: template.robots,
      },
      previous
        ? {
            pageType,
            titleTemplateLength: previous.titleTemplate.length,
            descriptionTemplateLength: previous.descriptionTemplate.length,
            ogType: previous.ogType,
            robots: previous.robots,
          }
        : undefined,
    );
    return template;
  }

  resolveMetadataFor(
    tenantId: string,
    input: {
      pageType: string;
      path: string;
      domain?: string;
      locale?: string;
      entityType?: string;
      entityId?: string;
      vars?: Record<string, string>;
    },
  ): ResolvedMetadata {
    assertRecord(input);
    if (input.locale !== undefined) assertLocale(input.locale);
    if (Boolean(input.entityType) !== Boolean(input.entityId))
      throw validation("entityType and entityId must be provided together");
    if (input.vars !== undefined) stringRecord(input.vars, "vars");
    const settings = this.requireSettings(tenantId);
    if (!isSeoPageType(input.pageType))
      throw validation(`pageType must be one of ${SEO_PAGE_TYPES.join(", ")}`);
    const path = assertPath(input.path);
    // Canonical/OG/hreflang may only point at a domain registered
    // for this tenant — never at a caller-supplied foreign host.
    const domain = this.seoDomain(tenantId, input.domain);
    let entity: EntitySeoData | undefined;
    if (input.entityType && input.entityId) {
      entity =
        this.store.findEntity(tenantId, input.entityType, input.entityId) ??
        this.productFallback(tenantId, input.entityType, input.entityId);
      if (!entity)
        throw notFound(
          `Entity ${input.entityType}/${input.entityId} is not registered for SEO`,
        );
    }
    const template =
      this.store.getTemplate(tenantId, input.pageType) ??
      defaultTemplateFor(input.pageType);
    const metadata = resolveMetadata({
      settings,
      template,
      domain,
      pageType: input.pageType,
      path: entity?.path ?? path,
      locale: input.locale,
      entity,
      vars: input.vars,
    });
    if (metadata.title.trim() === "")
      throw validation(
        `Metadata for ${path} resolves an empty title; the SEO gate blocks pages without a title`,
      );
    return metadata;
  }

  /**
   * Product entities resolve through product-seo's public surface
   * when no explicit projection was registered — owning-module
   * service only, never its store.
   */
  private productFallback(
    tenantId: string,
    entityType: string,
    entityId: string,
  ): EntitySeoData | undefined {
    if (entityType !== "product" || !this.productSeo) return undefined;
    const products = this.productSeo.listPublishedProducts(
      tenantId,
      {},
      { page: 1, pageSize: 100 },
    );
    const product = products.items.find(
      (item) => item.id === entityId || item.catalogProductId === entityId,
    );
    if (!product) return undefined;
    const now = Date.now();
    const entity: EntitySeoData = {
      id: `product-fallback-${product.id}`,
      tenantId,
      module: "product-seo",
      entityType: "product",
      entityId: product.id,
      pageType: "product",
      path: `/products/${product.slug}`,
      title: product.seoTitle ?? product.name,
      images: product.images.map((image) => ({
        url: image.url,
        alt: image.alt,
      })),
      vars: {
        name: product.name,
        brand: product.brand ?? "",
        category: product.categoryIds[0] ?? "",
        price: `${product.price.amount} ${product.price.currency}`,
      },
      schemaFields: {},
      localePaths: {},
      linksTo: [],
      indexable: product.status === "published",
      createdAt: now,
      updatedAt: now,
    };
    const description = product.seoDescription ?? product.description;
    if (description !== undefined) entity.description = description;
    if (product.images[0]) entity.imageUrl = product.images[0].url;
    return entity;
  }

  // ---------------------------------------------------------------
  // Entity projections (PSEO-NC02 feed)
  // ---------------------------------------------------------------

  registerEntity(
    actorId: string | undefined,
    tenantId: string,
    input: {
      entityType: string;
      entityId: string;
      module: string;
      pageType: string;
      path: string;
      title?: string;
      description?: string;
      imageUrl?: string;
      indexable?: boolean;
      localePaths?: Record<string, string>;
      images?: { url: string; alt?: string }[];
      linksTo?: string[];
      schemaFields?: Record<string, unknown>;
      vars?: Record<string, string>;
    },
  ): EntitySeoData {
    assertRecord(input);
    if (!isSeoPageType(input.pageType))
      throw validation(`pageType must be one of ${SEO_PAGE_TYPES.join(", ")}`);
    const path = assertPath(input.path);
    const pathOwner = this.store.findEntityByPath(tenantId, path);
    if (
      pathOwner &&
      (pathOwner.entityType !== input.entityType ||
        pathOwner.entityId !== input.entityId)
    )
      throw conflict(
        `Path ${path} already belongs to ${pathOwner.entityType}/${pathOwner.entityId}`,
      );
    const clash = this.store.findSlug(tenantId, path);
    if (clash && clash.status === "gone")
      throw conflict(`Path ${path} is marked gone (410) in the slug registry`);
    if (
      clash &&
      (clash.entityType !== input.entityType ||
        clash.entityId !== input.entityId)
    )
      throw conflict(
        `Path ${path} already belongs to ${clash.entityType}/${clash.entityId}`,
      );
    const localePaths: Record<string, string> = {};
    for (const [locale, variantPath] of Object.entries(
      stringRecord(input.localePaths, "localePaths"),
    )) {
      localePaths[assertLocale(locale)] = assertPath(
        variantPath,
        `localePaths.${locale}`,
      );
    }
    const now = Date.now();
    const entity: EntitySeoData = {
      id: nextId("seo-entity"),
      tenantId,
      module: assertNonEmptyString(input.module, "module").slice(0, 100),
      entityType: assertNonEmptyString(input.entityType, "entityType").slice(0, 100),
      entityId: assertNonEmptyString(input.entityId, "entityId").slice(0, 200),
      pageType: input.pageType,
      path,
      images: (() => {
        if (input.images !== undefined && (!Array.isArray(input.images) || input.images.length > 100))
          throw validation("images must be an array of at most 100 images");
        return (input.images ?? []).map((image) => {
          assertRecord(image, "images[]");
          return {
            url: assertNonEmptyString(image.url, "image.url").slice(0, 2048),
            alt: boundedOptional(image.alt, "image.alt", 500),
          };
        });
      })(),
      vars: stringRecord(input.vars, "vars"),
      schemaFields: unknownRecord(input.schemaFields, "schemaFields"),
      localePaths,
      linksTo: [
        ...new Set(
          strictStringArray(input.linksTo, "linksTo", 500, 2048).map((p) =>
            assertPath(p, "linksTo"),
          ),
        ),
      ],
      indexable: (() => {
        if (input.indexable !== undefined && typeof input.indexable !== "boolean")
          throw validation("indexable must be a boolean");
        return input.indexable ?? true;
      })(),
      createdAt: now,
      updatedAt: now,
    };
    const title = boundedOptional(input.title, "title", 500);
    if (title !== undefined) entity.title = title;
    const description = boundedOptional(input.description, "description", 2000);
    if (description !== undefined) entity.description = description;
    const imageUrl = boundedOptional(input.imageUrl, "imageUrl", 2048);
    if (imageUrl !== undefined) entity.imageUrl = imageUrl;
    const stored = this.store.upsertEntity(entity);
    this.recordAudit(actorId, tenantId, "platform-seo.entity-registered", {
      entityType: stored.entityType,
      entityId: stored.entityId,
      path: stored.path,
    });
    return stored;
  }

  listEntities(
    tenantId: string,
    input: PageQueryInput & { module?: string; q?: string },
  ): PaginatedResult<EntitySeoData> {
    const filtered = this.store
      .listEntities(tenantId)
      .filter((entity) => !input.module || entity.module === input.module)
      .filter((entity) =>
        matchesQuery(
          [entity.path, entity.title, entity.entityType, entity.entityId, entity.module],
          input.q,
        ),
      );
    return pageOf(newestFirst(filtered), input);
  }

  // ---------------------------------------------------------------
  // Slugs + redirects (PSEO-03/04)
  // ---------------------------------------------------------------

  registerSlug(
    actorId: string | undefined,
    tenantId: string,
    input: {
      slug: string;
      entityType: string;
      entityId: string;
      module: string;
    },
  ): SlugRecord {
    assertRecord(input);
    const path = `/${assertSlugSegment(input.slug)}`;
    const redirect = this.store.findRedirectBySource(tenantId, path);
    if (redirect)
      throw conflict(
        `Path ${path} is already a redirect source (${redirect.statusCode} -> ${redirect.toPath})`,
      );
    const entity = this.store.findEntityByPath(tenantId, path);
    if (
      entity &&
      (entity.entityType !== input.entityType ||
        entity.entityId !== input.entityId)
    )
      throw conflict(
        `Path ${path} already belongs to ${entity.entityType}/${entity.entityId}`,
      );
    const existing = this.store.findSlug(tenantId, path);
    if (
      existing &&
      existing.status === "active" &&
      (existing.entityType !== input.entityType ||
        existing.entityId !== input.entityId)
    )
      throw conflict(
        `Slug ${path} is already taken by ${existing.entityType}/${existing.entityId}`,
      );
    const now = Date.now();
    const record: SlugRecord = {
      id: existing?.id ?? nextId("seo-slug"),
      tenantId,
      path,
      entityType: assertNonEmptyString(input.entityType, "entityType").slice(0, 100),
      entityId: assertNonEmptyString(input.entityId, "entityId").slice(0, 200),
      module: assertNonEmptyString(input.module, "module").slice(0, 100),
      status: "active",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.store.insertSlug(record);
    this.recordAudit(actorId, tenantId, "platform-seo.slug-registered", {
      path,
      entityType: record.entityType,
      entityId: record.entityId,
    });
    return record;
  }

  markSlugGone(
    actorId: string | undefined,
    tenantId: string,
    path: string,
  ): SlugRecord {
    const record = this.store.findSlug(tenantId, assertPath(path));
    if (!record) throw notFound(`Slug ${path} is not registered`);
    const updated: SlugRecord = {
      ...record,
      status: "gone",
      updatedAt: Date.now(),
    };
    this.store.updateSlug(updated);
    this.recordAudit(
      actorId,
      tenantId,
      "platform-seo.slug-gone",
      { path, status: updated.status, entityType: record.entityType, entityId: record.entityId },
      { path, status: record.status, entityType: record.entityType, entityId: record.entityId },
    );
    return updated;
  }

  listSlugs(
    tenantId: string,
    input: PageQueryInput & { q?: string; status?: string },
  ): PaginatedResult<SlugRecord> {
    if (input.status !== undefined && !["active", "gone"].includes(input.status))
      throw validation("status is invalid");
    const filtered = this.store
      .listSlugs(tenantId)
      .filter((slug) => !input.status || slug.status === input.status)
      .filter((slug) =>
        matchesQuery([slug.path, slug.entityType, slug.entityId, slug.module], input.q),
      );
    return pageOf(newestFirst(filtered), input);
  }

  registerRedirect(
    actorId: string | undefined,
    tenantId: string,
    input: {
      fromPath: string;
      toPath: string;
      statusCode?: 301 | 410;
      module?: string;
    },
  ): RedirectRule {
    assertRecord(input);
    const fromPath = assertPath(input.fromPath, "fromPath");
    const statusCode = input.statusCode ?? 301;
    if (statusCode !== 301 && statusCode !== 410)
      throw validation("statusCode must be 301 or 410");
    const toPath =
      statusCode === 410 ? fromPath : assertPath(input.toPath, "toPath");
    const slug = this.store.findSlug(tenantId, fromPath);
    if (slug && slug.status === "active")
      throw conflict(
        `Path ${fromPath} is a live slug; retire the slug before redirecting it`,
      );
    if (
      this.store
        .listEntities(tenantId)
        .some((entity) => entity.path === fromPath && entity.indexable)
    )
      throw conflict(
        `Path ${fromPath} is a live SEO entity; retire the entity before redirecting it`,
      );
    if (this.store.findRedirectBySource(tenantId, fromPath))
      throw conflict(`A redirect from ${fromPath} already exists`);
    const problem = analyseRedirect(this.store.listRedirects(tenantId), {
      fromPath,
      toPath,
      statusCode,
    });
    if (problem)
      throw validation(
        `Redirect rejected (${problem.kind}): ${problem.detail}`,
      );
    const now = Date.now();
    const rule: RedirectRule = {
      id: nextId("seo-redirect"),
      tenantId,
      fromPath,
      toPath,
      statusCode,
      createdAt: now,
      updatedAt: now,
    };
    const module = boundedOptional(input.module, "module", 100);
    if (module !== undefined) rule.module = module;
    this.store.insertRedirect(rule);
    this.outbox.append({
      type: "platform-seo.redirect-registered",
      tenantId,
      correlationId: createCorrelationId(),
      payload: {
        redirectId: rule.id,
        fromPath: rule.fromPath,
        toPath: rule.toPath,
        statusCode: rule.statusCode,
      },
    });
    this.recordAudit(actorId, tenantId, "platform-seo.redirect-registered", {
      fromPath,
      toPath,
      statusCode,
    });
    return rule;
  }

  deleteRedirect(
    actorId: string | undefined,
    tenantId: string,
    redirectId: string,
  ): { deleted: true } {
    const rule = this.store
      .listRedirects(tenantId)
      .find((entry) => entry.id === redirectId);
    if (!rule || !this.store.deleteRedirect(tenantId, redirectId))
      throw notFound(`Redirect ${redirectId} does not exist`);
    this.recordAudit(
      actorId,
      tenantId,
      "platform-seo.redirect-deleted",
      { redirectId, deleted: true },
      {
        redirectId,
        fromPath: rule.fromPath,
        toPath: rule.toPath,
        statusCode: rule.statusCode,
      },
    );
    return { deleted: true };
  }

  listRedirects(
    tenantId: string,
    input: PageQueryInput & { q?: string },
  ): PaginatedResult<RedirectRule> {
    const filtered = this.store
      .listRedirects(tenantId)
      .filter((rule) => matchesQuery([rule.fromPath, rule.toPath, rule.module], input.q));
    return pageOf(newestFirst(filtered), input);
  }

  resolvePath(
    tenantId: string,
    path: string,
  ): { path: string; action: string; statusCode: number; location?: string } {
    const clean = assertPath(path);
    const slug = this.store.findSlug(tenantId, clean);
    const decision = decidePath({
      path: clean,
      slugStatus: slug?.status,
      redirects: this.store.listRedirects(tenantId),
    });
    if (
      decision.statusCode === 404 &&
      this.store.listEntities(tenantId).some((entity) => entity.path === clean)
    ) {
      return { path: clean, action: "serve", statusCode: 200 };
    }
    return {
      path: clean,
      action: decision.action,
      statusCode: decision.statusCode,
      ...(decision.location ? { location: decision.location } : {}),
    };
  }

  // Rendering rules (PSEO-03): how a public page must be served.
  renderingRules(tenantId: string): {
    rules: { key: string; description: string }[];
    pageTypes: readonly SeoPageType[];
  } {
    this.requireSettings(tenantId);
    return {
      rules: [
        {
          key: "prerender-bots",
          description:
            "Crawler user agents (Googlebot, Bingbot, social crawlers) receive the prerendered HTML snapshot; browsers receive the SSR shell — content and metadata are identical in both.",
        },
        {
          key: "status-codes",
          description:
            "Active slug -> 200; registered redirect -> 301 to the final URL; retired slug or 410 rule -> 410 Gone; unknown path -> 404. Soft-404s are forbidden.",
        },
        {
          key: "canonical",
          description:
            "Every indexable page emits exactly one canonical URL on its primary domain; parameterized duplicates canonicalize to the registered slug.",
        },
        {
          key: "metadata-required",
          description:
            "A page that resolves no title is blocked by the SEO gate instead of shipping without metadata.",
        },
      ],
      pageTypes: SEO_PAGE_TYPES,
    };
  }

  evaluateRendering(
    tenantId: string,
    input: { path: string; userAgent?: string },
  ): {
    path: string;
    statusCode: number;
    action: string;
    location?: string;
    prerender: boolean;
  } {
    assertRecord(input);
    const decision = this.resolvePath(tenantId, input.path);
    const ua = (typeof input?.userAgent === "string" ? input.userAgent : "").toLowerCase();
    const isBot =
      ua.includes("googlebot") ||
      ua.includes("bingbot") ||
      ua.includes("facebookexternalhit") ||
      ua.includes("twitterbot") ||
      ua.includes("zalo");
    return {
      path: decision.path,
      statusCode: decision.statusCode,
      action: decision.action,
      ...(decision.location ? { location: decision.location } : {}),
      prerender: isBot && decision.statusCode === 200,
    };
  }

  // ---------------------------------------------------------------
  // Domain architecture (PSEO-23)
  // ---------------------------------------------------------------

  /**
   * The indexation policy the domain architecture assigns to one
   * host: platform policy for mercms.shop hosts (apex/docs indexable;
   * admin/api/www and unlisted subdomains fail closed), the tenant
   * policy for custom domains. The sitemap, robots and metadata
   * surfaces of this service all enforce the same table.
   */
  describeHostPolicy(domain: string): HostIndexationPolicy {
    return effectiveHostPolicy(domain);
  }

  // ---------------------------------------------------------------
  // Sitemaps + robots (PSEO-05/09)
  // ---------------------------------------------------------------

  registerSitemapProvider(
    actorId: string | undefined,
    tenantId: string,
    input: {
      module: string;
      type: string;
      urls: {
        path: string;
        lastmod?: number;
        images?: { url: string; title?: string }[];
      }[];
    },
  ): SitemapProviderRegistration {
    assertRecord(input);
    if (!Array.isArray(input.urls) || input.urls.length > 10000)
      throw validation("urls must be an array of at most 10000 URLs");
    const provider: SitemapProviderRegistration = {
      id: nextId("seo-provider"),
      tenantId,
      module: assertNonEmptyString(input.module, "module").slice(0, 100),
      type: assertNonEmptyString(input.type, "type").toLowerCase().slice(0, 100),
      urls: input.urls.map((url) => {
        assertRecord(url, "urls[]");
        if (
          url.lastmod !== undefined &&
          (typeof url.lastmod !== "number" || !Number.isFinite(url.lastmod) || url.lastmod < 0)
        )
          throw validation("urls[].lastmod must be a non-negative number");
        if (url.images !== undefined && (!Array.isArray(url.images) || url.images.length > 100))
          throw validation("urls[].images must be an array");
        return {
          path: assertPath(url.path),
          lastmod: url.lastmod,
          images: url.images?.map((image) => {
            assertRecord(image, "urls[].images[]");
            return {
              url: assertNonEmptyString(image.url, "image.url").slice(0, 2048),
              title: boundedOptional(image.title, "image.title", 500),
            };
          }),
        };
      }),
      registeredAt: Date.now(),
    };
    this.store.saveProvider(provider);
    this.recordAudit(
      actorId,
      tenantId,
      "platform-seo.sitemap-provider-registered",
      {
        module: provider.module,
        type: provider.type,
        urls: provider.urls.length,
      },
    );
    return provider;
  }

  listSitemapProviders(tenantId: string): {
    providers: SitemapProviderRegistration[];
    totalUrls: number;
  } {
    const providers = newestFirst(this.store.listProviders(tenantId));
    return {
      providers,
      totalUrls: providers.reduce((sum, p) => sum + p.urls.length, 0),
    };
  }

  sitemapIndex(tenantId: string, domain?: string): GeneratedSitemapIndex {
    const host = this.seoDomain(tenantId, domain);
    return generateSitemapIndex({
      domain: host,
      providers: this.store.listProviders(tenantId),
    });
  }

  robotsTxt(tenantId: string, domain?: string): string {
    if (domain && platformHostPolicy(normalizeDomain(domain))) {
      const host = normalizeDomain(domain);
      const settings = this.store.getSettings(tenantId);
      const config = settings?.domains.find((d) => d.domain === host);
      return generateRobotsTxt({ domain: host, domainConfig: config });
    }
    const host = this.verifiedSeoDomain(tenantId, domain);
    const config = this.domainConfig(tenantId, host);
    return generateRobotsTxt({
      domain: config.domain,
      domainConfig: config,
    });
  }

  // ---------------------------------------------------------------
  // JSON-LD registry (PSEO-06/08)
  // ---------------------------------------------------------------

  listSchemaRegistry(tenantId: string): JsonLdTemplate[] {
    const merged = new Map<string, JsonLdTemplate>();
    for (const template of DEFAULT_SCHEMA_REGISTRY)
      merged.set(template.entityType, template);
    for (const template of this.store.listSchemaTemplates(tenantId))
      merged.set(template.entityType, template);
    return [...merged.values()].sort((a, b) =>
      a.entityType.localeCompare(b.entityType),
    );
  }

  registerSchemaTemplate(
    actorId: string | undefined,
    tenantId: string,
    input: {
      entityType: string;
      schemaType: string;
      requiredFields: string[];
    },
  ): JsonLdTemplate {
    assertRecord(input);
    const template: JsonLdTemplate = {
      entityType: assertNonEmptyString(input.entityType, "entityType").slice(0, 100),
      schemaType: assertNonEmptyString(input.schemaType, "schemaType").slice(0, 100),
      requiredFields: strictStringArray(input.requiredFields, "requiredFields", 100, 100),
    };
    if (template.requiredFields.length === 0)
      throw validation(
        "requiredFields must name at least one required schema field",
      );
    this.store.saveSchemaTemplate(tenantId, template);
    this.recordAudit(
      actorId,
      tenantId,
      "platform-seo.schema-template-registered",
      { entityType: template.entityType, schemaType: template.schemaType },
    );
    return template;
  }

  schemaTemplateFor(tenantId: string, entityType: string): JsonLdTemplate {
    const template = this.listSchemaRegistry(tenantId).find(
      (entry) => entry.entityType === entityType,
    );
    if (!template)
      throw notFound(
        `No JSON-LD registry entry for entity type "${entityType}"`,
      );
    return template;
  }

  validateSchema(
    tenantId: string,
    entityType: string,
    jsonLd: JsonLdObject,
  ): JsonLdValidationResult & { entityType: string } {
    assertNonEmptyString(entityType, "entityType");
    assertRecord(jsonLd, "jsonLd");
    const template = this.schemaTemplateFor(tenantId, entityType);
    const result = validateJsonLd(template, jsonLd);
    return { entityType, ...result };
  }

  renderSchema(
    tenantId: string,
    input: { entityType: string; entityId: string; domain?: string },
  ): {
    entityType: string;
    jsonLd: JsonLdObject;
    validation: JsonLdValidationResult;
  } {
    assertRecord(input);
    assertNonEmptyString(input.entityType, "entityType");
    assertNonEmptyString(input.entityId, "entityId");
    const settings = this.requireSettings(tenantId);
    const domain = this.seoDomain(tenantId, input.domain);
    const entityType = input.entityType;
    let jsonLd: JsonLdObject;
    if (entityType === "organization") {
      jsonLd = buildOrganizationJsonLd(settings, domain);
    } else if (entityType === "website") {
      jsonLd = buildWebSiteJsonLd(settings, domain);
    } else if (entityType === "store") {
      const local = this.store.getLocalBusiness(tenantId);
      if (!local)
        throw notFound(
          "No local business profile is configured for this tenant",
        );
      jsonLd = buildLocalBusinessJsonLd(local);
    } else if (entityType === "breadcrumb") {
      const target = this.store
        .listEntities(tenantId)
        .find((entry) => entry.entityId === input.entityId);
      if (!target)
        throw notFound(`Entity ${input.entityId} is not registered for SEO`);
      const crumb = entityDataForBreadcrumb(target);
      jsonLd = buildBreadcrumbJsonLd({ domain, ...crumb });
    } else {
      const template = this.schemaTemplateFor(tenantId, entityType);
      const entity = this.store.findEntity(
        tenantId,
        entityType,
        input.entityId,
      );
      if (!entity)
        throw notFound(
          `Entity ${entityType}/${input.entityId} is not registered for SEO`,
        );
      jsonLd = buildGenericJsonLd(template, entity.schemaFields);
    }
    const template = this.schemaTemplateFor(tenantId, entityType);
    const result = validateJsonLd(template, jsonLd);
    if (!result.valid)
      throw new ApiError(
        "SCHEMA_INVALID",
        `JSON-LD for ${entityType}/${input.entityId} fails validation: ${result.errors
          .map((error) => error.message)
          .join("; ")}`,
        422,
        { errors: result.errors },
      );
    return { entityType, jsonLd, validation: result };
  }

  // ---------------------------------------------------------------
  // Local SEO (PSEO-08)
  // ---------------------------------------------------------------

  getLocalBusiness(tenantId: string): LocalBusinessConfig {
    const config = this.store.getLocalBusiness(tenantId);
    if (!config)
      throw notFound("No local business profile is configured for this tenant");
    return config;
  }

  upsertLocalBusiness(
    actorId: string | undefined,
    tenantId: string,
    input: {
      name: string;
      branchEntityId?: string;
      address: {
        street: string;
        locality: string;
        region?: string;
        postalCode?: string;
        country: string;
      };
      geo?: { latitude: number; longitude: number };
      phone?: string;
      openingHours?: string[];
      sameAs?: string[];
    },
  ): LocalBusinessConfig {
    assertRecord(input);
    assertRecord(input.address, "address");
    const config: LocalBusinessConfig = {
      tenantId,
      name: assertNonEmptyString(input.name, "name").slice(0, 200),
      address: {
        street: assertNonEmptyString(input.address?.street, "address.street"),
        locality: assertNonEmptyString(
          input.address?.locality,
          "address.locality",
        ),
        country: assertNonEmptyString(
          input.address?.country,
          "address.country",
        ).toUpperCase(),
      },
      openingHours: strictStringArray(input.openingHours, "openingHours", 100, 100),
      sameAs: strictStringArray(input.sameAs, "sameAs", 100, 2048),
      updatedAt: Date.now(),
    };
    const branch = optionalString(input.branchEntityId);
    if (branch !== undefined) config.branchEntityId = branch;
    const region = optionalString(input.address?.region);
    if (region !== undefined) config.address.region = region;
    const postal = optionalString(input.address?.postalCode);
    if (postal !== undefined) config.address.postalCode = postal;
    if (input.geo) {
      if (
        typeof input.geo.latitude !== "number" ||
        typeof input.geo.longitude !== "number" ||
        !Number.isFinite(input.geo.latitude) ||
        !Number.isFinite(input.geo.longitude) ||
        input.geo.latitude < -90 ||
        input.geo.latitude > 90 ||
        input.geo.longitude < -180 ||
        input.geo.longitude > 180
      )
        throw validation("geo must be a valid latitude/longitude pair");
      config.geo = {
        latitude: input.geo.latitude,
        longitude: input.geo.longitude,
      };
    }
    const phone = boundedOptional(input.phone, "phone", 50);
    if (phone !== undefined) config.phone = phone;
    this.store.saveLocalBusiness(config);
    this.recordAudit(actorId, tenantId, "platform-seo.local-business-updated", {
      name: config.name,
    });
    return config;
  }

  // ---------------------------------------------------------------
  // Core Web Vitals (PSEO-11)
  // ---------------------------------------------------------------

  listCwvBudgets(tenantId: string): CwvBudget[] {
    const overrides = new Map(
      this.store
        .listCwvBudgets(tenantId)
        .map((budget) => [budget.pageType, budget] as const),
    );
    return SEO_PAGE_TYPES.map(
      (pageType) => overrides.get(pageType) ?? defaultCwvBudget(pageType),
    );
  }

  upsertCwvBudget(
    actorId: string | undefined,
    tenantId: string,
    pageType: string,
    input: { lcpMs?: number; inpMs?: number; cls?: number },
  ): CwvBudget {
    assertRecord(input);
    if (!isSeoPageType(pageType))
      throw validation(`pageType must be one of ${SEO_PAGE_TYPES.join(", ")}`);
    const current =
      this.listCwvBudgets(tenantId).find(
        (budget) => budget.pageType === pageType,
      ) ?? defaultCwvBudget(pageType);
    const budget: CwvBudget = {
      pageType,
      lcpMs: positiveNumber(input.lcpMs, current.lcpMs, "lcpMs"),
      inpMs: positiveNumber(input.inpMs, current.inpMs, "inpMs"),
      cls: positiveNumber(input.cls, current.cls, "cls"),
    };
    this.store.saveCwvBudget(tenantId, budget);
    this.recordAudit(actorId, tenantId, "platform-seo.cwv-budget-updated", {
      pageType,
    });
    return budget;
  }

  recordCwvMeasurement(
    tenantId: string,
    input: {
      path: string;
      pageType: string;
      lcpMs: number;
      inpMs: number;
      cls: number;
      measuredAt?: number;
    },
  ): CwvMeasurement & { breaches: string[]; status: "pass" | "breach" } {
    assertRecord(input);
    if (!isSeoPageType(input.pageType))
      throw validation(`pageType must be one of ${SEO_PAGE_TYPES.join(", ")}`);
    const budget =
      this.listCwvBudgets(tenantId).find(
        (entry) => entry.pageType === input.pageType,
      ) ?? defaultCwvBudget(input.pageType);
    const measurement: CwvMeasurement = {
      id: nextId("seo-cwv"),
      tenantId,
      pageType: input.pageType,
      path: assertPath(input.path),
      lcpMs: positiveNumber(input.lcpMs, 0, "lcpMs"),
      inpMs: positiveNumber(input.inpMs, 0, "inpMs"),
      cls: positiveNumber(input.cls, 0, "cls"),
      measuredAt: (() => {
        const measuredAt = input.measuredAt ?? Date.now();
        if (!Number.isInteger(measuredAt) || measuredAt < 0 || measuredAt > Date.now() + 86_400_000)
          throw validation("measuredAt must be a valid epoch timestamp");
        return measuredAt;
      })(),
    };
    const breaches = evaluateCwvMeasurement(budget, measurement);
    this.store.insertCwvMeasurement(measurement);
    return {
      ...measurement,
      breaches,
      status: breaches.length > 0 ? "breach" : "pass",
    };
  }

  listCwvBreaches(tenantId: string): {
    breaches: {
      measurementId: string;
      path: string;
      pageType: string;
      detail: string;
      measuredAt: number;
    }[];
  } {
    const budgets = new Map(
      this.listCwvBudgets(tenantId).map(
        (budget) => [budget.pageType, budget] as const,
      ),
    );
    const breaches: {
      measurementId: string;
      path: string;
      pageType: string;
      detail: string;
      measuredAt: number;
    }[] = [];
    for (const measurement of this.store.listCwvMeasurements(tenantId)) {
      const budget = budgets.get(measurement.pageType as SeoPageType);
      if (!budget) continue;
      for (const detail of evaluateCwvMeasurement(budget, measurement)) {
        breaches.push({
          measurementId: measurement.id,
          path: measurement.path,
          pageType: measurement.pageType,
          detail,
          measuredAt: measurement.measuredAt,
        });
      }
    }
    return { breaches };
  }

  // ---------------------------------------------------------------
  // Internal linking (PSEO-12)
  // ---------------------------------------------------------------

  linkSuggestions(
    tenantId: string,
    targetPath: string,
    limit?: number,
  ): { targetPath: string; suggestions: LinkSuggestion[] } {
    if (
      limit !== undefined &&
      (!Number.isInteger(limit) || limit < 1 || limit > 200)
    )
      throw validation("limit must be an integer between 1 and 200");
    const entities = this.store.listEntities(tenantId);
    const clean = assertPath(targetPath, "targetPath");
    if (!entities.some((entity) => entity.path === clean))
      throw notFound(`Page ${clean} is not a registered SEO entity`);
    return {
      targetPath: clean,
      suggestions: suggestLinks({ entities, targetPath: clean, limit }),
    };
  }

  linkGraph(tenantId: string) {
    return buildLinkGraph(this.store.listEntities(tenantId));
  }

  // ---------------------------------------------------------------
  // Crawl + indexation (PSEO-13)
  // ---------------------------------------------------------------

  registerUrls(
    actorId: string | undefined,
    tenantId: string,
    input: { urls: { path: string; module?: string }[] },
  ): { registered: number } {
    const existingByPath = new Map(
      this.store
        .listUrlRecords(tenantId)
        .map((record) => [record.path, record] as const),
    );
    if (!Array.isArray(input?.urls) || input.urls.length > 10000)
      throw validation("urls must be an array of at most 10000 { path, module? } entries");
    let registered = 0;
    for (const entry of input.urls) {
      assertRecord(entry, "urls[]");
      const path = assertPath(entry.path);
      const record: UrlIndexRecord = existingByPath.get(path) ?? {
        id: nextId("seo-url"),
        tenantId,
        path,
        statusCode: null,
        indexStatus: "unknown",
        botHits: 0,
        issues: [],
      };
      const module = boundedOptional(entry.module, "module", 100);
      if (module !== undefined) record.module = module;
      this.store.upsertUrlRecord(record);
      registered += 1;
    }
    this.recordAudit(actorId, tenantId, "platform-seo.urls-registered", {
      registered,
    });
    return { registered };
  }

  listUrlRecords(
    tenantId: string,
    input: PageQueryInput & { indexStatus?: string; q?: string },
  ): PaginatedResult<UrlIndexRecord> {
    if (
      input.indexStatus !== undefined &&
      !["unknown", "indexed", "not-indexed", "error"].includes(input.indexStatus)
    )
      throw validation("status is invalid");
    const filtered = this.store
      .listUrlRecords(tenantId)
      .filter((record) => !input.indexStatus || record.indexStatus === input.indexStatus)
      .filter((record) => matchesQuery([record.path, record.module], input.q))
      .sort(
        (a, b) =>
          (b.lastCrawledAt ?? 0) - (a.lastCrawledAt ?? 0) ||
          a.path.localeCompare(b.path),
      );
    return pageOf(filtered, input);
  }

  /**
   * Simulated re-crawl through the provider seam: for every
   * registered URL the crawler re-resolves the path decision,
   * compares the content hash with the previous observation and
   * updates the index status and issue flags (PSEO-13).
   */
  runCrawl(
    actorId: string | undefined,
    tenantId: string,
  ): {
    crawled: number;
    changed: number;
    errors: number;
    records: UrlIndexRecord[];
  } {
    const now = Date.now();
    const entities = new Map(
      this.store
        .listEntities(tenantId)
        .map((entity) => [entity.path, entity] as const),
    );
    let changed = 0;
    let errors = 0;
    const records: UrlIndexRecord[] = [];
    for (const record of this.store.listUrlRecords(tenantId)) {
      const decision = this.resolvePath(tenantId, record.path);
      const visit = this.searchProvider.crawlVisit({
        url: record.path,
        at: now,
      });
      const entity = entities.get(record.path);
      const issues: string[] = [];
      let indexStatus: UrlIndexRecord["indexStatus"];
      if (decision.statusCode >= 400) {
        indexStatus = "error";
        issues.push("http-error");
        errors += 1;
      } else if (decision.statusCode === 301) {
        indexStatus = "not-indexed";
        issues.push("redirect");
      } else if (entity && !entity.indexable) {
        indexStatus = "not-indexed";
        issues.push("noindex");
      } else {
        indexStatus = "indexed";
      }
      const updated: UrlIndexRecord = {
        ...record,
        statusCode: decision.statusCode,
        indexStatus,
        lastCrawledAt: now,
        botHits: record.botHits + visit.botHits,
        issues,
      };
      if (entity) {
        const hash = contentHashOf(entity);
        if (record.contentHash !== undefined && record.contentHash !== hash) {
          changed += 1;
          updated.issues = [...issues, "content-changed"];
        }
        updated.contentHash = hash;
        updated.wordCount = wordCountOf(entity.description);
        if (
          entity.indexable &&
          updated.wordCount > 0 &&
          updated.wordCount < 30 &&
          !updated.issues.includes("thin-content")
        )
          updated.issues = [...updated.issues, "thin-content"];
      }
      this.store.upsertUrlRecord(updated);
      records.push(updated);
    }
    this.recordAudit(actorId, tenantId, "platform-seo.crawl-run", {
      crawled: records.length,
      changed,
      errors,
    });
    return { crawled: records.length, changed, errors, records };
  }

  // ---------------------------------------------------------------
  // Search Console + GA4 (PSEO-14)
  // ---------------------------------------------------------------

  searchConsoleStatus(tenantId: string): {
    domains: {
      domain: string;
      verified: boolean;
      property: string;
      ga4PropertyId?: string;
    }[];
    note: string;
  } {
    const settings = this.requireSettings(tenantId);
    return {
      domains: settings.domains.map((domain) => ({
        domain: domain.domain,
        verified: domain.verificationStatus === "verified",
        property: domain.gscProperty ?? `https://${domain.domain}`,
        ...(domain.ga4PropertyId
          ? { ga4PropertyId: domain.ga4PropertyId }
          : {}),
      })),
      note: "Metrics flow through the SearchProvider adapter seam; the OAuth-backed Google client is wired by the pilot (PSEO-NC05). Mock data is deterministic and never presented as real Search Console data.",
    };
  }

  syncSearchMetrics(
    actorId: string | undefined,
    tenantId: string,
    input: { domain: string; fromDate: string; toDate: string },
  ): { synced: number; domain: string } {
    assertRecord(input);
    const fromDate = assertIsoDate(input.fromDate, "fromDate");
    const toDate = assertIsoDate(input.toDate, "toDate");
    if (fromDate > toDate) throw validation("fromDate must be on or before toDate");
    const settings = this.requireSettings(tenantId);
    const host = normalizeDomain(input.domain);
    const domain = settings.domains.find((d) => d.domain === host);
    if (!domain) throw notFound(`Domain ${host} is not registered`);
    if (domain.verificationStatus !== "verified")
      throw validation(
        `Domain ${host} is not verified; complete ownership verification before syncing Search Console data`,
      );
    const rows = this.searchProvider.fetchDailyMetrics({
      property: domain.gscProperty ?? `https://${domain.domain}`,
      ga4PropertyId: domain.ga4PropertyId,
      fromDate,
      toDate,
    });
    const records: SearchMetricRecord[] = rows.map((row) => ({
      tenantId,
      domain: domain.domain,
      date: row.date,
      clicks: row.clicks,
      impressions: row.impressions,
      ctr: row.impressions > 0 ? row.clicks / row.impressions : 0,
      position: row.position,
      sessions: row.sessions,
    }));
    this.store.saveSearchMetrics(records);
    this.recordAudit(actorId, tenantId, "platform-seo.search-metrics-synced", {
      domain: domain.domain,
      days: records.length,
    });
    return { synced: records.length, domain: domain.domain };
  }

  listSearchMetrics(
    tenantId: string,
    input: PageQueryInput & { domain?: string },
  ): PaginatedResult<SearchMetricRecord> {
    const filtered = this.store
      .listSearchMetrics(tenantId)
      .filter((record) => !input.domain || record.domain === input.domain)
      .sort((a, b) => b.date.localeCompare(a.date));
    return pageOf(filtered, input);
  }

  // ---------------------------------------------------------------
  // Site-wide audit + SEO gate (PSEO-15, NC01-NC04)
  // ---------------------------------------------------------------

  runAudit(actorId: string | undefined, tenantId: string): SeoAuditRun {
    this.requireSettings(tenantId);
    const entities = this.store.listEntities(tenantId);
    const views: AuditEntityView[] = entities.map((entity) => {
      let metadata: { title: string; description?: string } | undefined;
      try {
        const resolved = this.resolveMetadataFor(tenantId, {
          pageType: entity.pageType,
          path: entity.path,
          entityType: entity.entityType,
          entityId: entity.entityId,
        });
        metadata = {
          title: resolved.title,
          description: resolved.description,
        };
      } catch {
        metadata = undefined;
      }
      const template = this.listSchemaRegistry(tenantId).find(
        (entry) => entry.entityType === entity.entityType,
      );
      let schemaValid = false;
      if (template) {
        try {
          const rendered = this.renderSchema(tenantId, {
            entityType: entity.entityType,
            entityId: entity.entityId,
          });
          schemaValid = rendered.validation.valid;
        } catch {
          schemaValid = false;
        }
      }
      return {
        entity,
        metadata,
        schemaValid,
        schemaRegistered: Boolean(template),
      };
    });
    const urlErrors = this.store
      .listUrlRecords(tenantId)
      .filter(
        (record) => record.statusCode !== null && record.statusCode >= 400,
      )
      .map((record) => ({
        path: record.path,
        statusCode: record.statusCode as number,
        module: record.module,
      }));
    const result = runSiteAudit({
      entities: views,
      slugs: this.store.listSlugs(tenantId),
      redirects: this.store.listRedirects(tenantId),
      providers: this.store.listProviders(tenantId),
      cwvBreaches: this.listCwvBreaches(tenantId).breaches.map((breach) => ({
        path: breach.path,
        pageType: breach.pageType,
        detail: breach.detail,
      })),
      urlErrors,
    });
    const byModule: SeoAuditRun["byModule"] = {};
    for (const finding of result.findings) {
      const key = finding.module ?? "platform-seo";
      const bucket = (byModule[key] ??= {
        critical: 0,
        major: 0,
        minor: 0,
      });
      bucket[finding.severity] += 1;
    }
    const run: SeoAuditRun = {
      id: nextId("seo-audit"),
      tenantId,
      ranAt: Date.now(),
      healthScore: result.healthScore,
      findings: result.findings,
      counts: result.counts,
      byModule,
    };
    this.store.insertAuditRun(run);
    this.outbox.append({
      type: "platform-seo.audit-completed",
      tenantId,
      correlationId: createCorrelationId(),
      payload: {
        auditId: run.id,
        healthScore: run.healthScore,
        criticalCount: run.counts.critical,
        majorCount: run.counts.major,
        minorCount: run.counts.minor,
      },
    });
    this.recordAudit(actorId, tenantId, "platform-seo.audit-run", {
      auditId: run.id,
      healthScore: run.healthScore,
      ...run.counts,
    });
    return run;
  }

  listAudits(
    tenantId: string,
    input: PageQueryInput & { q?: string },
  ): PaginatedResult<SeoAuditRun> {
    const filtered = this.store
      .listAuditRuns(tenantId)
      .filter((run) => matchesQuery([run.id], input.q));
    return pageOf(filtered, input);
  }

  getAudit(tenantId: string, auditId: string): SeoAuditRun {
    const run = this.store.findAuditRun(tenantId, auditId);
    if (!run) throw notFound(`Audit run ${auditId} does not exist`);
    return run;
  }

  /**
   * The SEO Gate (PSEO-15): pass/fail of the latest audit against
   * the tenant's thresholds. releaseId links the verdict to a
   * release-progress gate by ID only — release-progress owns the
   * release record; this module owns the SEO verdict.
   */
  seoGate(
    tenantId: string,
    releaseId?: string,
  ): {
    passed: boolean;
    releaseId?: string;
    auditId?: string;
    healthScore?: number;
    thresholds: SeoGateThresholds;
    reasons: string[];
  } {
    const settings = this.requireSettings(tenantId);
    const thresholds = settings.gate;
    const latest = this.store.listAuditRuns(tenantId)[0];
    const reasons: string[] = [];
    if (!latest) {
      reasons.push("No audit run exists yet; run an audit before gating");
      return {
        passed: false,
        ...(releaseId ? { releaseId } : {}),
        thresholds,
        reasons,
      };
    }
    if (latest.healthScore < thresholds.minHealthScore)
      reasons.push(
        `Health score ${latest.healthScore} is below the minimum ${thresholds.minHealthScore}`,
      );
    if (latest.counts.critical > thresholds.maxCriticalFindings)
      reasons.push(
        `${latest.counts.critical} critical findings exceed the maximum ${thresholds.maxCriticalFindings}`,
      );
    const cwvCount = latest.findings.filter(
      (finding) => finding.code === "cwv-breach",
    ).length;
    if (cwvCount > thresholds.maxCwvBreaches)
      reasons.push(
        `${cwvCount} Core Web Vitals breaches exceed the maximum ${thresholds.maxCwvBreaches}`,
      );
    return {
      passed: reasons.length === 0,
      ...(releaseId ? { releaseId } : {}),
      auditId: latest.id,
      healthScore: latest.healthScore,
      thresholds,
      reasons,
    };
  }

  private recordAudit(
    actorId: string | undefined,
    tenantId: string,
    action: string,
    metadata: Record<string, unknown>,
    before?: Record<string, unknown>,
  ): void {
    this.audit.append({
      tenantId,
      actorId: actorId ?? "system",
      action,
      module: "platform-seo",
      result: "allowed",
      objectType: "platform-seo",
      objectId: tenantId,
      correlationId: createCorrelationId(),
      before,
      after: metadata,
      metadata,
      timestamp: Date.now(),
    });
  }
}

function positiveNumber(
  value: number | undefined,
  fallback: number,
  field: string,
): number {
  if (value === undefined) return fallback;
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 600_000
  )
    throw validation(`${field} must be a non-negative number`);
  return value;
}
