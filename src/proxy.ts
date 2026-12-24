import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "switchback_session";

// Coarse, cookie-presence-only gate. It only decides whether to bounce an anonymous
// visitor to /login before a page render starts — it is NOT the authorization boundary.
// Every protected layout/server action re-checks role via requireRole() against the
// database, because a matcher change here must never become the only thing standing
// between an unauthenticated request and a privileged route.
// "/partner" itself is intentionally excluded — it hosts the public marketing page and
// the public application form (/partner/apply). The actual partner dashboard lives at
// /partner/dashboard etc., inside a route group whose layout calls requireRole().
const PROTECTED_PREFIXES = ["/account", "/partner/dashboard", "/partner/vehicles", "/partner/bookings", "/partner/earnings", "/partner/calendar", "/partner/locations", "/partner/reviews", "/partner/team", "/partner/verification", "/partner/notifications", "/partner/support", "/admin", "/checkout"];

const DEV = process.env.NODE_ENV === "development";

/** Only our own scripts and Razorpay Checkout (loaded by one of them) may run. */
function contentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://checkout.razorpay.com${DEV ? " 'unsafe-eval'" : ""}`,
    // Inline styles come from the animation and map libraries, which can't carry a nonce.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.razorpay.com",
    "font-src 'self' data:",
    "connect-src 'self' https://tiles.openfreemap.org https://s3.amazonaws.com https://*.razorpay.com",
    "worker-src 'self' blob:",
    "frame-src https://*.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://*.razorpay.com",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // Lets requireUser() send an expired session back to the page it came from.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-current-path", `${pathname}${search}`);
  // Next.js reads the nonce from this request header and puts it on its own scripts.
  const csp = contentSecurityPolicy(crypto.randomUUID().replace(/-/g, ""));
  requestHeaders.set("content-security-policy", csp);
  const next = () => {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("content-security-policy", csp);
    return response;
  };
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (!isProtected) return next();

  const hasSession = request.cookies.has(SESSION_COOKIE);
  if (!hasSession) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|images/|media/).*)",
  ],
};
