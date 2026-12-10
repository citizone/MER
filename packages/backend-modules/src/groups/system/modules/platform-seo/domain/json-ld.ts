import type {
  EntitySeoData,
  JsonLdTemplate,
  LocalBusinessConfig,
  SeoSettings,
} from "./platform-seo";
import { joinPublicUrl } from "./metadata";

/**
 * Structured-data registry (PSEO-06): one registry entry per entity
 * type declares the schema.org type and the fields Google requires
 * for it. Any module can register additional entity types; Product is
 * deliberately NOT here — product structured data belongs to
 * modules-product-seo, which registers into this foundation only for
 * the platform-level types. The validator checks a JSON-LD object
 * against the registry entry (required fields present and non-empty,
 * @type matching, URL/date shapes) and reports every problem in
 * detail, so a broken schema is blocked with reasons, never silently
 * shipped.
 */

export const DEFAULT_SCHEMA_REGISTRY: readonly JsonLdTemplate[] = [
  {
    entityType: "organization",
    schemaType: "Organization",
    requiredFields: ["name", "url"],
  },
  {
    entityType: "store",
    schemaType: "LocalBusiness",
    requiredFields: ["name", "address"],
  },
  {
    entityType: "website",
    schemaType: "WebSite",
    requiredFields: ["name", "url"],
  },
  {
    entityType: "breadcrumb",
    schemaType: "BreadcrumbList",
    requiredFields: ["itemListElement"],
  },
  {
    entityType: "item-list",
    schemaType: "ItemList",
    requiredFields: ["itemListElement"],
  },
  {
    entityType: "product",
    schemaType: "Product",
    requiredFields: ["name", "image", "offers"],
  },
  {
    entityType: "article",
    schemaType: "Article",
    requiredFields: ["headline", "image", "datePublished", "author"],
  },
  {
    entityType: "job",
    schemaType: "JobPosting",
    requiredFields: [
      "title",
      "description",
      "datePosted",
      "hiringOrganization",
      "jobLocation",
    ],
  },
  { entityType: "faq", schemaType: "FAQPage", requiredFields: ["mainEntity"] },
  {
    entityType: "service",
    schemaType: "Service",
    requiredFields: ["name", "provider"],
  },
  {
    entityType: "event",
    schemaType: "Event",
    requiredFields: ["name", "startDate", "location"],
  },
];

export type JsonLdObject = Record<string, unknown>;

export interface JsonLdValidationError {
  field: string;
  message: string;
}

export interface JsonLdValidationResult {
  valid: boolean;
  errors: JsonLdValidationError[];
}

function isNonEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function looksLikeUrl(value: unknown): boolean {
  return typeof value === "string" && /^https?:\/\//.test(value);
}

function looksLikeDate(value: unknown): boolean {
  return (
    typeof value === "string" &&
    !Number.isNaN(Date.parse(value)) &&
    /^\d{4}-\d{2}-\d{2}/.test(value)
  );
}

const URL_FIELDS = new Set(["url", "image", "logo"]);
const DATE_FIELDS = new Set([
  "datePublished",
  "datePosted",
  "startDate",
  "endDate",
  "dateModified",
]);

/** Validates one JSON-LD object against its registry entry. */
export function validateJsonLd(
  template: JsonLdTemplate,
  jsonLd: JsonLdObject,
): JsonLdValidationResult {
  const errors: JsonLdValidationError[] = [];
  if (jsonLd["@context"] !== "https://schema.org") {
    errors.push({
      field: "@context",
      message: '@context must be "https://schema.org"',
    });
  }
  if (jsonLd["@type"] !== template.schemaType) {
    errors.push({
      field: "@type",
      message: `@type must be "${template.schemaType}" for entity type "${template.entityType}"`,
    });
  }
  for (const field of template.requiredFields) {
    if (!isNonEmpty(jsonLd[field])) {
      errors.push({
        field,
        message: `Missing required field "${field}" for ${template.schemaType}`,
      });
      continue;
    }
    if (URL_FIELDS.has(field) && !looksLikeUrl(jsonLd[field])) {
      errors.push({
        field,
        message: `Field "${field}" must be an absolute http(s) URL`,
      });
    }
    if (DATE_FIELDS.has(field) && !looksLikeDate(jsonLd[field])) {
      errors.push({
        field,
        message: `Field "${field}" must be an ISO-8601 date`,
      });
    }
  }
  return { valid: errors.length === 0, errors };
}

/** Generic builder: copies the entity's schema fields under @context/@type. */
export function buildGenericJsonLd(
  template: JsonLdTemplate,
  fields: Record<string, unknown>,
): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": template.schemaType,
    ...fields,
  };
}

/** Organization JSON-LD from tenant settings (PSEO-06). */
export function buildOrganizationJsonLd(
  settings: SeoSettings,
  domain: string,
): JsonLdObject {
  const jsonLd: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.siteName,
    url: `https://${domain}`,
  };
  if (settings.defaultOgImageUrl) jsonLd.logo = settings.defaultOgImageUrl;
  return jsonLd;
}

/** WebSite + SearchAction JSON-LD from tenant settings (PSEO-06). */
export function buildWebSiteJsonLd(
  settings: SeoSettings,
  domain: string,
): JsonLdObject {
  const base = `https://${domain}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: settings.siteName,
    url: base,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${base}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/** LocalBusiness JSON-LD from the tenant's local profile (PSEO-08). */
export function buildLocalBusinessJsonLd(
  config: LocalBusinessConfig,
): JsonLdObject {
  const jsonLd: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: config.name,
    address: {
      "@type": "PostalAddress",
      streetAddress: config.address.street,
      addressLocality: config.address.locality,
      addressCountry: config.address.country,
      ...(config.address.region
        ? { addressRegion: config.address.region }
        : {}),
      ...(config.address.postalCode
        ? { postalCode: config.address.postalCode }
        : {}),
    },
  };
  if (config.geo) {
    jsonLd.geo = {
      "@type": "GeoCoordinates",
      latitude: config.geo.latitude,
      longitude: config.geo.longitude,
    };
  }
  if (config.phone) jsonLd.telephone = config.phone;
  if (config.openingHours.length > 0)
    jsonLd.openingHours = [...config.openingHours];
  if (config.sameAs.length > 0) jsonLd.sameAs = [...config.sameAs];
  return jsonLd;
}

/**
 * BreadcrumbList JSON-LD from a public path: Home / segment / ... /
 * entity title, each crumb pointing at its cumulative URL.
 */
export function buildBreadcrumbJsonLd(input: {
  domain: string;
  path: string;
  entityTitle: string;
}): JsonLdObject {
  const base = `https://${input.domain}`;
  const segments = input.path.split("/").filter((s) => s.length > 0);
  const items: JsonLdObject[] = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: `${base}/`,
    },
  ];
  let cursor = "";
  segments.forEach((segment, index) => {
    cursor += `/${segment}`;
    const isLast = index === segments.length - 1;
    items.push({
      "@type": "ListItem",
      position: index + 2,
      name: isLast ? input.entityTitle : segment.replace(/-/g, " "),
      item: joinPublicUrl(base, cursor),
    });
  });
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items,
  };
}

/** The Google Business Profile shape of a local config (PSEO-08). */
export function toGoogleBusinessProfile(config: LocalBusinessConfig): {
  locationName: string;
  storeCode?: string;
  addressLines: string[];
  locality: string;
  administrativeArea?: string;
  postalCode?: string;
  countryCode: string;
  primaryPhone?: string;
  openingHours: string[];
  websiteUrl?: string;
} {
  return {
    locationName: config.name,
    storeCode: config.branchEntityId,
    addressLines: [config.address.street],
    locality: config.address.locality,
    administrativeArea: config.address.region,
    postalCode: config.address.postalCode,
    countryCode: config.address.country,
    primaryPhone: config.phone,
    openingHours: [...config.openingHours],
    websiteUrl: config.sameAs.find((entry) => entry.startsWith("http")),
  };
}

export function entityDataForBreadcrumb(entity: EntitySeoData): {
  path: string;
  entityTitle: string;
} {
  return {
    path: entity.path,
    entityTitle: entity.title ?? entity.vars.name ?? entity.entityId,
  };
}
