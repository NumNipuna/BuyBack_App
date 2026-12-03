import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";
import { canEnterData } from "@/lib/permissions";
import { TEMPORARY_AUTH_BYPASS } from "@/lib/auth-config";

const dataEntryPages = ["/entry", "/catching", "/verify-catching"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (TEMPORARY_AUTH_BYPASS) {
    if (pathname === "/" || pathname === "/login") {
      return NextResponse.redirect(new URL("/kpi", request.url));
    }
    return NextResponse.next();
  }

  const username = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)?.username;

  // The app always opens on the sign-in page, even if an old session cookie is still around.
  if (pathname === "/") return NextResponse.redirect(new URL("/login", request.url));

  if (pathname === "/login" || pathname === "/api/auth/login") return NextResponse.next();

  if (!username) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Report-only users: no data entry pages, and no saving through the API.
  if (!canEnterData(username)) {
    const isDataEntryPage = dataEntryPages.some((page) => pathname === page || pathname.startsWith(`${page}/`));
    const isWriteRequest = (pathname === "/api/batches" || pathname.startsWith("/api/batches/")) && request.method !== "GET";
    const isVerifyApi = pathname === "/api/catching-verify";
    if (isDataEntryPage) return NextResponse.redirect(new URL("/kpi", request.url));
    if (isWriteRequest || isVerifyApi) return NextResponse.json({ error: "Your account can view reports and KPI only." }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.png|images/|api/auth/logout$).*)"],
};
