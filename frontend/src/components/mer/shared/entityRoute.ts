// ─────────────────────────────────────────────────────────────────────────────
// Pure entity-route helpers for the no-popup admin standard.
//
// Bugfix 2026-12-21: bulk/import/export/history were missing from the
// stored-intent mode list, so readEntityIntent() rejected exactly the
// pages it was written for; entityPathFor() could also emit
// /<id>/bulk, a shape parseEntitySegments() then 404'd. Both sides now
// share this one table, and the contract test round-trips every mode.
// ─────────────────────────────────────────────────────────────────────────────

export type EntityPageMode =
  | "new"
  | "view"
  | "edit"
  | "delete"
  | "duplicate"
  | "action"
  | "bulk"
  | "import"
  | "export"
  | "history";

export const ENTITY_PAGE_MODES: readonly EntityPageMode[] = [
  "new",
  "view",
  "edit",
  "delete",
  "duplicate",
  "action",
  "bulk",
  "import",
  "export",
  "history",
];

/** Modes that are meaningless without a record id in the URL. */
const ID_REQUIRED_MODES: ReadonlySet<EntityPageMode> = new Set([
  "edit",
  "delete",
  "duplicate",
  "history",
]);

export interface EntityPageIntent {
  listPath: string;
  mode: EntityPageMode;
  entityId?: string;
  title: string;
}

export function entityPathFor(
  listPath: string,
  mode: EntityPageMode,
  entityId?: string
): string {
  const base = listPath.replace(/\/+$/, "");
  // Encode the id as ONE segment: an id containing "/", "?" or "#"
  // (slug-like ids) must not reshape the route or smuggle a query.
  // Decode first so an id taken from the URL (already encoded) is
  // not double-encoded into %252F.
  const id = entityId ? encodeURIComponent(safeDecode(entityId)) : undefined;
  if (mode === "new") return `${base}/new`;
  if (mode === "view") return id ? `${base}/${id}` : `${base}/view`;
  return id ? `${base}/${id}/${mode}` : `${base}/${mode}`;
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    // Malformed percent-encoding in a hand-typed URL must not crash
    // the route render; treat the raw segment as the id (lookup 404s).
    return segment;
  }
}

/** Parse an entity suffix (segments after the list route). */
export function parseEntitySegments(segments: string[]): {
  mode: EntityPageMode;
  entityId?: string;
} | null {
  if (segments.length === 0) return null;
  const [first, second] = segments;
  if (segments.length === 1) {
    if (first === "new") return { mode: "new" };
    if (
      first === "bulk" ||
      first === "import" ||
      first === "export" ||
      first === "action" ||
      first === "view"
    ) {
      return { mode: first };
    }
    // /edit, /delete, /duplicate, /history without an id cannot name a
    // record — that is a malformed entity URL, not a record whose id
    // happens to be "edit".
    if (ID_REQUIRED_MODES.has(first as EntityPageMode)) return null;
    return { mode: "view", entityId: safeDecode(first!) };
  }
  if (
    segments.length === 2 &&
    ENTITY_PAGE_MODES.includes(second as EntityPageMode) &&
    second !== "new"
  ) {
    return {
      mode: second as EntityPageMode,
      entityId: safeDecode(first!),
    };
  }
  return null;
}

/**
 * List route for a pathname: /modules/<module>/<section> or
 * /mer/<section>; anything else is its own list route.
 */
export function listPathFromPathname(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "modules" && segments.length >= 3) {
    return `/${segments.slice(0, 3).join("/")}`;
  }
  if (segments[0] === "mer" && segments.length >= 2) {
    return `/${segments.slice(0, 2).join("/")}`;
  }
  return pathname;
}

/** Entity intent for a pathname, or null on a plain list route. */
export function entityIntentFromPathname(
  pathname: string
): { listPath: string; mode: EntityPageMode; entityId?: string } | null {
  const listPath = listPathFromPathname(pathname);
  if (pathname === listPath) return null;
  const suffix = pathname
    .slice(listPath.length)
    .split("/")
    .filter(Boolean);
  const parsed = parseEntitySegments(suffix);
  return parsed ? { listPath, ...parsed } : null;
}

/** Validate a stored intent (sessionStorage is same-tab writable). */
export function validateEntityIntent(
  parsed: Partial<EntityPageIntent> | null | undefined
): EntityPageIntent | null {
  if (
    !parsed ||
    typeof parsed.listPath !== "string" ||
    !parsed.listPath.startsWith("/") ||
    parsed.listPath.startsWith("//") ||
    !ENTITY_PAGE_MODES.includes(parsed.mode as EntityPageMode)
  ) {
    return null;
  }
  return {
    listPath: parsed.listPath,
    mode: parsed.mode as EntityPageMode,
    entityId:
      typeof parsed.entityId === "string" ? parsed.entityId : undefined,
    title: typeof parsed.title === "string" ? parsed.title : "",
  };
}
