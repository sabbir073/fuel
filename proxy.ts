import { NextResponse, type NextRequest } from "next/server";

/**
 * Lightweight gateway proxy (formerly `middleware` in Next < 16).
 * Real session enforcement happens in `auth.ts` (NextAuth) — this just blocks
 * obviously unauthenticated requests to /admin /gov /depot /pump /customer.
 *
 * In a fully wired prod build, replace the cookie-name check with:
 *    import { auth } from "@/auth";
 *    return auth(req);
 */
const PROTECTED = ["/admin", "/gov", "/depot", "/pump", "/customer"];

export default function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const requiresAuth = PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (!requiresAuth) return NextResponse.next();

  const sessionCookie =
    req.cookies.get("authjs.session-token") ??
    req.cookies.get("__Secure-authjs.session-token");

  if (!sessionCookie) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
