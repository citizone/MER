// middleware.ts
import { NextRequest, NextResponse } from "next/server";
import { parse } from "cookie";

// Public (non-protected) paths. The real auth routes are /login and
// /register (route group "(auth)"); "/auth" is kept for the
// template's legacy auth pages.
const publicPaths = ["/login", "/register", "/auth"];

/**
 * A session cookie only counts when it parses into the shape the
 * login flow persists. Before this check, ANY authUser value — a
 * truncated/corrupt cookie, a legacy template session — bounced
 * /login -> /dashboard, where every API call 401'd back to /login:
 * the guest was trapped between the two (or on the error card).
 * Malformed cookies now read as signed-out and are cleared.
 */
function hasUsableSession(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const session = JSON.parse(raw) as Record<string, unknown>;
    return Boolean(
      session &&
        typeof session === "object" &&
        (session.token || session.sessionId) &&
        session.accountId &&
        session.orgId
    );
  } catch {
    return false;
  }
}

function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set("authUser", "", {
    maxAge: 0,
    path: "/",
    sameSite: "lax",
  });
  return response;
}

export function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  const cookies = parse(req.headers.get("cookie") || "");
  const rawAuthUser = cookies["authUser"];
  const authorized = hasUsableSession(rawAuthUser);
  const malformed = Boolean(rawAuthUser) && !authorized;

  if (publicPaths.some(path => pathname.startsWith(path))) {
    // Explicit demo intent (?demo=1 one-touch entry, ?demo=expired
    // re-entry) always reaches the login screen, even with a live
    // owner/staff session: the visitor just tapped "Vào demo admin"
    // on the marketing site and must not be silently bounced to a
    // dashboard they did not ask for (the ticket fragment would be
    // lost on the redirect).
    const demoIntent =
      pathname === "/login" &&
      ["1", "expired"].includes(searchParams.get("demo") ?? "");
    if (authorized && !demoIntent) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
    const response = NextResponse.next();
    return malformed ? clearSessionCookie(response) : response;
  }

  if (!authorized) {
    // Preserve the destination so sign-in (or the one-touch demo)
    // returns the visitor to the module they originally opened
    // instead of dumping them on the dashboard.
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set(
      "next",
      `${pathname}${req.nextUrl.search ?? ""}`
    );
    const response = NextResponse.redirect(loginUrl);
    return malformed ? clearSessionCookie(response) : response;
  }

  return NextResponse.next();
}

// Protected routes (as seen in the browser URL) plus the auth
// screens themselves, so the signed-in bounce and the demo-intent
// pass-through above actually run. /modules/* — every ERP module
// screen — was missing here, so unauthenticated module URLs rendered
// the shell and only failed later on API 401s.
export const config = {
  matcher: [
    "/login",
    "/register",
    "/dashboard/:path*",
    "/dashboard-analytics/:path*",
    "/dashboard-blog/:path*",
    "/dashboard-crm/:path*",
    "/dashboard-job/:path*",
    "/dashboard-nft/:path*",
    "/dashboard-projects/:path*",
    // MER business areas (FE-02/FE-04)
    "/mer/:path*",
    "/modules/:path*",
    "/profile/:path*",
    "/profile-settings/:path*",
    "/starter/:path*",
    "/terms-condition/:path*",
    "/privacy-policy/:path*",
    "/search-results/:path*",
    "/gallery/:path*",
    "/pricing/:path*",
    "/faqs/:path*",
    "/timeline/:path*",
    "/team/:path*",
  ],
};
