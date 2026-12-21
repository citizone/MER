// ─────────────────────────────────────────────────────────────────────────────
// Pure request-shaping helpers for the MER API client (bugfix 2026-12-21).
//
// Root causes fixed here, once, for every call site instead of per screen:
//  • path parameters were interpolated raw (only a handful of lib files
//    called encodeURIComponent), so an id/slug/code containing "/", "?",
//    "#" or a space reshaped the route and called the wrong module or
//    404'd — lib call sites encode each interpolated id and this client
//    re-encodes segments exactly once (decode first, so callers that
//    already encoded do not double-encode);
//  • duplicate/trailing slashes from base helpers produced "//" paths
//    some proxies normalise differently from the API router;
//  • array query params serialised as `key[]=a&key[]=b`, which the
//    backend query parsers ignore (filter silently not applied) —
//    arrays now serialise comma-joined, the convention catalog search
//    already used by hand;
//  • empty-string / null / undefined filters were sent verbatim
//    (`status=`) and could filter a list down to nothing — they are
//    dropped; 0 and false are real values and stay.
// ─────────────────────────────────────────────────────────────────────────────

function encodeSegment(segment: string): string {
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // Malformed percent-encoding: encode the raw segment as-is.
  }
  return encodeURIComponent(decoded);
}

/**
 * Normalise a relative API path: collapse duplicate slashes, strip the
 * trailing slash and encode each path segment exactly once. The query
 * string and hash are preserved untouched (axios serialises params).
 * Absolute URLs are returned with only their pathname normalised.
 */
export function normalizeApiPath(url: string): string {
  if (!url) return url;
  const hashIndex = url.indexOf("#");
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : "";
  const withoutHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url;
  const queryIndex = withoutHash.indexOf("?");
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : "";
  const rawPath =
    queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;

  const absolute = rawPath.match(/^(https?:\/\/[^/]+)(\/.*)?$/i);
  const prefix = absolute ? absolute[1]! : "";
  const pathPart = absolute ? (absolute[2] ?? "/") : rawPath;

  const segments = pathPart.split("/").filter(Boolean).map(encodeSegment);
  const leadingSlash = pathPart.startsWith("/") || absolute ? "/" : "";
  const path = segments.length
    ? `${leadingSlash}${segments.join("/")}`
    : leadingSlash || "/";
  return `${prefix}${path}${query}${hash}`;
}

/** Drop null/undefined/empty-string params; keep 0 and false. */
export function cleanApiParams(
  params: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (!params) return params;
  const entries = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== null && value !== ""
  );
  return Object.fromEntries(entries);
}

/**
 * Query serialiser matching the backend parsers: arrays comma-joined,
 * booleans as "true"/"false", empty values dropped.
 */
export function serializeApiParams(
  params: Record<string, unknown>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(cleanApiParams(params) ?? {})) {
    if (Array.isArray(value)) {
      const items = value.filter(
        item => item !== undefined && item !== null && item !== ""
      );
      if (items.length) search.set(key, items.map(String).join(","));
    } else if (value instanceof Date) {
      search.set(key, value.toISOString());
    } else {
      search.set(key, String(value));
    }
  }
  return search.toString();
}

/** Clamp a page request to what the backend accepts (page>=1, cap 200). */
export function normalizePageParams(
  page: unknown,
  pageSize: unknown
): { page: number; pageSize: number } {
  const parsedPage = Math.floor(Number(page));
  const parsedSize = Math.floor(Number(pageSize));
  return {
    page: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
    pageSize:
      Number.isFinite(parsedSize) && parsedSize >= 1
        ? Math.min(parsedSize, 200)
        : 20,
  };
}
