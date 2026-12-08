// middleware.ts
import { NextRequest, NextResponse } from "next/server";
import { parse } from "cookie";

// List all public (non-protected) paths here.
// The real auth routes are /login and /register (route group "(auth)");
// "/auth" is kept for the template's legacy auth pages.
const publicPaths = ["/login", "/register", "/auth"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Check for auth cookie
  const cookies = parse(req.headers.get("cookie") || "");
  const authUser = cookies["authUser"];

  // If the path is public
  if (publicPaths.some(path => pathname.startsWith(path))) {
    // If already authorized, redirect to dashboard
    if (authUser) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
    // Otherwise, allow
    return NextResponse.next();
  }

  // If the path is protected and not authorized, redirect to login
  if (!authUser) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // Otherwise, allow
  return NextResponse.next();
}

// Only match protected routes (as seen in the browser URL)
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/dashboard-analytics/:path*",
    "/dashboard-blog/:path*",
    "/dashboard-crm/:path*",
    "/dashboard-job/:path*",
    "/dashboard-nft/:path*",
    "/dashboard-projects/:path*",
    // MER business areas (FE-02/FE-04)
    "/mer/:path*",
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
    // Add more as needed
  ],
};
