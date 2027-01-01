import { merDelete, merGet, merPatch, merPost, merPut } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// MER Platform group (group H) API surface: platform-core, site-builder,
// content-cms, website-packs, customization-engine, headless-api,
// extension-sdk, site-operations, media-publishing, real-estate,
// classifieds. Every call is org-scoped and talks to the real backend;
// list endpoints answer either a bare array or a paginated envelope, so
// rows are normalised here once for the platform screens.
//
// Endpoints are declared explicitly, one resolvable path template per
// backend route (see PLATFORM_ENDPOINTS below). The generic helpers the
// config-driven PlatformCrudView uses dispatch through that table and
// refuse any module/method/path that is not declared, instead of
// concatenating an arbitrary caller-supplied path into the URL.
// ─────────────────────────────────────────────────────────────────────────────

export type PlatformRow = Record<string, unknown>;

/** Normalise array / {items} / {rows} / {slots} / {snapshots} / single-object lists. */
export function platformRows(data: unknown): PlatformRow[] {
  if (Array.isArray(data)) {
    return data.map(row =>
      row && typeof row === "object"
        ? (row as PlatformRow)
        : { value: row }
    );
  }
  if (data && typeof data === "object") {
    const record = data as PlatformRow;
    for (const key of ["items", "rows", "slots", "snapshots", "data"]) {
      if (Array.isArray(record[key])) return platformRows(record[key]);
    }
    return [record];
  }
  return [];
}

type PlatformMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

interface PlatformEndpoint {
  module: string;
  method: PlatformMethod;
  /** Path below /orgs/:orgId/<module>, ":a"/":b" mark captured segments. */
  pattern: string;
  call: (
    orgId: string,
    params: string[],
    body: Record<string, unknown>,
    query: string
  ) => Promise<unknown>;
}

const enc = (value: string | undefined): string => {
  // Decode first: callers may pass an already-encoded id from the URL;
  // encoding again produced %252F and the record was never found.
  let decoded = value ?? "";
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    /* malformed percent-encoding: encode raw */
  }
  return encodeURIComponent(decoded);
};

const PLATFORM_ENDPOINTS: PlatformEndpoint[] = [
  // platform-core
  { module: "platform-core", method: "GET", pattern: "/modules", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/platform-core/modules${query}`) },
  { module: "platform-core", method: "GET", pattern: "/modules/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/platform-core/modules/${a}${query}`); } },
  { module: "platform-core", method: "POST", pattern: "/resolve", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/platform-core/resolve`, body) },
  { module: "platform-core", method: "GET", pattern: "/site-modules", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/platform-core/site-modules${query}`) },
  { module: "platform-core", method: "GET", pattern: "/history", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/platform-core/history${query}`) },
  { module: "platform-core", method: "POST", pattern: "/enable", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/platform-core/enable`, body) },
  { module: "platform-core", method: "POST", pattern: "/modules/:a/disable", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/platform-core/modules/${a}/disable`, body); } },
  { module: "platform-core", method: "GET", pattern: "/lifecycle", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/platform-core/lifecycle${query}`) },
  { module: "platform-core", method: "POST", pattern: "/lifecycle/install", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/platform-core/lifecycle/install`, body) },
  { module: "platform-core", method: "POST", pattern: "/lifecycle/upgrade", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/platform-core/lifecycle/upgrade`, body) },
  { module: "platform-core", method: "POST", pattern: "/lifecycle/uninstall", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/platform-core/lifecycle/uninstall`, body) },
  { module: "platform-core", method: "POST", pattern: "/lifecycle/rollback", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/platform-core/lifecycle/rollback`, body) },
  { module: "platform-core", method: "GET", pattern: "/config/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/platform-core/config/${a}${query}`); } },
  { module: "platform-core", method: "PUT", pattern: "/config/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPut(`/orgs/${encodeURIComponent(orgId)}/platform-core/config/${a}`, body); } },
  { module: "platform-core", method: "GET", pattern: "/flags", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/platform-core/flags${query}`) },
  { module: "platform-core", method: "PUT", pattern: "/flags/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPut(`/orgs/${encodeURIComponent(orgId)}/platform-core/flags/${a}`, body); } },
  { module: "platform-core", method: "GET", pattern: "/flags/:a/evaluate", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/platform-core/flags/${a}/evaluate${query}`); } },
  // site-builder
  { module: "site-builder", method: "GET", pattern: "/sites", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites${query}`) },
  { module: "site-builder", method: "POST", pattern: "/sites", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites`, body) },
  { module: "site-builder", method: "GET", pattern: "/sites/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites/${a}${query}`); } },
  { module: "site-builder", method: "PATCH", pattern: "/sites/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites/${a}`, body); } },
  { module: "site-builder", method: "POST", pattern: "/sites/:a/publish", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites/${a}/publish`, body); } },
  { module: "site-builder", method: "POST", pattern: "/sites/:a/suspend", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites/${a}/suspend`, body); } },
  { module: "site-builder", method: "GET", pattern: "/sites/:a/theme", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites/${a}/theme${query}`); } },
  { module: "site-builder", method: "PUT", pattern: "/sites/:a/theme", call: (orgId, params, body) => { const a = enc(params[0]); return merPut(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites/${a}/theme`, body); } },
  { module: "site-builder", method: "GET", pattern: "/sites/:a/figma-handover", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/site-builder/sites/${a}/figma-handover${query}`); } },
  // content-cms
  { module: "content-cms", method: "POST", pattern: "/types", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/content-cms/types`, body) },
  { module: "content-cms", method: "GET", pattern: "/types", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/content-cms/types${query}`) },
  { module: "content-cms", method: "GET", pattern: "/types/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/content-cms/types/${a}${query}`); } },
  { module: "content-cms", method: "POST", pattern: "/entries", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/content-cms/entries`, body) },
  { module: "content-cms", method: "GET", pattern: "/entries", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/content-cms/entries${query}`) },
  { module: "content-cms", method: "GET", pattern: "/entries/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/content-cms/entries/${a}${query}`); } },
  { module: "content-cms", method: "PATCH", pattern: "/entries/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/content-cms/entries/${a}`, body); } },
  { module: "content-cms", method: "POST", pattern: "/entries/:a/transition", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/content-cms/entries/${a}/transition`, body); } },
  // website-packs
  { module: "website-packs", method: "GET", pattern: "/blueprints", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/website-packs/blueprints${query}`) },
  { module: "website-packs", method: "GET", pattern: "/blueprints/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/website-packs/blueprints/${a}${query}`); } },
  { module: "website-packs", method: "POST", pattern: "/provision", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/website-packs/provision`, body) },
  // customization-engine
  { module: "customization-engine", method: "POST", pattern: "/fields", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customization-engine/fields`, body) },
  { module: "customization-engine", method: "GET", pattern: "/fields", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/fields${query}`) },
  { module: "customization-engine", method: "DELETE", pattern: "/fields/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/customization-engine/fields/${a}`); } },
  { module: "customization-engine", method: "PUT", pattern: "/values/:a/:b", call: (orgId, params, body) => { const a = enc(params[0]); const b = enc(params[1]); return merPut(`/orgs/${encodeURIComponent(orgId)}/customization-engine/values/${a}/${b}`, body); } },
  { module: "customization-engine", method: "GET", pattern: "/values/:a/:b", call: (orgId, params, _body, query) => { const a = enc(params[0]); const b = enc(params[1]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/values/${a}/${b}${query}`); } },
  { module: "customization-engine", method: "GET", pattern: "/admin-schema/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/admin-schema/${a}${query}`); } },
  { module: "customization-engine", method: "GET", pattern: "/export", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/export${query}`) },
  { module: "customization-engine", method: "POST", pattern: "/merge-defaults", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customization-engine/merge-defaults`, body) },
  { module: "customization-engine", method: "POST", pattern: "/objects", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects`, body) },
  { module: "customization-engine", method: "GET", pattern: "/objects", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects${query}`) },
  { module: "customization-engine", method: "GET", pattern: "/objects/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects/${a}${query}`); } },
  { module: "customization-engine", method: "GET", pattern: "/objects/:a/admin-schema", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects/${a}/admin-schema${query}`); } },
  { module: "customization-engine", method: "POST", pattern: "/objects/:a/records", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects/${a}/records`, body); } },
  { module: "customization-engine", method: "GET", pattern: "/objects/:a/records", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects/${a}/records${query}`); } },
  { module: "customization-engine", method: "GET", pattern: "/objects/:a/records/:b", call: (orgId, params, _body, query) => { const a = enc(params[0]); const b = enc(params[1]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects/${a}/records/${b}${query}`); } },
  { module: "customization-engine", method: "PATCH", pattern: "/objects/:a/records/:b", call: (orgId, params, body) => { const a = enc(params[0]); const b = enc(params[1]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects/${a}/records/${b}`, body); } },
  { module: "customization-engine", method: "DELETE", pattern: "/objects/:a/records/:b", call: (orgId, params) => { const a = enc(params[0]); const b = enc(params[1]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/customization-engine/objects/${a}/records/${b}`); } },
  { module: "customization-engine", method: "POST", pattern: "/rules", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customization-engine/rules`, body) },
  { module: "customization-engine", method: "GET", pattern: "/rules", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/rules${query}`) },
  { module: "customization-engine", method: "DELETE", pattern: "/rules/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/customization-engine/rules/${a}`); } },
  { module: "customization-engine", method: "POST", pattern: "/import", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customization-engine/import`, body) },
  { module: "customization-engine", method: "GET", pattern: "/versions", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customization-engine/versions${query}`) },
  { module: "customization-engine", method: "POST", pattern: "/rollback", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customization-engine/rollback`, body) },
  // headless-api
  { module: "headless-api", method: "POST", pattern: "/keys", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/headless-api/keys`, body) },
  { module: "headless-api", method: "GET", pattern: "/keys", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/headless-api/keys${query}`) },
  { module: "headless-api", method: "POST", pattern: "/keys/:a/revoke", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/headless-api/keys/${a}/revoke`, body); } },
  // extension-sdk
  { module: "extension-sdk", method: "GET", pattern: "/policy", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/policy${query}`) },
  { module: "extension-sdk", method: "GET", pattern: "/hooks", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/hooks${query}`) },
  { module: "extension-sdk", method: "POST", pattern: "/plugins", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/plugins`, body) },
  { module: "extension-sdk", method: "GET", pattern: "/plugins", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/plugins${query}`) },
  { module: "extension-sdk", method: "POST", pattern: "/plugins/:a/install", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/plugins/${a}/install`, body); } },
  { module: "extension-sdk", method: "POST", pattern: "/plugins/:a/uninstall", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/plugins/${a}/uninstall`, body); } },
  { module: "extension-sdk", method: "POST", pattern: "/plugins/:a/disable", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/plugins/${a}/disable`, body); } },
  { module: "extension-sdk", method: "POST", pattern: "/plugins/:a/enable", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/plugins/${a}/enable`, body); } },
  { module: "extension-sdk", method: "GET", pattern: "/installed", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/installed${query}`) },
  { module: "extension-sdk", method: "GET", pattern: "/admin-extensions", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/extension-sdk/admin-extensions${query}`) },
  // site-operations
  { module: "site-operations", method: "POST", pattern: "/provision", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/site-operations/provision`, body) },
  { module: "site-operations", method: "GET", pattern: "/operations", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/site-operations/operations${query}`) },
  { module: "site-operations", method: "GET", pattern: "/operations/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/site-operations/operations/${a}${query}`); } },
  { module: "site-operations", method: "POST", pattern: "/operations/:a/checklist/:b/complete", call: (orgId, params, body) => { const a = enc(params[0]); const b = enc(params[1]); return merPost(`/orgs/${encodeURIComponent(orgId)}/site-operations/operations/${a}/checklist/${b}/complete`, body); } },
  { module: "site-operations", method: "POST", pattern: "/operations/:a/go-live", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/site-operations/operations/${a}/go-live`, body); } },
  { module: "site-operations", method: "POST", pattern: "/operations/:a/suspend", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/site-operations/operations/${a}/suspend`, body); } },
  { module: "site-operations", method: "POST", pattern: "/operations/:a/resume", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/site-operations/operations/${a}/resume`, body); } },
  { module: "site-operations", method: "POST", pattern: "/upgrade-waves", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/site-operations/upgrade-waves`, body) },
  { module: "site-operations", method: "GET", pattern: "/upgrade-waves", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/site-operations/upgrade-waves${query}`) },
  { module: "site-operations", method: "GET", pattern: "/upgrade-waves/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/site-operations/upgrade-waves/${a}${query}`); } },
  { module: "site-operations", method: "POST", pattern: "/upgrade-waves/:a/run", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/site-operations/upgrade-waves/${a}/run`, body); } },
  // media-publishing
  { module: "media-publishing", method: "GET", pattern: "/homepage", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/media-publishing/homepage${query}`) },
  { module: "media-publishing", method: "POST", pattern: "/homepage/slots/:a/items", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/media-publishing/homepage/slots/${a}/items`, body); } },
  { module: "media-publishing", method: "GET", pattern: "/categories", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/media-publishing/categories${query}`) },
  { module: "media-publishing", method: "POST", pattern: "/categories", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/media-publishing/categories`, body) },
  { module: "media-publishing", method: "GET", pattern: "/categories/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/media-publishing/categories/${a}${query}`); } },
  { module: "media-publishing", method: "PUT", pattern: "/homepage/slots/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPut(`/orgs/${encodeURIComponent(orgId)}/media-publishing/homepage/slots/${a}`, body); } },
  { module: "media-publishing", method: "PATCH", pattern: "/categories/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/media-publishing/categories/${a}`, body); } },
  { module: "media-publishing", method: "GET", pattern: "/breaking", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/media-publishing/breaking${query}`) },
  { module: "media-publishing", method: "POST", pattern: "/breaking", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/media-publishing/breaking`, body) },
  { module: "media-publishing", method: "DELETE", pattern: "/breaking/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/media-publishing/breaking/${a}`); } },
  { module: "media-publishing", method: "GET", pattern: "/assignments", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/media-publishing/assignments${query}`) },
  { module: "media-publishing", method: "POST", pattern: "/assignments", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/media-publishing/assignments`, body) },
  { module: "media-publishing", method: "POST", pattern: "/assignments/publish-due", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/media-publishing/assignments/publish-due`, body) },
  { module: "media-publishing", method: "POST", pattern: "/assignments/:a/transition", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/media-publishing/assignments/${a}/transition`, body); } },
  // real-estate
  { module: "real-estate", method: "GET", pattern: "/listings/search", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings/search${query}`) },
  { module: "real-estate", method: "GET", pattern: "/listings", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings${query}`) },
  { module: "real-estate", method: "POST", pattern: "/listings", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings`, body) },
  { module: "real-estate", method: "POST", pattern: "/listings/:a/submit", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings/${a}/submit`, body); } },
  { module: "real-estate", method: "POST", pattern: "/listings/:a/approve", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings/${a}/approve`, body); } },
  { module: "real-estate", method: "POST", pattern: "/listings/:a/reject", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings/${a}/reject`, body); } },
  { module: "real-estate", method: "POST", pattern: "/listings/:a/hide", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings/${a}/hide`, body); } },
  { module: "real-estate", method: "POST", pattern: "/listings/:a/unhide", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings/${a}/unhide`, body); } },
  { module: "real-estate", method: "POST", pattern: "/listings/:a/renew", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings/${a}/renew`, body); } },
  { module: "real-estate", method: "POST", pattern: "/listings/:a/featured", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/listings/${a}/featured`, body); } },
  { module: "real-estate", method: "GET", pattern: "/properties", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/real-estate/properties${query}`) },
  { module: "real-estate", method: "POST", pattern: "/properties", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/properties`, body) },
  { module: "real-estate", method: "GET", pattern: "/projects", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/real-estate/projects${query}`) },
  { module: "real-estate", method: "POST", pattern: "/projects", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/projects`, body) },
  { module: "real-estate", method: "GET", pattern: "/leads", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/real-estate/leads${query}`) },
  { module: "real-estate", method: "POST", pattern: "/leads", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/leads`, body) },
  { module: "real-estate", method: "PATCH", pattern: "/leads/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/real-estate/leads/${a}`, body); } },
  { module: "real-estate", method: "POST", pattern: "/leads/:a/transition", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/real-estate/leads/${a}/transition`, body); } },
  // classifieds
  { module: "classifieds", method: "GET", pattern: "/listings", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/classifieds/listings${query}`) },
  { module: "classifieds", method: "POST", pattern: "/listings", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/listings`, body) },
  { module: "classifieds", method: "POST", pattern: "/listings/:a/approve", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/listings/${a}/approve`, body); } },
  { module: "classifieds", method: "POST", pattern: "/listings/:a/reject", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/listings/${a}/reject`, body); } },
  { module: "classifieds", method: "POST", pattern: "/listings/:a/renew", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/listings/${a}/renew`, body); } },
  { module: "classifieds", method: "POST", pattern: "/listings/:a/refresh", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/listings/${a}/refresh`, body); } },
  { module: "classifieds", method: "POST", pattern: "/listings/:a/hide", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/listings/${a}/hide`, body); } },
  { module: "classifieds", method: "POST", pattern: "/listings/:a/show", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/listings/${a}/show`, body); } },
  { module: "classifieds", method: "GET", pattern: "/categories", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/classifieds/categories${query}`) },
  { module: "classifieds", method: "POST", pattern: "/categories", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/categories`, body) },
  { module: "classifieds", method: "GET", pattern: "/reports", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/classifieds/reports${query}`) },
  { module: "classifieds", method: "POST", pattern: "/reports", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/reports`, body) },
  { module: "classifieds", method: "POST", pattern: "/reports/:a/resolve", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/reports/${a}/resolve`, body); } },
  { module: "classifieds", method: "POST", pattern: "/posters/:a/block", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/posters/${a}/block`, body); } },
  { module: "classifieds", method: "POST", pattern: "/posters/:a/unblock", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/classifieds/posters/${a}/unblock`, body); } },
  // mer-platform (site administration: settings, content items, history)
  { module: "mer-platform", method: "GET", pattern: "/dashboard", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/dashboard${query}`) },
  { module: "mer-platform", method: "GET", pattern: "/settings", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/settings${query}`) },
  { module: "mer-platform", method: "PUT", pattern: "/settings", call: (orgId, params, body) => merPut(`/orgs/${encodeURIComponent(orgId)}/mer-platform/settings`, body) },
  { module: "mer-platform", method: "POST", pattern: "/settings/publish", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/mer-platform/settings/publish`, body) },
  { module: "mer-platform", method: "POST", pattern: "/settings/unpublish", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/mer-platform/settings/unpublish`, body) },
  { module: "mer-platform", method: "POST", pattern: "/items", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/mer-platform/items`, body) },
  { module: "mer-platform", method: "GET", pattern: "/items", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/items${query}`) },
  { module: "mer-platform", method: "GET", pattern: "/items/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/items/${a}${query}`); } },
  { module: "mer-platform", method: "PATCH", pattern: "/items/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/mer-platform/items/${a}`, body); } },
  { module: "mer-platform", method: "DELETE", pattern: "/items/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/mer-platform/items/${a}`); } },
  { module: "mer-platform", method: "POST", pattern: "/items/:a/transition", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/mer-platform/items/${a}/transition`, body); } },
  { module: "mer-platform", method: "GET", pattern: "/history", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/history${query}`) },
  // Customer inbox (website submissions). export.csv is declared
  // before /submissions/:a so the literal segment wins dispatch.
  { module: "mer-platform", method: "GET", pattern: "/submissions", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/submissions${query}`) },
  { module: "mer-platform", method: "GET", pattern: "/submissions/export.csv", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/submissions/export.csv${query}`) },
  { module: "mer-platform", method: "GET", pattern: "/submissions/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/submissions/${a}${query}`); } },
  { module: "mer-platform", method: "PATCH", pattern: "/submissions/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/mer-platform/submissions/${a}`, body); } },
  // Image library (uploads stored by the backend, public URL returned).
  { module: "mer-platform", method: "GET", pattern: "/media", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/media${query}`) },
  { module: "mer-platform", method: "POST", pattern: "/media", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/mer-platform/media`, body) },
  { module: "mer-platform", method: "GET", pattern: "/media/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/mer-platform/media/${a}${query}`); } },
  { module: "mer-platform", method: "DELETE", pattern: "/media/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/mer-platform/media/${a}`); } },
  { module: "mer-platform", method: "POST", pattern: "/seed-defaults", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/mer-platform/seed-defaults`, body) },
  // customer-delivery (group I)
  { module: "customer-delivery", method: "GET", pattern: "/summary", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/summary${query}`) },
  { module: "customer-delivery", method: "GET", pattern: "/options", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/options${query}`) },
  { module: "customer-delivery", method: "GET", pattern: "/projects", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/projects${query}`) },
  { module: "customer-delivery", method: "GET", pattern: "/projects/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/projects/${a}${query}`); } },
  { module: "customer-delivery", method: "POST", pattern: "/projects", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/projects`, body) },
  { module: "customer-delivery", method: "PATCH", pattern: "/projects/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/projects/${a}`, body); } },
  { module: "customer-delivery", method: "DELETE", pattern: "/projects/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/projects/${a}`); } },
  { module: "customer-delivery", method: "GET", pattern: "/milestones", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/milestones${query}`) },
  { module: "customer-delivery", method: "GET", pattern: "/milestones/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/milestones/${a}${query}`); } },
  { module: "customer-delivery", method: "POST", pattern: "/milestones", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/milestones`, body) },
  { module: "customer-delivery", method: "PATCH", pattern: "/milestones/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/milestones/${a}`, body); } },
  { module: "customer-delivery", method: "DELETE", pattern: "/milestones/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/milestones/${a}`); } },
  { module: "customer-delivery", method: "GET", pattern: "/handovers", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/handovers${query}`) },
  { module: "customer-delivery", method: "GET", pattern: "/handovers/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/handovers/${a}${query}`); } },
  { module: "customer-delivery", method: "POST", pattern: "/handovers", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/handovers`, body) },
  { module: "customer-delivery", method: "PATCH", pattern: "/handovers/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/handovers/${a}`, body); } },
  { module: "customer-delivery", method: "DELETE", pattern: "/handovers/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/handovers/${a}`); } },
  { module: "customer-delivery", method: "POST", pattern: "/projects/:a/handover-checklist", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/projects/${a}/handover-checklist`, body); } },
  { module: "customer-delivery", method: "POST", pattern: "/projects/:a/complete", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/customer-delivery/projects/${a}/complete`, body); } },
  // data-migration (group I)
  { module: "data-migration", method: "GET", pattern: "/summary", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/data-migration/summary${query}`) },
  { module: "data-migration", method: "GET", pattern: "/options", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/data-migration/options${query}`) },
  { module: "data-migration", method: "GET", pattern: "/jobs", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/data-migration/jobs${query}`) },
  { module: "data-migration", method: "GET", pattern: "/jobs/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/data-migration/jobs/${a}${query}`); } },
  { module: "data-migration", method: "POST", pattern: "/jobs", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/data-migration/jobs`, body) },
  { module: "data-migration", method: "PATCH", pattern: "/jobs/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/data-migration/jobs/${a}`, body); } },
  { module: "data-migration", method: "DELETE", pattern: "/jobs/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/data-migration/jobs/${a}`); } },
  { module: "data-migration", method: "GET", pattern: "/mappings", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/data-migration/mappings${query}`) },
  { module: "data-migration", method: "GET", pattern: "/mappings/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/data-migration/mappings/${a}${query}`); } },
  { module: "data-migration", method: "POST", pattern: "/mappings", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/data-migration/mappings`, body) },
  { module: "data-migration", method: "PATCH", pattern: "/mappings/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/data-migration/mappings/${a}`, body); } },
  { module: "data-migration", method: "DELETE", pattern: "/mappings/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/data-migration/mappings/${a}`); } },
  { module: "data-migration", method: "GET", pattern: "/runs", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/data-migration/runs${query}`) },
  { module: "data-migration", method: "GET", pattern: "/runs/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/data-migration/runs/${a}${query}`); } },
  { module: "data-migration", method: "POST", pattern: "/runs", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/data-migration/runs`, body) },
  { module: "data-migration", method: "PATCH", pattern: "/runs/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/data-migration/runs/${a}`, body); } },
  { module: "data-migration", method: "DELETE", pattern: "/runs/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/data-migration/runs/${a}`); } },
  { module: "data-migration", method: "POST", pattern: "/jobs/:a/import", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/data-migration/jobs/${a}/import`, body); } },
  { module: "data-migration", method: "POST", pattern: "/jobs/:a/rollback", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/data-migration/jobs/${a}/rollback`, body); } },
  // frontend-delivery-kit (group I)
  { module: "frontend-delivery-kit", method: "GET", pattern: "/summary", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/summary${query}`) },
  { module: "frontend-delivery-kit", method: "GET", pattern: "/options", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/options${query}`) },
  { module: "frontend-delivery-kit", method: "GET", pattern: "/kits", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/kits${query}`) },
  { module: "frontend-delivery-kit", method: "GET", pattern: "/kits/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/kits/${a}${query}`); } },
  { module: "frontend-delivery-kit", method: "POST", pattern: "/kits", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/kits`, body) },
  { module: "frontend-delivery-kit", method: "PATCH", pattern: "/kits/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/kits/${a}`, body); } },
  { module: "frontend-delivery-kit", method: "DELETE", pattern: "/kits/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/kits/${a}`); } },
  { module: "frontend-delivery-kit", method: "GET", pattern: "/pages", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/pages${query}`) },
  { module: "frontend-delivery-kit", method: "GET", pattern: "/pages/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/pages/${a}${query}`); } },
  { module: "frontend-delivery-kit", method: "POST", pattern: "/pages", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/pages`, body) },
  { module: "frontend-delivery-kit", method: "PATCH", pattern: "/pages/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/pages/${a}`, body); } },
  { module: "frontend-delivery-kit", method: "DELETE", pattern: "/pages/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/pages/${a}`); } },
  { module: "frontend-delivery-kit", method: "GET", pattern: "/components", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/components${query}`) },
  { module: "frontend-delivery-kit", method: "GET", pattern: "/components/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/components/${a}${query}`); } },
  { module: "frontend-delivery-kit", method: "POST", pattern: "/components", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/components`, body) },
  { module: "frontend-delivery-kit", method: "PATCH", pattern: "/components/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/components/${a}`, body); } },
  { module: "frontend-delivery-kit", method: "DELETE", pattern: "/components/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/components/${a}`); } },
  { module: "frontend-delivery-kit", method: "GET", pattern: "/kits/:a/export", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/frontend-delivery-kit/kits/${a}/export${query}`); } },
  // product-insights (group I)
  { module: "product-insights", method: "GET", pattern: "/summary", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/product-insights/summary${query}`) },
  { module: "product-insights", method: "GET", pattern: "/options", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/product-insights/options${query}`) },
  { module: "product-insights", method: "GET", pattern: "/metrics", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/product-insights/metrics${query}`) },
  { module: "product-insights", method: "GET", pattern: "/metrics/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/product-insights/metrics/${a}${query}`); } },
  { module: "product-insights", method: "POST", pattern: "/metrics", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/product-insights/metrics`, body) },
  { module: "product-insights", method: "PATCH", pattern: "/metrics/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/product-insights/metrics/${a}`, body); } },
  { module: "product-insights", method: "DELETE", pattern: "/metrics/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/product-insights/metrics/${a}`); } },
  { module: "product-insights", method: "GET", pattern: "/snapshots", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/product-insights/snapshots${query}`) },
  { module: "product-insights", method: "GET", pattern: "/snapshots/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/product-insights/snapshots/${a}${query}`); } },
  { module: "product-insights", method: "POST", pattern: "/snapshots", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/product-insights/snapshots`, body) },
  { module: "product-insights", method: "PATCH", pattern: "/snapshots/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/product-insights/snapshots/${a}`, body); } },
  { module: "product-insights", method: "DELETE", pattern: "/snapshots/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/product-insights/snapshots/${a}`); } },
  { module: "product-insights", method: "GET", pattern: "/insights", call: (orgId, _params, _body, query) => merGet(`/orgs/${encodeURIComponent(orgId)}/product-insights/insights${query}`) },
  { module: "product-insights", method: "GET", pattern: "/insights/:a", call: (orgId, params, _body, query) => { const a = enc(params[0]); return merGet(`/orgs/${encodeURIComponent(orgId)}/product-insights/insights/${a}${query}`); } },
  { module: "product-insights", method: "POST", pattern: "/insights", call: (orgId, params, body) => merPost(`/orgs/${encodeURIComponent(orgId)}/product-insights/insights`, body) },
  { module: "product-insights", method: "PATCH", pattern: "/insights/:a", call: (orgId, params, body) => { const a = enc(params[0]); return merPatch(`/orgs/${encodeURIComponent(orgId)}/product-insights/insights/${a}`, body); } },
  { module: "product-insights", method: "DELETE", pattern: "/insights/:a", call: (orgId, params) => { const a = enc(params[0]); return merDelete(`/orgs/${encodeURIComponent(orgId)}/product-insights/insights/${a}`); } },
  { module: "product-insights", method: "POST", pattern: "/metrics/:a/compute", call: (orgId, params, body) => { const a = enc(params[0]); return merPost(`/orgs/${encodeURIComponent(orgId)}/product-insights/metrics/${a}/compute`, body); } },
];

function dispatch<T>(
  method: PlatformMethod,
  orgId: string,
  moduleSlug: string,
  path: string,
  body: Record<string, unknown> = {}
): Promise<T> {
  // Split at the FIRST "?" only: String.split("?", 2) truncates a
  // query value that itself contains "?" (search text, return URLs).
  const queryIndex = path.indexOf("?");
  const pathname = queryIndex >= 0 ? path.slice(0, queryIndex) : path;
  const query = queryIndex >= 0 ? path.slice(queryIndex) : "";
  const segments = (pathname ?? "").split("/").filter(Boolean);
  for (const endpoint of PLATFORM_ENDPOINTS) {
    if (endpoint.module !== moduleSlug || endpoint.method !== method) continue;
    const pattern = endpoint.pattern.split("/").filter(Boolean);
    if (pattern.length !== segments.length) continue;
    const params: string[] = [];
    let matches = true;
    for (let i = 0; i < pattern.length; i += 1) {
      if (pattern[i]!.startsWith(":")) params.push(segments[i]!);
      else if (pattern[i] !== segments[i]) { matches = false; break; }
    }
    if (matches) return endpoint.call(orgId, params, body, query) as Promise<T>;
  }
  throw new Error(
    `Platform path is not declared: ${method} ${moduleSlug}${path}`
  );
}

export async function platformList(
  orgId: string,
  moduleSlug: string,
  path: string
): Promise<PlatformRow[]> {
  return platformRows(await dispatch("GET", orgId, moduleSlug, path));
}

export async function platformCreate<T = unknown>(
  orgId: string,
  moduleSlug: string,
  path: string,
  body: Record<string, unknown>
): Promise<T> {
  return dispatch<T>("POST", orgId, moduleSlug, path, body);
}

export async function platformUpdate<T = unknown>(
  orgId: string,
  moduleSlug: string,
  path: string,
  body: Record<string, unknown>,
  method: "PATCH" | "PUT" = "PATCH"
): Promise<T> {
  return dispatch<T>(method, orgId, moduleSlug, path, body);
}

export async function platformAction<T = unknown>(
  orgId: string,
  moduleSlug: string,
  path: string,
  body: Record<string, unknown> = {}
): Promise<T> {
  return dispatch<T>("POST", orgId, moduleSlug, path, body);
}

export async function platformDelete(
  orgId: string,
  moduleSlug: string,
  path: string
): Promise<void> {
  await dispatch("DELETE", orgId, moduleSlug, path);
}

/**
 * Customer-inbox CSV export. The endpoint answers text/csv; tolerate
 * a JSON envelope carrying the CSV in a csv/content field so the
 * download keeps working if the backend wraps it. Errors (e.g. the
 * read-only demo organisation) propagate to the caller.
 */
export async function merPlatformSubmissionsCsv(
  orgId: string
): Promise<string> {
  const data = await merGet<unknown>(
    `/orgs/${encodeURIComponent(orgId)}/mer-platform/submissions/export.csv`,
    { responseType: "text" }
  );
  if (typeof data === "string") return data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["csv", "content", "data"]) {
      if (typeof record[key] === "string") return record[key] as string;
    }
  }
  return "";
}

/**
 * Locale keys (mer.platform.* in en.json/vi.json) for the status values
 * the platform modules emit. Callers render them through t(); unknown
 * values pass through unchanged.
 */
export const PLATFORM_STATUS_LABELS: Record<string, string> = {
  draft: "mer.platform.draft",
  in_review: "mer.platform.inReview",
  published: "mer.platform.published",
  archived: "mer.platform.archived",
  suspended: "mer.platform.suspend",
  live: "mer.platform.active",
  active: "mer.platform.active",
  inactive: "mer.platform.inactive",
  pending: "mer.platform.pending",
  approved: "mer.platform.approved",
  rejected: "mer.platform.rejected",
  hidden: "mer.platform.hidden",
  expired: "mer.platform.expires",
  assigned: "mer.platform.assigned",
  writing: "mer.platform.writing",
  editing: "mer.platform.editing",
  scheduled: "mer.platform.schedulede570",
  new: "mer.platform.new",
  contacted: "mer.platform.contacted",
  closed: "mer.platform.closed",
  cancelled: "mer.merPlatform.statusCancelled",
  qualified: "mer.platform.qualified",
  converted: "mer.platform.converted",
  lost: "mer.platform.unsuccessful",
  open: "mer.platform.open",
  resolved: "mer.platform.handled",
  running: "mer.platform.running",
  completed: "mer.platform.completed",
  failed: "mer.platform.failed",
  conflict: "mer.platform.conflict",
  upgraded: "mer.platform.upgraded",
  installed: "mer.platform.installed",
  enabled: "mer.platform.enabled",
  disabled: "mer.platform.disabled",
  core: "mer.platform.core",
  extended: "mer.platform.extended",
  industry: "mer.platform.industry",
  sale: "mer.platform.forSale",
  rent: "mer.platform.forRent",
  breaking: "mer.platform.breakingNews",
  provisioning: "mer.platform.provisioning",
  handover: "mer.platform.handover",
  ready: "mer.platform.ready",
  // MARK3 food-order kitchen lifecycle + delivery-fee status.
  confirmed: "mer.merPlatform.statusConfirmed",
  preparing: "mer.merPlatform.statusPreparing",
  delivering: "mer.merPlatform.statusDelivering",
  done: "mer.merPlatform.statusDone",
  configured: "mer.merPlatform.feeConfigured",
  unconfigured: "mer.merPlatform.feeUnconfigured",
  free: "mer.merPlatform.feeFree",
  // Group I delivery modules.
  "in-progress": "mer.groupI.status.inProgress",
  "uat": "mer.groupI.status.uat",
  "go-live": "mer.groupI.status.goLive",
  "on-hold": "mer.groupI.status.onHold",
  "blocked": "mer.groupI.status.blocked",
  "mapping": "mer.groupI.status.mapping",
  "dry-run": "mer.groupI.status.dryRun",
  "importing": "mer.groupI.status.importing",
  "rolled-back": "mer.groupI.status.rolledBack",
  "queued": "mer.groupI.status.queued",
  "design": "mer.groupI.status.design",
  "development": "mer.groupI.status.development",
  "qa": "mer.groupI.status.qa",
  "delivered": "mer.groupI.status.delivered",
  "todo": "mer.groupI.status.todo",
  "building": "mer.groupI.status.building",
  "acknowledged": "mer.groupI.status.acknowledged",
  "info": "mer.groupI.status.info",
  "warning": "mer.groupI.status.warning",
  "critical": "mer.groupI.status.critical",
};

export function platformStatusLabel(value: unknown): string {
  if (typeof value === "boolean") return value ? "mer.platform.yes" : "mer.platform.no";
  const text = String(value ?? "—");
  return PLATFORM_STATUS_LABELS[text] ?? text;
}
