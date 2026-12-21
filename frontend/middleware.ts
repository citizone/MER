// middleware.ts
import { NextRequest, NextResponse } from "next/server";
import { parse } from "cookie";

// Public (non-protected) paths: the real auth routes (route group
// "(auth)"). Matched EXACTLY — the old startsWith("/login") /
// startsWith("/auth") also treated /login-anything and the
// nonexistent legacy /auth* template pages as public, and
// /forgot-password + /reset-password were missing entirely.
const publicPaths = ["/login", "/register", "/forgot-password", "/reset-password"];

/**
 * A post-login destination is honoured only when it is a local
 * path: never protocol-relative ("//evil.example"), never back
 * to an auth screen (loop), never an absolute URL.
 */
function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
  const path = raw.split(/[?#]/)[0] ?? "";
  if (publicPaths.includes(path)) return "/dashboard";
  return raw;
}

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

  if (publicPaths.includes(pathname)) {
    // Explicit demo intent (?demo=1 one-touch entry, ?demo=expired
    // re-entry) always reaches the login screen, even with a live
    // owner/staff session: the visitor just tapped "Vào demo admin"
    // on the marketing site and must not be silently bounced to a
    // dashboard they did not ask for (the ticket fragment would be
    // lost on the redirect).
    const demoIntent =
      pathname === "/login" &&
      ["1", "expired"].includes(searchParams.get("demo") ?? "");
    // Only the sign-in screens bounce a signed-in visitor:
    // forgot/reset-password links must work with a live session
    // too (the reset token in the URL is the credential). Honour
    // ?next= instead of always dumping them on the dashboard,
    // and keep basePath so the bounce stays in the console prefix.
    const signInScreen = pathname === "/login" || pathname === "/register";
    if (authorized && signInScreen && !demoIntent) {
      const next = safeNextPath(searchParams.get("next"));
      return NextResponse.redirect(new URL(`${req.nextUrl.basePath}${next}`, req.url));
    }
    const response = NextResponse.next();
    return malformed ? clearSessionCookie(response) : response;
  }

  if (!authorized) {
    // Preserve the destination so sign-in (or the one-touch demo)
    // returns the visitor to the module they originally opened
    // instead of dumping them on the dashboard.
    const loginUrl = new URL(`${req.nextUrl.basePath}/login`, req.url);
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
  // Exactly the routes that exist under src/app: the auth screens
  // plus every protected area. The old matcher listed template
  // routes with no page here (/dashboard-blog, /gallery, /pricing,
  // ...) and omitted /forgot-password + /reset-password.
  matcher: [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/dashboard/:path*",
    "/mer/:path*",
    "/modules/:path*",
    "/profile/:path*",
  ],
};
